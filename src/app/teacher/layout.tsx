import type { ReactNode } from "react";
import { requireTeacher } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard-shell";

export default async function TeacherLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await requireTeacher();
  return (
    <DashboardShell
      role="teacher"
      user={{
        name: user.name,
        email: user.email,
        className: null,
        canPrint: user.canPrint,
      }}
    >
      {children}
    </DashboardShell>
  );
}
