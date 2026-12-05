"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import {
  saveAttemptAnswer,
  startAttempt,
  submitAttempt,
} from "@/lib/attempts";

export async function startTestAction(testId: string) {
  const student = await requireStudent();
  const result = await startAttempt({ testId, studentId: student.id });

  if ("error" in result) {
    redirect(
      `/student/tests/${testId}?error=${encodeURIComponent(
        result.error ?? "Could not start the test.",
      )}`,
    );
  }

  redirect(`/student/attempt/${result.attemptId}`);
}

export async function saveAnswerAction(input: {
  attemptId: string;
  questionId: string;
  selectedOption?: string | null;
  answerText?: string | null;
}) {
  const student = await requireStudent();
  return saveAttemptAnswer({
    ...input,
    studentId: student.id,
  });
}

export async function submitTestAction(attemptId: string) {
  const student = await requireStudent();
  const result = await submitAttempt({ attemptId, studentId: student.id });

  if ("error" in result) {
    redirect(
      `/student/attempt/${attemptId}?error=${encodeURIComponent(
        result.error ?? "Could not submit the test.",
      )}`,
    );
  }

  revalidatePath("/student");
  revalidatePath("/student/results");
  revalidatePath(`/student/results/${attemptId}`);
  revalidatePath("/admin/grading");
  revalidatePath("/admin/tests");
  redirect(`/student/results/${attemptId}?submitted=1`);
}
