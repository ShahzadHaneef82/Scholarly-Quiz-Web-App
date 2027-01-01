"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";

type Chapter = { id: string; name: string; topics: Array<{ id: string; name: string }> };
type Subject = {
  id: string;
  name: string;
  class: { name: string; section?: string | null };
  chapters: Chapter[];
};

const FILTER_FIELDS = [
  "subjectId",
  "chapterId",
  "topicId",
  "type",
  "difficulty",
  "priority",
  "syllabus",
  "verified",
] as const;

export function TeacherReviewFilters({
  subjects,
  subjectId: initialSubjectId,
  chapterId: initialChapterId,
  topicId: initialTopicId,
  type,
  difficulty,
  priority,
  syllabus,
  verified,
}: {
  subjects: Subject[];
  subjectId?: string | null;
  chapterId?: string | null;
  topicId?: string | null;
  type?: string | null;
  difficulty?: string | null;
  priority?: string | null;
  syllabus?: string | null;
  verified?: string | null;
}) {
  const router = useRouter();
  const [subjectId, setSubjectId] = useState(initialSubjectId ?? "");
  const [chapterId, setChapterId] = useState(initialChapterId ?? "");
  const [topicId, setTopicId] = useState(initialTopicId ?? "");

  const selectedSubject = subjectId
    ? subjects.find((subject) => subject.id === subjectId)
    : undefined;
  const chapters = selectedSubject?.chapters ?? [];
  const selectedChapter = chapterId
    ? chapters.find((chapter) => chapter.id === chapterId)
    : undefined;
  const topics = selectedChapter?.topics ?? [];

  const activeCount = [
    initialSubjectId,
    initialChapterId,
    initialTopicId,
    type,
    difficulty,
    priority,
    syllabus,
    verified,
  ].filter(Boolean).length;

  const handleSubjectChange = (value: string) => {
    setSubjectId(value);
    setChapterId("");
    setTopicId("");
  };

  const handleChapterChange = (value: string) => {
    setChapterId(value);
    setTopicId("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const params = new URLSearchParams();
    for (const key of FILTER_FIELDS) {
      const value = String(formData.get(key) ?? "").trim();
      if (value) params.set(key, value);
    }
    const query = params.toString();
    router.push(query ? `/teacher/review?${query}` : "/teacher/review");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
            value={subjectId}
            onChange={(event) => handleSubjectChange(event.target.value)}
            className="select w-full"
          >
            <option value="">All subjects</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name} — {subject.class.name}
                {subject.class.section ? ` (${subject.class.section})` : ""}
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
            value={chapterId}
            onChange={(event) => handleChapterChange(event.target.value)}
            className="select w-full"
            disabled={!subjectId}
          >
            <option value="">All chapters</option>
            {chapters.map((chapter) => (
              <option key={chapter.id} value={chapter.id}>
                {chapter.name}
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
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
            className="select w-full"
            disabled={!chapterId}
          >
            <option value="">All topics</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name}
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
            defaultValue={type ?? ""}
            className="select w-full"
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
            defaultValue={difficulty ?? ""}
            className="select w-full"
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
            defaultValue={priority ?? ""}
            className="select w-full"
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
            defaultValue={syllabus ?? ""}
            className="select w-full"
          >
            <option value="">All Full or ALP</option>
            <option value="full">Full (Full + ALP)</option>
            <option value="alp">ALP</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-verified"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Verified
          </label>
          <select
            id="filter-verified"
            name="verified"
            defaultValue={verified ?? ""}
            className="select w-full"
          >
            <option value="">All statuses</option>
            <option value="verified">Verified only</option>
            <option value="unverified">Unverified only</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500">
          {activeCount > 0
            ? `${activeCount} filter${activeCount === 1 ? "" : "s"} applied`
            : "Showing all questions"}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {activeCount > 0 ? (
            <Link
              href="/teacher/review"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              <X className="h-3.5 w-3.5" /> Clear filters
            </Link>
          ) : null}
          <button type="submit" className="btn-primary">
            Apply filters
          </button>
        </div>
      </div>
    </form>
  );
}
