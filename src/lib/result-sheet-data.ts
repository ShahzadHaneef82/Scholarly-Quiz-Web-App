import { db } from "@/lib/db";
import {
  buildStudentResultSheet,
  type StudentResultSheet,
} from "@/lib/result-sheet";

export type ResultSheetFilterInput = {
  studentId: string;
  subjectId?: string | null;
  from?: string | null;
  to?: string | null;
};

export async function getStudentResultSheet({
  studentId,
  subjectId,
  from,
  to,
}: ResultSheetFilterInput) {
  const requestedSubjectId = subjectId?.trim() || null;

  const [student, requestedSubject] = await Promise.all([
    db.user.findFirst({
      where: { id: studentId, role: "student" },
      include: { class: true },
    }),
    requestedSubjectId
      ? db.subject.findUnique({
          where: { id: requestedSubjectId },
          select: { id: true, name: true, classId: true },
        })
      : Promise.resolve(null),
  ]);

  if (!student) return null;

  const subject =
    requestedSubject &&
    (!student.classId || requestedSubject.classId === student.classId)
      ? { id: requestedSubject.id, name: requestedSubject.name }
      : null;

  const attempts = await db.attempt.findMany({
    where: { studentId: student.id, status: "graded" },
    orderBy: { gradedAt: "desc" },
    select: {
      id: true,
      testId: true,
      startedAt: true,
      submittedAt: true,
      gradedAt: true,
      answers: {
        select: {
          questionId: true,
          marksAwarded: true,
          question: {
            select: {
              marks: true,
              topic: {
                select: {
                  chapter: {
                    select: {
                      subject: { select: { id: true, name: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      test: {
        select: {
          title: true,
          questions: {
            select: { questionId: true, marks: true },
          },
        },
      },
    },
  });

  const sheet: StudentResultSheet = buildStudentResultSheet(attempts, {
    subjectId: subject?.id ?? null,
    from,
    to,
  });

  return {
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      class: student.class
        ? { name: student.class.name, section: student.class.section }
        : null,
    },
    subject,
    sheet,
    generatedAt: new Date(),
  };
}

export type StudentResultSheetData = NonNullable<
  Awaited<ReturnType<typeof getStudentResultSheet>>
>;
