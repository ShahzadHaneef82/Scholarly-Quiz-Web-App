import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  ListChecks,
  LockKeyhole,
  Shuffle,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { closeTest, deleteTest, publishTest } from "@/actions/tests";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import {
  Alert,
  BackLink,
  Badge,
  DifficultyBadge,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  TypeBadge,
} from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import {
  formatDateTime,
  formatMarks,
  formatPercent,
  percent,
} from "@/lib/format";
import { summarizeScope } from "@/lib/scope";

export const metadata = { title: "Test details" };

export default async function TestDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireAdmin();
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
      createdBy: true,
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
      assignments: { include: { student: true }, orderBy: { assignedAt: "asc" } },
      attempts: {
        include: { student: true },
        orderBy: { startedAt: "desc" },
      },
    },
  });

  if (!test) notFound();

  const pendingAttempts = test.attempts.filter(
    (attempt) => attempt.status === "grading",
  ).length;
  const gradedAttempts = test.attempts.filter(
    (attempt) => attempt.status === "graded",
  );
  const average =
    gradedAttempts.length > 0
      ? Math.round(
          gradedAttempts.reduce(
            (sum, attempt) => sum + percent(attempt.totalMarks, attempt.maxMarks),
            0,
          ) / gradedAttempts.length,
        )
      : null;

  const scope = summarizeScope(test.scopeTopics).label;

  return (
    <>
      <BackLink href="/admin/tests">Back to tests</BackLink>
      <PageHeader
        eyebrow={`${test.class.name}${test.class.section ? ` — ${test.class.section}` : ""}`}
        title={test.title}
        description={`${scope} · ${test.questions.length} questions · ${formatMarks(test.totalMarks)} marks`}
        action={
          <>
            <StatusBadge status={test.status} />
            {test.status === "draft" ? (
              <form action={publishTest.bind(null, test.id)}>
                <SubmitButton pendingText="Publishing…">
                  <CheckCircle2 className="h-4 w-4" /> Publish
                </SubmitButton>
              </form>
            ) : null}
            {test.status === "published" ? (
              <form action={closeTest.bind(null, test.id)}>
                <SubmitButton variant="secondary" pendingText="Closing…">
                  <XCircle className="h-4 w-4" /> Close test
                </SubmitButton>
              </form>
            ) : null}
            {test.status === "draft" ? (
              <form action={deleteTest.bind(null, test.id)}>
                <ConfirmSubmit
                  message="Delete this draft test? This cannot be undone."
                  pendingText="Deleting…"
                  small={false}
                >
                  <Trash2 className="h-4 w-4" /> Delete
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

      {test.status === "draft" ? (
        <div className="mb-5">
          <Alert tone="amber">
            This test is a draft and is not visible to students. Publish it when you
            are ready.
          </Alert>
        </div>
      ) : null}

      {pendingAttempts > 0 ? (
        <Link
          href="/admin/grading"
          className="mb-5 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 transition hover:border-amber-300"
        >
          <div>
            <p className="font-semibold text-amber-900">
              {pendingAttempts} submitted attempt{pendingAttempts === 1 ? "" : "s"} need
              grading
            </p>
            <p className="text-sm text-amber-800/70">
              Written answers must be marked before final results are released.
            </p>
          </div>
          <ListChecks className="h-5 w-5 text-amber-600" />
        </Link>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Questions"
          value={test.questions.length}
          hint={`${formatMarks(test.totalMarks)} total marks`}
          icon={ListChecks}
          tone="indigo"
        />
        <StatCard
          label="Assigned students"
          value={test.assignments.length}
          hint={test.assignmentMode === "class" ? "Whole class" : "Selected students"}
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Attempts"
          value={test.attempts.length}
          hint={`${pendingAttempts} awaiting grading`}
          icon={BarChart3}
          tone="violet"
        />
        <StatCard
          label="Class average"
          value={average == null ? "—" : `${average}%`}
          hint={`${gradedAttempts.length} graded`}
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="section-title">Questions</h2>
              <p className="text-xs text-slate-500">
                Question performance is calculated across all graded attempts.
              </p>
            </div>
            {test.questions.length === 0 ? (
              <EmptyState
                icon={ListChecks}
                title="No questions on this test"
                description="Draft tests without questions cannot be published."
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {test.questions.map((item, index) => {
                  const question = item.question;
                  const marks = item.marks ?? question.marks;
                  return (
                    <div key={item.id} className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">
                          {index + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-slate-900">
                            <BilingualText
                              text={question.prompt}
                              urdu={question.promptUrdu}
                            />
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {question.topic.chapter.subject.name} ·{" "}
                            {question.topic.chapter.name} · {question.topic.name}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <TypeBadge type={question.type} />
                            <DifficultyBadge difficulty={question.difficulty} />
                            <span className="text-xs text-slate-400">
                              {formatMarks(marks)} marks · {question.attemptCount} attempts
                              {question.pValue != null
                                ? ` · p ${formatPercent(question.pValue * 100)}`
                                : ""}
                            </span>
                            {question.difficultyLocked ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                                <LockKeyhole className="h-3 w-3" /> locked
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="section-title">Student results</h2>
              <p className="text-xs text-slate-500">
                {test.assignments.length} assigned · {test.attempts.length} started
              </p>
            </div>
            {test.attempts.length === 0 ? (
              <EmptyState
                icon={BarChart3}
                title="No attempts yet"
                description={
                  test.status === "published"
                    ? "Students will appear here as soon as they start the test."
                    : "Publish the test and assign students to collect results."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Status</th>
                      <th>Score</th>
                      <th>Submitted</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {test.attempts.map((attempt) => (
                      <tr key={attempt.id}>
                        <td>
                          <p className="font-medium text-slate-900">
                            {attempt.student.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {attempt.student.email}
                          </p>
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
                          {attempt.status === "grading" ? (
                            <Link
                              href={`/admin/grading/${attempt.id}`}
                              className="btn-primary btn-sm"
                            >
                              Grade
                            </Link>
                          ) : attempt.status === "graded" ? (
                            <Link
                              href={`/admin/grading/${attempt.id}`}
                              className="btn-secondary btn-sm"
                            >
                              Review
                            </Link>
                          ) : (
                            <span className="text-xs text-slate-400">In progress</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="card card-pad">
            <h2 className="section-title">Test settings</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Clock3 className="h-4 w-4" /> Duration
                </dt>
                <dd className="font-semibold text-slate-900">
                  {test.durationMinutes} min
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Shuffle className="h-4 w-4" /> Shuffle
                </dt>
                <dd className="font-semibold text-slate-900">
                  {test.shuffleQuestions ? "Yes" : "No"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <CheckCircle2 className="h-4 w-4" /> Show answers
                </dt>
                <dd className="font-semibold text-slate-900">
                  {test.showAnswers ? "Yes" : "No"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Build mode</dt>
                <dd>
                  <Badge tone={test.mode === "auto" ? "violet" : "slate"}>
                    {test.mode === "auto" ? "Auto mix" : "Manual"}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <CalendarClock className="h-4 w-4" /> Window
                </dt>
                <dd className="text-right text-xs text-slate-600">
                  {test.availableFrom || test.availableUntil
                    ? `${formatDateTime(test.availableFrom)} → ${formatDateTime(test.availableUntil)}`
                    : "Always open"}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Created by</dt>
                <dd className="text-xs font-medium text-slate-700">
                  {test.createdBy.name}
                </dd>
              </div>
            </dl>
          </div>

          <div className="card card-pad">
            <h2 className="section-title">Assigned students</h2>
            <p className="mt-1 text-xs text-slate-500">
              {test.assignmentMode === "class"
                ? "Everyone active in the class at publish time."
                : "Hand-picked students."}
            </p>
            {test.assignments.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                No students assigned. Add students to the class, then publish.
              </p>
            ) : (
              <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                {test.assignments.map((assignment) => (
                  <div
                    key={assignment.id}
                    className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                      {assignment.student.name
                        .split(" ")
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join("")}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium text-slate-700">
                      {assignment.student.name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs leading-5 text-slate-500">
            <p className="font-semibold text-slate-700">Results & difficulty</p>
            <p className="mt-1">
              Scores are released only after all written answers are graded. Each
              finalized attempt feeds the question difficulty engine.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
