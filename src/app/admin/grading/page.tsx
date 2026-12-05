import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  ListChecks,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  Alert,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { formatDateTime, formatMarks, percent } from "@/lib/format";

export const metadata = { title: "Grading" };

export default async function GradingPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;

  const [pending, recent, gradedCount] = await Promise.all([
    db.attempt.findMany({
      where: { status: "grading" },
      orderBy: { submittedAt: "asc" },
      include: {
        student: true,
        test: { include: { class: true } },
        answers: {
          where: { question: { type: { not: "mcq" } }, manualMarks: null },
          include: { question: true },
        },
      },
    }),
    db.attempt.findMany({
      where: { status: "graded" },
      orderBy: { gradedAt: "desc" },
      take: 12,
      include: {
        student: true,
        test: { include: { class: true } },
      },
    }),
    db.attempt.count({ where: { status: "graded" } }),
  ]);

  const pendingAnswers = pending.reduce(
    (sum, attempt) => sum + attempt.answers.length,
    0,
  );

  return (
    <>
      <PageHeader
        eyebrow="Manual grading"
        title="Grading queue"
        description="Quiz answers are scored automatically. Mark short and long answers here to release final results."
      />

      {query.success ? (
        <div className="mb-5"><Alert tone="green">{query.success}</Alert></div>
      ) : null}
      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Attempts waiting"
          value={pending.length}
          hint="Submitted tests with written answers"
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="Answers to mark"
          value={pendingAnswers}
          hint="Short and long responses"
          icon={ListChecks}
          tone="violet"
        />
        <StatCard
          label="Graded attempts"
          value={gradedCount}
          hint="Final results released"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="section-title">Needs grading</h2>
            <p className="text-xs text-slate-500">
              Oldest submissions appear first.
            </p>
          </div>
          <BookOpenCheck className="h-5 w-5 text-slate-300" />
        </div>

        {pending.length === 0 ? (
          <EmptyState
            icon={CheckCircle2}
            title="You're all caught up"
            description="When a student submits a test with short or long answers, it will appear here for review."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {pending.map((attempt) => (
              <Link
                key={attempt.id}
                href={`/admin/grading/${attempt.id}`}
                className="flex flex-wrap items-center gap-4 px-5 py-4 transition hover:bg-slate-50"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">
                  {attempt.student.name
                    .split(" ")
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    {attempt.student.name}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {attempt.test.title} · {attempt.test.class.name} ·{" "}
                    {formatDateTime(attempt.submittedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="badge bg-amber-50 text-amber-700">
                    {attempt.answers.length} answer
                    {attempt.answers.length === 1 ? "" : "s"} left
                  </span>
                  <span className="btn-primary btn-sm">
                    Grade <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="section-title">Recently graded</h2>
            <p className="text-xs text-slate-500">Final results and scores.</p>
          </div>
          <Link
            href="/admin/tests"
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View tests
          </Link>
        </div>

        {recent.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No graded attempts yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Test</th>
                  <th>Score</th>
                  <th>Graded</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {recent.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="font-medium text-slate-900">
                      {attempt.student.name}
                    </td>
                    <td>
                      <p className="text-sm">{attempt.test.title}</p>
                      <p className="text-xs text-slate-500">
                        {attempt.test.class.name}
                      </p>
                    </td>
                    <td>
                      <span className="font-semibold text-slate-900">
                        {formatMarks(attempt.totalMarks)}/{formatMarks(attempt.maxMarks)}
                      </span>
                      <span className="ml-1 text-xs text-slate-500">
                        ({percent(attempt.totalMarks, attempt.maxMarks)}%)
                      </span>
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDateTime(attempt.gradedAt)}
                    </td>
                    <td>
                      <StatusBadge status={attempt.status} />
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/admin/grading/${attempt.id}`}
                        className="btn-secondary btn-sm"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
