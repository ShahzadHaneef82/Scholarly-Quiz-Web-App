import { GraduationCap } from "lucide-react";
import { formatDate, formatDateTime, formatMarks } from "@/lib/format";
import type { StudentResultSheet } from "@/lib/result-sheet";

export type StudentResultSheetDocumentProps = {
  student: {
    id: string;
    name: string;
    email: string;
    class: { name: string; section: string | null } | null;
  };
  subject: { id: string; name: string } | null;
  sheet: StudentResultSheet;
  generatedAt: Date;
};

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function periodLabel(sheet: StudentResultSheet) {
  if (sheet.from && sheet.to) {
    return `${formatDay(sheet.from)} – ${formatDay(sheet.to)}`;
  }
  if (sheet.from) return `From ${formatDay(sheet.from)}`;
  if (sheet.to) return `Up to ${formatDay(sheet.to)}`;
  return "All dates";
}

function classLabel(schoolClass: { name: string; section: string | null } | null) {
  if (!schoolClass) return "No class assigned";
  return schoolClass.section
    ? `${schoolClass.name} — ${schoolClass.section}`
    : schoolClass.name;
}

export function StudentResultSheetDocument({
  student,
  subject,
  sheet,
  generatedAt,
}: StudentResultSheetDocumentProps) {
  const subjectLabel =
    sheet.subjectId && subject ? subject.name : "All subjects";

  return (
    <article className="result-sheet print-paper rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
      <header className="border-b-2 border-slate-900 pb-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
              <GraduationCap className="h-4 w-4 text-indigo-600" />
              Scholarly · Student result sheet
            </p>
            <h1 className="mt-1.5 text-2xl font-bold leading-tight text-slate-900">
              {student.name}
            </h1>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {classLabel(student.class)} · {student.email}
            </p>
          </div>
          <div className="shrink-0 text-left text-xs leading-6 text-slate-600 sm:text-right">
            <p>
              <span className="font-semibold text-slate-900">Subject:</span>{" "}
              {subjectLabel}
            </p>
            <p>
              <span className="font-semibold text-slate-900">Period:</span>{" "}
              {periodLabel(sheet)}
            </p>
            <p>
              <span className="font-semibold text-slate-900">Generated:</span>{" "}
              {formatDateTime(generatedAt)}
            </p>
          </div>
        </div>
      </header>

      <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Tests graded
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {sheet.testCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Marks obtained
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatMarks(sheet.awarded)}
            <span className="text-sm font-semibold text-slate-500">
              {" "}
              / {formatMarks(sheet.maxMarks)}
            </span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Percentage
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {sheet.percentage == null ? "—" : `${sheet.percentage}%`}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Grade
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {sheet.grade}
          </p>
        </div>
      </section>

      <section className="mt-7 break-inside-avoid">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">
          Subject summary
        </h2>
        {sheet.subjects.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-sm text-slate-500">
            No graded results match the selected filters.
          </p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 print:overflow-visible">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Subject</th>
                  <th className="px-3 py-2.5 font-semibold">Tests</th>
                  <th className="px-3 py-2.5 font-semibold">Questions</th>
                  <th className="px-3 py-2.5 font-semibold">Marks</th>
                  <th className="px-3 py-2.5 font-semibold">Percentage</th>
                  <th className="px-3 py-2.5 font-semibold">Grade</th>
                </tr>
              </thead>
              <tbody>
                {sheet.subjects.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100">
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {item.name}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{item.tests}</td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {item.questions}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {formatMarks(item.awarded)} / {formatMarks(item.maxMarks)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {item.percentage == null ? "—" : `${item.percentage}%`}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {item.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-7">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900">
          Test results
        </h2>
        {sheet.rows.length === 0 ? (
          <p className="mt-2 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            No graded results match the selected filters.
          </p>
        ) : (
          <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 print:overflow-visible">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Date</th>
                  <th className="px-3 py-2.5 font-semibold">Test</th>
                  <th className="px-3 py-2.5 font-semibold">Subject</th>
                  <th className="px-3 py-2.5 font-semibold">Marks</th>
                  <th className="px-3 py-2.5 font-semibold">Percentage</th>
                  <th className="px-3 py-2.5 font-semibold">Grade</th>
                </tr>
              </thead>
              <tbody>
                {sheet.rows.map((row) => (
                  <tr key={row.attemptId} className="border-t border-slate-100">
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {formatDate(row.date)}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {row.title}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">
                      {row.subjects.join(", ")}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {formatMarks(row.awarded)} / {formatMarks(row.maxMarks)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                      {row.percentage == null ? "—" : `${row.percentage}%`}
                    </td>
                    <td className="px-3 py-2.5 font-semibold text-slate-900">
                      {row.grade}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="mt-10 grid grid-cols-3 gap-8 text-[11px] text-slate-600">
        <p className="border-t border-slate-400 pt-1.5">Class teacher signature</p>
        <p className="border-t border-slate-400 pt-1.5">Parent / guardian</p>
        <p className="border-t border-slate-400 pt-1.5">Principal signature</p>
      </div>

      <p className="mt-6 border-t border-slate-200 pt-3 text-[10px] leading-5 text-slate-500">
        Only finalized (graded) tests are included in this result sheet. Passing
        mark is 50%. Grade scale: A+ 90%+, A 80%+, B 70%+, C 60%+, D 50%+, F
        below 50%.
      </p>
    </article>
  );
}
