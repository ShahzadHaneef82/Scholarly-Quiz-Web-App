import Link from "next/link";
import {
  FileQuestion,
  LockKeyhole,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  deleteQuestion,
  updateQuestionClassification,
  verifyQuestion,
} from "@/actions/questions";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import { QuestionFilters } from "@/components/question-filters";
import { QuestionReviewCard } from "@/components/question-review-card";
import {
  Alert,
  EmptyState,
  PageHeader,
} from "@/components/ui";
import { formatPercent } from "@/lib/format";
import {
  hasQuestionFilters,
  questionFilterWhere,
} from "@/lib/question-filters";
import { findDuplicateQuestionIds } from "@/lib/question-review";

export const metadata = { title: "Question bank" };

type Search = {
  classId?: string;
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

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const hierarchy = await getHierarchyTree();

  const where = questionFilterWhere(params);

  const [questions, total] = await Promise.all([
    db.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 200,
      include: {
        topic: { include: { chapter: { include: { subject: { include: { class: true } } } } } },
      },
    }),
    db.question.count({ where }),
  ]);

  const filtered = hasQuestionFilters(params);
  const duplicateIds = findDuplicateQuestionIds(questions);

  return (
    <>
      <PageHeader
        eyebrow="Question bank"
        title="Review questions"
        description="Review, verify, and edit questions across every class and subject. Duplicate questions within the same topic are flagged."
        action={
          <>
            <Link href="/admin/import?tab=questions" className="btn-secondary">
              <Upload className="h-4 w-4" /> Import
            </Link>
            <Link href="/admin/questions/new" className="btn-primary">
              <Plus className="h-4 w-4" /> New question
            </Link>
          </>
        }
      />

      {params.success ? (
        <div className="mb-5">
          <Alert tone="green">{params.success}</Alert>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-5">
          <Alert tone="red">{params.error}</Alert>
        </div>
      ) : null}

      <QuestionFilters
        key={[
          params.classId,
          params.subjectId,
          params.chapterId,
          params.topicId,
          params.type,
          params.difficulty,
          params.priority,
          params.syllabus,
          params.q,
        ].join("|")}
        hierarchy={hierarchy}
        initial={{
          classId: params.classId,
          subjectId: params.subjectId,
          chapterId: params.chapterId,
          topicId: params.topicId,
          type: params.type,
          difficulty: params.difficulty,
          priority: params.priority,
          syllabus: params.syllabus,
          q: params.q,
        }}
        filtered={filtered}
      />

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {total} question{total === 1 ? "" : "s"}
          {filtered ? " match your filters" : " in the bank"}
        </p>
        <p className="hidden text-xs text-slate-400 sm:block">
          Performance data updates after each graded attempt
        </p>
      </div>

      {questions.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={FileQuestion}
            title={filtered ? "No questions match" : "Your question bank is empty"}
            description={
              filtered
                ? "Try clearing a filter or searching for different text."
                : "Add your first quiz, short answer, or long answer question to start building tests."
            }
            action={
              <Link href="/admin/questions/new" className="btn-primary">
                <Plus className="h-4 w-4" /> New question
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {questions.map((question) => (
            <QuestionReviewCard
              key={question.id}
              question={question}
              isDuplicate={duplicateIds.has(question.id)}
              classificationAction={updateQuestionClassification}
              verifyAction={verifyQuestion}
              deleteAction={deleteQuestion.bind(null, question.id)}
              editHref={`/admin/questions/${question.id}/edit`}
              meta={
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                  <span className="font-medium text-slate-600">
                    {question.marks} {question.marks === 1 ? "mark" : "marks"}
                  </span>
                  <span>
                    {question.attemptCount} attempt
                    {question.attemptCount === 1 ? "" : "s"}
                  </span>
                  <span>
                    p-value{" "}
                    {formatPercent(
                      question.pValue == null ? null : question.pValue * 100,
                    )}
                  </span>
                  {question.difficultyLocked ? (
                    <span className="inline-flex items-center gap-1">
                      <LockKeyhole className="h-3 w-3" /> Locked
                    </span>
                  ) : question.difficultySource === "auto" ? (
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-indigo-400" /> Adaptive
                    </span>
                  ) : (
                    <span>Admin set</span>
                  )}
                </div>
              }
            />
          ))}
        </div>
      )}
    </>
  );
}
