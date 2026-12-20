import Link from "next/link";
import { teacherDeleteQuestion } from "@/actions/teachers";
import { verifyQuestion } from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { DifficultyBadge, PageHeader, TypeBadge } from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";

type Search = {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  type?: string;
  difficulty?: string;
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
      ) : null}

      {/* Desktop: table view */}
      <div className="hidden sm:block">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="w-[38%]">Question</th>
                <th>Subject · Topic</th>
                <th>Type</th>
                <th>Difficulty</th>
                <th className="w-[12%]">Verified</th>
                <th className="w-[12%]">Duplicates</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => {
                const isDuplicate = duplicateIds.has(question.id);
                const isVerified = Boolean(question.verified);
                return (
                  <tr key={question.id}>
                    <td>
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">
                          <BilingualText clamp text={question.prompt} urdu={question.promptUrdu} />
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {question.topic.chapter.subject.class.name} ·
                          {question.topic.chapter.subject.name} ·
                          {question.topic.chapter.name} ·
                          {question.topic.name}
                        </p>
                      </div>
                    </td>
                    <td className="text-xs text-slate-500">
                      {question.topic.chapter.subject.name} ·
                      {question.topic.name}
                    </td>
                    <td>
                      <TypeBadge type={question.type} />
                    </td>
                    <td>
                      <DifficultyBadge difficulty={question.difficulty} />
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${isVerified ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                        {isVerified ? "✓ Verified" : "○ Pending"}
                      </span>
                    </td>
                    <td>
                      {isDuplicate ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
                          ⚠ Same topic
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <form action={verifyQuestion}>
                          <input type="hidden" name="questionId" value={question.id} />
                          <input type="hidden" name="verified" value={String(!isVerified)} />
                          <button
                            type="submit"
                            className={`btn-ghost btn-sm text-xs ${isVerified ? "text-slate-500 hover:text-emerald-600" : "text-emerald-600 hover:bg-emerald-50"}`}
                          >
                            {isVerified ? "Unverify" : "Verify"}
                          </button>
                        </form>
                        <Link
                          href={`/teacher/review/${question.id}/edit`}
                          className="btn-ghost btn-sm text-xs"
                        >
                          Edit
                        </Link>
                        <form action={teacherDeleteQuestion.bind(null, question.id)}>
                          <ConfirmSubmit
                            message="Delete this question? This cannot be undone."
                            variant="ghost"
                            className="!px-2 !py-1 text-xs text-red-600 hover:!bg-red-50"
                          >
                            <span className="text-[10px]">Delete</span>
                          </ConfirmSubmit>
                        </form>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile: question-by-question card list */}
      <div className="block sm:hidden space-y-3">
        {questions.map((question) => {
          const isDuplicate = duplicateIds.has(question.id);
          const isVerified = Boolean(question.verified);
          return (
            <div
              key={question.id}
              className="card p-4 border border-slate-200"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 leading-relaxed">
                    <BilingualText clamp text={question.prompt} urdu={question.promptUrdu} />
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                    {question.topic.chapter.subject.class.name} ·
                    {question.topic.chapter.subject.name} ·
                    {question.topic.chapter.name} ·
                    {question.topic.name}
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs">
                  <TypeBadge type={question.type} />
                  <DifficultyBadge difficulty={question.difficulty} />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 mb-3">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${isVerified ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {isVerified ? "✓ Verified" : "○ Pending"}
                </span>
                {isDuplicate ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-50 text-amber-700">
                    ⚠ Same topic
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <form action={verifyQuestion}>
                  <input type="hidden" name="questionId" value={question.id} />
                  <input type="hidden" name="verified" value={String(!isVerified)} />
                  <button
                    type="submit"
                    className={`w-full btn-ghost text-xs ${isVerified ? "text-slate-500 hover:text-emerald-600" : "text-emerald-600 hover:bg-emerald-50"}`}
                  >
                    {isVerified ? "Unverify" : "Verify"}
                  </button>
                </form>
                <Link
                  href={`/teacher/review/${question.id}/edit`}
                  className="w-full btn-ghost text-xs text-center"
                >
                  Edit
                </Link>
              </div>
              <form action={teacherDeleteQuestion.bind(null, question.id)}>
                <ConfirmSubmit
                  message="Delete this question? This cannot be undone."
                  variant="ghost"
                  className="w-full !px-2 !py-1.5 text-xs text-red-600 hover:!bg-red-50 mt-2"
                >
                  <span className="text-[10px]">Delete</span>
                </ConfirmSubmit>
              </form>
            </div>
          );
        })}
      </div>
    </>
  );
}
