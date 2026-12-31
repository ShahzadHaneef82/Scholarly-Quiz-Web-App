import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { createTeacher } from "@/actions/teachers";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";

type Search = {
  success?: string;
  error?: string;
};

export default async function NewTeacherPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const query = await searchParams;

  const subjects = await db.subject.findMany({
    orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
    include: { class: true },
  });

  return (
    <>
      <PageHeader
        eyebrow="Teacher management"
        title="Add teacher"
        description="Create a new subject teacher account. Teachers can review and verify questions for assigned subjects."
        action={
          <Link href="/admin/teachers" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Back to teachers
          </Link>
        }
      />

      {query.error ? (
        <div className="mb-5">
          <Alert tone="red">{query.error}</Alert>
        </div>
      ) : null}

      <form action={createTeacher} className="card p-5 max-w-md">
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            Full name
          </label>
          <input
            name="name"
            className="input w-full"
            placeholder="e.g. Sara Ahmed"
            required
          />
        </div>
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            Email address
          </label>
          <input
            name="email"
            type="email"
            className="input w-full"
            placeholder="teacher@school.edu"
            required
          />
        </div>
        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            Password (min 8 characters)
          </label>
          <input
            name="password"
            type="password"
            className="input w-full"
            placeholder="••••••••"
            required
          />
        </div>

        <div className="space-y-3">
          <label className="flex items-center gap-2">
            <input
              name="canPrint"
              type="checkbox"
              defaultChecked
              className="checkbox"
            />
            Allow printing test papers
          </label>
          <p className="text-xs text-slate-400">
            The teacher can be given or denied printing permission here or later
            when editing the account.
          </p>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-semibold text-slate-500 uppercase">
            Assign subjects
          </label>
          <p className="text-xs text-slate-400">
            Teachers can review and verify questions only for assigned subjects.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-60 overflow-y-auto p-2 rounded border border-slate-200 bg-slate-50">
            {subjects.map((subject) => {
              const classLabel = subject.class.section
                ? `${subject.class.name} — ${subject.class.section}`
                : subject.class.name;
              return (
                <label
                  key={subject.id}
                  className="flex items-center gap-2 p-2 rounded border border-slate-200 hover:bg-white cursor-pointer"
                >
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
            {subjects.length === 0 && (
              <p className="text-xs text-slate-400 italic col-span-full">
                No subjects available.
              </p>
            )}
          </div>
        </div>

        <button type="submit" className="btn-primary w-full mt-4">
          <UserPlus className="h-4 w-4 mr-2" /> Create teacher account
        </button>
      </form>
    </>
  );
}
