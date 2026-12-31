import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  ClipboardCheck,
  FileQuestion,
  GraduationCap,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import {
  Badge,
  DifficultyBadge,
  PageHeader,
  PriorityBadge,
  StatCard,
  StatusBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";
import { formatDateTime, formatMarks, percent } from "@/lib/format";

export const metadata = { title: "Admin dashboard" };

export default async function AdminDashboardPage() {
  const admin = await requireAdmin();

  const [
    studentCount,
    questionCount,
    testCount,
    pendingCount,
    difficultyGroups,
    recentTests,
    recentAttempts,
    recentQuestions,
    gradedAttempts,
  ] = await Promise.all([
    db.user.count({ where: { role: "student", active: true } }),
    db.question.count(),
    db.test.count(),
    db.attempt.count({ where: { status: "grading" } }),
    db.question.groupBy({ by: ["difficulty"], _count: { _all: true } }),
    db.test.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: {
        class: true,
        _count: { select: { questions: true, assignments: true, attempts: true } },
      },
    }),
    db.attempt.findMany({
      orderBy: { startedAt: "desc" },
      take: 6,
      include: { student: true, test: true },
    }),
    db.question.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { topic: { include: { chapter: { include: { subject: true } } } } },
    }),
    db.attempt.findMany({
      where: { status: "graded" },
      select: { totalMarks: true, maxMarks: true },
    }),
  ]);

  const difficulty = Object.fromEntries(
    difficultyGroups.map((group) => [group.difficulty, group._count._all]),
  ) as Record<string, number>;
  const totalQuestions = questionCount || 1;
  const average =
    gradedAttempts.length > 0
      ? Math.round(
          gradedAttempts.reduce(
            (sum, attempt) => sum + percent(attempt.totalMarks, attempt.maxMarks),
            0,
          ) / gradedAttempts.length,
        )
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${admin.name.split(" ")[0]}`}
        description="Everything happening across your classes, question bank, and assessments."
        action={
          <>
            <Link href="/admin/questions/new" className="btn-secondary">
              <Plus className="h-4 w-4" /> Add question
            </Link>
            <Link href="/admin/tests/new" className="btn-primary">
              <Plus className="h-4 w-4" /> Create test
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active students"
          value={studentCount}
          hint="Accounts that can receive tests"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Questions"
          value={questionCount}
          hint={`${difficulty.easy ?? 0} easy · ${difficulty.moderate ?? 0} moderate · ${difficulty.difficult ?? 0} difficult`}
          icon={FileQuestion}
          tone="indigo"
        />
        <StatCard
          label="Tests"
          value={testCount}
          hint={`${pendingCount} attempt${pendingCount === 1 ? "" : "s"} waiting for grading`}
          icon={ClipboardCheck}
          tone="violet"
        />
        <StatCard
          label="Average score"
          value={average == null ? "—" : `${average}%`}
          hint={`${gradedAttempts.length} graded attempt${gradedAttempts.length === 1 ? "" : "s"}`}
          icon={BookOpenCheck}
          tone="green"
        />
      </div>

      {pendingCount > 0 ? (
        <Link
          href="/admin/grading"
          className="mt-5 flex items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-5 shadow-sm transition hover:border-amber-300"
        >
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <BookOpenCheck className="h-5 w-5" />
            </span>
            <div>
              <p className="font-semibold text-slate-900">
                {pendingCount} attempt{pendingCount === 1 ? "" : "s"} need your review
              </p>
              <p className="text-sm text-slate-500">
                Grade short and long answers to release final results.
              </p>
            </div>
          </div>
          <ArrowRight className="h-5 w-5 shrink-0 text-amber-600" />
        </Link>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.35fr_1fr]">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="section-title">Recent tests</h2>
              <p className="text-xs text-slate-500">Latest assessments and activity</p>
            </div>
            <Link
              href="/admin/tests"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View all
            </Link>
          </div>
          {recentTests.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No tests yet.{" "}
              <Link href="/admin/tests/new" className="font-semibold text-indigo-600">
                Create your first test
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTests.map((test) => (
                <Link
                  key={test.id}
                  href={`/admin/tests/${test.id}`}
                  className="flex items-center gap-4 px-5 py-4 transition hover:bg-slate-50"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <ClipboardCheck className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {test.title}
                    </span>
                    <span className="mt-0.5 block text-xs text-slate-500">
                      {test.class.name} · {test._count.questions} questions ·{" "}
                      {formatMarks(test.totalMarks)} marks
                    </span>
                  </span>
                  <span className="hidden sm:block">
                    <StatusBadge status={test.status} />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">Question difficulty</h2>
            <p className="text-xs text-slate-500">
              Ratings blend your setup with student performance
            </p>
          </div>
          <div className="space-y-4 p-5">
            {(["easy", "moderate", "difficult"] as const).map((key) => {
              const count = difficulty[key] ?? 0;
              const width = Math.round((count / totalQuestions) * 100);
              const bar =
                key === "easy"
                  ? "bg-emerald-500"
                  : key === "moderate"
                    ? "bg-amber-500"
                    : "bg-red-500";
              return (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium capitalize text-slate-700">{key}</span>
                    <span className="text-slate-500">{count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${bar}`}
                      style={{ width: `${Math.max(count > 0 ? 4 : 0, width)}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <div className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" /> Adaptive
              </span>
              <br />
              After 5 graded attempts, a question can move between easy, moderate,
              and difficult unless you lock it.
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">Recent attempts</h2>
            <Link
              href="/admin/grading"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Grading queue
            </Link>
          </div>
          {recentAttempts.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No attempts yet. Publish a test and assign it to students.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentAttempts.map((attempt) => (
                <div
                  key={attempt.id}
                  className="flex items-center gap-4 px-5 py-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                    {attempt.student.name
                      .split(" ")
                      .map((part) => part[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {attempt.student.name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {attempt.test.title} · {formatDateTime(attempt.startedAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={attempt.status} />
                    {attempt.status === "graded" ? (
                      <p className="mt-1 text-xs font-semibold text-slate-500">
                        {formatMarks(attempt.totalMarks)}/{formatMarks(attempt.maxMarks)}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">Newest questions</h2>
            <Link
              href="/admin/questions"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Question bank
            </Link>
          </div>
          {recentQuestions.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              Your question bank is empty.{" "}
              <Link href="/admin/questions/new" className="font-semibold text-indigo-600">
                Add a question
              </Link>
              .
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentQuestions.map((question) => (
                <Link
                  key={question.id}
                  href={`/admin/questions/${question.id}/edit`}
                  className="flex items-start gap-3 px-5 py-4 transition hover:bg-slate-50"
                >
                  <span className="mt-0.5">
                    <TypeBadge type={question.type} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">
                      <BilingualText
                        clamp
                        text={question.prompt}
                        urdu={question.promptUrdu}
                      />
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500">
                      {question.topic.chapter.subject.name} · {question.topic.chapter.name}{" "}
                      · {question.topic.name}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <DifficultyBadge difficulty={question.difficulty} />
                    <PriorityBadge priority={question.priority} />
                    <SyllabusBadge syllabus={question.syllabus} />
                    <span className="text-[11px] text-slate-400">
                      {question.attemptCount} attempts
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/admin/classes"
          className="card group flex items-center gap-4 p-5 transition hover:border-indigo-200 hover:shadow-md"
        >
          <span className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">
              Curriculum
            </span>
            <span className="block text-xs text-slate-500">
              Classes, subjects, chapters, topics
            </span>
          </span>
        </Link>
        <Link
          href="/admin/students"
          className="card group flex items-center gap-4 p-5 transition hover:border-indigo-200 hover:shadow-md"
        >
          <span className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
            <Users className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">Students</span>
            <span className="block text-xs text-slate-500">
              Accounts, classes, and access
            </span>
          </span>
        </Link>
        <Link
          href="/admin/tests/new"
          className="card group flex items-center gap-4 p-5 transition hover:border-indigo-200 hover:shadow-md"
        >
          <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
            <Sparkles className="h-5 w-5" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-slate-900">
              Build a test
            </span>
            <span className="block text-xs text-slate-500">
              Auto mix by type and difficulty, or pick manually
            </span>
          </span>
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <Badge tone="slate">Tip</Badge>
        <span>
          Question difficulty updates automatically only after a fully graded
          attempt, so results and analytics stay consistent.
        </span>
      </div>
    </>
  );
}
