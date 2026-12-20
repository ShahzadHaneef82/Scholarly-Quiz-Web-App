import { db } from "@/lib/db";
import {
  decideDifficulty,
  normalizeDifficulty,
  normalizeQuestionType,
  signalForAnswer,
} from "@/lib/difficulty";
import { includesNewStudents } from "@/lib/test-assignment";

export function attemptDeadline(startedAt: Date, durationMinutes: number) {
  return new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
}

export function remainingSeconds(deadline: Date, now = new Date()) {
  return Math.max(0, Math.floor((deadline.getTime() - now.getTime()) / 1000));
}

export async function startAttempt({
  testId,
  studentId,
}: {
  testId: string;
  studentId: string;
}) {
  const [test, student] = await Promise.all([
    db.test.findUnique({
      where: { id: testId },
      include: {
        questions: { include: { question: true }, orderBy: { position: "asc" } },
      },
    }),
    db.user.findUnique({
      where: { id: studentId },
      select: { classId: true },
    }),
  ]);

  if (!test) return { error: "Test not found." as const };
  if (test.status !== "published") {
    return { error: "This test is not available." as const };
  }

  const now = new Date();
  if (test.availableFrom && test.availableFrom > now) {
    return { error: "This test has not opened yet." as const };
  }
  if (test.availableUntil && test.availableUntil < now) {
    return { error: "This test has closed." as const };
  }

  const assignment = await db.testAssignment.findUnique({
    where: { testId_studentId: { testId, studentId } },
  });
  const classWideAccess =
    includesNewStudents(test.assignmentMode) &&
    student?.classId === test.classId;
  if (!assignment && !classWideAccess) {
    return { error: "This test was not assigned to you." as const };
  }

  const existing = await db.attempt.findUnique({
    where: { testId_studentId: { testId, studentId } },
  });
  if (existing) return { attemptId: existing.id, existing: true as const };

  if (test.questions.length === 0) {
    return { error: "This test has no questions." as const };
  }

  const ids = test.questions.map((item) => item.questionId);
  if (test.shuffleQuestions) {
    for (let i = ids.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
  }

  const maxMarks = test.questions.reduce(
    (sum, item) => sum + (item.marks ?? item.question.marks),
    0,
  );

  try {
    const attempt = await db.attempt.create({
      data: {
        testId,
        studentId,
        questionOrder: JSON.stringify(ids),
        maxMarks,
        answers: {
          create: test.questions.map((item) => ({ questionId: item.questionId })),
        },
      },
    });
    return { attemptId: attempt.id, existing: false as const };
  } catch {
    const attempt = await db.attempt.findUnique({
      where: { testId_studentId: { testId, studentId } },
    });
    if (attempt) return { attemptId: attempt.id, existing: true as const };
    return { error: "Could not start the test. Please try again." as const };
  }
}

export async function saveAttemptAnswer({
  attemptId,
  studentId,
  questionId,
  selectedOption,
  answerText,
}: {
  attemptId: string;
  studentId: string;
  questionId: string;
  selectedOption?: string | null;
  answerText?: string | null;
}) {
  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: { test: true },
  });

  if (!attempt || attempt.studentId !== studentId) {
    return { error: "Attempt not found." as const };
  }
  if (attempt.status !== "in_progress") {
    return { error: "This test has already been submitted." as const };
  }

  const deadline = attemptDeadline(attempt.startedAt, attempt.test.durationMinutes);
  if (Date.now() > deadline.getTime() + 15_000) {
    return { error: "Time is up. Submit the test to finish." as const };
  }

  await db.answer.update({
    where: { attemptId_questionId: { attemptId, questionId } },
    data: {
      selectedOption: selectedOption ?? null,
      answerText: answerText ?? null,
    },
  });

  return { ok: true as const };
}

export async function submitAttempt({
  attemptId,
  studentId,
}: {
  attemptId: string;
  studentId: string;
}) {
  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: {
      test: {
        include: {
          questions: { include: { question: true } },
        },
      },
      answers: { include: { question: true } },
    },
  });

  if (!attempt || attempt.studentId !== studentId) {
    return { error: "Attempt not found." as const };
  }

  if (attempt.status !== "in_progress") {
    return { attemptId: attempt.id, status: attempt.status };
  }

  const testQuestions = new Map(
    attempt.test.questions.map((item) => [item.questionId, item]),
  );

  let pendingManual = 0;

  await db.$transaction(async (tx) => {
    for (const answer of attempt.answers) {
      const testQuestion = testQuestions.get(answer.questionId);
      const question = testQuestion?.question ?? answer.question;
      const marks = testQuestion?.marks ?? question.marks;

      if (question.type === "mcq") {
        const isCorrect =
          answer.selectedOption != null &&
          answer.selectedOption === question.correctOption;
        const autoMarks = isCorrect ? marks : 0;
        await tx.answer.update({
          where: { id: answer.id },
          data: { isCorrect, autoMarks, marksAwarded: autoMarks },
        });
      } else {
        pendingManual += 1;
        await tx.answer.update({
          where: { id: answer.id },
          data: { isCorrect: null, autoMarks: 0, marksAwarded: 0 },
        });
      }
    }

    await tx.attempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: new Date(),
        status: "grading",
      },
    });
  });

  if (pendingManual === 0) {
    await finalizeAttempt(attempt.id);
    return { attemptId: attempt.id, status: "graded" as const };
  }

  return { attemptId: attempt.id, status: "grading" as const };
}

export async function finalizeAttempt(attemptId: string) {
  return db.$transaction(
    async (tx) => {
      const attempt = await tx.attempt.findUnique({
        where: { id: attemptId },
        include: {
          test: {
            include: {
              questions: { include: { question: true } },
            },
          },
          answers: { include: { question: true } },
        },
      });

      if (!attempt) return { finalized: false as const, reason: "not_found" };
      if (attempt.statsApplied) {
        return { finalized: false as const, reason: "already_finalized" };
      }

      const marksById = new Map(
        attempt.test.questions.map((item) => [
          item.questionId,
          item.marks ?? item.question.marks,
        ]),
      );

      const pending = attempt.answers.filter(
        (answer) =>
          answer.question.type !== "mcq" && answer.manualMarks == null,
      );
      if (pending.length > 0) {
        return {
          finalized: false as const,
          reason: "pending_manual",
          pending: pending.length,
        };
      }

      let objectiveMarks = 0;
      let subjectiveMarks = 0;
      let maxMarks = 0;

      for (const answer of attempt.answers) {
        const marks = marksById.get(answer.questionId) ?? answer.question.marks;
        maxMarks += marks;
        if (answer.question.type === "mcq") {
          objectiveMarks += answer.autoMarks;
        } else {
          subjectiveMarks += answer.manualMarks ?? 0;
        }
      }

      const totalMarks = objectiveMarks + subjectiveMarks;

      const claimed = await tx.attempt.updateMany({
        where: { id: attempt.id, statsApplied: false },
        data: {
          status: "graded",
          statsApplied: true,
          gradedAt: new Date(),
          objectiveMarks,
          subjectiveMarks,
          totalMarks,
          maxMarks,
        },
      });

      if (claimed.count === 0) {
        return { finalized: false as const, reason: "already_finalized" };
      }

      for (const answer of attempt.answers) {
        const marks = marksById.get(answer.questionId) ?? answer.question.marks;
        const awarded =
          answer.question.type === "mcq"
            ? answer.autoMarks
            : Math.min(marks, Math.max(0, answer.manualMarks ?? 0));

        await tx.answer.update({
          where: { id: answer.id },
          data: { marksAwarded: awarded },
        });

        const questionType = normalizeQuestionType(answer.question.type);
        const signal = signalForAnswer({
          type: questionType,
          isCorrect: answer.isCorrect,
          manualMarks: answer.manualMarks,
          marks,
        });

        const updated = await tx.question.update({
          where: { id: answer.questionId },
          data: {
            attemptCount: { increment: 1 },
            signalSum: { increment: signal },
            correctCount: {
              increment:
                questionType === "mcq" && answer.isCorrect === true ? 1 : 0,
            },
          },
        });

        const currentDifficulty = normalizeDifficulty(updated.difficulty);
        const decision = decideDifficulty({
          currentDifficulty,
          locked: updated.difficultyLocked,
          attemptCount: updated.attemptCount,
          signalSum: updated.signalSum,
        });

        await tx.question.update({
          where: { id: updated.id },
          data: {
            pValue: decision.pValue,
            ...(decision.shouldChange
              ? {
                  difficulty: decision.nextDifficulty,
                  difficultySource: "auto",
                }
              : {}),
          },
        });

        if (decision.shouldChange) {
          await tx.questionDifficultyHistory.create({
            data: {
              questionId: updated.id,
              oldDifficulty: currentDifficulty,
              newDifficulty: decision.nextDifficulty,
              source: "auto",
              pValue: decision.pValue,
              attemptCount: updated.attemptCount,
            },
          });
        }
      }

      return { finalized: true as const };
    },
    { timeout: 30_000 },
  );
}
