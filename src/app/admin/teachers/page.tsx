import Link from "next/link";
import { Plus, Trash2, User, Check, List } from "lucide-react";
import { deleteTeacher } from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/submit-button";

export const metadata = { title: "Teachers" };

type Search = {
  success?: string;
  error?: string;
};

export default async function TeachersPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [teachers, subjects] = await Promise.all([
    db.user.findMany({
      where: { role: "teacher" },
      orderBy: { name: "asc" },
      include: {
        teacherSubjects: {
          include: { subject: true },
        },
        _count: { select: { sessions: true } },
      },
    }),
    db.subject.findMany({
      orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
      include: {
        class: true,
        chapters: { include: { topics: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Teacher management"
        title="Subject teachers"
        description="Teachers review and verify questions for assigned subjects and generate printable test papers."
        action={
          <Link href="/admin/teachers/new" className="btn-primary">
            <Plus className="h-4 w-4" /> Add teacher
          </Link>
        }
      />

      {params.success ? (
        <div className="mb-5">
          <Alert tone="green">{params.success}</Alert>
        </div>
      ) : null}
      {params.error ? (
        <div className="mb-5">
          <Alert tone="red">{params.error}</Alert>
        </div>
      ) : null}

      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {teachers.length} teacher{teachers.length === 1 ? "" : "s"}
        </p>
      </div>

      {teachers.length === 0 ? (
        <div className="card">
          <div className="p-10 text-center text-sm text-slate-500">
            No teacher accounts yet. Add your first subject teacher.
          </div>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="w-[30%]">Teacher</th>
                <th className="w-[30%]">Subjects</th>
                <th className="w-[15%]">Status</th>
                <th className="w-[15%]">Sessions</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teachers.map((teacher) => {
                const subjectLabels = teacher.teacherSubjects.map(
                  (ts) => ts.subject.name,
                );
                return (
                  <tr key={teacher.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900">
                            {teacher.name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {teacher.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {subjectLabels.length > 0 ? (
                          <>
                            {subjectLabels.map((label) => (
                              <span
                                key={label}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-indigo-50 text-indigo-700"
                              >
                                <List className="h-3 w-3" /> {label}
                              </span>
                            ))}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            No subjects assigned
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
                        teacher.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}>
                        {teacher.active ? (
                          <>
                            <Check className="h-3 w-3" /> Active
                          </>
                        ) : (
                          <>
                            <Trash2 className="h-3 w-3" /> Inactive
                          </>
                        )}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-sm text-slate-600">
                      {teacher._count.sessions}
                    </td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/teachers/${teacher.id}/edit`}
                          className="btn-ghost btn-sm"
                        >
                          Edit
                        </Link>
                        <form action={deleteTeacher.bind(null, teacher.id)}>
                          <ConfirmSubmit
                            message="Delete this teacher account? This cannot be undone."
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

      <div className="mt-8 card p-5">
        <h3 className="mb-3 text-sm font-semibold text-slate-900">
          Available subjects for assignment
        </h3>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {subjects.map((subject) => (
            <div
              key={subject.id}
              className="p-3 rounded border border-slate-200 bg-white text-sm text-slate-700"
            >
              <p className="font-medium text-slate-900">{subject.name}</p>
              <p className="text-xs text-slate-500">
                {subject.class.name}{subject.class.section ? ` — ${subject.class.section}` : ""}
              </p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
