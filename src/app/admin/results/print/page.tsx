import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getStudentResultSheet } from "@/lib/result-sheet-data";
import { validateResultSheetDateRange } from "@/lib/result-sheet";
import { StudentResultSheetDocument } from "@/components/student-result-sheet";
import { PrintControls } from "@/components/print-controls";

type Search = {
  studentId?: string;
  subjectId?: string;
  from?: string;
  to?: string;
  print?: string;
};

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const studentId = params.studentId?.trim();
  if (!studentId) return { title: "Result sheet" };

  const student = await db.user.findFirst({
    where: { id: studentId, role: "student" },
    select: { name: true },
  });

  return {
    title: student ? `${student.name} — Result sheet` : "Result sheet",
  };
}

export default async function ResultSheetPrintPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const studentId = params.studentId?.trim() || "";
  const subjectId = params.subjectId?.trim() || "";
  const from = params.from?.trim() || "";
  const to = params.to?.trim() || "";

  if (!studentId || validateResultSheetDateRange(from, to)) notFound();

  const data = await getStudentResultSheet({
    studentId,
    subjectId,
    from,
    to,
  });
  if (!data) notFound();

  const backParams = new URLSearchParams();
  backParams.set("studentId", studentId);
  if (data.sheet.subjectId) backParams.set("subjectId", data.sheet.subjectId);
  if (from) backParams.set("from", from);
  if (to) backParams.set("to", to);
  const backHref = `/admin/results?${backParams.toString()}`;

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to result sheets
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="text-xs text-slate-500">
            Choose <span className="font-semibold">Save as PDF</span> in the
            print dialog.
          </p>
          <PrintControls autoPrint={params.print === "1"} />
        </div>
      </div>

      <StudentResultSheetDocument {...data} />
    </div>
  );
}
