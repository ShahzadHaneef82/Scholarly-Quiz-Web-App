import type { ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { DashboardShell } from "@/components/dashboard-shell";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireAdmin();
  return (
    <DashboardShell
      role="admin"
      user={{ name: user.name, email: user.email, className: user.className }}
    >
      {children}
    </DashboardShell>
  );
}
