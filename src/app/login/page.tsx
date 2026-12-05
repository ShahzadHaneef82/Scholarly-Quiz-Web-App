import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardList, LineChart } from "lucide-react";
import { LoginForm } from "@/components/login-form";
import { getCurrentUser } from "@/lib/auth";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/student");

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[30rem] w-[30rem] rounded-full bg-violet-600/20 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-2 lg:gap-16">
        <div className="hidden text-white lg:block">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-indigo-300">
            Teach · Assess · Improve
          </p>
          <h2 className="mt-4 max-w-lg text-4xl font-bold leading-tight tracking-tight">
            A calmer way to run assessments and understand every learner.
          </h2>
          <p className="mt-5 max-w-md text-base leading-7 text-slate-300">
            Build tests from your curriculum, auto-grade quizzes, review written
            answers, and let question difficulty adapt to real student performance.
          </p>

          <div className="mt-10 space-y-5">
            <div className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <ClipboardList className="h-5 w-5 text-indigo-300" />
              </span>
              <div>
                <p className="font-semibold">Two ways to build a test</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  Pick questions manually, or request 4 easy and 3 difficult ones.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <CheckCircle2 className="h-5 w-5 text-emerald-300" />
              </span>
              <div>
                <p className="font-semibold">Instant quiz grading</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  MCQs are scored automatically; written answers wait for you.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                <LineChart className="h-5 w-5 text-amber-300" />
              </span>
              <div>
                <p className="font-semibold">Questions that learn</p>
                <p className="mt-0.5 text-sm text-slate-400">
                  Difficulty re-rates itself from attempts, with an admin override.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
