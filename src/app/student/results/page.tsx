import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Hourglass,
  Target,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import {
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import {
  formatDate,
  formatDateTime,
  formatMarks,
  percent,
} from "@/lib/format";

export const metadata = { title: "My results" };

export default async function ResultsPage() {
  const student = await requireStudent();

  const attempts = await db.attempt.findMany({
    where: { studentId: student.id },
    orderBy: { startedAt: "desc" },
    include: { test: { include: { class: true } } },
  });

  const graded = attempts.filter((attempt) => attempt.status === "graded");
  const pending = attempts.filter((attempt) => attempt.status === "grading");
  const inProgress = attempts.filter((attempt) => attempt.status === "in_progress");
  const average =
    graded.length > 0
      ? Math.round(
          graded.reduce(
            (sum, attempt) => sum + percent(attempt.totalMarks, attempt.maxMarks),
            0,
          ) / graded.length,
        )
      : null;
  const best =
    graded.length > 0
      ? graded.reduce((top, attempt) =>
          percent(attempt.totalMarks, attempt.maxMarks) >
          percent(top.totalMarks, top.maxMarks)
            ? attempt
            : top,
        )
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Progress"
        title="My results"
        description="Every test you have started, with scores and grading status."
        action={
          <Link href="/student" className="btn-secondary">
            <BookOpenCheck className="h-4 w-4" /> Dashboard
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Tests started"
          value={attempts.length}
          hint={`${inProgress.length} in progress`}
          icon={BookOpenCheck}
          tone="indigo"
        />
        <StatCard
          label="Graded"
          value={graded.length}
          hint="Final scores available"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          label="Awaiting grading"
          value={pending.length}
          hint="Written answers under review"
          icon={Hourglass}
          tone="amber"
        />
        <StatCard
          label="Average score"
          value={average == null ? "—" : `${average}%`}
          hint={
            best
              ? `Best ${percent(best.totalMarks, best.maxMarks)}%`
              : "No graded tests yet"
          }
          icon={Target}
          tone="blue"
        />
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="section-title">Attempt history</h2>
          <p className="text-xs text-slate-500">
            {attempts.length} attempt{attempts.length === 1 ? "" : "s"}
          </p>
        </div>

        {attempts.length === 0 ? (
          <EmptyState
            icon={Award}
            title="No results yet"
            description="Once you start a test, your attempt and result will appear here."
            action={
              <Link href="/student" className="btn-primary">
                View assigned tests
              </Link>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Started</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Submitted</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <p className="font-semibold text-slate-900">
                        {attempt.test.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {attempt.test.class.name}
                      </p>
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDate(attempt.startedAt)}
                    </td>
                    <td>
                      <StatusBadge status={attempt.status} />
                    </td>
                    <td>
                      {attempt.status === "graded" ? (
                        <span className="font-semibold text-slate-900">
                          {formatMarks(attempt.totalMarks)}/
                          {formatMarks(attempt.maxMarks)}
                          <span className="ml-1 text-xs font-normal text-slate-500">
                            ({percent(attempt.totalMarks, attempt.maxMarks)}%)
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDateTime(attempt.submittedAt)}
                    </td>
                    <td className="text-right">
                      <Link
                        href={
                          attempt.status === "in_progress"
                            ? `/student/attempt/${attempt.id}`
                            : `/student/results/${attempt.id}`
                        }
                        className="btn-secondary btn-sm"
                      >
                        {attempt.status === "in_progress"
                          ? "Continue"
                          : attempt.status === "graded"
                            ? "Review"
                            : "View"}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
        <Clock3 className="h-3.5 w-3.5" />
        Results are released only after all written answers on a test are graded.
      </div>
    </>
  );
}
