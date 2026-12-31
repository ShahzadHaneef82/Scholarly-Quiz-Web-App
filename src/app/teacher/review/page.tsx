import Link from "next/link";
import { teacherDeleteQuestion } from "@/actions/teachers";
import { verifyQuestion } from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { PageHeader, TypeBadge } from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";
import { MathText } from "@/components/math-text";
import { parseOptions } from "@/lib/format";
import { ReviewClassificationForm } from "./classification-form";
import { TeacherReviewFilters } from "./filters";

type Search = {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  type?: string;
  difficulty?: string;
  priority?: string;
  syllabus?: string;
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
      ...(params.syllabus ? { syllabus: params.syllabus } : {}),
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

  const groups = new Map<string, typeof questions>();
  for (const q of questions) {
    const key = `${q.topicId}|${(q.prompt || q.promptUrdu || "").trim().toLowerCase()}`;
    const existing = groups.get(key);
    if (existing) existing.push(q);
    else groups.set(key, [q]);
  }
  const duplicateIds = new Set<string>();
  for (const group of groups.values()) {
    if (group.length > 1) {
      for (const q of group) duplicateIds.add(q.id);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="Question review"
        title="Review questions"
        description="Review, verify, and edit questions for your assigned subjects. Duplicate questions within the same topic are flagged."
        action={
          <Link href="/teacher/print" className="btn-primary">
            Print test
          </Link>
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
        subjects={accessibleSubjects}
        subjectId={params.subjectId ?? undefined}
        chapterId={params.chapterId ?? undefined}
        topicId={params.topicId ?? undefined}
        type={params.type ?? undefined}
        difficulty={params.difficulty ?? undefined}
        priority={params.priority ?? undefined}
        syllabus={params.syllabus ?? undefined}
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
          {questions.map((question) => {
            const isDuplicate = duplicateIds.has(question.id);
            const isVerified = Boolean(question.verified);
            const englishOptions =
              question.type === "mcq" ? parseOptions(question.options) : [];
            const urduOptions =
              question.type === "mcq" ? parseOptions(question.optionsUrdu) : [];
            const hasEnglishOptions = englishOptions.some(
              (option) => option.trim().length > 0,
            );
            const hasUrduOptions = urduOptions.some(
              (option) => option.trim().length > 0,
            );
            const hasEnglishAnswer = Boolean(
              question.modelAnswer?.trim() || question.explanation?.trim(),
            );
            const hasUrduAnswer = Boolean(
              question.modelAnswerUrdu?.trim() || question.explanationUrdu?.trim(),
            );
            return (
              <div key={question.id} className="card p-4 border border-slate-200">
                <div className="mb-3">
                  <p className="font-medium text-slate-900 leading-relaxed">
                    <BilingualText
                      clamp
                      text={question.prompt}
                      urdu={question.promptUrdu}
                    />
                  </p>
                  <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                    {question.topic.chapter.subject.class.name} ·
                    {question.topic.chapter.subject.name} ·
                    {question.topic.chapter.name} ·
                    {question.topic.name}
                  </p>
                </div>

                <div className="mb-3 space-y-3 rounded border border-slate-200 bg-slate-50 p-3">
                  {question.type === "mcq" ? (
                    hasEnglishOptions ? (
                      <div dir="ltr" lang="en" className="text-left">
                        <ol className="list-decimal list-inside space-y-1 text-[0.95rem] leading-relaxed">
                          {englishOptions.map((opt, i) => {
                            const isCorrect = String(i) === String(question.correctOption);
                            return (
                              <li key={i} className={isCorrect ? "font-semibold text-emerald-700" : ""}>
                                <MathText text={opt} />
                                {isCorrect ? (
                                  <span className="ml-1 whitespace-nowrap">✓ correct</span>
                                ) : null}
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    ) : null
                  ) : hasEnglishAnswer ? (
                    <div dir="ltr" lang="en" className="text-left text-[0.95rem] leading-relaxed">
                      <p className="font-medium text-slate-900">Answer</p>
                      {question.modelAnswer?.trim() ? (
                        <MathText text={question.modelAnswer} />
                      ) : null}
                      {question.explanation?.trim() ? (
                        <p className="mt-1 text-slate-500">
                          <MathText text={question.explanation} />
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  {question.type === "mcq"
                    ? hasUrduOptions && (
                        <div
                          dir="rtl"
                          lang="ur"
                          className={`text-right ${
                            hasEnglishOptions ? "border-t border-slate-200 pt-2" : ""
                          }`}
                        >
                          <ol className="space-y-1 text-[0.95rem]">
                            {urduOptions.map((opt, i) => {
                              const isCorrect = String(i) === String(question.correctOption);
                              return (
                                <li
                                  key={i}
                                  className="urdu urdu-block flex items-baseline"
                                  dir="rtl"
                                  lang="ur"
                                >
                                  <span
                                    dir="ltr"
                                    className="ml-2 shrink-0 font-sans text-slate-500"
                                  >
                                    {i + 1}.
                                  </span>
                                  <span
                                    dir="rtl"
                                    lang="ur"
                                    className={`min-w-0 flex-1 ${
                                      isCorrect ? "font-semibold text-emerald-700" : ""
                                    }`}
                                  >
                                    <MathText text={opt} />
                                    {isCorrect ? (
                                      <span
                                        dir="ltr"
                                        lang="en"
                                        className="mr-1 inline-block whitespace-nowrap font-sans"
                                      >
                                        ✓ correct
                                      </span>
                                    ) : null}
                                  </span>
                                </li>
                              );
                            })}
                          </ol>
                        </div>
                      )
                    : hasUrduAnswer && (
                        <div
                          dir="rtl"
                          lang="ur"
                          className={`urdu urdu-block text-right text-[0.95rem] ${
                            hasEnglishAnswer ? "border-t border-slate-200 pt-2" : ""
                          }`}
                        >
                          <p className="font-medium text-slate-900">جواب</p>
                          {question.modelAnswerUrdu?.trim() ? (
                            <MathText text={question.modelAnswerUrdu} />
                          ) : null}
                          {question.explanationUrdu?.trim() ? (
                            <p className="mt-1 text-slate-500">
                              <MathText text={question.explanationUrdu} />
                            </p>
                          ) : null}
                        </div>
                      )}
                </div>

                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${isVerified ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                    {isVerified ? "✓ Verified" : "○ Pending"}
                  </span>
                  {isDuplicate ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-amber-50 text-amber-700">
                      ⚠ Same topic
                    </span>
                  ) : null}
                  <TypeBadge type={question.type} />
                  <ReviewClassificationForm
                    questionId={question.id}
                    initialDifficulty={question.difficulty}
                    initialPriority={question.priority}
                    initialSyllabus={question.syllabus}
                  />
                </div>

                <div className="space-y-2">
                  <form action={verifyQuestion}>
                    <input type="hidden" name="questionId" value={question.id} />
                    <input type="hidden" name="verified" value={String(!isVerified)} />
                    <button
                      type="submit"
                      className={`w-full btn-ghost text-xs font-medium justify-center ${isVerified ? "text-slate-500 hover:text-emerald-600 hover:bg-emerald-50" : "text-emerald-600 hover:bg-emerald-50 border border-emerald-200"}`}
                    >
                      {isVerified ? "Unverify" : "Verify"}
                    </button>
                  </form>
                  <Link
                    href={`/teacher/review/${question.id}/edit`}
                    className="w-full btn-ghost text-xs font-medium justify-center text-slate-600 hover:bg-slate-50"
                  >
                    Edit question
                  </Link>
                  <form action={teacherDeleteQuestion.bind(null, question.id)}>
                    <ConfirmSubmit
                      message="Delete this question? This cannot be undone."
                      variant="ghost"
                      className="w-full !px-3 !py-2 text-xs font-medium text-red-600 hover:bg-red-50 border border-red-100 justify-center"
                    >
                      <span className="text-[10px]">Delete</span>
                    </ConfirmSubmit>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
