import Link from "next/link";
import {
  BarChart3,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from "lucide-react";
import { createStudent, deleteStudent } from "@/actions/students";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
  StatCard,
} from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";
import { formatDate, percent } from "@/lib/format";

export const metadata = { title: "Students" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireAdmin();
  const query = await searchParams;

  const [students, classes, gradedAttempts] = await Promise.all([
    db.user.findMany({
      where: { role: "student" },
      orderBy: { name: "asc" },
      include: {
        class: true,
        _count: { select: { attempts: true, assignments: true } },
      },
    }),
    db.schoolClass.findMany({ orderBy: { name: "asc" } }),
    db.attempt.findMany({
      where: { status: "graded", student: { role: "student" } },
      select: { studentId: true, totalMarks: true, maxMarks: true },
    }),
  ]);

  const averagesByStudent = new Map<string, { total: number; count: number }>();
  for (const attempt of gradedAttempts) {
    const entry = averagesByStudent.get(attempt.studentId) ?? {
      total: 0,
      count: 0,
    };
    entry.total += percent(attempt.totalMarks, attempt.maxMarks);
    entry.count += 1;
    averagesByStudent.set(attempt.studentId, entry);
  }

  const active = students.filter((student) => student.active).length;
  const inactive = students.length - active;

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Students"
        description="Create student accounts, manage classes and access, and open any student's full test progress and results."
      />

      {query.success ? (
        <div className="mb-5"><Alert tone="green">{query.success}</Alert></div>
      ) : null}
      {query.error ? (
        <div className="mb-5"><Alert tone="red">{query.error}</Alert></div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total students"
          value={students.length}
          hint="All student accounts"
          icon={Users}
          tone="indigo"
        />
        <StatCard
          label="Active"
          value={active}
          hint="Can receive tests"
          icon={UserCheck}
          tone="green"
        />
        <StatCard
          label="Inactive"
          value={inactive}
          hint="Cannot sign in"
          icon={UserX}
          tone="slate"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="section-title">Student accounts</h2>
            <p className="text-xs text-slate-500">
              {students.length} account{students.length === 1 ? "" : "s"} in total
            </p>
          </div>

          {students.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No students yet"
              description="Create the first student account using the form beside this list."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Tests</th>
                    <th>Average</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student) => {
                    const score = averagesByStudent.get(student.id);

                    return (
                    <tr key={student.id}>
                      <td>
                        <Link
                          href={`/admin/students/${student.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-600"
                        >
                          {student.name}
                        </Link>
                        <p className="text-xs text-slate-500">{student.email}</p>
                      </td>
                      <td>
                        {student.class ? (
                          <span className="text-sm">
                            {student.class.name}
                            {student.class.section ? ` — ${student.class.section}` : ""}
                          </span>
                        ) : (
                          <span className="text-xs text-amber-600">No class</span>
                        )}
                      </td>
                      <td>
                        <p className="text-sm font-medium">{student._count.attempts}</p>
                        <p className="text-xs text-slate-400">
                          {student._count.assignments} assigned
                        </p>
                      </td>
                      <td>
                        {score ? (
                          <>
                            <p className="text-sm font-semibold text-slate-900">
                              {Math.round(score.total / score.count)}%
                            </p>
                            <p className="text-xs text-slate-400">
                              {score.count} graded
                            </p>
                          </>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="text-xs text-slate-500">
                        {formatDate(student.createdAt)}
                      </td>
                      <td>
                        {student.active ? (
                          <Badge tone="green">Active</Badge>
                        ) : (
                          <Badge tone="slate">Inactive</Badge>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/admin/students/${student.id}`}
                            className="btn-ghost btn-sm"
                          >
                            <BarChart3 className="h-3.5 w-3.5" /> Progress
                          </Link>
                          <Link
                            href={`/admin/students/${student.id}/edit`}
                            className="btn-ghost btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </Link>
                          <form action={deleteStudent.bind(null, student.id)}>
                            <ConfirmSubmit
                              message="Delete this student account? This only works if they have no attempts."
                              variant="ghost"
                              className="!px-2 !py-1.5 text-red-600 hover:!bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </ConfirmSubmit>
                          </form>
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card card-pad xl:sticky xl:top-24 xl:self-start">
          <h2 className="section-title">Add a student</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            Students sign in with this email and password. Share the credentials with
            them directly.
          </p>

          {classes.length === 0 ? (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Create a class first.{" "}
              <Link href="/admin/classes" className="font-semibold underline">
                Go to curriculum
              </Link>
              .
            </div>
          ) : (
            <form action={createStudent} className="mt-4 space-y-3">
              <div>
                <label className="label" htmlFor="student-name">Full name</label>
                <input
                  id="student-name"
                  name="name"
                  className="input"
                  placeholder="e.g. Ayesha Khan"
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="student-email">Email</label>
                <input
                  id="student-email"
                  name="email"
                  type="email"
                  className="input"
                  placeholder="student@example.com"
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="student-password">Password</label>
                <input
                  id="student-password"
                  name="password"
                  type="text"
                  className="input"
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="student-class">Class</label>
                <select
                  id="student-class"
                  name="classId"
                  className="select"
                  required
                  defaultValue=""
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
              <SubmitButton className="w-full" pendingText="Creating…">
                <Plus className="h-4 w-4" /> Create student
              </SubmitButton>
            </form>
          )}

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">
            <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            Students can only see published tests assigned to their class or directly
            to them.
          </div>
        </div>
      </div>
    </>
  );
}
