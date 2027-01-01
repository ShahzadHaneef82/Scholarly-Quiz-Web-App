"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { syncTestClassAssignments } from "@/lib/class-assignments";
import { db } from "@/lib/db";
import {
  ASSIGNMENT_MODES,
  includesNewStudents,
  isAttemptSubmitted,
  isWholeClassAssignment,
} from "@/lib/test-assignment";

export type TestFormState = { error?: string };

const questionInput = z.object({
  questionId: z.string().min(1),
  marks: z.number().positive().max(100).optional(),
});

const payloadSchema = z.object({
  title: z.string().trim().min(3, "Test title must be at least 3 characters.").max(160),
  instructions: z.string().trim().max(5000).optional().default(""),
  instructionsUrdu: z.string().trim().max(5000).optional().default(""),
  classId: z.string().min(1, "Choose a class."),
  scopeTopicIds: z
    .array(z.string().min(1))
    .min(1, "Choose at least one chapter or topic.")
    .max(300),
  durationMinutes: z.coerce
    .number()
    .int("Duration must be a whole number.")
    .min(1, "Duration must be at least 1 minute.")
    .max(600, "Duration cannot exceed 600 minutes."),
  shuffleQuestions: z.boolean(),
  showAnswers: z.boolean(),
  mode: z.enum(["auto", "manual"]),
  assignmentMode: z.enum(ASSIGNMENT_MODES),
  studentIds: z.array(z.string()),
  questions: z.array(questionInput).min(1, "Add at least one question."),
  availableFrom: z.string().nullable().optional(),
  availableUntil: z.string().nullable().optional(),
});

function parseDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function createTest(
  _previous: TestFormState,
  formData: FormData,
): Promise<TestFormState> {
  const admin = await requireAdmin();

  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? "{}"));
  } catch {
    return { error: "The test form could not be read. Please try again." };
  }

  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Check the test details." };
  }

  const data = parsed.data;
  const publish = String(formData.get("intent") ?? "draft") === "publish";

  const schoolClass = await db.schoolClass.findUnique({
    where: { id: data.classId },
  });
  if (!schoolClass) return { error: "Class not found." };

  const uniqueScopeIds = Array.from(new Set(data.scopeTopicIds));
  const scopeTopics = await db.topic.findMany({
    where: { id: { in: uniqueScopeIds } },
    include: { chapter: { include: { subject: true } } },
  });

  if (scopeTopics.length !== uniqueScopeIds.length) {
    return { error: "One or more selected chapters or topics no longer exist." };
  }
  if (scopeTopics.some((topic) => topic.chapter.subject.classId !== data.classId)) {
    return { error: "The selected chapters and topics do not belong to this class." };
  }

  const scopeSet = new Set(uniqueScopeIds);

  const uniqueIds = Array.from(
    new Set(data.questions.map((item) => item.questionId)),
  );
  if (uniqueIds.length !== data.questions.length) {
    return { error: "The same question cannot be added twice." };
  }

  const questions = await db.question.findMany({
    where: { id: { in: uniqueIds } },
    include: { topic: { include: { chapter: { include: { subject: true } } } } },
  });

  if (questions.length !== uniqueIds.length) {
    return { error: "One or more selected questions no longer exist." };
  }

  const questionById = new Map(questions.map((question) => [question.id, question]));
  const selectedQuestions = data.questions.map((item) => {
    const question = questionById.get(item.questionId);
    if (!question) throw new Error("Missing question");
    return { input: item, question };
  });

  for (const { question } of selectedQuestions) {
    if (question.topic.chapter.subject.classId !== data.classId) {
      return { error: "A selected question is outside the chosen class." };
    }
    if (!scopeSet.has(question.topicId)) {
      return { error: "A selected question is outside the chosen chapters and topics." };
    }
  }

  const availableFrom = parseDate(data.availableFrom);
  const availableUntil = parseDate(data.availableUntil);
  if (availableFrom && availableUntil && availableUntil <= availableFrom) {
    return { error: "The closing time must be after the opening time." };
  }

  const assignmentMode = data.assignmentMode;
  let studentIds: string[] = [];

  if (isWholeClassAssignment(assignmentMode)) {
    const students = await db.user.findMany({
      where: { role: "student", active: true, classId: data.classId },
      select: { id: true },
    });
    studentIds = students.map((student) => student.id);
  } else {
    const uniqueStudentIds = Array.from(new Set(data.studentIds));
    const students = await db.user.findMany({
      where: {
        id: { in: uniqueStudentIds },
        role: "student",
        active: true,
        classId: data.classId,
      },
      select: { id: true },
    });
    if (students.length !== uniqueStudentIds.length) {
      return { error: "One or more selected students are not in this class." };
    }
    studentIds = uniqueStudentIds;
  }

  if (publish && studentIds.length === 0 && !includesNewStudents(assignmentMode)) {
    return {
      error:
        "Assign this test to at least one student before publishing. Add students to the class first, or select students manually.",
    };
  }

  const totalMarks = selectedQuestions.reduce(
    (sum, item) => sum + (item.input.marks ?? item.question.marks),
    0,
  );

  const test = await db.test.create({
    data: {
      title: data.title,
      instructions: data.instructions || null,
      instructionsUrdu: data.instructionsUrdu || null,
      classId: data.classId,
      mode: data.mode,
      assignmentMode,
      durationMinutes: data.durationMinutes,
      shuffleQuestions: data.shuffleQuestions,
      showAnswers: data.showAnswers,
      totalMarks,
      status: publish ? "published" : "draft",
      publishedAt: publish ? new Date() : null,
      availableFrom,
      availableUntil,
      createdById: admin.id,
      scopeTopics: {
        create: uniqueScopeIds.map((topicId) => ({ topicId })),
      },
      questions: {
        create: selectedQuestions.map((item, index) => ({
          questionId: item.question.id,
          position: index,
          marks: item.input.marks ?? null,
        })),
      },
      assignments: {
        create: studentIds.map((studentId) => ({ studentId })),
      },
    },
  });

  revalidatePath("/admin/tests");
  revalidatePath("/student");
  redirect(`/admin/tests/${test.id}?success=Test+${publish ? "published" : "saved+as+draft"}.`);
}

export async function publishTest(testId: string, formData: FormData) {
  await requireAdmin();

  const test = await db.test.findUnique({
    where: { id: testId },
    include: {
      _count: { select: { questions: true, assignments: true } },
    },
  });

  if (!test) redirect("/admin/tests?error=Test+not+found.");
  if (test.status === "published") {
    redirect(`/admin/tests/${testId}?success=Test+is+already+published.`);
  }
  if (test._count.questions === 0) {
    redirect(`/admin/tests/${testId}?error=Add+questions+before+publishing.`);
  }

  const includeNewStudents = formData.get("includeNewStudents") === "on";
  const assignmentMode = isWholeClassAssignment(test.assignmentMode)
    ? includeNewStudents
      ? "class_all"
      : "class"
    : test.assignmentMode;

  if (isWholeClassAssignment(assignmentMode)) {
    await syncTestClassAssignments(testId);
  }

  const assignmentCount = await db.testAssignment.count({ where: { testId } });
  if (assignmentCount === 0 && !includesNewStudents(assignmentMode)) {
    redirect(
      `/admin/tests/${testId}?error=This+test+has+no+assigned+students.+Add+students+to+the+class+or+assign+individual+students.`,
    );
  }

  await db.test.update({
    where: { id: testId },
    data: {
      status: "published",
      publishedAt: new Date(),
      assignmentMode,
    },
  });

  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");
  redirect(`/admin/tests/${testId}?success=Test+published.`);
}

export async function addNewClassStudents(testId: string) {
  await requireAdmin();

  const added = await syncTestClassAssignments(testId);

  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");

  const message =
    added > 0
      ? `${added} new student${added === 1 ? "" : "s"} added to this test.`
      : "All current class students are already assigned.";
  redirect(`/admin/tests/${testId}?success=${encodeURIComponent(message)}`);
}

export async function addStudentsToTest(testId: string, formData: FormData) {
  await requireAdmin();

  const test = await db.test.findUnique({
    where: { id: testId },
    select: { classId: true, status: true },
  });

  if (!test) redirect("/admin/tests?error=Test+not+found.");
  if (test.status !== "published") {
    redirect(
      `/admin/tests/${testId}?error=Students+can+only+be+added+to+a+published+test.`,
    );
  }

  const studentIds = Array.from(
    new Set(
      formData
        .getAll("studentIds")
        .map((value) => String(value))
        .filter(Boolean),
    ),
  );

  if (studentIds.length === 0) {
    redirect(`/admin/tests/${testId}?error=Select+at+least+one+student.`);
  }

  const students = await db.user.findMany({
    where: {
      id: { in: studentIds },
      role: "student",
      active: true,
      classId: test.classId,
    },
    select: { id: true },
  });

  if (students.length !== studentIds.length) {
    redirect(
      `/admin/tests/${testId}?error=One+or+more+selected+students+are+not+in+this+class.`,
    );
  }

  const result = await db.testAssignment.createMany({
    data: studentIds.map((studentId) => ({ testId, studentId })),
    skipDuplicates: true,
  });

  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");

  const message =
    result.count > 0
      ? `${result.count} student${result.count === 1 ? "" : "s"} added to this test.`
      : "Those students are already assigned to this test.";
  redirect(`/admin/tests/${testId}?success=${encodeURIComponent(message)}`);
}

export async function removeStudentFromTest(testId: string, formData: FormData) {
  await requireAdmin();

  const test = await db.test.findUnique({
    where: { id: testId },
    select: { assignmentMode: true },
  });
  if (!test) redirect("/admin/tests?error=Test+not+found.");

  const studentId = String(formData.get("studentId") ?? "").trim();
  if (!studentId) {
    redirect(
      `/admin/tests/${testId}?error=${encodeURIComponent("Choose a student to remove.")}`,
    );
  }

  const outcome = await db.$transaction(async (tx) => {
    const attempt = await tx.attempt.findUnique({
      where: { testId_studentId: { testId, studentId } },
      select: { id: true, status: true, submittedAt: true },
    });

    if (isAttemptSubmitted(attempt)) {
      return { removed: false as const };
    }

    if (attempt) {
      const deleted = await tx.attempt.deleteMany({
        where: { id: attempt.id, status: "in_progress", submittedAt: null },
      });
      if (deleted.count === 0) {
        return { removed: false as const };
      }
    }

    await tx.testAssignment.deleteMany({ where: { testId, studentId } });

    const switchedToSelected = isWholeClassAssignment(test.assignmentMode);
    if (switchedToSelected) {
      await tx.test.update({
        where: { id: testId },
        data: { assignmentMode: "students" },
      });
    }

    return {
      removed: true as const,
      clearedAttempt: Boolean(attempt),
      switchedToSelected,
    };
  });

  if (!outcome.removed) {
    redirect(
      `/admin/tests/${testId}?error=${encodeURIComponent(
        "This student has already submitted the test and cannot be removed.",
      )}`,
    );
  }

  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");

  const message = outcome.switchedToSelected
    ? "Student removed from this test. It now uses selected students."
    : outcome.clearedAttempt
      ? "Student removed from this test. Their unsubmitted attempt was cleared."
      : "Student removed from this test.";
  redirect(`/admin/tests/${testId}?success=${encodeURIComponent(message)}`);
}

export async function setNewStudentsOption(
  testId: string,
  includeNewStudents: boolean,
) {
  await requireAdmin();

  const test = await db.test.findUnique({
    where: { id: testId },
    select: { assignmentMode: true },
  });

  if (!test) redirect("/admin/tests?error=Test+not+found.");
  if (!isWholeClassAssignment(test.assignmentMode)) {
    redirect(
      `/admin/tests/${testId}?error=Only+whole-class+tests+can+include+new+students.`,
    );
  }

  if (includeNewStudents) {
    await syncTestClassAssignments(testId);
  }

  await db.test.update({
    where: { id: testId },
    data: { assignmentMode: includeNewStudents ? "class_all" : "class" },
  });

  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");
  redirect(
    `/admin/tests/${testId}?success=${encodeURIComponent(
      includeNewStudents
        ? "This test will now include students who join the class later."
        : "New students will no longer be added to this test automatically.",
    )}`,
  );
}

export async function closeTest(formData: FormData) {
  await requireAdmin();

  const testId = String(formData.get("testId") ?? "");
  const confirmation = String(formData.get("confirmation") ?? "")
    .trim()
    .toLowerCase();

  if (!testId) redirect("/admin/tests?error=Test+not+found.");
  if (confirmation !== "close") {
    redirect(
      `/admin/tests/${testId}?error=${encodeURIComponent(
        'Type "close" to confirm closing this test.',
      )}`,
    );
  }

  const test = await db.test.findUnique({
    where: { id: testId },
    select: { status: true },
  });
  if (!test) redirect("/admin/tests?error=Test+not+found.");
  if (test.status !== "published") {
    redirect(
      `/admin/tests/${testId}?error=${encodeURIComponent(
        "Only published tests can be closed.",
      )}`,
    );
  }

  await db.test.update({ where: { id: testId }, data: { status: "closed" } });
  revalidatePath("/admin/tests");
  revalidatePath(`/admin/tests/${testId}`);
  revalidatePath("/student");
  redirect(`/admin/tests/${testId}?success=Test+closed.`);
}

export async function deleteTest(testId: string) {
  await requireAdmin();

  const test = await db.test.findUnique({
    where: { id: testId },
    select: {
      status: true,
      _count: { select: { attempts: true } },
    },
  });

  if (!test) redirect("/admin/tests?error=Test+not+found.");
  if (test.status !== "draft") {
    redirect("/admin/tests?error=Only+draft+tests+can+be+deleted.");
  }
  if (test._count.attempts > 0) {
    redirect("/admin/tests?error=This+test+has+attempts+and+cannot+be+deleted.");
  }

  await db.test.delete({ where: { id: testId } });
  revalidatePath("/admin/tests");
  redirect("/admin/tests?success=Test+deleted.");
}
