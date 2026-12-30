"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Filter, X } from "lucide-react";
import { validateResultSheetDateRange } from "@/lib/result-sheet";

export type StudentFilterOption = {
  id: string;
  name: string;
  classId: string | null;
  classLabel: string;
};

export type SubjectFilterOption = {
  id: string;
  name: string;
  classId: string;
  classLabel: string;
};

export function ResultSheetFilters({
  students,
  subjects,
  initial,
}: {
  students: StudentFilterOption[];
  subjects: SubjectFilterOption[];
  initial: {
    studentId?: string;
    subjectId?: string;
    from?: string;
    to?: string;
  };
}) {
  const [studentId, setStudentId] = useState(initial.studentId ?? "");
  const [subjectId, setSubjectId] = useState(initial.subjectId ?? "");
  const [from, setFrom] = useState(initial.from ?? "");
  const [to, setTo] = useState(initial.to ?? "");

  const selectedStudent =
    students.find((student) => student.id === studentId) ?? null;
  const validStudentId = selectedStudent ? studentId : "";
  const subjectOptions = selectedStudent
    ? subjects.filter((subject) => subject.classId === selectedStudent.classId)
    : subjects;
  const validSubjectId = subjectOptions.some(
    (subject) => subject.id === subjectId,
  )
    ? subjectId
    : "";

  const dateError = validateResultSheetDateRange(from, to);
  const hasFilters = Boolean(studentId || subjectId || from || to);

  const query = new URLSearchParams();
  if (validStudentId) query.set("studentId", validStudentId);
  if (validSubjectId) query.set("subjectId", validSubjectId);
  if (from) query.set("from", from);
  if (to) query.set("to", to);

  const downloadParams = new URLSearchParams(query);
  downloadParams.set("print", "1");
  const downloadHref = `/admin/results/print?${downloadParams.toString()}`;
  const canDownload = Boolean(validStudentId) && !dateError;

  const handleStudentChange = (value: string) => {
    setStudentId(value);
    const nextStudent = students.find((student) => student.id === value);
    const nextOptions = nextStudent
      ? subjects.filter((subject) => subject.classId === nextStudent.classId)
      : subjects;
    if (subjectId && !nextOptions.some((subject) => subject.id === subjectId)) {
      setSubjectId("");
    }
  };

  return (
    <form
      method="get"
      action="/admin/results"
      className="card mb-5 p-4 sm:p-5"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter className="h-4 w-4 text-slate-400" /> Filter result sheet
        </div>
        {hasFilters ? (
          <Link
            href="/admin/results"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </Link>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="result-sheet-student"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Student
          </label>
          <select
            id="result-sheet-student"
            name="studentId"
            required
            className="select"
            value={validStudentId}
            onChange={(event) => handleStudentChange(event.target.value)}
          >
            <option value="">Select a student</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {student.name} — {student.classLabel}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="result-sheet-subject"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Subject
          </label>
          <select
            id="result-sheet-subject"
            name="subjectId"
            className="select"
            value={validSubjectId}
            onChange={(event) => setSubjectId(event.target.value)}
          >
            <option value="">All subjects</option>
            {subjectOptions.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {selectedStudent
                  ? subject.name
                  : `${subject.name} — ${subject.classLabel}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="result-sheet-from"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            From date
          </label>
          <input
            id="result-sheet-from"
            name="from"
            type="date"
            className="input"
            value={from}
            max={to || undefined}
            onChange={(event) => setFrom(event.target.value)}
          />
        </div>

        <div>
          <label
            htmlFor="result-sheet-to"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            To date
          </label>
          <input
            id="result-sheet-to"
            name="to"
            type="date"
            className="input"
            value={to}
            min={from || undefined}
            onChange={(event) => setTo(event.target.value)}
          />
        </div>
      </div>

      {dateError ? (
        <p className="mt-3 text-xs font-medium text-red-600">{dateError}</p>
      ) : null}

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-slate-400">
          Includes finalized (graded) tests only. Dates are inclusive.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="submit" className="btn-secondary w-full sm:w-auto">
            View result sheet
          </button>
          {canDownload ? (
            <a
              href={downloadHref}
              target="_blank"
              rel="noreferrer"
              className="btn-primary w-full sm:w-auto"
            >
              <Download className="h-4 w-4" /> Download PDF
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="btn-primary w-full sm:w-auto"
              title={
                studentId ? dateError ?? "Select a student" : "Select a student"
              }
            >
              <Download className="h-4 w-4" /> Download PDF
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
