import Link from "next/link";
import type { ReactNode } from "react";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileQuestion,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LibraryBig,
  LogOut,
  Presentation,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { DashboardNav } from "@/components/dashboard-nav";
import { MobileMenu } from "@/components/mobile-menu";

type NavEntry = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
};

const ADMIN_NAV: NavEntry[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/classes", label: "Curriculum", icon: LibraryBig },
  { href: "/admin/questions", label: "Question bank", icon: FileQuestion },
  { href: "/admin/quiz-slides", label: "Quiz slides", icon: Presentation },
  { href: "/admin/import", label: "Import", icon: Upload },
  { href: "/admin/tests", label: "Tests", icon: ClipboardCheck },
  { href: "/admin/grading", label: "Grading", icon: BookOpen },
  { href: "/admin/results", label: "Result sheets", icon: FileText },
  { href: "/admin/students", label: "Students", icon: Users },
  { href: "/admin/teachers", label: "Teachers", icon: Users },
  { href: "/admin/account", label: "Reset password", icon: KeyRound },
];

const STUDENT_NAV: NavEntry[] = [
  { href: "/student", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/student/results", label: "My results", icon: BarChart3 },
];

const TEACHER_NAV: NavEntry[] = [
  { href: "/teacher/review", label: "Review questions", icon: FileQuestion, exact: true },
  { href: "/teacher/print", label: "Print test", icon: ClipboardCheck },
];

export function DashboardShell({
  user,
  role,
  children,
}: {
  user: {
    name: string;
    email: string;
    className: string | null;
    canPrint?: boolean;
  };
  role: "admin" | "student" | "teacher";
  children: ReactNode;
}) {
  const baseNav =
    role === "admin"
      ? ADMIN_NAV
      : role === "teacher"
        ? TEACHER_NAV
        : STUDENT_NAV;
  const nav =
    role === "teacher" && user.canPrint === false
      ? baseNav.filter((item) => item.href !== "/teacher/print")
      : baseNav;
  const homeHref =
    role === "admin"
      ? "/admin"
      : role === "teacher"
        ? "/teacher/review"
        : "/student";
  const portalLabel =
    role === "admin"
      ? "Admin console"
      : role === "teacher"
        ? "Teacher portal"
        : "Student portal";
  const navItems = nav.map((item) => {
    const Icon = item.icon;
    return {
      href: item.href,
      label: item.label,
      exact: item.exact,
      icon: <Icon className="h-4.5 w-4.5" />,
    };
  });

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const navContent = (
    <>
      <Link
        href={homeHref}
        className="flex items-center gap-3 px-5 py-6"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-950/30">
          <GraduationCap className="h-5 w-5" />
        </span>
        <span>
          <span className="block text-base font-bold tracking-tight text-white">
            Scholarly
          </span>
          <span className="block text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">
            {portalLabel}
          </span>
        </span>
      </Link>

      <DashboardNav items={navItems} />

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-400/20 text-xs font-bold text-indigo-200">
            {initials}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-white">
              {user.name}
            </span>
            <span className="block truncate text-xs text-slate-400">
              {role === "admin"
                ? "Administrator"
                : role === "teacher"
                  ? "Subject teacher"
                  : user.className ?? "Student"}
            </span>
          </span>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <LogOut className="h-4.5 w-4.5" />
            Sign out
          </button>
        </form>
      </div>
    </>
  );

  return (
    <div className="min-h-screen lg:flex print:block print:min-h-0">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-slate-950 lg:flex print:hidden">
        {navContent}
      </aside>

      <div className="flex min-h-screen w-full flex-col lg:pl-64 print:min-h-0 print:pl-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 lg:px-8 print:hidden">
          <div className="flex items-center gap-3">
            <MobileMenu>{navContent}</MobileMenu>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              <GraduationCap className="h-4 w-4 text-indigo-500" />
              <span>
                {role === "admin"
                  ? "Manage your classes, tests and grading"
                  : role === "teacher"
                    ? "Review and verify questions for your subjects"
                    : "Your tests and results, all in one place"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {role === "student" && user.className ? (
              <span className="hidden rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 sm:inline-flex">
                {user.className}
              </span>
            ) : null}
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              {initials}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:mx-0 print:max-w-none print:flex-none print:p-0">
          {children}
        </main>
      </div>
    </div>
  );
}
