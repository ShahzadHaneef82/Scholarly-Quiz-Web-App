import Link from "next/link";
import {
  teacherDeleteQuestion,
  teacherUpdateQuestionClassification,
  verifyQuestion,
} from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { QuestionReviewCard } from "@/components/question-review-card";
import { findDuplicateQuestionIds, parseVerifiedFilter } from "@/lib/question-review";
import { syllabusFilterValues } from "@/lib/question-syllabus";
import { TeacherReviewFilters } from "./filters";

type Search = {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  type?: string;
  difficulty?: string;
  priority?: string;
  syllabus?: string;
  verified?: string;
  q?: string;
  success?: string;
  error?: string;
};

export default async function TeacherReviewPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireTeacher();
  const params = await searchParams;

  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") {
    return null;
  }

  const mySubjectLinks = await db.teacherSubject.findMany({
    where: { teacherId: user.id },
    select: { subjectId: true },
  });
  const mySubjectIds = new Set(mySubjectLinks.map((ts) => ts.subjectId));

  const allSubjects = await db.subject.findMany({
    orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
    include: { class: true, chapters: { include: { topics: true } } },
  });

  const accessibleSubjects = allSubjects.filter((s) => mySubjectIds.has(s.id));

  const subjectFilter = params.subjectId ? params.subjectId : undefined;
  const chapterFilter = params.chapterId ? params.chapterId : undefined;
  const topicFilter = params.topicId ? params.topicId : undefined;

  const subjectIdsForQuery = subjectFilter ? [subjectFilter] : [...mySubjectIds];
  const syllabusValues = syllabusFilterValues(params.syllabus);
  const verifiedFilter = parseVerifiedFilter(params.verified);
  const verifiedValue =
    verifiedFilter === true
      ? "verified"
      : verifiedFilter === false
        ? "unverified"
        : undefined;

  const questions = await db.question.findMany({
    where: {
      topic: {
        chapter: {
          subjectId: { in: subjectIdsForQuery },
          ...(chapterFilter ? { id: chapterFilter } : {}),
        },
        ...(topicFilter ? { id: topicFilter } : {}),
      },
      ...(params.type ? { type: params.type } : {}),
      ...(params.difficulty ? { difficulty: params.difficulty } : {}),
      ...(params.priority ? { priority: params.priority } : {}),
      ...(syllabusValues ? { syllabus: { in: syllabusValues } } : {}),
      ...(verifiedFilter !== undefined ? { verified: verifiedFilter } : {}),
      ...(params.q
        ? {
            OR: [
              { prompt: { contains: params.q } },
              { promptUrdu: { contains: params.q } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      topic: { include: { chapter: { include: { subject: { include: { class: true } } } } } },
      verifiedBy: { select: { name: true } },
    },
  });

  const duplicateIds = findDuplicateQuestionIds(questions);

  return (
    <>
      <PageHeader
        eyebrow="Question review"
        title="Review questions"
        description="Review, verify, and edit questions for your assigned subjects. Duplicate questions within the same topic are flagged."
        action={
          user.canPrint ? (
            <Link href="/teacher/print" className="btn-primary">
              Print test
            </Link>
          ) : undefined
        }
      />

      {params.success ? (
        <div className="mb-5">
          <div className="rounded bg-green-50 border border-green-100 px-4 py-3 text-sm text-green-800">
            {params.success}
          </div>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-5">
          <div className="rounded bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-800">
            {params.error}
          </div>
        </div>
      ) : null}

      <TeacherReviewFilters
        key={[
          params.subjectId,
          params.chapterId,
          params.topicId,
          params.type,
          params.difficulty,
          params.priority,
          params.syllabus,
          verifiedValue,
        ].join("|")}
        subjects={accessibleSubjects}
        subjectId={params.subjectId ?? undefined}
        chapterId={params.chapterId ?? undefined}
        topicId={params.topicId ?? undefined}
        type={params.type ?? undefined}
        difficulty={params.difficulty ?? undefined}
        priority={params.priority ?? undefined}
        syllabus={params.syllabus ?? undefined}
        verified={verifiedValue}
      />

      <div className="mb-5 card p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">
          Your assigned subjects
        </h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {accessibleSubjects.map((subject) => {
            const classLabel = subject.class.section
              ? `${subject.class.name} — ${subject.class.section}`
              : subject.class.name;
            const questionCount = questions.filter(
              (q) => q.topic.chapter.subjectId === subject.id,
            ).length;
            return (
              <a
                key={subject.id}
                href={`/teacher/review?subjectId=${subject.id}`}
                className={`flex items-center justify-between gap-3 p-3 rounded border text-left ${
                  params.subjectId === subject.id
                    ? "bg-indigo-50 border-indigo-200"
                    : "bg-white border-slate-200 hover:border-indigo-200"
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">{subject.name}</p>
                  <p className="text-xs text-slate-500">{classLabel}</p>
                </div>
                <span className="text-xs font-semibold bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">
                  {questionCount} questions
                </span>
              </a>
            );
          })}
          {accessibleSubjects.length === 0 && (
            <p className="text-xs text-slate-400 italic col-span-full">
              No subjects assigned to you yet. Ask an administrator to assign subjects.
            </p>
          )}
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {questions.length} question{questions.length === 1 ? "" : "s"}
          {params.subjectId ? " in this subject" : " across your subjects"}
        </p>
      </div>

      {questions.length === 0 ? (
        <div className="card">
          <div className="p-10 text-center text-sm text-slate-500">
            No questions to review.
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((question) => (
            <QuestionReviewCard
              key={question.id}
              question={question}
              isDuplicate={duplicateIds.has(question.id)}
              classificationAction={teacherUpdateQuestionClassification}
              verifyAction={verifyQuestion}
              deleteAction={teacherDeleteQuestion.bind(null, question.id)}
              editHref={`/teacher/review/${question.id}/edit`}
            />
          ))}
        </div>
      )}
    </>
  );
}
