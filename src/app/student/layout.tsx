import type { ReactNode } from "react";
import { requireStudent } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard-shell";

export default async function StudentLayout({ children }: { children: ReactNode }) {
  const user = await requireStudent();
  return (
    <DashboardShell
      role="student"
      user={{ name: user.name, email: user.email, className: user.className }}
    >
      {children}
    </DashboardShell>
  );
}
