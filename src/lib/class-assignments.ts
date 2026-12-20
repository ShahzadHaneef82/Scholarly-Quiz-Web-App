import { db } from "@/lib/db";
import { isWholeClassAssignment } from "@/lib/test-assignment";

/**
 * Adds an enrolled student to every published whole-class test that opts in to
 * future students. Safe to call repeatedly; existing assignments are skipped.
 */
export async function assignStudentToOpenClassTests(
  studentId: string,
  classId: string | null,
) {
  if (!classId) return 0;

  const tests = await db.test.findMany({
    where: {
      classId,
      status: "published",
      assignmentMode: "class_all",
    },
    select: { id: true },
  });

  if (tests.length === 0) return 0;

  const result = await db.testAssignment.createMany({
    data: tests.map((test) => ({ testId: test.id, studentId })),
    skipDuplicates: true,
  });

  return result.count;
}

/**
 * Materialises assignments for the current active roster of a whole-class
 * test. Used when an admin wants to add students who joined after publication.
 */
export async function syncTestClassAssignments(testId: string) {
  const test = await db.test.findUnique({
    where: { id: testId },
    select: { classId: true, assignmentMode: true },
  });

  if (!test || !isWholeClassAssignment(test.assignmentMode)) return 0;

  const students = await db.user.findMany({
    where: { role: "student", active: true, classId: test.classId },
    select: { id: true },
  });

  if (students.length === 0) return 0;

  const result = await db.testAssignment.createMany({
    data: students.map((student) => ({ testId, studentId: student.id })),
    skipDuplicates: true,
  });

  return result.count;
}
