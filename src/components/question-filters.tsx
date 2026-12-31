"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Filter, X } from "lucide-react";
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
    <form className="card mb-5 p-4" method="get">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <Filter className="h-4 w-4 text-slate-400" /> Filter questions
        </div>
        {filtered ? (
          <Link
            href="/admin/questions"
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
          >
            <X className="h-3.5 w-3.5" /> Clear filters
          </Link>
        ) : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <select
          name="classId"
          className="select"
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

        <select
          name="subjectId"
          className="select"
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

        <select
          name="chapterId"
          className="select"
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

        <select
          name="topicId"
          className="select"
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

        <select name="type" className="select" defaultValue={initial.type ?? ""}>
          <option value="">All types</option>
          <option value="mcq">Quiz (MCQ)</option>
          <option value="short">Short answer</option>
          <option value="long">Long answer</option>
        </select>

        <select
          name="difficulty"
          className="select"
          defaultValue={initial.difficulty ?? ""}
        >
          <option value="">All difficulties</option>
          <option value="easy">Easy</option>
          <option value="moderate">Moderate</option>
          <option value="difficult">Difficult</option>
        </select>

        <select
          name="priority"
          className="select"
          defaultValue={initial.priority ?? ""}
        >
          <option value="">All classifications</option>
          <option value="board">Board</option>
          <option value="important">Important</option>
          <option value="normal">Normal</option>
        </select>

        <select
          name="syllabus"
          className="select"
          defaultValue={initial.syllabus ?? ""}
        >
          <option value="">All Full or ALP</option>
          <option value="full">Full</option>
          <option value="alp">ALP</option>
        </select>

        <input
          name="q"
          className="input sm:col-span-2"
          placeholder="Search question text…"
          defaultValue={initial.q ?? ""}
        />
      </div>

      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-5 text-slate-400">
          Export includes every question matching the current filters.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="submit" className="btn-primary w-full whitespace-nowrap sm:w-auto">
            Apply filters
          </button>
          <button
            type="submit"
            formAction="/admin/questions/export"
            title="Download all questions matching these filters as a CSV file"
            className="btn-secondary w-full whitespace-nowrap sm:w-auto"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>
    </form>
  );
}
