import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BarChart3,
  KeyRound,
  Trash2,
  UserRound,
} from "lucide-react";
import { deleteStudent, updateStudent } from "@/actions/students";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  Alert,
  BackLink,
  Badge,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { formatDateTime, formatMarks, percent } from "@/lib/format";

export const metadata = { title: "Edit student" };

export default async function EditStudentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const [student, classes] = await Promise.all([
    db.user.findUnique({
      where: { id },
      include: {
        class: true,
        attempts: {
          orderBy: { startedAt: "desc" },
          take: 15,
          include: { test: true },
        },
      },
    }),
    db.schoolClass.findMany({ orderBy: { name: "asc" } }),
  ]);

  if (!student || student.role !== "student") notFound();

  return (
    <>
      <BackLink href="/admin/students">Back to students</BackLink>
      <PageHeader
        eyebrow="Student account"
        title={student.name}
        description={student.email}
        action={
          <>
            <Badge tone={student.active ? "green" : "slate"}>
              {student.active ? "Active" : "Inactive"}
            </Badge>
            <Link
              href={`/admin/students/${student.id}`}
              className="btn-secondary"
            >
              <BarChart3 className="h-4 w-4" /> Progress
            </Link>
          </>
        }
      />

      {query.success ? (
        <div className="mb-5"><Alert tone="green">{query.success}</Alert></div>
      ) : null}
      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="card card-pad">
          <h2 className="section-title">Account details</h2>
          <form action={updateStudent} className="mt-5 space-y-4">
            <input type="hidden" name="id" value={student.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="edit-name">Full name</label>
                <input
                  id="edit-name"
                  name="name"
                  className="input"
                  defaultValue={student.name}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="edit-email">Email</label>
                <input
                  id="edit-email"
                  name="email"
                  type="email"
                  className="input"
                  defaultValue={student.email}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="edit-class">Class</label>
                <select
                  id="edit-class"
                  name="classId"
                  className="select"
                  defaultValue={student.classId ?? ""}
                  required
                >
                  <option value="">Select class</option>
                  {classes.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.name}
                      {schoolClass.section ? ` — ${schoolClass.section}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="edit-password">
                  <KeyRound className="mr-1 inline h-3.5 w-3.5" /> New password
                </label>
                <input
                  id="edit-password"
                  name="password"
                  type="text"
                  className="input"
                  placeholder="Leave blank to keep current"
                  minLength={8}
                />
                <p className="hint">Use this to reset the student&apos;s password.</p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <input
                type="checkbox"
                name="active"
                defaultChecked={student.active}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">
                  Account is active
                </span>
                <span className="block text-xs leading-5 text-slate-500">
                  Inactive students cannot sign in, but their results are kept.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
              <Link href="/admin/students" className="btn-secondary">
                Cancel
              </Link>
            </div>
          </form>
        </div>

        <div className="space-y-4">
          <div className="card card-pad">
            <h2 className="section-title">Danger zone</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Deleting removes the account and its assignments. Students with test
              results cannot be deleted — deactivate them instead.
            </p>
            <form action={deleteStudent.bind(null, student.id)} className="mt-4">
              <ConfirmSubmit
                message="Delete this student? This cannot be undone."
                pendingText="Deleting…"
                small={false}
              >
                <Trash2 className="h-4 w-4" /> Delete student
              </ConfirmSubmit>
            </form>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-5 text-indigo-900">
            <p className="font-semibold">Password changes</p>
            <p className="mt-1">
              Existing sessions remain valid. The student will use the new password the
              next time they sign in.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-6 card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="section-title">Recent attempts</h2>
            <p className="text-xs text-slate-500">
              {student.attempts.length} shown · all results are retained
            </p>
          </div>
          <Link
            href={`/admin/students/${student.id}`}
            className="text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            View all progress
          </Link>
        </div>
        {student.attempts.length === 0 ? (
          <EmptyState
            icon={UserRound}
            title="No test attempts yet"
            description="This student hasn't started an assigned test."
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
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {student.attempts.map((attempt) => (
                  <tr key={attempt.id}>
                    <td className="font-medium text-slate-900">
                      {attempt.test.title}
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
                      {attempt.status === "grading" || attempt.status === "graded" ? (
                        <Link
                          href={`/admin/grading/${attempt.id}`}
                          className="btn-secondary btn-sm"
                        >
                          {attempt.status === "grading" ? "Grade" : "Review"}
                        </Link>
                      ) : null}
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
