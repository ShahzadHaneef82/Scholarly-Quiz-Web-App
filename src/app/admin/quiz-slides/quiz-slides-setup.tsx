"use client";

import { useState } from "react";
import { Presentation } from "lucide-react";
import type { HierarchyClass } from "@/lib/hierarchy";

export function QuizSlidesSetup({
  hierarchy,
  initialClassId,
  initialSubjectId,
  initialChapterId,
  initialTopicId,
  initialType,
  initialSyllabus,
}: {
  hierarchy: HierarchyClass[];
  initialClassId: string;
  initialSubjectId: string;
  initialChapterId: string;
  initialTopicId: string;
  initialType: string;
  initialSyllabus: string;
}) {
  const [classId, setClassId] = useState(initialClassId);
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [chapterId, setChapterId] = useState(initialChapterId);
  const [topicId, setTopicId] = useState(initialTopicId);
  const [type, setType] = useState(initialType);
  const [syllabus, setSyllabus] = useState(initialSyllabus);

  const selectedClass = hierarchy.find((item) => item.id === classId);
  const subjects = selectedClass?.subjects ?? [];
  const selectedSubject = subjects.find((item) => item.id === subjectId);
  const chapters = selectedSubject?.chapters ?? [];
  const selectedChapter = chapters.find((item) => item.id === chapterId);
  const topics = selectedChapter?.topics ?? [];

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
              setTopicId("");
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
              setTopicId("");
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
            onChange={(event) => {
              setChapterId(event.target.value);
              setTopicId("");
            }}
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

        <div>
          <label
            htmlFor="slides-topic"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Topic
          </label>
          <select
            id="slides-topic"
            name="topicId"
            value={topicId}
            onChange={(event) => setTopicId(event.target.value)}
            className="select w-full"
            disabled={!selectedChapter}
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
            htmlFor="slides-type"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Type
          </label>
          <select
            id="slides-type"
            name="type"
            value={type}
            onChange={(event) => setType(event.target.value)}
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
            htmlFor="slides-syllabus"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500"
          >
            Full or ALP
          </label>
          <select
            id="slides-syllabus"
            name="syllabus"
            value={syllabus}
            onChange={(event) => setSyllabus(event.target.value)}
            className="select w-full"
          >
            <option value="">All Full or ALP</option>
            <option value="full">Full (Full + ALP)</option>
            <option value="alp">ALP</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          {selectedChapter
            ? `Ready to present ${selectedChapter.name}${
                topicId
                  ? ` · ${
                      topics.find((topic) => topic.id === topicId)?.name ?? ""
                    }`
                  : ""
              }.`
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
