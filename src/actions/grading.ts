"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";
import {
  decideDifficulty,
  normalizeDifficulty,
  normalizeQuestionType,
  signalForAnswer,
} from "@/lib/difficulty";
import {
  parseManualMarks,
  signalDeltaForRegrade,
  statsAfterAttemptRemoval,
} from "@/lib/grading";
import { isAttemptSubmitted } from "@/lib/test-assignment";

function withMessage(path: string, key: "error" | "success", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(key, message);
  return `${base}?${params.toString()}`;
}

function revalidateGradingViews({
  attemptId,
  testId,
  studentId,
}: {
  attemptId: string;
  testId: string;
  studentId: string;
}) {
  revalidatePath("/admin/grading");
  revalidatePath(`/admin/grading/${attemptId}`);
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath(`/admin/students/${studentId}`);
  revalidatePath("/student");
  revalidatePath("/student/results");
  revalidatePath(`/student/results/${attemptId}`);
}

function safeReturnPath(value: FormDataEntryValue | null, fallback: string) {
  const path = typeof value === "string" ? value.trim() : "";
  if (
    path === "/admin/grading" ||
    /^\/admin\/tests\/[A-Za-z0-9_-]+$/.test(path) ||
    /^\/admin\/students\/[A-Za-z0-9_-]+$/.test(path)
  ) {
    return path;
  }
  return fallback;
}

export async function deleteSubmittedAttempt(
  attemptId: string,
  formData: FormData,
) {
  await requireAdmin();

  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    select: { id: true, testId: true, studentId: true },
  });
  if (!attempt) {
    redirect(
      withMessage(
        safeReturnPath(formData.get("returnTo"), "/admin/tests"),
        "error",
        "Attempt not found.",
      ),
    );
  }

  const returnTo = safeReturnPath(
    formData.get("returnTo"),
    `/admin/tests/${attempt.testId}`,
  );

  const outcome = await db.$transaction(
    async (tx) => {
      const current = await tx.attempt.findUnique({
        where: { id: attempt.id },
        include: {
          test: {
            include: {
              questions: { include: { question: true } },
            },
          },
          answers: { include: { question: true } },
        },
      });

      if (!current) {
        return { deleted: false as const, reason: "not_found" as const };
      }
      if (!isAttemptSubmitted(current)) {
        return { deleted: false as const, reason: "not_submitted" as const };
      }

      let statsAdjusted = false;

      if (current.statsApplied) {
        const marksById = new Map(
          current.test.questions.map((item) => [
            item.questionId,
            item.marks ?? item.question.marks,
          ]),
        );

        for (const answer of current.answers) {
          const questionType = normalizeQuestionType(answer.question.type);
          const marks =
            marksById.get(answer.questionId) ?? answer.question.marks;
          const signal = signalForAnswer({
            type: questionType,
            isCorrect: answer.isCorrect,
            manualMarks: answer.manualMarks,
            marks,
          });
          const wasCorrect =
            questionType === "mcq" && answer.isCorrect === true;

          const question = await tx.question.findUniqueOrThrow({
            where: { id: answer.questionId },
          });
          const currentDifficulty = normalizeDifficulty(question.difficulty);
          const stats = statsAfterAttemptRemoval({
            attemptCount: question.attemptCount,
            signalSum: question.signalSum,
            correctCount: question.correctCount,
            difficulty: currentDifficulty,
            locked: question.difficultyLocked,
            signal,
            wasCorrect,
          });

          await tx.question.update({
            where: { id: question.id },
            data: {
              attemptCount: stats.attemptCount,
              signalSum: stats.signalSum,
              correctCount: stats.correctCount,
              pValue: stats.pValue,
              ...(stats.shouldChange
                ? {
                    difficulty: stats.nextDifficulty,
                    difficultySource: "auto",
                  }
                : {}),
            },
          });

          if (stats.shouldChange) {
            await tx.questionDifficultyHistory.create({
              data: {
                questionId: question.id,
                oldDifficulty: currentDifficulty,
                newDifficulty: stats.nextDifficulty,
                source: "auto",
                pValue: stats.pValue,
                attemptCount: stats.attemptCount,
              },
            });
          }

          statsAdjusted = true;
        }
      }

      await tx.attempt.delete({ where: { id: current.id } });
      return { deleted: true as const, statsAdjusted };
    },
    { timeout: 30_000 },
  );

  if (!outcome.deleted) {
    redirect(
      withMessage(
        returnTo,
        "error",
        outcome.reason === "not_submitted"
          ? "Only submitted tests can be deleted. Remove the student from the test to clear an unsubmitted attempt."
          : "Attempt not found.",
      ),
    );
  }

  revalidateGradingViews({
    attemptId,
    testId: attempt.testId,
    studentId: attempt.studentId,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/tests");
  revalidatePath("/admin/students");
  revalidatePath("/admin/questions");
  revalidatePath("/admin/results");

  redirect(
    withMessage(
      returnTo,
      "success",
      outcome.statsAdjusted
        ? "Submitted test deleted. Question statistics were updated."
        : "Submitted test deleted.",
    ),
  );
}

export async function saveGrades(formData: FormData) {
  const admin = await requireAdmin();
  const attemptId = String(formData.get("attemptId") ?? "");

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

  if (!attempt) {
    redirect("/admin/grading?error=Attempt+not+found.");
  }
  if (attempt.status !== "grading" && attempt.status !== "graded") {
    redirect(
      withMessage(
        `/admin/grading/${attemptId}`,
        "error",
        attempt.status === "in_progress"
          ? "This attempt is still in progress and cannot be graded yet."
          : "This attempt cannot be edited.",
      ),
    );
  }

  const updatingGraded = attempt.status === "graded";
  const marksById = new Map(
    attempt.test.questions.map((item) => [
      item.questionId,
      item.marks ?? item.question.marks,
    ]),
  );

  const subjective = attempt.answers.filter(
    (answer) => answer.question.type !== "mcq",
  );

  if (subjective.length === 0) {
    redirect(
      withMessage(
        `/admin/grading/${attemptId}`,
        "error",
        "This attempt has no subjective answers.",
      ),
    );
  }

  const updates: Array<{
    answer: (typeof subjective)[number];
    marks: number | null;
    feedback: string | null;
    maxMarks: number;
  }> = [];

  for (const answer of subjective) {
    const maxMarks = marksById.get(answer.questionId) ?? answer.question.marks;
    const parsed = parseManualMarks(formData.get(`marks_${answer.id}`), maxMarks);
    if (!parsed.ok) {
      redirect(withMessage(`/admin/grading/${attemptId}`, "error", parsed.message));
    }
    if (updatingGraded && parsed.marks == null) {
      redirect(
        withMessage(
          `/admin/grading/${attemptId}`,
          "error",
          "Enter marks for every written answer before updating a graded attempt.",
        ),
      );
    }
    updates.push({
      answer,
      marks: parsed.marks,
      feedback: String(formData.get(`feedback_${answer.id}`) ?? "").trim() || null,
      maxMarks,
    });
  }

  if (!updatingGraded) {
    const now = new Date();
    await db.$transaction(async (tx) => {
      for (const { answer, marks, feedback } of updates) {
        await tx.answer.update({
          where: { id: answer.id },
          data:
            marks == null
              ? {
                  manualMarks: null,
                  marksAwarded: 0,
                  feedback,
                  gradedById: null,
                  gradedAt: null,
                }
              : {
                  manualMarks: marks,
                  marksAwarded: marks,
                  feedback,
                  gradedById: admin.id,
                  gradedAt: now,
                },
        });
      }
    });

    const remaining = await db.answer.count({
      where: {
        attemptId,
        question: { type: { not: "mcq" } },
        manualMarks: null,
      },
    });

    if (remaining === 0) {
      const result = await finalizeAttempt(attemptId);
      revalidateGradingViews({
        attemptId,
        testId: attempt.testId,
        studentId: attempt.studentId,
      });

      if (result.finalized) {
        redirect(
          withMessage(
            "/admin/grading",
            "success",
            "Grades saved and the attempt was finalized. Question difficulty was updated from the new performance data.",
          ),
        );
      }

      redirect(
        withMessage(
          `/admin/grading/${attemptId}`,
          "error",
          "Grades saved, but the attempt could not be finalized.",
        ),
      );
    }

    revalidateGradingViews({
      attemptId,
      testId: attempt.testId,
      studentId: attempt.studentId,
    });
    redirect(withMessage(`/admin/grading/${attemptId}`, "success", "Grades saved."));
  }

  const gradedUpdates = updates.map((update) => ({
    ...update,
    marks: update.marks ?? 0,
  }));
  const now = new Date();

  await db.$transaction(
    async (tx) => {
      for (const { answer, marks, feedback } of gradedUpdates) {
        await tx.answer.update({
          where: { id: answer.id },
          data: {
            manualMarks: marks,
            marksAwarded: marks,
            feedback,
            gradedById: admin.id,
            gradedAt: now,
          },
        });
      }

      const updatedMarksByAnswerId = new Map(
        gradedUpdates.map((update) => [update.answer.id, update.marks]),
      );
      let objectiveMarks = 0;
      let subjectiveMarks = 0;
      let maxMarks = 0;

      for (const answer of attempt.answers) {
        const marks = marksById.get(answer.questionId) ?? answer.question.marks;
        maxMarks += marks;
        if (answer.question.type === "mcq") {
          objectiveMarks += answer.autoMarks;
        } else {
          subjectiveMarks += updatedMarksByAnswerId.has(answer.id)
            ? (updatedMarksByAnswerId.get(answer.id) ?? 0)
            : (answer.manualMarks ?? 0);
        }
      }

      await tx.attempt.update({
        where: { id: attempt.id },
        data: {
          objectiveMarks,
          subjectiveMarks,
          totalMarks: objectiveMarks + subjectiveMarks,
          maxMarks,
        },
      });

      if (attempt.statsApplied) {
        for (const {
          answer,
          marks: newMarks,
          maxMarks: answerMaxMarks,
        } of gradedUpdates) {
          if (answer.question.type === "mcq") continue;
          if (answer.manualMarks === newMarks) continue;

          const delta = signalDeltaForRegrade({
            type: normalizeQuestionType(answer.question.type),
            isCorrect: answer.isCorrect,
            oldManualMarks: answer.manualMarks,
            newManualMarks: newMarks,
            marks: answerMaxMarks,
          });
          if (delta === 0) continue;

          const updated = await tx.question.update({
            where: { id: answer.questionId },
            data: { signalSum: { increment: delta } },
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
      }
    },
    { timeout: 30_000 },
  );

  revalidateGradingViews({
    attemptId,
    testId: attempt.testId,
    studentId: attempt.studentId,
  });
  redirect(
    withMessage(
      `/admin/grading/${attemptId}`,
      "success",
      "Marks updated. The final score and student result now reflect the changes.",
    ),
  );
}
