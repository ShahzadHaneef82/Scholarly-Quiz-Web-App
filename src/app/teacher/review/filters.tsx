"use client";

import { useRouter, useSearchParams } from "next/navigation";

type Chapter = { id: string; name: string; topics: Array<{ id: string; name: string }> };
type Subject = {
  id: string;
  name: string;
  class: { name: string; section?: string | null };
  chapters: Chapter[];
};

const FILTER_PARAMS = ["subjectId", "chapterId", "topicId", "type", "difficulty", "q"] as const;

export function TeacherReviewFilters({
  subjects,
  subjectId,
  chapterId,
  topicId,
}: {
  subjects: Subject[];
  subjectId?: string | null;
  chapterId?: string | null;
  topicId?: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const selectedSubject = subjectId ? subjects.find((s) => s.id === subjectId) : undefined;
  const chapters = selectedSubject?.chapters ?? [];
  const selectedChapter = chapterId ? chapters.find((c) => c.id === chapterId) : undefined;
  const topics = selectedChapter?.topics ?? [];

  const activeCount =
    FILTER_PARAMS.filter((key) => searchParams.get(key)).length;

  const apply = (updates: Record<string, string>, removals: string[]) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) params.set(key, value);
    for (const key of removals) params.delete(key);
    const query = params.toString();
    router.push(query ? `?${query}` : "/teacher/review");
  };

  const setSubject = (id: string) => {
    if (id) apply({ subjectId: id }, ["chapterId", "topicId"]);
    else apply({}, ["subjectId", "chapterId", "topicId"]);
  };

  const setChapter = (id: string) => {
    if (id) apply({ chapterId: id }, ["topicId"]);
    else apply({}, ["chapterId", "topicId"]);
  };

  const setTopic = (id: string) => {
    if (id) apply({ topicId: id }, []);
    else apply({}, ["topicId"]);
  };

  const clear = () => {
    router.push("/teacher/review");
  };

  return (
    <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label
            htmlFor="filter-subject"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Subject
          </label>
          <select
            id="filter-subject"
            value={subjectId ?? ""}
            onChange={(event) => setSubject(event.target.value)}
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
            value={chapterId ?? ""}
            onChange={(event) => setChapter(event.target.value)}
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
            value={topicId ?? ""}
            onChange={(event) => setTopic(event.target.value)}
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
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <p className="text-xs text-slate-500">
          {activeCount > 0
            ? `${activeCount} filter${activeCount === 1 ? "" : "s"} applied`
            : "Showing all questions"}
        </p>
        <button
          type="button"
          onClick={clear}
          disabled={activeCount === 0}
          className="btn-ghost !px-3 !py-1.5 text-xs"
        >
          Clear filters
        </button>
      </div>
    </div>
  );
}