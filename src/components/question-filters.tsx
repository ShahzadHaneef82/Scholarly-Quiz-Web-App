"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, X } from "lucide-react";
import type { HierarchyClass } from "@/lib/hierarchy";

type QuestionFilterValues = {
  classId?: string;
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  type?: string;
  difficulty?: string;
  priority?: string;
  syllabus?: string;
  q?: string;
};

function classLabel(schoolClass: HierarchyClass) {
  return schoolClass.section
    ? `${schoolClass.name} — ${schoolClass.section}`
    : schoolClass.name;
}

export function QuestionFilters({
  hierarchy,
  initial,
  filtered,
}: {
  hierarchy: HierarchyClass[];
  initial: QuestionFilterValues;
  filtered: boolean;
}) {
  const [classId, setClassId] = useState(initial.classId ?? "");
  const [subjectId, setSubjectId] = useState(initial.subjectId ?? "");
  const [chapterId, setChapterId] = useState(initial.chapterId ?? "");
  const [topicId, setTopicId] = useState(initial.topicId ?? "");

  const selectedClass = hierarchy.find((item) => item.id === classId) ?? null;

  const subjectOptions = (selectedClass ? [selectedClass] : hierarchy).flatMap(
    (schoolClass) =>
      schoolClass.subjects.map((subject) => ({ subject, schoolClass })),
  );
  const selectedSubject =
    subjectOptions.find((item) => item.subject.id === subjectId)?.subject ?? null;

  const chapterOptions = (
    selectedSubject ? [selectedSubject] : subjectOptions.map((item) => item.subject)
  ).flatMap((subject) =>
    subject.chapters.map((chapter) => ({ chapter, subject })),
  );
  const selectedChapter =
    chapterOptions.find((item) => item.chapter.id === chapterId)?.chapter ?? null;

  const topicOptions = (
    selectedChapter ? [selectedChapter] : chapterOptions.map((item) => item.chapter)
  ).flatMap((chapter) =>
    chapter.topics.map((topic) => ({ topic, chapter })),
  );

  const activeCount = [
    initial.classId,
    initial.subjectId,
    initial.chapterId,
    initial.topicId,
    initial.type,
    initial.difficulty,
    initial.priority,
    initial.syllabus,
    initial.q,
  ].filter(Boolean).length;

  const handleClassChange = (value: string) => {
    setClassId(value);
    setSubjectId("");
    setChapterId("");
    setTopicId("");
  };

  const handleSubjectChange = (value: string) => {
    setSubjectId(value);
    setChapterId("");
    setTopicId("");
  };

  const handleChapterChange = (value: string) => {
    setChapterId(value);
    setTopicId("");
  };

  return (
    <form
      className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
      method="get"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label
            htmlFor="filter-class"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Class
          </label>
          <select
            id="filter-class"
            name="classId"
            className="select w-full"
            value={classId}
            onChange={(event) => handleClassChange(event.target.value)}
          >
            <option value="">All classes</option>
            {hierarchy.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {classLabel(schoolClass)}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-subject"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Subject
          </label>
          <select
            id="filter-subject"
            name="subjectId"
            className="select w-full"
            value={subjectId}
            onChange={(event) => handleSubjectChange(event.target.value)}
          >
            <option value="">All subjects</option>
            {subjectOptions.map(({ subject, schoolClass }) => (
              <option key={subject.id} value={subject.id}>
                {selectedClass
                  ? subject.name
                  : `${classLabel(schoolClass)} · ${subject.name}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-chapter"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Chapter
          </label>
          <select
            id="filter-chapter"
            name="chapterId"
            className="select w-full"
            value={chapterId}
            onChange={(event) => handleChapterChange(event.target.value)}
          >
            <option value="">All chapters</option>
            {chapterOptions.map(({ chapter, subject }) => (
              <option key={chapter.id} value={chapter.id}>
                {selectedSubject ? chapter.name : `${subject.name} · ${chapter.name}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-topic"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Topic
          </label>
          <select
            id="filter-topic"
            name="topicId"
            className="select w-full"
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
          >
            <option value="">All topics</option>
            {topicOptions.map(({ topic, chapter }) => (
              <option key={topic.id} value={topic.id}>
                {selectedChapter ? topic.name : `${chapter.name} · ${topic.name}`}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-type"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Type
          </label>
          <select
            id="filter-type"
            name="type"
            className="select w-full"
            defaultValue={initial.type ?? ""}
          >
            <option value="">All types</option>
            <option value="mcq">Quiz (MCQ)</option>
            <option value="short">Short answer</option>
            <option value="long">Long answer</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-difficulty"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Difficulty
          </label>
          <select
            id="filter-difficulty"
            name="difficulty"
            className="select w-full"
            defaultValue={initial.difficulty ?? ""}
          >
            <option value="">All difficulties</option>
            <option value="easy">Easy</option>
            <option value="moderate">Moderate</option>
            <option value="difficult">Difficult</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-priority"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Classification
          </label>
          <select
            id="filter-priority"
            name="priority"
            className="select w-full"
            defaultValue={initial.priority ?? ""}
          >
            <option value="">All classifications</option>
            <option value="board">Board</option>
            <option value="important">Important</option>
            <option value="normal">Normal</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-syllabus"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Full or ALP
          </label>
          <select
            id="filter-syllabus"
            name="syllabus"
            className="select w-full"
            defaultValue={initial.syllabus ?? ""}
          >
            <option value="">All Full or ALP</option>
            <option value="full">Full (Full + ALP)</option>
            <option value="alp">ALP</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-q"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Search
          </label>
          <input
            id="filter-q"
            name="q"
            className="input w-full"
            placeholder="Search question text…"
            defaultValue={initial.q ?? ""}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500">
          {activeCount > 0
            ? `${activeCount} filter${activeCount === 1 ? "" : "s"} applied`
            : "Showing all questions"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {filtered ? (
            <Link
              href="/admin/questions"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              <X className="h-3.5 w-3.5" /> Clear filters
            </Link>
          ) : null}
          <button type="submit" className="btn-primary">
            Apply filters
          </button>
          <button
            type="submit"
            formAction="/admin/questions/export"
            title="Download all questions matching these filters as a CSV file"
            className="btn-secondary"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>
    </form>
  );
}
