import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  FileText,
  Hourglass,
  ListChecks,
  PlayCircle,
  Shuffle,
} from "lucide-react";
import { startTestAction } from "@/actions/attempts";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import {
  Alert,
  BackLink,
  Badge,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { formatDateTime, formatMarks } from "@/lib/format";
import { summarizeScope } from "@/lib/scope";
import { includesNewStudents } from "@/lib/test-assignment";

export const metadata = { title: "Test instructions" };

export default async function TestInstructionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const student = await requireStudent();
  const { id } = await params;
  const query = await searchParams;

  const test = await db.test.findUnique({
    where: { id },
    include: {
      class: true,
      scopeTopics: {
        include: {
          topic: {
            include: {
              chapter: { include: { subject: true } },
            },
          },
        },
      },
      questions: {
        orderBy: { position: "asc" },
        include: { question: true },
      },
      assignments: { where: { studentId: student.id } },
    },
  });

  if (!test) notFound();

  const classWideAccess =
    includesNewStudents(test.assignmentMode) &&
    test.status === "published" &&
    test.classId === student.classId;

  if (test.assignments.length === 0 && !classWideAccess) notFound();

  const attempt = await db.attempt.findUnique({
    where: { testId_studentId: { testId: test.id, studentId: student.id } },
  });

  const now = new Date();
  const closed =
    test.status === "closed" ||
    (test.availableUntil != null && test.availableUntil < now);
  const upcoming = test.availableFrom != null && test.availableFrom > now;

  const scope = summarizeScope(test.scopeTopics).label;

  const counts = {
    mcq: test.questions.filter((item) => item.question.type === "mcq").length,
    short: test.questions.filter((item) => item.question.type === "short").length,
    long: test.questions.filter((item) => item.question.type === "long").length,
  };

  return (
    <>
      <BackLink href="/student">Back to dashboard</BackLink>
      <PageHeader
        eyebrow={`${test.class.name}${test.class.section ? ` — ${test.class.section}` : ""}`}
        title={test.title}
        description={`${scope} · ${test.questions.length} questions · ${formatMarks(test.totalMarks)} marks`}
        action={<StatusBadge status={test.status} />}
      />

      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card card-pad">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-indigo-600" />
              <h2 className="section-title">Before you start</h2>
            </div>

            {test.instructions || test.instructionsUrdu ? (
              <p className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                <BilingualText
                  text={test.instructions}
                  urdu={test.instructionsUrdu}
                />
              </p>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Read each question carefully. You can move between questions and change
                your answers before submitting.
              </p>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Clock3 className="h-3.5 w-3.5" /> Time limit
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {test.durationMinutes} minutes
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  The test submits automatically when time runs out.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Award className="h-3.5 w-3.5" /> Marks
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {formatMarks(test.totalMarks)} total
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {counts.mcq} quiz · {counts.short} short · {counts.long} long
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Shuffle className="h-3.5 w-3.5" /> Question order
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {test.shuffleQuestions ? "Shuffled for you" : "Fixed order"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Review
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {test.showAnswers
                    ? "Answers shown after grading"
                    : "Answers hidden after grading"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Once you start, the timer cannot be paused. Make sure you have a stable
              connection and enough time to finish.
            </div>
          </div>

          <div className="card card-pad">
            <h2 className="section-title">What happens after you submit?</h2>
            <div className="mt-4 space-y-4">
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <ListChecks className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Quiz answers are scored instantly
                  </p>
                  <p className="text-xs leading-5 text-slate-500">
                    Multiple-choice questions are checked as soon as you submit.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                  <Hourglass className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Written answers go to your teacher
                  </p>
                  <p className="text-xs leading-5 text-slate-500">
                    Short and long answers are marked manually. Your final result is
                    released when grading is complete.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <div className="card card-pad">
            <h2 className="section-title">Ready?</h2>

            {attempt?.status === "in_progress" ? (
              <>
                <div className="mt-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-800">
                  You already started this test. Continue where you left off.
                </div>
                <Link
                  href={`/student/attempt/${attempt.id}`}
                  className="btn-primary mt-4 w-full"
                >
                  <PlayCircle className="h-4 w-4" /> Continue test
                </Link>
              </>
            ) : attempt ? (
              <>
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                  You have already submitted this test.
                </div>
                <Link
                  href={`/student/results/${attempt.id}`}
                  className="btn-secondary mt-4 w-full"
                >
                  {attempt.status === "graded" ? "View result" : "View status"}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            ) : closed ? (
              <div className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-600">
                This test is closed. You can no longer start it.
              </div>
            ) : upcoming ? (
              <div className="mt-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-800">
                This test opens on {formatDateTime(test.availableFrom)}.
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Starting creates your attempt and begins the{" "}
                  {test.durationMinutes}-minute timer.
                </p>
                <form action={startTestAction.bind(null, test.id)} className="mt-4">
                  <SubmitButton className="w-full" pendingText="Starting…">
                    <PlayCircle className="h-4 w-4" /> Start test
                  </SubmitButton>
                </form>
              </>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" /> {test.questions.length} questions
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock3 className="h-3.5 w-3.5" /> {test.durationMinutes} min
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-5 text-indigo-900">
            <p className="font-semibold">One attempt only</p>
            <p className="mt-1">
              Your answers autosave while you work. Submit when you&apos;re finished, or
              let the timer submit for you.
            </p>
          </div>

          <Badge tone="slate">
            <Clock3 className="h-3 w-3" /> Opens{" "}
            {formatDateTime(test.availableFrom)} · Closes{" "}
            {formatDateTime(test.availableUntil)}
          </Badge>
        </aside>
      </div>
    </>
  );
}
