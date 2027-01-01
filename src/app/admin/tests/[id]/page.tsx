import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock3,
  ListChecks,
  LockKeyhole,
  Printer,
  Shuffle,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
} from "lucide-react";
import { deleteSubmittedAttempt } from "@/actions/grading";
import {
  addNewClassStudents,
  addStudentsToTest,
  deleteTest,
  publishTest,
  removeStudentFromTest,
  setNewStudentsOption,
} from "@/actions/tests";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { CloseTestDialog } from "@/components/close-test-dialog";
import {
  Alert,
  BackLink,
  Badge,
  DifficultyBadge,
  EmptyState,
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
  percent,
} from "@/lib/format";
import { summarizeScope } from "@/lib/scope";
import {
  assignmentModeHint,
  includesNewStudents,
  isAttemptSubmitted,
  isWholeClassAssignment,
} from "@/lib/test-assignment";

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
      class: {
        include: {
          students: {
            where: { role: "student", active: true },
            orderBy: { name: "asc" },
            select: { id: true, name: true, email: true },
          },
        },
      },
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
  const wholeClass = isWholeClassAssignment(test.assignmentMode);
  const followsNewStudents = includesNewStudents(test.assignmentMode);
  const assignedStudentIds = new Set(
    test.assignments.map((assignment) => assignment.studentId),
  );
  const missingClassStudents = wholeClass
    ? test.class.students.filter(
        (student) => !assignedStudentIds.has(student.id),
      )
    : [];
  const displayedStudents = followsNewStudents
    ? test.class.students.map((student) => ({
        id: student.id,
        student,
      }))
    : test.assignments.map((assignment) => ({
        id: assignment.id,
        student: assignment.student,
      }));
  const displayedStudentIds = new Set(
    displayedStudents.map((entry) => entry.student.id),
  );
  const unassignedStudents = test.class.students.filter(
    (student) => !displayedStudentIds.has(student.id),
  );
  const attemptByStudentId = new Map(
    test.attempts.map((attempt) => [attempt.studentId, attempt]),
  );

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
            {test.questions.length > 0 ? (
              <Link
                href={`/admin/tests/${test.id}/print?print=1`}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                title="Open a print-ready question paper"
              >
                <Printer className="h-4 w-4" /> Print / PDF
              </Link>
            ) : null}
            {test.status === "draft" ? (
              <form
                action={publishTest.bind(null, test.id)}
                className="flex flex-wrap items-center gap-3"
              >
                {wholeClass ? (
                  <label
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600"
                    title="Students who join this class after publishing will also receive the test"
                  >
                    <input
                      type="checkbox"
                      name="includeNewStudents"
                      defaultChecked={followsNewStudents}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                    />
                    Include new students
                  </label>
                ) : null}
                <SubmitButton pendingText="Publishing…">
                  <CheckCircle2 className="h-4 w-4" /> Publish
                </SubmitButton>
              </form>
            ) : null}
            {test.status === "published" ? (
              <CloseTestDialog testId={test.id} testTitle={test.title} />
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
          value={displayedStudents.length}
          hint={assignmentModeHint(test.assignmentMode)}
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
                            <PriorityBadge priority={question.priority} />
                            <SyllabusBadge syllabus={question.syllabus} />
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
                {displayedStudents.length} assigned · {test.attempts.length} started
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
                          <div className="flex items-center justify-end gap-2">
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
                            {isAttemptSubmitted(attempt) ? (
                              <form
                                action={deleteSubmittedAttempt.bind(null, attempt.id)}
                              >
                                <input
                                  type="hidden"
                                  name="returnTo"
                                  value={`/admin/tests/${test.id}`}
                                />
                                <ConfirmSubmit
                                  message={`Delete ${attempt.student.name}'s submitted test? Their answers and result will be permanently removed${
                                    attempt.statsApplied
                                      ? " and question statistics will be updated"
                                      : ""
                                  }. This cannot be undone.`}
                                  pendingText="Deleting…"
                                  variant="ghost"
                                  className="px-2 py-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
                                </ConfirmSubmit>
                              </form>
                            ) : null}
                          </div>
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
              {followsNewStudents
                ? "Everyone active in the class, including students who join later."
                : test.assignmentMode === "class"
                  ? "Everyone active in the class at publish time."
                  : "Hand-picked students."}
            </p>

            {followsNewStudents ? (
              <p className="mt-3 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs leading-5 text-indigo-800">
                New students who join this class automatically receive this test.
              </p>
            ) : null}

            {test.status === "published" && wholeClass ? (
              <form
                action={setNewStudentsOption.bind(
                  null,
                  test.id,
                  !followsNewStudents,
                )}
                className="mt-2"
              >
                <SubmitButton
                  variant="ghost"
                  small
                  pendingText="Saving…"
                  className="w-full justify-start px-2 text-xs"
                >
                  {followsNewStudents
                    ? "Stop including new students"
                    : "Include students who join later"}
                </SubmitButton>
              </form>
            ) : null}

            {test.status === "published" &&
            wholeClass &&
            missingClassStudents.length > 0 ? (
              <form
                action={addNewClassStudents.bind(null, test.id)}
                className="mt-3"
              >
                <SubmitButton
                  variant="secondary"
                  small
                  pendingText="Adding…"
                  className="w-full"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Add{" "}
                  {missingClassStudents.length} new student
                  {missingClassStudents.length === 1 ? "" : "s"}
                </SubmitButton>
              </form>
            ) : null}

            {test.status === "published" && unassignedStudents.length > 0 ? (
              <details className="mt-3 rounded-xl border border-slate-200 bg-white">
                <summary className="cursor-pointer px-3 py-2.5 text-xs font-semibold text-indigo-600">
                  Add students ({unassignedStudents.length})
                </summary>
                <form
                  action={addStudentsToTest.bind(null, test.id)}
                  className="border-t border-slate-100 p-3"
                >
                  <p className="text-xs leading-5 text-slate-500">
                    Choose active students from {test.class.name}
                    {test.class.section ? ` — ${test.class.section}` : ""} to
                    add to this published test.
                  </p>
                  <div className="mt-2 max-h-52 space-y-1 overflow-y-auto">
                    {unassignedStudents.map((student) => (
                      <label
                        key={student.id}
                        className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          name="studentIds"
                          value={student.id}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-700">
                            {student.name}
                          </span>
                          <span className="block truncate text-slate-400">
                            {student.email}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <SubmitButton
                    small
                    pendingText="Adding…"
                    className="mt-3 w-full"
                  >
                    <UserPlus className="h-3.5 w-3.5" /> Add selected students
                  </SubmitButton>
                </form>
              </details>
            ) : null}

            {displayedStudents.length === 0 ? (
              <p className="mt-3 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                {followsNewStudents
                  ? "No students in this class yet. Students added later will automatically receive this test."
                  : test.status === "published"
                    ? unassignedStudents.length > 0
                      ? "No students assigned yet. Use Add students above to add them."
                      : "No active students in this class yet."
                    : "No students assigned. Add students to the class, then publish."}
              </p>
            ) : (
              <>
                <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto">
                  {displayedStudents.map((assignment) => {
                    const attempt = attemptByStudentId.get(assignment.student.id);
                    const submitted = isAttemptSubmitted(attempt);
                    const removeMessage = `Remove ${assignment.student.name} from this test?${
                      attempt
                        ? " Their unsubmitted attempt and answers will be cleared."
                        : ""
                    }${
                      wholeClass
                        ? " This test will switch from whole-class assignment to selected students."
                        : ""
                    }`;
                    return (
                      <div
                        key={assignment.id}
                        className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                          {assignment.student.name
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-700">
                            {assignment.student.name}
                          </span>
                          {attempt && !submitted ? (
                            <span className="block text-[10px] font-medium text-sky-600">
                              In progress — not submitted
                            </span>
                          ) : null}
                        </span>
                        {submitted ? (
                          <span
                            className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700"
                            title="Submitted students cannot be removed"
                          >
                            Submitted
                          </span>
                        ) : (
                          <form
                            action={removeStudentFromTest.bind(null, test.id)}
                            className="shrink-0"
                          >
                            <input
                              type="hidden"
                              name="studentId"
                              value={assignment.student.id}
                            />
                            <ConfirmSubmit
                              message={removeMessage}
                              pendingText="Removing…"
                              variant="ghost"
                              small
                              className="px-2 py-1 text-red-600 hover:bg-red-50 hover:text-red-700"
                            >
                              <UserMinus className="h-3.5 w-3.5" /> Remove
                            </ConfirmSubmit>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] leading-4 text-slate-400">
                  Students can be removed until they submit the test. Removing a
                  student with an in-progress attempt clears that attempt. Submitted
                  attempts can be deleted from Student results.
                </p>
              </>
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
