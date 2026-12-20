import Link from "next/link";
import { ArrowLeft, UserPlus } from "lucide-react";
import { createTeacher } from "@/actions/teachers";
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
        <p className="text-xs text-slate-400">
          Subjects can be assigned after the account is created.
        </p>
        <button type="submit" className="btn-primary w-full mt-4">
          <UserPlus className="h-4 w-4 mr-2" /> Create teacher account
        </button>
      </form>
    </>
  );
}
