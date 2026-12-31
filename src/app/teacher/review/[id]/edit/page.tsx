import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { parseOptions } from "@/lib/format";
import TeacherEditQuestionForm from "./form";

type Search = {
  success?: string;
  error?: string;
};

export default async function TeacherEditQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  await requireTeacher();
  const { id } = await params;
  const query = await searchParams;

  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") {
    redirect("/login");
  }

  const question = await db.question.findUnique({
    where: { id },
    include: {
      topic: {
        include: {
          chapter: {
            include: {
              subject: { include: { class: true } },
              topics: { orderBy: { name: "asc" }, select: { id: true, name: true } },
            },
          },
        },
      },
      verifiedBy: { select: { name: true } },
    },
  });

  if (!question) notFound();

  const mySubjectLinks = await db.teacherSubject.findMany({
    where: { teacherId: user.id },
    select: { subjectId: true },
  });
  const mySubjectIds = new Set(mySubjectLinks.map((ts) => ts.subjectId));

  if (!mySubjectIds.has(question.topic.chapter.subjectId)) {
    redirect(
      `/teacher/review?error=You+are+not+assigned+to+review+${question.topic.chapter.subject.name}.`,
    );
  }

  const isVerified = Boolean(question.verified);
  const options = parseOptions(question.options);
  const optionsUrdu = parseOptions(question.optionsUrdu);

  const initial = {
    id: question.id,
    topicId: question.topicId,
    type: question.type,
    prompt: question.prompt,
    promptUrdu: question.promptUrdu ?? "",
    options,
    optionsUrdu,
    correctOption: question.correctOption ?? "0",
    modelAnswer: question.modelAnswer ?? "",
    modelAnswerUrdu: question.modelAnswerUrdu ?? "",
    explanation: question.explanation ?? "",
    explanationUrdu: question.explanationUrdu ?? "",
    marks: question.marks,
    difficulty: question.difficulty,
    difficultyLocked: question.difficultyLocked,
    priority: question.priority,
    syllabus: question.syllabus,
    verified: isVerified,
  };

  return (
    <TeacherEditQuestionForm
      initial={initial}
      topics={question.topic.chapter.topics}
      subjectPath={`${question.topic.chapter.subject.name} · ${question.topic.chapter.name} · ${question.topic.name}`}
      isVerified={isVerified}
      verifiedByName={question.verifiedBy?.name ?? null}
      query={query}
    />
  );
}
