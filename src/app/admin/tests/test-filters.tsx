"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Filter, X } from "lucide-react";

type SubjectOption = { id: string; name: string };
type ClassOption = {
  id: string;
  name: string;
  section: string | null;
  subjects: SubjectOption[];
};

function classLabel(schoolClass: Pick<ClassOption, "name" | "section">) {
  return schoolClass.section
    ? `${schoolClass.name} — ${schoolClass.section}`
    : schoolClass.name;
}

export function TestFilters({
  classes,
  classId,
  subjectId,
}: {
  classes: ClassOption[];
  classId?: string;
  subjectId?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [selectedClassId, setSelectedClassId] = useState(classId ?? "");
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjectId ?? "");

  const selectedClass =
    classes.find((schoolClass) => schoolClass.id === selectedClassId) ?? null;
  const subjectOptions = selectedClass
    ? selectedClass.subjects.map((subject) => ({
        subject,
        schoolClass: selectedClass,
      }))
    : classes.flatMap((schoolClass) =>
        schoolClass.subjects.map((subject) => ({ subject, schoolClass })),
      );
  const hasFilters = Boolean(selectedClassId || selectedSubjectId);

  const navigate = (nextClassId: string, nextSubjectId: string) => {
    const nextParams = new URLSearchParams();
    const status = searchParams.get("status");
    if (status && status !== "published") nextParams.set("status", status);
    if (nextClassId) nextParams.set("classId", nextClassId);
    if (nextSubjectId) nextParams.set("subjectId", nextSubjectId);

    const query = nextParams.toString();
    const href = query ? `/admin/tests?${query}` : "/admin/tests";

    startTransition(() => {
      router.push(href, { scroll: false });
    });
  };

  const handleClassChange = (value: string) => {
    setSelectedClassId(value);
    setSelectedSubjectId("");
    navigate(value, "");
  };

  const handleSubjectChange = (value: string) => {
    setSelectedSubjectId(value);
    navigate(selectedClassId, value);
  };

  const clearFilters = () => {
    setSelectedClassId("");
    setSelectedSubjectId("");
    navigate("", "");
  };

  return (
    <div
      className={`card mb-5 p-4 transition-opacity ${
        isPending ? "opacity-70" : ""
      }`}
      aria-busy={isPending}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter className="h-4 w-4 text-slate-400" /> Filter tests
        </div>
        {hasFilters ? (
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </button>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-3xl">
        <div>
          <label
            htmlFor="test-filter-class"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Class
          </label>
          <select
            id="test-filter-class"
            className="select"
            value={selectedClassId}
            onChange={(event) => handleClassChange(event.target.value)}
            disabled={isPending}
          >
            <option value="">All classes</option>
            {classes.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {classLabel(schoolClass)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="test-filter-subject"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Subject
          </label>
          <select
            id="test-filter-subject"
            className="select"
            value={selectedSubjectId}
            onChange={(event) => handleSubjectChange(event.target.value)}
            disabled={isPending}
          >
            <option value="">All subjects</option>
            {subjectOptions.map(({ subject, schoolClass }) => (
              <option key={subject.id} value={subject.id}>
                {selectedClass
                  ? subject.name
                  : `${subject.name} — ${classLabel(schoolClass)}`}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
