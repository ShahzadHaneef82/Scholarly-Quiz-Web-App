"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  computePValue,
  normalizeDifficulty,
  normalizeQuestionType,
} from "@/lib/difficulty";
import { QUESTION_PRIORITY_VALUES } from "@/lib/question-priority";
import { QUESTION_SYLLABUS_VALUES } from "@/lib/question-syllabus";

export type QuestionFormState = { error?: string };

const baseSchema = z.object({
  id: z.string().optional(),
  topicId: z.string().min(1, "Choose a topic."),
  type: z.enum(["mcq", "short", "long"]),
  prompt: z.string().trim(),
  promptUrdu: z.string().trim(),
  marks: z.coerce
    .number()
    .positive("Marks must be greater than zero.")
    .max(100, "Marks cannot exceed 100."),
  difficulty: z.enum(["easy", "moderate", "difficult"]),
  difficultyLocked: z.boolean(),
  priority: z.enum(QUESTION_PRIORITY_VALUES).default("normal"),
  syllabus: z.enum(QUESTION_SYLLABUS_VALUES).default("full"),
  options: z.array(z.string().trim()).optional(),
  optionsUrdu: z.array(z.string().trim()).optional(),
  correctOption: z.string().optional(),
  modelAnswer: z.string().trim().optional(),
  modelAnswerUrdu: z.string().trim().optional(),
  explanation: z.string().trim().optional(),
  explanationUrdu: z.string().trim().optional(),
});

const verifyQuestionSchema = z.object({
  questionId: z.string().min(1),
  verified: z.boolean(),
});

const updateQuestionClassificationSchema = z.object({
  questionId: z.string().min(1),
  difficulty: z.enum(["easy", "moderate", "difficult"]),
  priority: z.enum(QUESTION_PRIORITY_VALUES).default("normal"),
  syllabus: z.enum(QUESTION_SYLLABUS_VALUES).default("full"),
});

function parseOptions(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export async function saveQuestion(
  _previous: QuestionFormState,
  formData: FormData,
): Promise<QuestionFormState> {
  const admin = await requireAdmin();

  const parsed = baseSchema.safeParse({
    id: String(formData.get("id") ?? "") || undefined,
    topicId: String(formData.get("topicId") ?? ""),
    type: String(formData.get("type") ?? "mcq"),
    prompt: String(formData.get("prompt") ?? ""),
    promptUrdu: String(formData.get("promptUrdu") ?? ""),
    marks: formData.get("marks"),
    difficulty: String(formData.get("difficulty") ?? "moderate"),
    difficultyLocked: formData.get("difficultyLocked") === "on",
    priority: String(formData.get("priority") ?? "normal"),
    syllabus: String(formData.get("syllabus") ?? "full"),
    options: parseOptions(formData.get("optionsJson")),
    optionsUrdu: parseOptions(formData.get("optionsUrduJson")),
    correctOption: String(formData.get("correctOption") ?? ""),
    modelAnswer: String(formData.get("modelAnswer") ?? ""),
    modelAnswerUrdu: String(formData.get("modelAnswerUrdu") ?? ""),
    explanation: String(formData.get("explanation") ?? ""),
    explanationUrdu: String(formData.get("explanationUrdu") ?? ""),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the form fields." };
  }

  const data = parsed.data;

  if (!data.prompt && !data.promptUrdu) {
    return { error: "Enter the question in English, Urdu, or both." };
  }
  if (data.prompt && data.prompt.length < 5) {
    return { error: "English question text must be at least 5 characters." };
  }
  if (data.promptUrdu && data.promptUrdu.length < 5) {
    return { error: "Urdu question text must be at least 5 characters." };
  }

  let options: string | null = null;
  let optionsUrdu: string | null = null;
  let correctOption: string | null = null;

  if (data.type === "mcq") {
    const optionCount = Math.max(
      data.options?.length ?? 0,
      data.optionsUrdu?.length ?? 0,
    );
    if (optionCount < 2 || optionCount > 6) {
      return { error: "Add between 2 and 6 options for a quiz question." };
    }

    const englishOptions = Array.from(
      { length: optionCount },
      (_, index) => data.options?.[index]?.trim() ?? "",
    );
    const urduOptions = Array.from(
      { length: optionCount },
      (_, index) => data.optionsUrdu?.[index]?.trim() ?? "",
    );
    const blankIndex = englishOptions.findIndex(
      (option, index) => !option && !urduOptions[index],
    );
    if (blankIndex !== -1) {
      return {
        error: `Option ${String.fromCharCode(65 + blankIndex)} needs text in English or Urdu.`,
      };
    }

    const correctIndex = Number(data.correctOption);
    if (
      !Number.isInteger(correctIndex) ||
      correctIndex < 0 ||
      correctIndex >= optionCount
    ) {
      return { error: "Select the correct option." };
    }
    options = JSON.stringify(englishOptions);
    optionsUrdu = urduOptions.some(Boolean) ? JSON.stringify(urduOptions) : null;
    correctOption = String(correctIndex);
  }

  if (data.id) {
    const existing = await db.question.findUnique({ where: { id: data.id } });
    if (!existing) return { error: "Question not found." };

    const difficulty = normalizeDifficulty(data.difficulty);
    const oldDifficulty = normalizeDifficulty(existing.difficulty);
    const pValue = computePValue({
      attemptCount: existing.attemptCount,
      signalSum: existing.signalSum,
      currentDifficulty: difficulty,
    });

    await db.question.update({
      where: { id: data.id },
      data: {
        topicId: data.topicId,
        type: data.type,
        prompt: data.prompt,
        promptUrdu: data.promptUrdu || null,
        marks: data.marks,
        difficulty,
        difficultyLocked: data.difficultyLocked,
        difficultySource: "admin",
        priority: data.priority,
        syllabus: data.syllabus,
        options,
        optionsUrdu,
        correctOption,
        modelAnswer: data.modelAnswer || null,
        modelAnswerUrdu: data.modelAnswerUrdu || null,
        explanation: data.explanation || null,
        explanationUrdu: data.explanationUrdu || null,
        pValue: existing.attemptCount > 0 ? pValue : null,
      },
    });

    if (difficulty !== oldDifficulty) {
      await db.questionDifficultyHistory.create({
        data: {
          questionId: data.id,
          oldDifficulty,
          newDifficulty: difficulty,
          source: "admin",
          pValue: existing.attemptCount > 0 ? pValue : null,
          attemptCount: existing.attemptCount,
          changedById: admin.id,
        },
      });
    }

    revalidatePath("/admin/questions");
    revalidatePath(`/admin/questions/${data.id}/edit`);
    revalidatePath("/admin/tests");
    revalidatePath("/admin/tests/new");
    redirect("/admin/questions?success=Question+updated.");
  }

  const created = await db.question.create({
    data: {
      topicId: data.topicId,
      type: normalizeQuestionType(data.type),
      prompt: data.prompt,
      promptUrdu: data.promptUrdu || null,
      marks: data.marks,
      difficulty: data.difficulty,
      difficultyLocked: data.difficultyLocked,
      difficultySource: "admin",
      priority: data.priority,
      syllabus: data.syllabus,
      options,
      optionsUrdu,
      correctOption,
      modelAnswer: data.modelAnswer || null,
      modelAnswerUrdu: data.modelAnswerUrdu || null,
      explanation: data.explanation || null,
      explanationUrdu: data.explanationUrdu || null,
      createdById: admin.id,
    },
  });

  revalidatePath("/admin/questions");
  revalidatePath("/admin/tests");
  revalidatePath("/admin/tests/new");
  redirect(`/admin/questions?success=Question+created.&highlight=${created.id}`);
}

export async function verifyQuestion(formData: FormData): Promise<void> {
  const admin = await requireAdmin();

  const parsed = verifyQuestionSchema.safeParse({
    questionId: String(formData.get("questionId") ?? ""),
    verified: String(formData.get("verified") ?? "") === "true",
  });
  if (!parsed.success) {
    redirect("/admin/questions?error=Invalid+verification+request.");
  }

  const data = parsed.data;
  const question = await db.question.findUnique({
    where: { id: data.questionId },
    select: { id: true },
  });
  if (!question) {
    redirect("/admin/questions?error=Question+not+found.");
  }

  await db.question.update({
    where: { id: data.questionId },
    data: {
      verified: data.verified,
      verifiedBy: data.verified ? { connect: { id: admin.id } } : { disconnect: true },
      verifiedAt: data.verified ? new Date() : null,
    },
  });

  revalidatePath("/admin/questions");
  revalidatePath(`/admin/questions/${data.questionId}/edit`);
  revalidatePath("/teacher/review");
  revalidatePath(`/teacher/review/${data.questionId}`);
  revalidatePath(`/teacher/review/${data.questionId}/edit`);
}

export async function updateQuestionClassification(input: {
  questionId: string;
  difficulty: string;
  priority: string;
  syllabus: string;
}): Promise<{ error?: string; success?: boolean }> {
  const admin = await requireAdmin();

  const parsed = updateQuestionClassificationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Choose a valid difficulty, classification, and Full or ALP.",
    };
  }

  const data = parsed.data;
  const question = await db.question.findUnique({
    where: { id: data.questionId },
    select: {
      id: true,
      attemptCount: true,
      signalSum: true,
      difficulty: true,
    },
  });
  if (!question) {
    return { error: "Question not found." };
  }

  const difficulty = normalizeDifficulty(data.difficulty);
  const oldDifficulty = normalizeDifficulty(question.difficulty);
  const difficultyChanged = difficulty !== oldDifficulty;
  const pValue = difficultyChanged
    ? computePValue({
        attemptCount: question.attemptCount,
        signalSum: question.signalSum,
        currentDifficulty: difficulty,
      })
    : null;
  const savedPValue =
    difficultyChanged && question.attemptCount > 0 ? pValue : null;

  await db.question.update({
    where: { id: data.questionId },
    data: {
      difficulty,
      priority: data.priority,
      syllabus: data.syllabus,
      ...(difficultyChanged
        ? { difficultySource: "admin", pValue: savedPValue }
        : {}),
    },
  });

  if (difficultyChanged) {
    await db.questionDifficultyHistory.create({
      data: {
        questionId: data.questionId,
        oldDifficulty,
        newDifficulty: difficulty,
        source: "admin",
        pValue: savedPValue,
        attemptCount: question.attemptCount,
        changedById: admin.id,
      },
    });
  }

  revalidatePath("/admin/questions");
  revalidatePath(`/admin/questions/${data.questionId}/edit`);
  revalidatePath("/teacher/review");
  revalidatePath(`/teacher/review/${data.questionId}`);
  revalidatePath(`/teacher/review/${data.questionId}/edit`);
  revalidatePath("/admin/tests");
  revalidatePath("/admin/tests/new");
  return { success: true };
}

export async function deleteQuestion(questionId: string) {
  await requireAdmin();

  const counts = await db.question.findUnique({
    where: { id: questionId },
    select: {
      _count: { select: { testQuestions: true, answers: true } },
    },
  });

  if (!counts) redirect("/admin/questions?error=Question+not+found.");
  if (counts._count.testQuestions > 0 || counts._count.answers > 0) {
    redirect(
      "/admin/questions?error=This+question+is+used+in+a+test+or+attempt+and+cannot+be+deleted.",
    );
  }

  await db.question.delete({ where: { id: questionId } });
  revalidatePath("/admin/questions");
  revalidatePath("/admin/tests");
  revalidatePath("/admin/tests/new");
  redirect("/admin/questions?success=Question+deleted.");
}
