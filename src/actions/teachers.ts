"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword, requireAdmin, requireTeacher } from "@/lib/auth";
import { db } from "@/lib/db";
import { QUESTION_PRIORITY_VALUES } from "@/lib/question-priority";
import { QUESTION_SYLLABUS_VALUES } from "@/lib/question-syllabus";

const createTeacherSchema = z.object({
  name: z.string().trim().min(2, "Enter the teacher's full name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  canPrint: z.boolean(),
});

const updateTeacherSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2, "Enter the teacher's full name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().optional(),
  active: z.boolean(),
  canPrint: z.boolean(),
});

const assignSubjectsSchema = z.object({
  teacherId: z.string().min(1),
  subjectIds: z.array(z.string().min(1)),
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

const updateQuestionSchema = z.object({
  id: z.string().min(1),
  topicId: z.string().min(1, "Choose a topic."),
  type: z.enum(["mcq", "short", "long"]),
  prompt: z.string().trim(),
  promptUrdu: z.string().trim(),
  marks: z.coerce.number().positive("Marks must be greater than zero.").max(100, "Marks cannot exceed 100."),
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

function withMessage(path: string, key: "error" | "success", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(key, message);
  return `${base}?${params.toString()}`;
}

export async function createTeacher(formData: FormData) {
  await requireAdmin();

  const parsed = createTeacherSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    canPrint: formData.get("canPrint") === "on",
  });

  if (!parsed.success) {
    redirect(
      withMessage(
        "/admin/teachers",
        "error",
        parsed.error.issues[0]?.message ?? "Check the form.",
      ),
    );
  }

  const data = parsed.data;
  const existing = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });
  if (existing) {
    redirect(
      withMessage(
        "/admin/teachers",
        "error",
        "That email address is already in use.",
      ),
    );
  }

  const user = await db.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash: await hashPassword(data.password),
      role: "teacher",
      active: true,
      canPrint: data.canPrint,
    },
  });

  const subjectIds = formData.getAll("subjectIds").map(String);
  if (subjectIds.length > 0) {
    await db.teacherSubject.createMany({
      data: subjectIds.map((subjectId) => ({
        teacherId: user.id,
        subjectId,
      })),
      skipDuplicates: true,
    });
  }

  revalidatePath("/admin/teachers");
  redirect(
    withMessage("/admin/teachers", "success", "Teacher account created."),
  );
}

export async function updateTeacher(formData: FormData) {
  await requireAdmin();

  const parsed = updateTeacherSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    active: formData.get("active") === "on",
    canPrint: formData.get("canPrint") === "on",
  });

  if (!parsed.success) {
    const id = String(formData.get("id") ?? "");
    redirect(
      withMessage(
        `/admin/teachers/${id}/edit`,
        "error",
        parsed.error.issues[0]?.message ?? "Check the form.",
      ),
    );
  }

  const data = parsed.data;
  const teacher = await db.user.findUnique({ where: { id: data.id } });
  if (!teacher || teacher.role !== "teacher") {
    redirect(withMessage("/admin/teachers", "error", "Teacher not found."));
  }

  const duplicate = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });
  if (duplicate && duplicate.id !== data.id) {
    redirect(
      withMessage(
        `/admin/teachers/${data.id}/edit`,
        "error",
        "That email address is already in use.",
      ),
    );
  }

  await db.user.update({
    where: { id: data.id },
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      active: data.active,
      canPrint: data.canPrint,
      ...(data.password && data.password.length > 0
        ? { passwordHash: await hashPassword(data.password) }
        : {}),
    },
  });

  revalidatePath("/admin/teachers");
  revalidatePath(`/admin/teachers/${data.id}`);
  revalidatePath(`/admin/teachers/${data.id}/edit`);
  redirect(withMessage("/admin/teachers", "success", "Teacher updated."));
}

export async function deleteTeacher(teacherId: string) {
  await requireAdmin();

  const teacher = await db.user.findUnique({
    where: { id: teacherId },
    select: { role: true },
  });

  if (!teacher || teacher.role !== "teacher") {
    redirect("/admin/teachers?error=Teacher+not+found.");
  }

  await db.user.delete({ where: { id: teacherId } });
  revalidatePath("/admin/teachers");
  redirect("/admin/teachers?success=Teacher+deleted.");
}

export async function assignTeacherSubjects(formData: FormData) {
  await requireAdmin();

  const parsed = assignSubjectsSchema.safeParse({
    teacherId: String(formData.get("teacherId") ?? ""),
    subjectIds: formData.getAll("subjectIds").map(String),
  });

  if (!parsed.success) {
    redirect(
      withMessage(
        "/admin/teachers",
        "error",
        parsed.error.issues[0]?.message ?? "Check the form.",
      ),
    );
  }

  const data = parsed.data;
  const teacher = await db.user.findUnique({
    where: { id: data.teacherId },
    select: { role: true },
  });
  if (!teacher || teacher.role !== "teacher") {
    redirect(withMessage("/admin/teachers", "error", "Teacher not found."));
  }

  await db.teacherSubject.deleteMany({
    where: { teacherId: data.teacherId },
  });

  if (data.subjectIds.length > 0) {
    await db.teacherSubject.createMany({
      data: data.subjectIds.map((subjectId) => ({
        teacherId: data.teacherId,
        subjectId,
      })),
      skipDuplicates: true,
    });
  }

  revalidatePath("/admin/teachers");
  revalidatePath(`/admin/teachers/${data.teacherId}`);
  redirect(
    withMessage(
      "/admin/teachers",
      "success",
      "Teacher subjects updated.",
    ),
  );
}

export async function removeTeacherSubject(formData: FormData) {
  await requireAdmin();

  const teacherId = String(formData.get("teacherId") ?? "");
  const subjectId = String(formData.get("subjectId") ?? "");

  if (!teacherId || !subjectId) {
    redirect("/admin/teachers?error=Invalid subject removal request.");
  }

  const teacher = await db.user.findUnique({
    where: { id: teacherId },
    select: { role: true },
  });
  if (!teacher || teacher.role !== "teacher") {
    redirect("/admin/teachers?error=Teacher not found.");
  }

  await db.teacherSubject.deleteMany({
    where: { teacherId, subjectId },
  });

  revalidatePath("/admin/teachers");
  revalidatePath(`/admin/teachers/${teacherId}`);
  redirect(
    withMessage(
      `/admin/teachers/${teacherId}/edit`,
      "success",
      "Subject removed.",
    ),
  );
}

function parseOptions(value: FormDataEntryValue | null): string[] {
  if (typeof value !== "string" || !value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export async function verifyQuestion(formData: FormData): Promise<void> {
  await requireTeacher();

  const parsed = verifyQuestionSchema.safeParse({
    questionId: String(formData.get("questionId") ?? ""),
    verified: String(formData.get("verified") ?? "") === "true",
  });

  if (!parsed.success) {
    redirect("/teacher/review?error=Invalid+verification+request.");
  }

  const data = parsed.data;
  const teacher = await getCurrentUserForTeacher();
  if (!teacher) {
    redirect("/teacher/review?error=Teacher+not+found.");
  }

  const question = await db.question.findUnique({
    where: { id: data.questionId },
    include: { topic: { include: { chapter: { include: { subject: true } } } } },
  });
  if (!question) {
    redirect("/teacher/review?error=Question+not+found.");
  }

  const hasAccess = await teacherCanAccessSubject(teacher.id, question.topic.chapter.subjectId);
  if (!hasAccess) {
    redirect("/teacher/review?error=You+are+not+assigned+to+review+this+subject.");
  }

  await db.question.update({
    where: { id: data.questionId },
    data: {
      verified: data.verified,
      verifiedBy: data.verified ? { connect: { id: teacher.id } } : { disconnect: true },
      verifiedAt: data.verified ? new Date() : null,
    },
  });

  revalidatePath("/teacher/review");
  revalidatePath(`/teacher/review/${data.questionId}`);
}

export async function teacherUpdateQuestion(
  _previous: { error?: string },
  formData: FormData,
): Promise<{ error?: string }> {
  await requireTeacher();

  const parsed = updateQuestionSchema.safeParse({
    id: String(formData.get("id") ?? ""),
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
  const teacher = await getCurrentUserForTeacher();
  if (!teacher) {
    return { error: "Teacher not found." };
  }

  const question = await db.question.findUnique({
    where: { id: data.id },
    include: { topic: { include: { chapter: true } } },
  });
  if (!question) {
    return { error: "Question not found." };
  }

  const hasAccess = await teacherCanAccessSubject(teacher.id, question.topic.chapter.subjectId);
  if (!hasAccess) {
    return { error: "You are not assigned to review this subject." };
  }

  const selectedTopic = await db.topic.findFirst({
    where: { id: data.topicId, chapterId: question.topic.chapterId },
    select: { id: true },
  });
  if (!selectedTopic) {
    return { error: "Choose a topic from the current subject and chapter." };
  }

  if (!data.prompt && !data.promptUrdu) {
    return { error: "Enter the question in English, Urdu, or both." };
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

  await db.question.update({
    where: { id: data.id },
    data: {
      topicId: data.topicId,
      type: data.type,
      prompt: data.prompt,
      promptUrdu: data.promptUrdu || null,
      marks: data.marks,
      difficulty: data.difficulty,
      difficultyLocked: data.difficultyLocked,
      priority: data.priority,
      syllabus: data.syllabus,
      options,
      optionsUrdu,
      correctOption,
      modelAnswer: data.modelAnswer || null,
      modelAnswerUrdu: data.modelAnswerUrdu || null,
      explanation: data.explanation || null,
      explanationUrdu: data.explanationUrdu || null,
    },
  });

  revalidatePath("/teacher/review");
  revalidatePath(`/teacher/review/${data.id}`);
  revalidatePath(`/teacher/review/${data.id}/edit`);
  revalidatePath("/admin/questions");
  revalidatePath(`/admin/questions/${data.id}/edit`);
  redirect(
    withMessage(`/teacher/review/${data.id}/edit`, "success", "Question saved."),
  );
}

export async function teacherUpdateQuestionClassification(input: {
  questionId: string;
  difficulty: string;
  priority: string;
  syllabus: string;
}): Promise<{ error?: string; success?: boolean }> {
  await requireTeacher();

  const parsed = updateQuestionClassificationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: "Choose a valid difficulty, classification, and Full or ALP.",
    };
  }

  const data = parsed.data;
  const teacher = await getCurrentUserForTeacher();
  if (!teacher) {
    return { error: "Teacher not found." };
  }

  const question = await db.question.findUnique({
    where: { id: data.questionId },
    select: {
      id: true,
      topic: { select: { chapter: { select: { subjectId: true } } } },
    },
  });
  if (!question) {
    return { error: "Question not found." };
  }

  const hasAccess = await teacherCanAccessSubject(
    teacher.id,
    question.topic.chapter.subjectId,
  );
  if (!hasAccess) {
    return { error: "You are not assigned to review this subject." };
  }

  await db.question.update({
    where: { id: data.questionId },
    data: {
      difficulty: data.difficulty,
      priority: data.priority,
      syllabus: data.syllabus,
    },
  });

  revalidatePath("/teacher/review");
  revalidatePath(`/teacher/review/${data.questionId}`);
  revalidatePath(`/teacher/review/${data.questionId}/edit`);
  return { success: true };
}

export async function teacherDeleteQuestion(questionId: string) {
  await requireTeacher();

  const teacher = await getCurrentUserForTeacher();
  if (!teacher) {
    redirect("/teacher/review?error=Teacher+not+found.");
  }

  const question = await db.question.findUnique({
    where: { id: questionId },
    select: {
      id: true,
      topic: {
        select: {
          id: true,
          chapter: {
            select: {
              id: true,
              subjectId: true,
            },
          },
        },
      },
      _count: { select: { testQuestions: true, answers: true } },
    },
  });

  if (!question) {
    redirect("/teacher/review?error=Question+not+found.");
  }

  const hasAccess = await teacherCanAccessSubject(teacher.id, question.topic.chapter.subjectId);
  if (!hasAccess) {
    redirect("/teacher/review?error=You+are+not+assigned+to+review+this+subject.");
  }

  if (question._count.testQuestions > 0 || question._count.answers > 0) {
    redirect(
      "/teacher/review?error=This+question+is+used+in+a+test+or+attempt+and+cannot+be+deleted.",
    );
  }

  await db.question.delete({ where: { id: questionId } });
  revalidatePath("/teacher/review");
  redirect("/teacher/review?success=Question+deleted.");
}

export async function getDuplicateQuestions(topicId: string) {
  await requireTeacher();

  const questions = await db.question.findMany({
    where: { topicId },
    select: {
      id: true,
      prompt: true,
      promptUrdu: true,
      type: true,
      marks: true,
      createdAt: true,
    },
    orderBy: { prompt: "asc" },
  });

  const groups = new Map<string, typeof questions>();
  for (const q of questions) {
    const key = (q.prompt || q.promptUrdu || "").trim().toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.push(q);
    } else {
      groups.set(key, [q]);
    }
  }

  return [...groups.values()].filter((group) => group.length > 1);
}

async function getCurrentUserForTeacher() {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") return null;
  return user;
}

async function teacherCanAccessSubject(teacherId: string, subjectId: string) {
  const link = await db.teacherSubject.findUnique({
    where: {
      teacherId_subjectId: { teacherId, subjectId },
    },
  });
  return Boolean(link);
}
