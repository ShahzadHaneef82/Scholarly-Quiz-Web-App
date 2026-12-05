import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock3,
  Hourglass,
  MessageSquareText,
  XCircle,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { MathText } from "@/components/math-text";
import {
  Alert,
  BackLink,
  DifficultyBadge,
  PageHeader,
  StatCard,
  StatusBadge,
  TypeBadge,
} from "@/components/ui";
import {
  formatDateTime,
  formatMarks,
  parseOptions,
  percent,
} from "@/lib/format";

export const metadata = { title: "Test result" };

export default async function ResultDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ submitted?: string }>;
}) {
  const student = await requireStudent();
  const { attemptId } = await params;
  const query = await searchParams;

  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: {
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
      answers: { include: { question: true } },
    },
  });

  if (!attempt || attempt.studentId !== student.id) notFound();
  if (attempt.status === "in_progress") {
    redirect(`/student/attempt/${attempt.id}`);
  }

  const answerByQuestion = new Map(
    attempt.answers.map((answer) => [answer.questionId, answer]),
  );

  const rows = attempt.test.questions.map((item) => {
    const question = item.question;
    return {
      item,
      question,
      answer: answerByQuestion.get(question.id) ?? null,
      marks: item.marks ?? question.marks,
    };
  });

  const objective = rows
    .filter((row) => row.question.type === "mcq")
    .reduce((sum, row) => sum + (row.answer?.autoMarks ?? 0), 0);
  const subjective = rows
    .filter((row) => row.question.type !== "mcq")
    .reduce((sum, row) => sum + (row.answer?.manualMarks ?? 0), 0);
  const total =
    attempt.status === "graded" ? attempt.totalMarks : objective + subjective;
  const maxMarks =
    attempt.maxMarks || rows.reduce((sum, row) => sum + row.marks, 0);
  const pending = rows.filter(
    (row) => row.question.type !== "mcq" && row.answer?.manualMarks == null,
  ).length;
  const showAnswers = attempt.test.showAnswers && attempt.status === "graded";
  const scorePercent = percent(total, maxMarks);

  return (
    <>
      <BackLink href="/student/results">Back to results</BackLink>
      <PageHeader
        eyebrow={`${attempt.test.class.name}${attempt.test.class.section ? ` — ${attempt.test.class.section}` : ""}`}
        title={attempt.test.title}
        description={`Submitted ${formatDateTime(attempt.submittedAt)}`}
        action={<StatusBadge status={attempt.status} />}
      />

      {query.submitted ? (
        <div className="mb-5">
          <Alert tone="green">
            Your test was submitted. Quiz answers are already graded; written answers
            will be reviewed by your teacher.
          </Alert>
        </div>
      ) : null}

      {attempt.status === "grading" ? (
        <div className="mb-5">
          <Alert tone="amber">
            Your written answers are still being reviewed. {pending} answer
            {pending === 1 ? "" : "s"} pending. Your final score will appear here when
            grading is complete.
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Final score"
          value={`${formatMarks(total)}/${formatMarks(maxMarks)}`}
          hint={attempt.status === "graded" ? `${scorePercent}%` : "Provisional"}
          icon={Award}
          tone="indigo"
        />
        <StatCard
          label="Quiz marks"
          value={formatMarks(objective)}
          hint="Auto-graded"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Written marks"
          value={
            attempt.status === "graded" ? formatMarks(subjective) : "Pending"
          }
          hint={
            attempt.status === "graded"
              ? "Manually graded"
              : `${pending} answer${pending === 1 ? "" : "s"} left`
          }
          icon={BookOpen}
          tone="violet"
        />
        <StatCard
          label="Percentage"
          value={attempt.status === "graded" ? `${scorePercent}%` : "—"}
          hint={
            attempt.status === "graded"
              ? scorePercent >= 50
                ? "Passing range"
                : "Below 50%"
              : "Awaiting final grading"
          }
          icon={Hourglass}
          tone={attempt.status === "graded" && scorePercent >= 50 ? "green" : "amber"}
        />
      </div>

      {attempt.status === "graded" ? (
        <div className="mt-5 card p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Your result</p>
              <p className="text-xs text-slate-500">
                Graded {formatDateTime(attempt.gradedAt)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-3 w-48 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
                    scorePercent >= 50 ? "bg-emerald-500" : "bg-red-500"
                  }`}
                  style={{ width: `${Math.min(100, Math.max(0, scorePercent))}%` }}
                />
              </div>
              <span className="text-2xl font-bold text-slate-900">
                {scorePercent}%
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Question review</h2>
          {!attempt.test.showAnswers && attempt.status === "graded" ? (
            <span className="text-xs text-slate-400">
              Correct answers are hidden for this test
            </span>
          ) : null}
        </div>

        {rows.map(({ item, question, answer, marks }, index) => {
          const options = parseOptions(question.options);
          const optionsUrdu = parseOptions(question.optionsUrdu);
          const isMcq = question.type === "mcq";
          const selected = answer?.selectedOption ?? null;
          const correct = question.correctOption ?? null;
          const awarded =
            question.type === "mcq"
              ? answer?.autoMarks ?? 0
              : attempt.status === "graded"
                ? answer?.manualMarks ?? 0
                : null;

          return (
            <div key={item.id} className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <TypeBadge type={question.type} />
                  <DifficultyBadge difficulty={question.difficulty} />
                </div>
                <div className="flex items-center gap-2 text-xs">
                  {question.type === "mcq" || attempt.status === "graded" ? (
                    <span
                      className={`font-bold ${
                        (awarded ?? 0) >= marks * 0.5
                          ? "text-emerald-600"
                          : "text-red-600"
                      }`}
                    >
                      {formatMarks(awarded ?? 0)} / {formatMarks(marks)}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                      <Hourglass className="h-3.5 w-3.5" /> Pending
                    </span>
                  )}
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
                      const isCorrect =
                        showAnswers && correct === String(optionIndex);
                      return (
                        <div
                          key={optionIndex}
                          className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                            isCorrect
                              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                              : isSelected
                                ? answer?.isCorrect
                                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                                  : "border-red-300 bg-red-50 text-red-900"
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
                              Your answer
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
                      <p className="flex items-center gap-1 text-xs text-slate-400">
                        <AlertCircle className="h-3.5 w-3.5" /> No answer selected.
                      </p>
                    ) : null}
                    {attempt.status === "graded" ? (
                      <p
                        className={`flex items-center gap-1 text-xs font-semibold ${
                          answer?.isCorrect ? "text-emerald-600" : "text-red-600"
                        }`}
                      >
                        {answer?.isCorrect ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3.5 w-3.5" /> Incorrect
                          </>
                        )}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                      Your answer
                    </p>
                    <p className="whitespace-pre-wrap text-sm leading-6 text-slate-800">
                      <MathText
                        text={answer?.answerText?.trim() || "No answer submitted."}
                      />
                    </p>
                  </div>
                )}

                {!isMcq && attempt.status === "graded" ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-indigo-400">
                        Model answer
                      </p>
                      <div className="whitespace-pre-wrap text-sm leading-6 text-indigo-900/80">
                        {showAnswers ? (
                          question.modelAnswer?.trim() ||
                          question.modelAnswerUrdu?.trim() ? (
                            <BilingualText
                              text={question.modelAnswer}
                              urdu={question.modelAnswerUrdu}
                            />
                          ) : (
                            <MathText text="No model answer was provided." />
                          )
                        ) : (
                          <MathText text="Hidden for this test." />
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <p className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <MessageSquareText className="h-3.5 w-3.5" /> Teacher feedback
                      </p>
                      <p className="text-sm leading-6 text-slate-700">
                        <MathText text={answer?.feedback || "No feedback provided."} />
                      </p>
                    </div>
                  </div>
                ) : null}

                {(question.explanation || question.explanationUrdu) &&
                showAnswers ? (
                  <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
                    <span className="font-semibold text-slate-600">Explanation:</span>{" "}
                    <BilingualText
                      text={question.explanation}
                      urdu={question.explanationUrdu}
                    />
                  </p>
                ) : null}

                {!isMcq && attempt.status === "grading" ? (
                  <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                    <Hourglass className="h-3.5 w-3.5" />
                    This answer is waiting for your teacher&apos;s review.
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Clock3 className="h-3.5 w-3.5" />
          Started {formatDateTime(attempt.startedAt)} · Submitted{" "}
          {formatDateTime(attempt.submittedAt)}
        </p>
        <Link href="/student" className="btn-secondary">
          Back to dashboard
        </Link>
      </div>
    </>
  );
}
