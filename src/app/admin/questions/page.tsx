import Link from "next/link";
import {
  FileQuestion,
  LockKeyhole,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { deleteQuestion } from "@/actions/questions";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import { BilingualText } from "@/components/bilingual-text";
import { QuestionFilters } from "@/components/question-filters";
import {
  Alert,
  DifficultyBadge,
  EmptyState,
  PageHeader,
  PriorityBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";
import { formatPercent } from "@/lib/format";
import {
  hasQuestionFilters,
  questionFilterWhere,
} from "@/lib/question-filters";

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

  return (
    <>
      <PageHeader
        eyebrow="Question bank"
        title="Questions"
        description="Create quizzes, short answers, and long answers. Every question carries its own difficulty rating, classification, and performance history."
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
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="w-[46%]">Question</th>
                <th>Type</th>
                <th>Difficulty</th>
                <th>Classification</th>
                <th>Full or ALP</th>
                <th>Marks</th>
                <th>Performance</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id}>
                  <td>
                    <p className="font-medium text-slate-900">
                      <BilingualText
                        clamp
                        text={question.prompt}
                        urdu={question.promptUrdu}
                      />
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {question.topic.chapter.subject.class.name} ·{" "}
                      {question.topic.chapter.subject.name} ·{" "}
                      {question.topic.chapter.name} · {question.topic.name}
                    </p>
                  </td>
                  <td>
                    <TypeBadge type={question.type} />
                  </td>
                  <td>
                    <div className="flex flex-col items-start gap-1">
                      <DifficultyBadge difficulty={question.difficulty} />
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        {question.difficultyLocked ? (
                          <>
                            <LockKeyhole className="h-3 w-3" /> Locked
                          </>
                        ) : question.difficultySource === "auto" ? (
                          <>
                            <Sparkles className="h-3 w-3 text-indigo-400" /> Adaptive
                          </>
                        ) : (
                          "Admin set"
                        )}
                      </span>
                    </div>
                  </td>
                  <td>
                    <PriorityBadge priority={question.priority} />
                  </td>
                  <td>
                    <SyllabusBadge syllabus={question.syllabus} />
                  </td>
                  <td className="whitespace-nowrap font-medium">
                    {question.marks}
                  </td>
                  <td>
                    <div className="text-xs leading-5 text-slate-600">
                      <p>{question.attemptCount} attempts</p>
                      <p className="text-slate-400">
                        p-value {formatPercent(
                          question.pValue == null ? null : question.pValue * 100,
                        )}
                      </p>
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/admin/questions/${question.id}/edit`}
                        className="btn-ghost btn-sm"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Link>
                      <form action={deleteQuestion.bind(null, question.id)}>
                        <ConfirmSubmit
                          message="Delete this question? This cannot be undone."
                          variant="ghost"
                          className="!px-2 !py-1.5 text-red-600 hover:!bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
