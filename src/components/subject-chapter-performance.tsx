"use client";

import { useState } from "react";
import { ScoreBar } from "@/components/ui";
import { formatMarks } from "@/lib/format";
import type {
  ChapterPerformance,
  SubjectPerformance,
} from "@/lib/performance";

export function SubjectChapterPerformance({
  subjects,
  chapters,
  pendingCount = 0,
}: {
  subjects: SubjectPerformance[];
  chapters: ChapterPerformance[];
  pendingCount?: number;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(
    subjects[0]?.id ?? null,
  );
  const selected =
    subjects.find((subject) => subject.id === selectedId) ?? subjects[0] ?? null;
  const selectedChapters = selected
    ? chapters.filter((chapter) => chapter.subjectId === selected.id)
    : [];

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="section-title">Subject averages</h2>
          <p className="text-xs text-slate-500">
            Select a subject to see its chapter averages
          </p>
        </div>
        <div className="space-y-2 p-4 sm:p-5">
          {subjects.length === 0 ? (
            <p className="text-sm text-slate-500">
              Subject averages will appear after the first graded test.
            </p>
          ) : (
            subjects.map((subject) => {
              const active = selected?.id === subject.id;

              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => setSelectedId(subject.id)}
                  aria-pressed={active}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-indigo-200 bg-indigo-50/70 ring-1 ring-indigo-100"
                      : "border-transparent hover:border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-900">
                      {subject.name}
                    </span>
                    <span className="shrink-0 text-xs text-slate-500">
                      {subject.testCount} test
                      {subject.testCount === 1 ? "" : "s"} ·{" "}
                      {formatMarks(subject.awarded)}/{formatMarks(subject.maxMarks)}
                    </span>
                  </span>
                  <ScoreBar percentage={subject.percentage} className="mt-2" />
                  <span className="mt-1 block text-xs text-slate-400">
                    {subject.questionCount} question
                    {subject.questionCount === 1 ? "" : "s"} ·{" "}
                    {subject.chapterCount} chapter
                    {subject.chapterCount === 1 ? "" : "s"}
                  </span>
                </button>
              );
            })
          )}
          {pendingCount > 0 ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              {pendingCount} test{pendingCount === 1 ? "" : "s"} awaiting grading will
              be included once marked.
            </p>
          ) : null}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="section-title">
            Chapter averages{selected ? ` — ${selected.name}` : ""}
          </h2>
          <p className="text-xs text-slate-500">
            {selected
              ? "Chapter-level performance for the selected subject"
              : "Select a subject to see its chapter averages"}
          </p>
        </div>
        <div className="space-y-4 p-5">
          {selected == null ? (
            <p className="text-sm text-slate-500">
              No chapter averages yet. They appear after a graded test.
            </p>
          ) : selectedChapters.length === 0 ? (
            <p className="text-sm text-slate-500">
              No chapter averages yet for {selected.name}. They appear after a graded
              test.
            </p>
          ) : (
            selectedChapters.map((chapter) => (
              <div key={chapter.id}>
                <div className="mb-1.5 flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-700">
                      {chapter.name}
                    </span>
                    <span className="block text-xs text-slate-400">
                      {chapter.testCount} test
                      {chapter.testCount === 1 ? "" : "s"} ·{" "}
                      {chapter.questionCount} question
                      {chapter.questionCount === 1 ? "" : "s"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatMarks(chapter.awarded)}/{formatMarks(chapter.maxMarks)}
                  </span>
                </div>
                <ScoreBar percentage={chapter.percentage} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
