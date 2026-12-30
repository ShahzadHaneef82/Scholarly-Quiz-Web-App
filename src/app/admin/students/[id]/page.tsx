import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  BookOpenCheck,
  ClipboardList,
  Clock3,
  FileText,
  Pencil,
  UserRound,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  Alert,
  BackLink,
  Badge,
  EmptyState,
  PageHeader,
  ScoreBar,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { SubjectChapterPerformance } from "@/components/subject-chapter-performance";
import {
  formatDate,
  formatDateTime,
  formatMarks,
  percent,
} from "@/lib/format";
import { getStudentPerformance } from "@/lib/performance";
import { summarizeScope } from "@/lib/scope";

export const metadata = { title: "Student progress" };

function ProgressStatus({ state }: { state: string }) {
  if (state === "not_started") return <Badge tone="slate">Not started</Badge>;
  if (state === "upcoming") return <Badge tone="indigo">Upcoming</Badge>;
  if (state === "closed") return <Badge tone="red">Closed</Badge>;
  if (state === "draft") return <Badge tone="slate">Draft test</Badge>;
  return <StatusBadge status={state} />;
}

export default async function StudentProgressPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [student, assignments, attempts, performance] = await Promise.all([
    db.user.findUnique({
      where: { id },
      include: { class: true },
    }),
    db.testAssignment.findMany({
      where: { studentId: id },
      orderBy: { assignedAt: "desc" },
      include: {
        test: {
          include: {
            scopeTopics: {
              include: {
                topic: {
                  include: {
                    chapter: { include: { subject: true } },
                  },
                },
              },
            },
            _count: { select: { questions: true } },
          },
        },
      },
    }),
    db.attempt.findMany({
      where: { studentId: id },
      orderBy: { startedAt: "desc" },
      include: {
        test: {
          include: {
            scopeTopics: {
              include: {
                topic: {
                  include: {
                    chapter: { include: { subject: true } },
                  },
                },
              },
            },
            _count: { select: { questions: true } },
          },
        },
        _count: { select: { answers: true } },
      },
    }),
    getStudentPerformance(id),
  ]);

  if (!student || student.role !== "student") notFound();

  const now = new Date();
  const attemptByTest = new Map(attempts.map((attempt) => [attempt.testId, attempt]));
  const assignedTestIds = new Set(assignments.map((assignment) => assignment.testId));
  const otherAttempts = attempts.filter((attempt) => !assignedTestIds.has(attempt.testId));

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

  const classLabel = student.class
    ? `${student.class.name}${student.class.section ? ` — ${student.class.section}` : ""}`
    : "No class assigned";

  const rows = assignments.map((assignment) => {
    const attempt = attemptByTest.get(assignment.testId);
    const test = assignment.test;
    const closed =
      test.status === "closed" ||
      (test.availableUntil != null && test.availableUntil < now);
    const upcoming = test.availableFrom != null && test.availableFrom > now;

    const state =
      attempt?.status ??
      (test.status === "draft"
        ? "draft"
        : closed
          ? "closed"
          : upcoming
            ? "upcoming"
            : "not_started");

    return { assignment, test, attempt, state };
  });

  return (
    <>
      <BackLink href="/admin/students">Back to students</BackLink>
      <PageHeader
        eyebrow={classLabel}
        title={student.name}
        description={`${student.email} · joined ${formatDate(student.createdAt)}`}
        action={
          <>
            <Badge tone={student.active ? "green" : "slate"}>
              {student.active ? "Active" : "Inactive"}
            </Badge>
            <Link
              href={`/admin/results?studentId=${student.id}`}
              className="btn-secondary"
            >
              <FileText className="h-4 w-4" /> Result sheet
            </Link>
            <Link
              href={`/admin/students/${student.id}/edit`}
              className="btn-secondary"
            >
              <Pencil className="h-4 w-4" /> Edit student
            </Link>
          </>
        }
      />

      {!student.active ? (
        <div className="mb-5">
          <Alert tone="amber">
            This account is inactive. The student cannot sign in, but all assignments
            and results are still available here.
          </Alert>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned tests"
          value={assignments.length}
          hint={`${attempts.length} started`}
          icon={ClipboardList}
          tone="indigo"
        />
        <StatCard
          label="Average score"
          value={average == null ? "—" : `${average}%`}
          hint={`${graded.length} graded test${graded.length === 1 ? "" : "s"}`}
          icon={BarChart3}
          tone="green"
        />
        <StatCard
          label="Awaiting grading"
          value={pending.length}
          hint="Written answers need marks"
          icon={Clock3}
          tone="amber"
        />
        <StatCard
          label="In progress"
          value={inProgress.length}
          hint="Started but not submitted"
          icon={BookOpenCheck}
          tone="blue"
        />
      </div>

      <div className="mt-6">
        <SubjectChapterPerformance
          subjects={performance.subjects}
          chapters={performance.chapters}
          pendingCount={pending.length}
        />
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="section-title">Topic averages</h2>
          <p className="text-xs text-slate-500">
            Topic-level breakdown to spot strengths and gaps
          </p>
        </div>
        {performance.topics.length === 0 ? (
          <div className="px-5 py-8 text-sm text-slate-500">
            No topic data yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Topic</th>
                  <th>Chapter</th>
                  <th>Subject</th>
                  <th>Tests</th>
                  <th>Questions</th>
                  <th>Score</th>
                  <th className="w-40">Average</th>
                </tr>
              </thead>
              <tbody>
                {performance.topics.map((topic) => (
                  <tr key={topic.id}>
                    <td className="font-medium text-slate-900">{topic.name}</td>
                    <td className="text-xs text-slate-500">{topic.chapterName}</td>
                    <td className="text-xs text-slate-500">{topic.subjectName}</td>
                    <td className="text-xs text-slate-500">{topic.testCount}</td>
                    <td className="text-xs text-slate-500">{topic.questionCount}</td>
                    <td className="text-xs text-slate-500">
                      {formatMarks(topic.awarded)}/{formatMarks(topic.maxMarks)}
                    </td>
                    <td>
                      <ScoreBar percentage={topic.percentage} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="section-title">Test progress</h2>
          <p className="text-xs text-slate-500">
            Every test assigned to this student, including not-started and in-progress
            attempts.
          </p>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title="No tests assigned"
            description="This student has not been assigned any tests yet."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Assigned</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ assignment, test, attempt, state }) => (
                  <tr key={assignment.id}>
                    <td>
                      <Link
                        href={`/admin/tests/${test.id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {test.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {summarizeScope(test.scopeTopics).label}
                      </p>
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDate(assignment.assignedAt)}
                    </td>
                    <td>
                      <ProgressStatus state={state} />
                      <p className="mt-1 text-xs text-slate-500">
                        {attempt
                          ? attempt.status === "graded"
                            ? `Graded ${formatDateTime(attempt.gradedAt)}`
                            : attempt.status === "grading"
                              ? `Submitted ${formatDateTime(attempt.submittedAt)}`
                              : `Started ${formatDateTime(attempt.startedAt)} · ${
                                  attempt._count.answers
                                }/${test._count.questions} answered`
                          : state === "closed"
                            ? test.availableUntil
                              ? `Closed ${formatDateTime(test.availableUntil)}`
                              : "Test closed"
                            : state === "upcoming"
                              ? `Opens ${formatDateTime(test.availableFrom)}`
                              : `${test._count.questions} questions`}
                      </p>
                    </td>
                    <td>
                      {attempt?.status === "graded" ? (
                        <span className="text-sm font-semibold text-slate-900">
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
                    <td className="text-right">
                      {attempt?.status === "grading" ? (
                        <Link
                          href={`/admin/grading/${attempt.id}`}
                          className="btn-primary btn-sm"
                        >
                          Grade
                        </Link>
                      ) : attempt ? (
                        <Link
                          href={`/admin/grading/${attempt.id}`}
                          className="btn-secondary btn-sm"
                        >
                          {attempt.status === "graded" ? "Review" : "View"}
                        </Link>
                      ) : (
                        <Link
                          href={`/admin/tests/${test.id}`}
                          className="btn-ghost btn-sm"
                        >
                          View test
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {otherAttempts.length > 0 ? (
        <div className="mt-6 card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">Other attempts</h2>
            <p className="text-xs text-slate-500">
              Attempts whose assignment is no longer on record.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Started</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {otherAttempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td>
                      <Link
                        href={`/admin/tests/${attempt.testId}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {attempt.test.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {summarizeScope(attempt.test.scopeTopics).label}
                      </p>
                    </td>
                    <td className="text-xs text-slate-500">
                      {formatDateTime(attempt.startedAt)}
                    </td>
                    <td>
                      <StatusBadge status={attempt.status} />
                    </td>
                    <td>
                      {attempt.status === "graded" ? (
                        <span className="text-sm font-semibold">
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
                    <td className="text-right">
                      <Link
                        href={`/admin/grading/${attempt.id}`}
                        className="btn-secondary btn-sm"
                      >
                        {attempt.status === "grading" ? "Grade" : "View"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </>
  );
}
