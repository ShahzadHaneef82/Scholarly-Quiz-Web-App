import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const confirm = process.argv.includes("--confirm");

async function main() {
  const realSubject = await db.subject.findFirst({
    where: {
      name: "Chemistry",
      class: { name: "Class 9", section: "A" },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, classId: true, createdAt: true },
  });

  if (!realSubject) {
    throw new Error(
      "Could not find the imported Class 9 — A Chemistry subject. Nothing was deleted.",
    );
  }

  const cutoff = realSubject.createdAt;
  const keepClassId = realSubject.classId;

  const demoStudents = await db.user.count({
    where: { role: "student", createdAt: { lt: cutoff } },
  });
  const demoTests = await db.test.count({
    where: { createdAt: { lt: cutoff } },
  });
  const demoQuestions = await db.question.count({
    where: { createdAt: { lt: cutoff } },
  });
  const demoTestsWithQuestions = await db.testQuestion.count({
    where: { test: { createdAt: { lt: cutoff } } },
  });
  const demoAttempts = await db.attempt.count({
    where: {
      OR: [
        { student: { createdAt: { lt: cutoff } } },
        { test: { createdAt: { lt: cutoff } } },
      ],
    },
  });
  const demoAnswers = await db.answer.count({
    where: {
      OR: [
        { attempt: { student: { createdAt: { lt: cutoff } } } },
        { attempt: { test: { createdAt: { lt: cutoff } } } },
      ],
    },
  });
  const demoSubjects = await db.subject.count({
    where: { createdAt: { lt: cutoff } },
  });
  const demoChapters = await db.chapter.count({
    where: { createdAt: { lt: cutoff } },
  });
  const demoTops = await db.topic.count({
    where: { createdAt: { lt: cutoff } },
  });
  const demoClasses = await db.schoolClass.count({
    where: { createdAt: { lt: cutoff }, id: { not: keepClassId } },
  });

  const realQuestions = await db.question.count({
    where: {
      topic: { chapter: { subjectId: realSubject.id } },
    },
  });

  console.log(
    JSON.stringify(
      {
        mode: confirm ? "DELETE" : "dry-run",
        cutoff: cutoff.toISOString(),
        keep: {
          classId: keepClassId,
          chemistrySubjectId: realSubject.id,
          chemistryQuestions: realQuestions,
        },
        remove: {
          demoStudents,
          demoClasses,
          demoSubjects,
          demoChapters,
          demoTops,
          demoQuestions,
          demoTests,
          demoTestsWithQuestions,
          demoAttempts,
          demoAnswers,
        },
      },
      null,
      2,
    ),
  );

  if (!confirm) {
    console.log("Dry run only. Re-run with --confirm to delete the demo data.");
    return;
  }

  await db.$transaction(async (tx) => {
    await tx.answer.deleteMany({
      where: {
        OR: [
          { attempt: { student: { createdAt: { lt: cutoff } } } },
          { attempt: { test: { createdAt: { lt: cutoff } } } },
        ],
      },
    });
    await tx.attempt.deleteMany({
      where: {
        OR: [
          { student: { createdAt: { lt: cutoff } } },
          { test: { createdAt: { lt: cutoff } } },
        ],
      },
    });
    await tx.testAssignment.deleteMany({
      where: {
        OR: [
          { student: { createdAt: { lt: cutoff } } },
          { test: { createdAt: { lt: cutoff } } },
        ],
      },
    });
    await tx.testQuestion.deleteMany({
      where: { test: { createdAt: { lt: cutoff } } },
    });
    await tx.test.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await tx.questionDifficultyHistory.deleteMany({
      where: { question: { createdAt: { lt: cutoff } } },
    });
    await tx.question.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await tx.topic.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await tx.chapter.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await tx.subject.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await tx.session.deleteMany({
      where: { user: { role: "student", createdAt: { lt: cutoff } } },
    });
    await tx.user.deleteMany({
      where: { role: "student", createdAt: { lt: cutoff } },
    });
    await tx.schoolClass.deleteMany({
      where: { createdAt: { lt: cutoff }, id: { not: keepClassId } },
    });
  });

  const remaining = {
    students: await db.user.count({ where: { role: "student" } }),
    classes: await db.schoolClass.count(),
    subjects: await db.subject.count(),
    chapters: await db.chapter.count(),
    topics: await db.topic.count(),
    questions: await db.question.count(),
    tests: await db.test.count(),
    attempts: await db.attempt.count(),
    chemistryQuestions: await db.question.count({
      where: { topic: { chapter: { subjectId: realSubject.id } } },
    }),
  };

  console.log("Cleanup complete.");
  console.log(JSON.stringify(remaining, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
