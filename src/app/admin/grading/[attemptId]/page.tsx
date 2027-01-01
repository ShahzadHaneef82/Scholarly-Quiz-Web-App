import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock3,
  MessageSquareText,
  Trash2,
  XCircle,
} from "lucide-react";
import { deleteSubmittedAttempt, saveGrades } from "@/actions/grading";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { MathText } from "@/components/math-text";
import {
  Alert,
  BackLink,
  DifficultyBadge,
  PageHeader,
  PriorityBadge,
  StatCard,
  StatusBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import {
  formatDateTime,
  formatMarks,
  formatPercent,
  parseOptions,
  percent,
} from "@/lib/format";

export const metadata = { title: "Grade attempt" };

export default async function GradeAttemptPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireAdmin();
  const { attemptId } = await params;
  const query = await searchParams;

  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: {
      student: true,
      test: {
        include: {
          class: true,
          questions: {
            orderBy: { position: "asc" },
            include: {
              question: {
                include: {
                  topic: {
                    include: {
                      chapter: { include: { subject: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
      answers: {
        include: { question: true, gradedBy: true },
      },
    },
  });

  if (!attempt) notFound();

  const answerByQuestion = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer]),
  );

  const rows = attempt.test.questions.map((item) => {
    const question = item.question;
    const answer = answerByQuestion.get(question.id);
    return {
      item,
      question,
      answer,
      marks: item.marks ?? question.marks,
    };
  });

  const objective = attempt.answers
    .filter((answer) => answer.question.type === "mcq")
    .reduce((sum, answer) => sum + answer.autoMarks, 0);
  const subjective = attempt.answers
    .filter((answer) => answer.question.type !== "mcq")
    .reduce((sum, answer) => sum + (answer.manualMarks ?? 0), 0);
  const total = objective + subjective;
  const totalMax = rows.reduce((sum, row) => sum + row.marks, 0);
  const pending = rows.filter(
    (row) =>
      row.question.type !== "mcq" && row.answer?.manualMarks == null,
  ).length;

  const hasSubjective = rows.some((row) => row.question.type !== "mcq");
  const canEditMarks =
    (attempt.status === "grading" || attempt.status === "graded") &&
    hasSubjective;

  return (
    <>
      <BackLink href="/admin/grading">Back to grading queue</BackLink>
      <PageHeader
        eyebrow={`${attempt.test.class.name}${attempt.test.class.section ? ` — ${attempt.test.class.section}` : ""}`}
        title={attempt.student.name}
        description={`${attempt.test.title} · submitted ${formatDateTime(attempt.submittedAt)}`}
        action={
          <>
            <StatusBadge status={attempt.status} />
            <Link
              href={`/admin/students/${attempt.studentId}`}
              className="btn-secondary"
            >
              <BarChart3 className="h-4 w-4" /> Student progress
            </Link>
            <Link href={`/admin/tests/${attempt.testId}`} className="btn-secondary">
              View test
            </Link>
            {attempt.status === "grading" || attempt.status === "graded" ? (
              <form action={deleteSubmittedAttempt.bind(null, attempt.id)}>
                <input type="hidden" name="returnTo" value="/admin/grading" />
                <ConfirmSubmit
                  message={`Delete ${attempt.student.name}'s submitted test? Their answers and result will be permanently removed${
                    attempt.statsApplied
                      ? " and question statistics will be updated"
                      : ""
                  }. This cannot be undone.`}
                  pendingText="Deleting…"
                  variant="danger"
                  small={false}
                >
                  <Trash2 className="h-4 w-4" /> Delete attempt
                </ConfirmSubmit>
              </form>
            ) : null}
          </>
        }
      />

      {query.success ? (
        <div className="mb-5"><Alert tone="green">{query.success}</Alert></div>
      ) : null}
      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}

      {attempt.status === "in_progress" ? (
        <div className="mb-5">
          <Alert tone="blue">
            This student is still taking the test. Results can be graded once they
            submit.
          </Alert>
        </div>
      ) : null}

      {attempt.status === "grading" && pending > 0 ? (
        <div className="mb-5">
          <Alert tone="amber">
            {pending} written answer{pending === 1 ? "" : "s"} still need marks. You can
            save partial grading and come back later.
          </Alert>
        </div>
      ) : null}

      {attempt.status === "graded" && canEditMarks ? (
        <div className="mb-5">
          <Alert tone="blue">
            This attempt is already graded. You can update written answer marks and
            feedback below; saving refreshes the final score and student result.
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard
          label="Objective"
          value={formatMarks(objective)}
          hint="Auto-graded quizzes"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Written"
          value={formatMarks(subjective)}
          hint={pending > 0 ? `${pending} pending` : "All marked"}
          icon={BookOpen}
          tone="violet"
        />
        <StatCard
          label={attempt.status === "graded" ? "Final score" : "Current total"}
          value={`${formatMarks(total)}/${formatMarks(totalMax)}`}
          hint={`${percent(total, totalMax)}%`}
          icon={Circle}
          tone="indigo"
        />
        <StatCard
          label="Time used"
          value={
            attempt.submittedAt
              ? `${Math.max(
                  0,
                  Math.round(
                    (attempt.submittedAt.getTime() - attempt.startedAt.getTime()) /
                      60000,
                  ),
                )} min`
              : "—"
          }
          hint={`Limit ${attempt.test.durationMinutes} min`}
          icon={Clock3}
          tone="amber"
        />
      </div>

      <form action={saveGrades} className="mt-6">
        <input type="hidden" name="attemptId" value={attempt.id} />

        <div className="space-y-4">
          {rows.map(({ item, question, answer, marks }, index) => {
            const options = parseOptions(question.options);
            const optionsUrdu = parseOptions(question.optionsUrdu);
            const isMcq = question.type === "mcq";
            const selected = answer?.selectedOption ?? null;
            const correct = question.correctOption ?? null;

            return (
              <div key={item.id} className="card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <TypeBadge type={question.type} />
                    <DifficultyBadge difficulty={question.difficulty} />
                    <PriorityBadge priority={question.priority} />
                    <SyllabusBadge syllabus={question.syllabus} />
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span>{formatMarks(marks)} marks</span>
                    {isMcq && answer ? (
                      answer.isCorrect ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600">
                          <XCircle className="h-3.5 w-3.5" /> Incorrect
                        </span>
                      )
                    ) : null}
                  </div>
                </div>

                <div className="p-5">
                  <p className="text-sm font-medium leading-6 text-slate-900">
                    <BilingualText
                      text={question.prompt}
                      urdu={question.promptUrdu}
                    />
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {question.topic.chapter.subject.name} ·{" "}
                    {question.topic.chapter.name} · {question.topic.name}
                  </p>

                  {isMcq ? (
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {options.map((option, optionIndex) => {
                        const isSelected = selected === String(optionIndex);
                        const isCorrect = correct === String(optionIndex);
                        return (
                          <div
                            key={optionIndex}
                            className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                              isCorrect
                                ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                : isSelected
                                  ? "border-red-300 bg-red-50 text-red-900"
                                  : "border-slate-200 text-slate-600"
                            }`}
                          >
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-bold">
                              {String.fromCharCode(65 + optionIndex)}
                            </span>
                            <span className="flex-1">
                              <BilingualText
                                text={option}
                                urdu={optionsUrdu[optionIndex]}
                              />
                            </span>
                            {isSelected ? (
                              <span className="text-[10px] font-bold uppercase">
                                Student
                              </span>
                            ) : null}
                            {isCorrect ? (
                              <span className="text-[10px] font-bold uppercase">
                                Correct
                              </span>
                            ) : null}
                          </div>
                        );
                      })}
                      {!selected ? (
                        <p className="text-xs text-slate-400">No answer selected.</p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="mt-4 grid gap-3 lg:grid-cols-2">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                          Student answer
                        </p>
                        <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">
                          <MathText
                            text={answer?.answerText?.trim() || "No answer submitted."}
                          />
                        </p>
                      </div>
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-400">
                          Model answer
                        </p>
                        <div className="whitespace-pre-wrap text-sm leading-6 text-indigo-900/80">
                          {question.modelAnswer?.trim() ||
                          question.modelAnswerUrdu?.trim() ? (
                            <BilingualText
                              text={question.modelAnswer}
                              urdu={question.modelAnswerUrdu}
                            />
                          ) : (
                            <MathText text="No model answer was provided." />
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {question.explanation || question.explanationUrdu ? (
                    <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
                      <span className="font-semibold text-slate-600">Explanation:</span>{" "}
                      <BilingualText
                        text={question.explanation}
                        urdu={question.explanationUrdu}
                      />
                    </p>
                  ) : null}

                  {!isMcq && answer ? (
                    <div className="mt-4 grid gap-3 sm:grid-cols-[140px_1fr]">
                      <div>
                        <label
                          className="label"
                          htmlFor={`marks_${answer.id}`}
                        >
                          Marks / {formatMarks(marks)}
                        </label>
                        {canEditMarks ? (
                          <input
                            id={`marks_${answer.id}`}
                            name={`marks_${answer.id}`}
                            type="number"
                            min="0"
                            max={marks}
                            step="0.5"
                            defaultValue={answer.manualMarks ?? ""}
                            className="input"
                            placeholder="—"
                          />
                        ) : (
                          <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-bold text-slate-900">
                            {answer.manualMarks == null
                              ? "Not graded"
                              : `${formatMarks(answer.manualMarks)} / ${formatMarks(marks)}`}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          className="label"
                          htmlFor={`feedback_${answer.id}`}
                        >
                          Feedback (optional)
                        </label>
                        {canEditMarks ? (
                          <input
                            id={`feedback_${answer.id}`}
                            name={`feedback_${answer.id}`}
                            defaultValue={answer.feedback ?? ""}
                            className="input"
                            placeholder="A short note for the student…"
                          />
                        ) : (
                          <p className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm text-slate-700">
                            <MathText text={answer.feedback || "No feedback."} />
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>

        {canEditMarks ? (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <MessageSquareText className="h-4 w-4 text-slate-400" />
              {attempt.status === "graded"
                ? "Update marks or feedback for this graded attempt. Saving refreshes the final score and student result."
                : pending > 0
                  ? "Fill every written answer to finalize the attempt."
                  : "All written answers are marked. Saving will finalize the attempt."}
            </p>
            <div className="flex gap-2">
              <Link href="/admin/grading" className="btn-secondary">
                {attempt.status === "graded" ? "Back to queue" : "Cancel"}
              </Link>
              <SubmitButton
                pendingText={
                  attempt.status === "graded" ? "Updating marks…" : "Saving grades…"
                }
              >
                <CheckCircle2 className="h-4 w-4" />{" "}
                {attempt.status === "graded" ? "Update marks" : "Save grades"}
              </SubmitButton>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">
              {attempt.status === "graded"
                ? `Finalized ${formatDateTime(attempt.gradedAt)} · ${formatPercent(percent(total, totalMax))}`
                : "This attempt cannot be graded yet."}
            </p>
            <Link href="/admin/grading" className="btn-secondary">
              Back to queue
            </Link>
          </div>
        )}
      </form>
    </>
  );
}
