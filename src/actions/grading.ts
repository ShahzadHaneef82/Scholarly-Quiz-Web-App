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
} from "@/lib/difficulty";
import { parseManualMarks, signalDeltaForRegrade } from "@/lib/grading";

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
