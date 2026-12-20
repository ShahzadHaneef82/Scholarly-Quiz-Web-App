"use client";

import { useRouter, useSearchParams } from "next/navigation";

type Chapter = { id: string; name: string; topics: Array<{ id: string; name: string }> };
type Subject = {
  id: string;
  name: string;
  class: { name: string; section?: string | null };
  chapters: Chapter[];
};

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

  const chapters =
    subjectId && subjects.find((s) => s.id === subjectId)
      ? subjects.find((s) => s.id === subjectId)!.chapters
      : [];
  const topics =
    chapterId && chapters.find((c) => c.id === chapterId)
      ? chapters.find((c) => c.id === chapterId)!.topics
      : [];

  const push = (updates: Record<string, string>, removals: string[]) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(updates)) params.set(k, v);
    for (const k of removals) params.delete(k);
    router.push(`?${params.toString()}`);
  };

  return (
    <form className="flex flex-wrap gap-3 items-end mb-6 p-3 rounded border border-slate-200 bg-slate-50">
      <label className="text-xs font-semibold text-slate-500 uppercase block">
        Subject
      </label>
      <select
        value={subjectId ?? ""}
        onChange={(e) => {
          const id = e.target.value;
          if (id) push({ subjectId: id }, ["chapterId", "topicId"]);
          else push({}, ["subjectId", "chapterId", "topicId"]);
        }}
        className="select w-full min-w-[150px] max-w-md"
      >
        <option value="">All subjects</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} — {s.class.name}{s.class.section ? ` (${s.class.section})` : ""}
          </option>
        ))}
      </select>

      <label className="text-xs font-semibold text-slate-500 uppercase block">
        Chapter
      </label>
      <select
        value={chapterId ?? ""}
        onChange={(e) => {
          const id = e.target.value;
          if (id) push({ chapterId: id }, ["topicId"]);
          else push({}, ["chapterId", "topicId"]);
        }}
        className="select w-full min-w-[150px] max-w-md"
        disabled={!subjectId}
      >
        <option value="">All chapters</option>
        {chapters.map((c) => (
          <option key={c.id} value={c.id}>{c.name}</option>
        ))}
      </select>

      <label className="text-xs font-semibold text-slate-500 uppercase block">
        Topic
      </label>
      <select
        value={topicId ?? ""}
        onChange={(e) => {
          const id = e.target.value;
          if (id) push({ topicId: id }, []);
          else push({}, ["topicId"]);
        }}
        className="select w-full min-w-[150px] max-w-md"
        disabled={!chapterId}
      >
        <option value="">All topics</option>
        {topics.map((t) => (
          <option key={t.id} value={t.id}>{t.name}</option>
        ))}
      </select>

      <button
        type="button"
        onClick={() =>
          push({}, ["subjectId", "chapterId", "topicId"])
        }
        className="btn-ghost text-xs ml-auto"
      >
        Clear
      </button>
    </form>
  );
}
