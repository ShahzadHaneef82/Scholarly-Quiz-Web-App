import Link from "next/link";
import type { Prisma } from "@prisma/client";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  FileText,
  GraduationCap,
  Hourglass,
  PlayCircle,
  Sparkles,
  Target,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import {
  Badge,
  EmptyState,
  PageHeader,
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
import { primarySubject, summarizeScope } from "@/lib/scope";

export const metadata = { title: "Student dashboard" };

const TEST_INCLUDE = {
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
  _count: { select: { questions: true } },
} satisfies Prisma.TestInclude;

const STATE_ORDER: Record<string, number> = {
  in_progress: 0,
  available: 0,
  grading: 1,
  graded: 1,
  upcoming: 2,
  closed: 3,
};

export default async function StudentDashboardPage() {
  const student = await requireStudent();

  const [assignments, attempts, performance] = await Promise.all([
    db.testAssignment.findMany({
      where: { studentId: student.id, test: { status: { not: "draft" } } },
      orderBy: { assignedAt: "desc" },
      include: { test: { include: TEST_INCLUDE } },
    }),
    db.attempt.findMany({
      where: { studentId: student.id },
      orderBy: { startedAt: "desc" },
      include: { test: true },
    }),
    getStudentPerformance(student.id),
  ]);

  // Fallback for a student created outside the app: whole-class tests that
  // include future students still reach them even without an assignment row.
  const classWideTests = student.classId
    ? await db.test.findMany({
        where: {
          classId: student.classId,
          assignmentMode: "class_all",
          status: "published",
          assignments: { none: { studentId: student.id } },
        },
        orderBy: { publishedAt: "desc" },
        include: TEST_INCLUDE,
      })
    : [];

  const assignedTests = [
    ...assignments.map((assignment) => ({
      test: assignment.test,
      assignedAt: assignment.assignedAt,
    })),
    ...classWideTests.map((test) => ({
      test,
      assignedAt: test.publishedAt ?? test.createdAt,
    })),
  ];

  const attemptByTest = new Map(attempts.map((attempt) => [attempt.testId, attempt]));
  const now = new Date();

  const graded = attempts.filter((attempt) => attempt.status === "graded");
  const pending = attempts.filter((attempt) => attempt.status === "grading");
  const average =
    graded.length > 0
      ? Math.round(
          graded.reduce(
            (sum, attempt) => sum + percent(attempt.totalMarks, attempt.maxMarks),
            0,
          ) / graded.length,
        )
      : null;

  const cards = assignedTests.map((assignment) => {
    const test = assignment.test;
    const attempt = attemptByTest.get(test.id) ?? null;
    const closed =
      test.status === "closed" ||
      (test.availableUntil != null && test.availableUntil < now);
    const upcoming = test.availableFrom != null && test.availableFrom > now;
    const scope = summarizeScope(test.scopeTopics).label;

    let state:
      | "in_progress"
      | "grading"
      | "graded"
      | "available"
      | "upcoming"
      | "closed" = "available";

    if (attempt) {
      state =
        attempt.status === "graded"
          ? "graded"
          : attempt.status === "grading"
            ? "grading"
            : "in_progress";
    } else if (closed) state = "closed";
    else if (upcoming) state = "upcoming";

    return {
      test,
      attempt,
      scope,
      state,
      closed,
      upcoming,
      assignedAt: assignment.assignedAt,
    };
  });

  const subjectByTestId = new Map(
    assignedTests.map((assignment) => [
      assignment.test.id,
      primarySubject(assignment.test.scopeTopics),
    ]),
  );

  const groupsById = new Map<
    string,
    { id: string; name: string; cards: typeof cards }
  >();
  for (const card of cards) {
    const subject = subjectByTestId.get(card.test.id) ?? {
      id: "general",
      name: "General",
    };
    let group = groupsById.get(subject.id);
    if (!group) {
      group = { id: subject.id, name: subject.name, cards: [] };
      groupsById.set(subject.id, group);
    }
    group.cards.push(card);
  }

  const groups = [...groupsById.values()]
    .map((group) => ({
      ...group,
      cards: group.cards.slice().sort(
        (left, right) =>
          STATE_ORDER[left.state] - STATE_ORDER[right.state] ||
          right.assignedAt.getTime() - left.assignedAt.getTime(),
      ),
    }))
    .sort((left, right) => {
      if (left.id === "mixed") return 1;
      if (right.id === "mixed") return -1;
      return left.name.localeCompare(right.name);
    });

  const subjectAverageById = new Map(
    performance.subjects.map((subject) => [subject.id, subject.percentage]),
  );

  return (
    <>
      <PageHeader
        eyebrow={student.className ?? "Student portal"}
        title={`Hello, ${student.name.split(" ")[0]}`}
        description="Your assigned tests, pending assessments, and results — all in one place."
        action={
          <Link href="/student/results" className="btn-secondary">
            <Award className="h-4 w-4" /> All results
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Assigned tests"
          value={cards.length}
          hint="From your teachers"
          icon={FileText}
          tone="indigo"
        />
        <StatCard
          label="To do"
          value={cards.filter((card) => card.state === "available" || card.state === "in_progress").length}
          hint="Available or in progress"
          icon={PlayCircle}
          tone="blue"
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
          hint={`${graded.length} graded test${graded.length === 1 ? "" : "s"}`}
          icon={Target}
          tone="green"
        />
      </div>

      <div className="mt-6">
        <SubjectChapterPerformance
          subjects={performance.subjects}
          chapters={performance.chapters}
          pendingCount={pending.length}
        />
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Your tests</h2>
            <p className="text-sm text-slate-500">
              Grouped by subject — start a test when you&apos;re ready.
            </p>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="card">
            <EmptyState
              icon={BookOpenCheck}
              title="No tests assigned yet"
              description="When your teacher publishes a test for your class, it will appear here."
            />
          </div>
        ) : (
          <div className="space-y-8">
            {groups.map((group) => {
              const subjectAverage = subjectAverageById.get(group.id) ?? null;

              return (
                <section key={group.id}>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">
                        {group.name}
                      </h3>
                      <span className="text-xs text-slate-400">
                        {group.cards.length} test
                        {group.cards.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {group.id === "mixed" ? null : subjectAverage == null ? (
                      <Badge tone="slate">No graded tests yet</Badge>
                    ) : (
                      <Badge
                        tone={
                          subjectAverage >= 75
                            ? "green"
                            : subjectAverage >= 40
                              ? "amber"
                              : "red"
                        }
                      >
                        Average {subjectAverage}%
                      </Badge>
                    )}
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {group.cards.map(({ test, attempt, scope, state, upcoming }) => {
                      if (state === "available" || state === "in_progress") {
                        return (
                          <div
                            key={test.id}
                            className="card flex flex-col p-5 ring-1 ring-indigo-100"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                                <BookOpenCheck className="h-5 w-5" />
                              </span>
                              {state === "in_progress" ? (
                                <Badge tone="blue">In progress</Badge>
                              ) : (
                                <Badge tone="green">Ready</Badge>
                              )}
                            </div>
                            <h3 className="mt-4 text-base font-bold leading-snug text-slate-900">
                              {test.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              {test.class.name} · {scope}
                            </p>

                            <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <FileText className="h-3.5 w-3.5" />{" "}
                                {test._count.questions} questions
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Award className="h-3.5 w-3.5" />{" "}
                                {formatMarks(test.totalMarks)} marks
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock3 className="h-3.5 w-3.5" /> {test.durationMinutes}{" "}
                                min
                              </span>
                            </div>

                            <div className="mt-5 flex-1" />
                            {attempt ? (
                              <Link
                                href={`/student/attempt/${attempt.id}`}
                                className="btn-primary w-full"
                              >
                                <PlayCircle className="h-4 w-4" /> Continue test
                              </Link>
                            ) : (
                              <Link
                                href={`/student/tests/${test.id}`}
                                className="btn-primary w-full"
                              >
                                View & start <ArrowRight className="h-4 w-4" />
                              </Link>
                            )}
                          </div>
                        );
                      }

                      if (state === "graded" || state === "grading") {
                        return (
                          <div key={test.id} className="card flex flex-col p-5">
                            <div className="flex items-start justify-between gap-3">
                              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                                <CheckCircle2 className="h-5 w-5" />
                              </span>
                              {attempt ? <StatusBadge status={attempt.status} /> : null}
                            </div>
                            <h3 className="mt-4 text-base font-bold leading-snug text-slate-900">
                              {test.title}
                            </h3>
                            <p className="mt-1 text-xs text-slate-500">
                              {test.class.name} · {scope}
                            </p>

                            {attempt?.status === "graded" ? (
                              <div className="mt-4 rounded-xl bg-slate-50 p-3">
                                <div className="flex items-end justify-between">
                                  <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                                      Score
                                    </p>
                                    <p className="mt-0.5 text-2xl font-bold text-slate-900">
                                      {formatMarks(attempt.totalMarks)}
                                      <span className="text-sm font-medium text-slate-400">
                                        /{formatMarks(attempt.maxMarks)}
                                      </span>
                                    </p>
                                  </div>
                                  <span className="rounded-full bg-white px-3 py-1 text-sm font-bold text-emerald-600 ring-1 ring-emerald-100">
                                    {percent(attempt.totalMarks, attempt.maxMarks)}%
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                                Submitted {formatDateTime(attempt?.submittedAt)}. Your
                                written answers are being reviewed.
                              </div>
                            )}

                            <div className="mt-4 flex-1" />
                            {attempt ? (
                              <Link
                                href={`/student/results/${attempt.id}`}
                                className="btn-secondary w-full"
                              >
                                {attempt.status === "graded"
                                  ? "View result"
                                  : "View status"}
                                <ArrowRight className="h-4 w-4" />
                              </Link>
                            ) : null}
                          </div>
                        );
                      }

                      return (
                        <div key={test.id} className="card flex flex-col p-5 opacity-80">
                          <div className="flex items-start justify-between gap-3">
                            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                              <Clock3 className="h-5 w-5" />
                            </span>
                            <Badge tone={upcoming ? "blue" : "slate"}>
                              {upcoming ? "Upcoming" : "Closed"}
                            </Badge>
                          </div>
                          <h3 className="mt-4 text-base font-bold leading-snug text-slate-900">
                            {test.title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            {test.class.name} · {scope}
                          </p>
                          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
                            {state === "upcoming"
                              ? `Opens ${formatDateTime(test.availableFrom)}`
                              : test.availableUntil
                                ? `Closed ${formatDateTime(test.availableUntil)}`
                                : "This test is closed."}
                          </div>
                          <div className="mt-4 flex-1" />
                          <button type="button" disabled className="btn-secondary w-full">
                            Not available
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="section-title">Recent results</h2>
              <p className="text-xs text-slate-500">Your latest graded assessments</p>
            </div>
            <Link
              href="/student/results"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </Link>
          </div>
          {graded.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Your graded results will appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {graded.slice(0, 5).map((attempt) => (
                <Link
                  key={attempt.id}
                  href={`/student/results/${attempt.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Award className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {attempt.test.title}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {formatDate(attempt.gradedAt)}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold text-slate-900">
                      {percent(attempt.totalMarks, attempt.maxMarks)}%
                    </span>
                    <span className="block text-xs text-slate-500">
                      {formatMarks(attempt.totalMarks)}/{formatMarks(attempt.maxMarks)}
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50 to-white p-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
            <Sparkles className="h-5 w-5" />
          </span>
          <h3 className="mt-4 font-bold text-slate-900">How your tests work</h3>
          <ul className="mt-3 space-y-2.5 text-xs leading-5 text-slate-600">
            <li className="flex gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
              Quiz questions are graded the moment you submit.
            </li>
            <li className="flex gap-2">
              <Hourglass className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              Short and long answers are reviewed by your teacher.
            </li>
            <li className="flex gap-2">
              <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />
              Your final score appears once every written answer is marked.
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-6 flex items-center gap-2 text-xs text-slate-400">
        <GraduationCap className="h-3.5 w-3.5" />
        Keep an eye on test windows — a test can close even after it has been assigned.
      </div>
    </>
  );
}
