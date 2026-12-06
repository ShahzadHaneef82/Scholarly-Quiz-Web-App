import { KeyRound } from "lucide-react";
import { ChangePasswordForm } from "@/components/change-password-form";
import { Alert, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "Reset password" };

export default async function AccountPage() {
  const user = await requireAdmin();

  return (
    <>
      <PageHeader
        eyebrow="Account"
        title="Reset password"
        description="Change the password you use to sign in to the admin console. Other devices signed in as this admin will be signed out."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="card card-pad">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="section-title">Change password</h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your current password, then choose a new one.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <ChangePasswordForm />
          </div>
        </div>

        <div className="space-y-6">
          <div className="card card-pad">
            <h2 className="section-title">Signed in as</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Name
                </dt>
                <dd className="mt-0.5 font-medium text-slate-900">{user.name}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Email
                </dt>
                <dd className="mt-0.5 break-all font-medium text-slate-900">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
                  Role
                </dt>
                <dd className="mt-0.5 font-medium text-slate-900">Administrator</dd>
              </div>
            </dl>
          </div>

          <Alert tone="blue">
            Use at least 8 characters. After the password changes, any other
            devices signed in as this admin will be signed out.
          </Alert>
        </div>
      </div>
    </>
  );
}
