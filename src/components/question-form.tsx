"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { AlertCircle, Check, Plus, Trash2 } from "lucide-react";
import { saveQuestion, type QuestionFormState } from "@/actions/questions";
import { SubmitButton } from "@/components/submit-button";
import {
  DifficultyPicker,
  PriorityPicker,
  SyllabusPicker,
} from "@/components/classification-pickers";
import type { HierarchyClass } from "@/lib/hierarchy";

export type QuestionInitial = {
  id: string;
  topicId: string;
  type: string;
  prompt: string;
  promptUrdu: string;
  options: string[];
  optionsUrdu: string[];
  correctOption: string;
  modelAnswer: string;
  modelAnswerUrdu: string;
  explanation: string;
  explanationUrdu: string;
  marks: number;
  difficulty: string;
  difficultyLocked: boolean;
  priority: string;
  syllabus: string;
};

const initialState: QuestionFormState = {};

function findPath(hierarchy: HierarchyClass[], topicId: string) {
  for (const schoolClass of hierarchy) {
    for (const subject of schoolClass.subjects) {
      for (const chapter of subject.chapters) {
        const topic = chapter.topics.find((item) => item.id === topicId);
        if (topic) {
          return {
            classId: schoolClass.id,
            subjectId: subject.id,
            chapterId: chapter.id,
            topicId: topic.id,
          };
        }
      }
    }
  }
  return { classId: "", subjectId: "", chapterId: "", topicId: "" };
}

export function QuestionForm({
  hierarchy,
  initial,
}: {
  hierarchy: HierarchyClass[];
  initial?: QuestionInitial;
}) {
  const [state, action] = useActionState(saveQuestion, initialState);
  const path = initial ? findPath(hierarchy, initial.topicId) : null;

  const [classId, setClassId] = useState(path?.classId ?? hierarchy[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(
    path?.subjectId ?? hierarchy[0]?.subjects[0]?.id ?? "",
  );
  const [chapterId, setChapterId] = useState(
    path?.chapterId ?? hierarchy[0]?.subjects[0]?.chapters[0]?.id ?? "",
  );
  const [topicId, setTopicId] = useState(
    path?.topicId ??
      hierarchy[0]?.subjects[0]?.chapters[0]?.topics[0]?.id ??
      "",
  );
  const [type, setType] = useState(initial?.type ?? "mcq");
  const [options, setOptions] = useState<string[]>(
    initial?.options?.length ? initial.options : ["", "", "", ""],
  );
  const [optionsUrdu, setOptionsUrdu] = useState<string[]>(() => {
    const english = initial?.options?.length ? initial.options : ["", "", "", ""];
    return english.map((_, index) => initial?.optionsUrdu?.[index] ?? "");
  });
  const [correctOption, setCorrectOption] = useState(initial?.correctOption ?? "0");
  const [locked, setLocked] = useState(initial?.difficultyLocked ?? false);
  const [difficulty, setDifficulty] = useState(initial?.difficulty ?? "moderate");
  const [priority, setPriority] = useState(initial?.priority ?? "normal");
  const [syllabus, setSyllabus] = useState(initial?.syllabus ?? "full");

  const selectedClass = useMemo(
    () => hierarchy.find((item) => item.id === classId),
    [hierarchy, classId],
  );
  const selectedSubject = useMemo(
    () => selectedClass?.subjects.find((item) => item.id === subjectId),
    [selectedClass, subjectId],
  );
  const selectedChapter = useMemo(
    () => selectedSubject?.chapters.find((item) => item.id === chapterId),
    [selectedSubject, chapterId],
  );

  const topicCount = hierarchy.reduce(
    (sum, schoolClass) =>
      sum +
      schoolClass.subjects.reduce(
        (subjectSum, subject) =>
          subjectSum +
          subject.chapters.reduce(
            (chapterSum, chapter) => chapterSum + chapter.topics.length,
            0,
          ),
        0,
      ),
    0,
  );

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_340px]">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="topicId" value={topicId} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="optionsJson" value={JSON.stringify(options)} />
      <input
        type="hidden"
        name="optionsUrduJson"
        value={JSON.stringify(optionsUrdu)}
      />
      <input type="hidden" name="correctOption" value={correctOption} />

      <div className="space-y-6">
        {state.error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {state.error}
          </div>
        ) : null}

        <div className="card card-pad">
          <h2 className="section-title">Question content</h2>
          <p className="mt-1 text-sm text-slate-500">
            Choose where this question belongs and what kind of answer it needs.
          </p>

          {topicCount === 0 ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              You need a topic before adding questions.{" "}
              <Link href="/admin/classes" className="font-semibold underline">
                Build your curriculum
              </Link>
              .
            </div>
          ) : null}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="class-select">Class</label>
              <select
                id="class-select"
                className="select"
                value={classId}
                onChange={(event) => {
                  const nextClassId = event.target.value;
                  const nextClass = hierarchy.find((item) => item.id === nextClassId);
                  const nextSubject = nextClass?.subjects[0];
                  const nextChapter = nextSubject?.chapters[0];
                  const nextTopic = nextChapter?.topics[0];
                  setClassId(nextClassId);
                  setSubjectId(nextSubject?.id ?? "");
                  setChapterId(nextChapter?.id ?? "");
                  setTopicId(nextTopic?.id ?? "");
                }}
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
              <label className="label" htmlFor="subject-select">Subject</label>
              <select
                id="subject-select"
                className="select"
                value={subjectId}
                onChange={(event) => {
                  const nextSubjectId = event.target.value;
                  const nextSubject = selectedClass?.subjects.find(
                    (item) => item.id === nextSubjectId,
                  );
                  const nextChapter = nextSubject?.chapters[0];
                  const nextTopic = nextChapter?.topics[0];
                  setSubjectId(nextSubjectId);
                  setChapterId(nextChapter?.id ?? "");
                  setTopicId(nextTopic?.id ?? "");
                }}
                disabled={!selectedClass}
              >
                <option value="">Select subject</option>
                {selectedClass?.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="chapter-select">Chapter</label>
              <select
                id="chapter-select"
                className="select"
                value={chapterId}
                onChange={(event) => {
                  const nextChapterId = event.target.value;
                  const nextChapter = selectedSubject?.chapters.find(
                    (item) => item.id === nextChapterId,
                  );
                  setChapterId(nextChapterId);
                  setTopicId(nextChapter?.topics[0]?.id ?? "");
                }}
                disabled={!selectedSubject}
              >
                <option value="">Select chapter</option>
                {selectedSubject?.chapters.map((chapter) => (
                  <option key={chapter.id} value={chapter.id}>
                    {chapter.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label" htmlFor="topic-select">Topic</label>
              <select
                id="topic-select"
                className="select"
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                disabled={!selectedChapter}
                required
              >
                <option value="">Select topic</option>
                {selectedChapter?.topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="card card-pad">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="section-title">Answer format</h2>
              <p className="mt-1 text-sm text-slate-500">
                Quiz questions grade instantly. Written answers are graded manually.
              </p>
            </div>
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {[
                { value: "mcq", label: "Quiz" },
                { value: "short", label: "Short" },
                { value: "long", label: "Long" },
              ].map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setType(item.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    type === item.value
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="prompt">Question — English</label>
              <textarea
                id="prompt"
                name="prompt"
                className="textarea min-h-28"
                defaultValue={initial?.prompt ?? ""}
                placeholder="Write the English question exactly as students should see it…"
              />
            </div>
            <div>
              <label className="label" htmlFor="promptUrdu">
                Question — Urdu (optional)
              </label>
              <textarea
                id="promptUrdu"
                name="promptUrdu"
                dir="rtl"
                lang="ur"
                className="textarea urdu min-h-28"
                defaultValue={initial?.promptUrdu ?? ""}
                placeholder="اردو سوال یہاں لکھیں…"
              />
            </div>
            <p className="hint md:col-span-2">
              Enter either language, or both. For Urdu-only subjects, leave the
              English field blank. Maths: use \( ... \) or $ ... $ for inline
              equations and \[ ... \] for display equations, for example
              \(x^2 + 5x + 6 = 0\).
            </p>
          </div>

          {type === "mcq" ? (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <span className="label !mb-0">Options</span>
                <span className="text-xs text-slate-400">
                  Select the correct one
                </span>
              </div>
              <div className="space-y-2">
                {options.map((option, index) => {
                  const letter = String.fromCharCode(65 + index);
                  return (
                    <div key={index} className="flex items-start gap-2">
                      <label
                        className={`mt-1 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border text-xs font-bold transition ${
                          correctOption === String(index)
                            ? "border-emerald-500 bg-emerald-500 text-white"
                            : "border-slate-300 text-slate-400 hover:border-emerald-400"
                        }`}
                      >
                        <input
                          type="radio"
                          name="correct-option-ui"
                          className="sr-only"
                          checked={correctOption === String(index)}
                          onChange={() => setCorrectOption(String(index))}
                        />
                        {letter}
                      </label>
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                        <input
                          value={option}
                          onChange={(event) => {
                            const next = [...options];
                            next[index] = event.target.value;
                            setOptions(next);
                          }}
                          className="input"
                          placeholder={`Option ${letter} — English`}
                        />
                        <input
                          value={optionsUrdu[index] ?? ""}
                          onChange={(event) => {
                            const next = [...optionsUrdu];
                            next[index] = event.target.value;
                            setOptionsUrdu(next);
                          }}
                          dir="rtl"
                          lang="ur"
                          className="input urdu"
                          placeholder={`Option ${letter} — Urdu (optional)`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (options.length <= 2) return;
                          const next = options.filter((_, i) => i !== index);
                          const nextUrdu = optionsUrdu.filter(
                            (_, i) => i !== index,
                          );
                          setOptions(next);
                          setOptionsUrdu(nextUrdu);
                          if (Number(correctOption) >= next.length) {
                            setCorrectOption("0");
                          }
                        }}
                        className="mt-1 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                        disabled={options.length <= 2}
                        aria-label="Remove option"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setOptions([...options, ""]);
                    setOptionsUrdu([...optionsUrdu, ""]);
                  }}
                  disabled={options.length >= 6}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-700 disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" /> Add option
                </button>
                <span className="text-xs text-slate-400">{options.length}/6 options</span>
              </div>
              <p className="hint">
                Each option needs text in English or Urdu. The selected option is the
                correct answer; students see options in this order.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <div>
                <label className="label" htmlFor="modelAnswer">
                  Model answer — English{" "}
                  {type === "long" ? "(recommended)" : "(optional)"}
                </label>
                <textarea
                  id="modelAnswer"
                  name="modelAnswer"
                  className="textarea"
                  defaultValue={initial?.modelAnswer ?? ""}
                  placeholder="The ideal answer, used by the teacher while grading."
                />
              </div>
              <div>
                <label className="label" htmlFor="modelAnswerUrdu">
                  Model answer — Urdu (optional)
                </label>
                <textarea
                  id="modelAnswerUrdu"
                  name="modelAnswerUrdu"
                  dir="rtl"
                  lang="ur"
                  className="textarea urdu"
                  defaultValue={initial?.modelAnswerUrdu ?? ""}
                  placeholder="اردو میں مثالی جواب لکھیں…"
                />
              </div>
            </div>
          )}

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="explanation">
                Explanation — English (optional)
              </label>
              <textarea
                id="explanation"
                name="explanation"
                className="textarea min-h-20"
                defaultValue={initial?.explanation ?? ""}
                placeholder="Shown with the result when answer review is enabled."
              />
            </div>
            <div>
              <label className="label" htmlFor="explanationUrdu">
                Explanation — Urdu (optional)
              </label>
              <textarea
                id="explanationUrdu"
                name="explanationUrdu"
                dir="rtl"
                lang="ur"
                className="textarea urdu min-h-20"
                defaultValue={initial?.explanationUrdu ?? ""}
                placeholder="نتیجے کے ساتھ دکھائی جانے والی وضاحت…"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        <div className="card card-pad">
          <h2 className="section-title">
            Marking, difficulty & classification
          </h2>
          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="marks">Marks</label>
              <input
                id="marks"
                name="marks"
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                defaultValue={initial?.marks ?? 1}
                className="input"
                required
              />
            </div>
            <div>
              <span className="label">Difficulty</span>
              <DifficultyPicker value={difficulty} onChange={setDifficulty} />
              <p className="hint">
                This is the starting rating. It can adapt after 5 graded attempts.
              </p>
            </div>
            <div>
              <span className="label">Classification</span>
              <PriorityPicker value={priority} onChange={setPriority} />
              <p className="hint">
                Classify the question as Board, Important, or Normal. New
                questions default to Normal.
              </p>
            </div>
            <div>
              <span className="label">Full or ALP</span>
              <SyllabusPicker value={syllabus} onChange={setSyllabus} />
              <p className="hint">
                Classify the question as Full or ALP. New questions default to
                Full.
              </p>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <input
                type="checkbox"
                name="difficultyLocked"
                checked={locked}
                onChange={(event) => setLocked(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-800">
                  Lock difficulty
                </span>
                <span className="block text-xs leading-5 text-slate-500">
                  Keep this rating even when student performance suggests a change.
                </span>
              </span>
            </label>
          </div>
        </div>

        <div className="card card-pad">
          <h2 className="section-title">Save question</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500">
            {initial
              ? "Changes apply to future test attempts. Past results stay intact."
              : "New questions become available in the test builder immediately."}
          </p>
          <div className="mt-4 flex flex-col gap-2">
            <SubmitButton pendingText="Saving…">
              <Check className="h-4 w-4" />
              {initial ? "Save changes" : "Create question"}
            </SubmitButton>
            <Link href="/admin/questions" className="btn-secondary">
              Cancel
            </Link>
          </div>
        </div>

        {initial ? (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-5 text-indigo-900">
            <p className="font-semibold">How difficulty is calculated</p>
            <p className="mt-1">
              Student results are blended with the admin rating. MCQs use correctness;
              written answers use the percentage of marks awarded. The rating can
              change after 5 fully graded attempts unless locked.
            </p>
          </div>
        ) : null}
      </div>
    </form>
  );
}
