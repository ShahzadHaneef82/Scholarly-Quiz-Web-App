import { FileText } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Alert, PageHeader } from "@/components/ui";
import { StudentResultSheetDocument } from "@/components/student-result-sheet";
import { getStudentResultSheet } from "@/lib/result-sheet-data";
import { validateResultSheetDateRange } from "@/lib/result-sheet";
import { ResultSheetFilters } from "./result-sheet-filters";

export const metadata = { title: "Result sheets" };

type Search = {
  studentId?: string;
  subjectId?: string;
  from?: string;
  to?: string;
};

function classLabel(name: string, section: string | null) {
  return section ? `${name} — ${section}` : name;
}

export default async function ResultSheetsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const [students, subjects] = await Promise.all([
    db.user.findMany({
      where: { role: "student" },
      orderBy: { name: "asc" },
      include: { class: true },
    }),
    db.subject.findMany({
      orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
      include: { class: true },
    }),
  ]);

  const studentOptions = students.map((student) => ({
    id: student.id,
    name: student.name,
    classId: student.classId,
    classLabel: student.class
      ? classLabel(student.class.name, student.class.section)
      : "No class",
  }));
  const subjectOptions = subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    classId: subject.classId,
    classLabel: classLabel(subject.class.name, subject.class.section),
  }));

  const studentId = params.studentId?.trim() || "";
  const subjectId = params.subjectId?.trim() || "";
  const from = params.from?.trim() || "";
  const to = params.to?.trim() || "";
  const dateError = validateResultSheetDateRange(from, to);
  const data =
    studentId && !dateError
      ? await getStudentResultSheet({ studentId, subjectId, from, to })
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Reports"
        title="Result sheets"
        description="Preview a student's graded results across all subjects or a selected subject, narrow them to a date range, and download the sheet as a PDF."
      />

      <ResultSheetFilters
        key={[studentId, subjectId, from, to].join("|")}
        students={studentOptions}
        subjects={subjectOptions}
        initial={{ studentId, subjectId, from, to }}
      />

      {!studentId ? (
        <div className="card card-pad flex items-start gap-3 text-sm text-slate-600">
          <FileText className="mt-0.5 h-5 w-5 shrink-0 text-indigo-500" />
          <div>
            <p className="font-semibold text-slate-900">
              Choose a student to build a result sheet
            </p>
            <p className="mt-1 leading-6 text-slate-500">
              Pick a subject or a date range to narrow the results, then preview
              the sheet here or download it as a PDF.
            </p>
          </div>
        </div>
      ) : null}

      {studentId && !dateError && !data ? (
        <div className="mb-5">
          <Alert tone="red">
            Student not found. Choose a student from the list above.
          </Alert>
        </div>
      ) : null}

      {data ? <StudentResultSheetDocument {...data} /> : null}
    </>
  );
}
