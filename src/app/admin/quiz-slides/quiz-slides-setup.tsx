"use client";

import { useState } from "react";
import { Presentation } from "lucide-react";
import type { HierarchyClass } from "@/lib/hierarchy";

export function QuizSlidesSetup({
  hierarchy,
  initialClassId,
  initialSubjectId,
  initialChapterId,
}: {
  hierarchy: HierarchyClass[];
  initialClassId: string;
  initialSubjectId: string;
  initialChapterId: string;
}) {
  const [classId, setClassId] = useState(initialClassId);
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [chapterId, setChapterId] = useState(initialChapterId);

  const selectedClass = hierarchy.find((item) => item.id === classId);
  const subjects = selectedClass?.subjects ?? [];
  const selectedSubject = subjects.find((item) => item.id === subjectId);
  const chapters = selectedSubject?.chapters ?? [];
  const selectedChapter = chapters.find((item) => item.id === chapterId);

  return (
    <form
      method="get"
      action="/admin/quiz-slides"
      className="card p-5"
    >
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label
            htmlFor="slides-class"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Class
          </label>
          <select
            id="slides-class"
            name="classId"
            value={classId}
            onChange={(event) => {
              setClassId(event.target.value);
              setSubjectId("");
              setChapterId("");
            }}
            className="select w-full"
            required
          >
            <option value="">Select class</option>
            {hierarchy.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
                {schoolClass.section ? ` — ${schoolClass.section}` : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="slides-subject"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Subject
          </label>
          <select
            id="slides-subject"
            name="subjectId"
            value={subjectId}
            onChange={(event) => {
              setSubjectId(event.target.value);
              setChapterId("");
            }}
            className="select w-full"
            disabled={!selectedClass}
            required
          >
            <option value="">Select subject</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="slides-chapter"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Chapter
          </label>
          <select
            id="slides-chapter"
            name="chapterId"
            value={chapterId}
            onChange={(event) => setChapterId(event.target.value)}
            className="select w-full"
            disabled={!selectedSubject}
            required
          >
            <option value="">Select chapter</option>
            {chapters.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>
                {chapter.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          {selectedChapter
            ? `Ready to present ${selectedChapter.name}.`
            : "Choose a class, then a subject, then a chapter to load its questions."}
        </p>
        <button
          type="submit"
          className="btn-primary"
          disabled={!selectedChapter}
        >
          <Presentation className="h-4 w-4" />
          Show slides
        </button>
      </div>
    </form>
  );
}
