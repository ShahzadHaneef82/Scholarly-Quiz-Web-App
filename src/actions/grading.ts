"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { finalizeAttempt } from "@/lib/attempts";

function withMessage(path: string, key: "error" | "success", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(key, message);
  return `${base}?${params.toString()}`;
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
  if (attempt.status !== "grading") {
    redirect(
      withMessage(
        `/admin/grading/${attemptId}`,
        "error",
        "This attempt is not waiting for grading.",
      ),
    );
  }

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

  for (const answer of subjective) {
    const raw = formData.get(`marks_${answer.id}`);
    const feedback = String(formData.get(`feedback_${answer.id}`) ?? "").trim();
    const maxMarks = marksById.get(answer.questionId) ?? answer.question.marks;

    if (raw == null || String(raw).trim() === "") {
      await db.answer.update({
        where: { id: answer.id },
        data: {
          manualMarks: null,
          marksAwarded: 0,
          feedback: feedback || null,
          gradedById: null,
          gradedAt: null,
        },
      });
      continue;
    }

    const marks = Number(raw);
    if (!Number.isFinite(marks) || marks < 0 || marks > maxMarks) {
      redirect(
        withMessage(
          `/admin/grading/${attemptId}`,
          "error",
          `Marks for one answer must be between 0 and ${maxMarks}.`,
        ),
      );
    }

    await db.answer.update({
      where: { id: answer.id },
      data: {
        manualMarks: marks,
        marksAwarded: marks,
        feedback: feedback || null,
        gradedById: admin.id,
        gradedAt: new Date(),
      },
    });
  }

  const remaining = await db.answer.count({
    where: {
      attemptId,
      question: { type: { not: "mcq" } },
      manualMarks: null,
    },
  });

  if (remaining === 0) {
    const result = await finalizeAttempt(attemptId);
    revalidatePath("/admin/grading");
    revalidatePath(`/admin/grading/${attemptId}`);
    revalidatePath(`/admin/tests/${attempt.testId}`);
    revalidatePath("/student");
    revalidatePath("/student/results");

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

  revalidatePath("/admin/grading");
  revalidatePath(`/admin/grading/${attemptId}`);
  redirect(withMessage(`/admin/grading/${attemptId}`, "success", "Grades saved."));
}
