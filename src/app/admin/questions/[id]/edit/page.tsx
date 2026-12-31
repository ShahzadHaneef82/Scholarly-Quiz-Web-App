import Link from "next/link";
import { notFound } from "next/navigation";
import { History, LockKeyhole, Sparkles, Target } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import { QuestionForm } from "@/components/question-form";
import {
  Alert,
  BackLink,
  DifficultyBadge,
  PageHeader,
  PriorityBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";
import { formatDateTime, formatPercent, parseOptions } from "@/lib/format";

export const metadata = { title: "Edit question" };

export default async function EditQuestionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const [question, hierarchy] = await Promise.all([
    db.question.findUnique({
      where: { id },
      include: {
        topic: {
          include: {
            chapter: { include: { subject: { include: { class: true } } } },
          },
        },
        _count: { select: { testQuestions: true, answers: true } },
        difficultyHistory: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { changedBy: true },
        },
      },
    }),
    getHierarchyTree(),
  ]);

  if (!question) notFound();

  const pValuePercent =
    question.pValue == null ? null : Math.round(question.pValue * 100);

  return (
    <>
      <BackLink href="/admin/questions">Back to question bank</BackLink>
      <PageHeader
        eyebrow="Question bank"
        title="Edit question"
        description={`${question.topic.chapter.subject.class.name} · ${question.topic.chapter.subject.name} · ${question.topic.chapter.name} · ${question.topic.name}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={question.type} />
            <DifficultyBadge difficulty={question.difficulty} />
            <PriorityBadge priority={question.priority} />
            <SyllabusBadge syllabus={question.syllabus} />
            {question.difficultyLocked ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                <LockKeyhole className="h-3.5 w-3.5" /> Locked
              </span>
            ) : question.difficultySource === "auto" ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600">
                <Sparkles className="h-3.5 w-3.5" /> Adaptive
              </span>
            ) : null}
          </div>
        }
      />

      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}
      {query.success ? (
        <div className="mb-5"><Alert tone="green">{query.success}</Alert></div>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Attempts
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {question.attemptCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {question._count.testQuestions} test uses · {question._count.answers} answers
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Empirical p-value
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {pValuePercent == null ? "—" : `${pValuePercent}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {pValuePercent == null
              ? "No graded attempts yet"
              : "Higher means students find it easier"}
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Correct (MCQ)
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {question.type === "mcq"
              ? formatPercent(
                  question.attemptCount
                    ? (question.correctCount / question.attemptCount) * 100
                    : null,
                )
              : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {question.difficultyLocked
              ? "Difficulty is locked by an admin"
              : "Auto-adjusts after 5 graded attempts"}
          </p>
        </div>
      </div>

      <QuestionForm
        hierarchy={hierarchy}
        initial={{
          id: question.id,
          topicId: question.topicId,
          type: question.type,
          prompt: question.prompt,
          promptUrdu: question.promptUrdu ?? "",
          options: parseOptions(question.options),
          optionsUrdu: parseOptions(question.optionsUrdu),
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
        }}
      />

      <div className="card mt-6 overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <History className="h-4 w-4 text-slate-400" />
          <div>
            <h2 className="section-title">Difficulty history</h2>
            <p className="text-xs text-slate-500">
              Every admin override and automatic change is recorded.
            </p>
          </div>
        </div>
        {question.difficultyHistory.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-8 text-sm text-slate-500">
            <Target className="h-5 w-5 text-slate-300" />
            No difficulty changes yet. The initial rating is{" "}
            <strong className="capitalize">{question.difficulty}</strong>.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {question.difficultyHistory.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-sm"
              >
                <div className="flex items-center gap-2">
                  <DifficultyBadge difficulty={entry.oldDifficulty} />
                  <span className="text-slate-400">→</span>
                  <DifficultyBadge difficulty={entry.newDifficulty} />
                  <span className="ml-1 text-xs font-medium capitalize text-slate-500">
                    {entry.source === "auto" ? "Automatic" : "Admin override"}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {entry.pValue != null
                    ? `p = ${Math.round(entry.pValue * 100)}% · `
                    : ""}
                  {entry.attemptCount} attempts ·{" "}
                  {entry.changedBy?.name ?? "System"} ·{" "}
                  {formatDateTime(entry.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <p className="mt-5 text-xs text-slate-400">
        Need to see this question in context?{" "}
        <Link href="/admin/tests/new" className="font-semibold text-indigo-600">
          Build a test
        </Link>
        .
      </p>
    </>
  );
}
