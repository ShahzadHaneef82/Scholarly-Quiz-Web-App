import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Trash2, UserPlus } from "lucide-react";
import { assignTeacherSubjects, removeTeacherSubject, updateTeacher, deleteTeacher } from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";

export const metadata = { title: "Edit teacher" };

type Search = {
  success?: string;
  error?: string;
};

export default async function TeacherEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const [teacher, allSubjects, assignedSubjects] = await Promise.all([
    db.user.findUnique({
      where: { id },
      include: {
        teacherSubjects: { include: { subject: { include: { class: true } } } },
      },
    }),
    db.subject.findMany({
      orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
      include: { class: true },
    }),
    db.teacherSubject.findMany({
      where: { teacherId: id },
      select: { subjectId: true },
    }),
  ]);

  if (!teacher || teacher!.role !== "teacher") {
    redirect("/admin/teachers?error=Teacher+not+found.");
  }

  const assignedIds = new Set(assignedSubjects.map((ts) => ts.subjectId));
  const unassignedSubjects = allSubjects.filter((s) => !assignedIds.has(s.id));

  return (
    <>
      <PageHeader
        eyebrow="Teacher management"
        title={teacher!.name}
        description={teacher!.email}
        action={
          <Link href="/admin/teachers" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Back to teachers
          </Link>
        }
      />

      {query.success ? (
        <div className="mb-5">
          <Alert tone="green">{query.success}</Alert>
        </div>
      ) : null}
      {query.error ? (
        <div className="mb-5">
          <Alert tone="red">{query.error}</Alert>
        </div>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <form action={updateTeacher} className="card p-5">
          <input type="hidden" name="id" value={teacher!.id} />
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500 uppercase">
              Name
            </label>
            <input
              name="name"
              defaultValue={teacher!.name}
              className="input w-full"
              required
            />
          </div>
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500 uppercase">
              Email
            </label>
            <input
              name="email"
              type="email"
              defaultValue={teacher!.email}
              className="input w-full"
              required
            />
          </div>
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500 uppercase">
              Password (leave blank to keep current)
            </label>
            <input
              name="password"
              type="password"
              className="input w-full"
              placeholder="••••••••"
            />
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input
                name="active"
                type="checkbox"
                defaultChecked={teacher!.active}
                className="checkbox"
              />
              Active account
            </label>
          </div>
          <div className="space-y-3">
            <label className="flex items-center gap-2">
              <input
                name="canPrint"
                type="checkbox"
                defaultChecked={teacher!.canPrint}
                className="checkbox"
              />
              Allow printing test papers
            </label>
            <p className="text-xs text-slate-400">
              When off, the teacher cannot open the Print test page.
            </p>
          </div>
          <button type="submit" className="btn-primary w-full mt-4">
            Save teacher
          </button>
        </form>

        <form action={assignTeacherSubjects} className="card p-5">
          <input type="hidden" name="teacherId" value={teacher!.id} />
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-500 uppercase">
              Assign subjects
            </label>
            <p className="text-xs text-slate-400">
              Teachers can review and verify questions only for assigned subjects.
            </p>
            <div className="grid gap-2">
              {unassignedSubjects.map((subject) => {
                const classLabel = subject.class.section
                  ? `${subject.class.name} — ${subject.class.section}`
                  : subject.class.name;
                return (
                  <label key={subject.id} className="flex items-center gap-2 p-2 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer">
                    <input
                      name="subjectIds"
                      type="checkbox"
                      value={subject.id}
                      className="checkbox shrink-0"
                    />
                    <span className="text-sm text-slate-700">
                      {subject.name}
                    </span>
                    <span className="ml-auto text-[10px] text-slate-400">
                      {classLabel}
                    </span>
                  </label>
                );
              })}
              {unassignedSubjects.length === 0 && (
                <p className="text-xs text-slate-400 italic">
                  All subjects already assigned.
                </p>
              )}
            </div>
          </div>
          <button type="submit" className="btn-primary w-full mt-3">
            <UserPlus className="h-4 w-4 mr-2" /> Update subjects
          </button>
        </form>

        <div className="card p-5">
          <h3 className="mb-3 text-xs font-semibold text-slate-500 uppercase">
            Currently assigned subjects
          </h3>
          <div className="space-y-2">
            {teacher!.teacherSubjects.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No subjects assigned.</p>
            ) : (
              teacher!.teacherSubjects.map((ts) => (
                <div
                  key={ts.subjectId}
                  className="flex items-center justify-between gap-2 p-2 rounded bg-indigo-50 border border-indigo-100"
                >
                  <span className="text-sm text-slate-700">
                    {ts.subject.name}
                  </span>
                  <form action={removeTeacherSubject} method="post">
                    <input type="hidden" name="teacherId" value={teacher!.id} />
                    <input
                      type="hidden"
                      name="subjectId"
                      value={ts.subjectId}
                    />
                    <button type="submit" className="!px-2 !py-1 text-red-600 hover:!bg-red-50">
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </form>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <form action={deleteTeacher.bind(null, teacher!.id)}>
        <ConfirmSubmit
          message="Delete this teacher account? This cannot be undone."
          variant="danger"
          className="w-full"
        >
          Delete teacher account
        </ConfirmSubmit>
      </form>
    </>
  );
}
