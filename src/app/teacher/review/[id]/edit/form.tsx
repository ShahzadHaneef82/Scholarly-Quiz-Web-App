"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { teacherUpdateQuestion, verifyQuestion } from "@/actions/teachers";
import {
  DifficultyPicker,
  PriorityPicker,
  SyllabusPicker,
} from "@/components/classification-pickers";
import {
  DifficultyBadge,
  PageHeader,
  PriorityBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";

type QuestionInitial = {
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
  verified: boolean;
};

export default function TeacherEditQuestionForm({
  initial,
  topics,
  subjectPath,
  isVerified,
  verifiedByName,
  query,
}: {
  initial: QuestionInitial;
  topics: Array<{ id: string; name: string }>;
  subjectPath: string;
  isVerified: boolean;
  verifiedByName: string | null;
  query: { success?: string; error?: string };
}) {
  const [state, formAction] = useActionState(teacherUpdateQuestion, {});
  const [topicId, setTopicId] = useState(initial.topicId);

  const [options, setOptions] = useState<string[]>(
    initial.options.length ? initial.options : ["", "", "", ""],
  );
  const [optionsUrdu, setOptionsUrdu] = useState<string[]>(() => {
    const english = initial.options.length ? initial.options : ["", "", "", ""];
    return english.map((_, index) => initial.optionsUrdu?.[index] ?? "");
  });
  const [correctOption, setCorrectOption] = useState(
    initial.correctOption ?? "0",
  );
  const [locked, setLocked] = useState(initial.difficultyLocked);
  const [difficulty, setDifficulty] = useState(
    initial.difficulty || "moderate",
  );
  const [priority, setPriority] = useState(initial.priority || "normal");
  const [syllabus, setSyllabus] = useState(initial.syllabus || "full");
  const [type] = useState(initial.type);

  return (
    <>
      <Link
        href="/teacher/review"
        className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600 mb-5"
      >
        <span>←</span> Back to review
      </Link>

      <PageHeader
        eyebrow="Question review"
        title="Edit question"
        description={subjectPath}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <TypeBadge type={type} />
            <DifficultyBadge difficulty={difficulty} />
            <PriorityBadge priority={priority} />
            <SyllabusBadge syllabus={syllabus} />
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${
              isVerified
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}>
              {isVerified ? "✓ Verified" : "○ Pending"}
            </span>
          </div>
        }
      />

      {query.error ? (
        <div className="mb-5">
          <div className="rounded bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-800">
            {query.error}
          </div>
        </div>
      ) : null}
      {query.success ? (
        <div className="mb-5">
          <div className="rounded bg-green-50 border border-green-100 px-4 py-3 text-sm text-green-800">
            {query.success}
          </div>
        </div>
      ) : null}
      {state.error ? (
        <div className="mb-5">
          <div className="rounded bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-800">
            {state.error}
          </div>
        </div>
      ) : null}

      <form action={formAction} className="space-y-6 max-w-2xl">
        <input type="hidden" name="id" value={initial.id} />
        <input type="hidden" name="type" value={type} />
        <input
          type="hidden"
          name="optionsJson"
          value={JSON.stringify(options)}
        />
        <input
          type="hidden"
          name="optionsUrduJson"
          value={JSON.stringify(optionsUrdu)}
        />
        <input type="hidden" name="correctOption" value={correctOption} />

        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 uppercase tracking-wider">
            Question content
          </h2>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="topicId"
                className="block text-xs font-semibold text-slate-500 uppercase"
              >
                Topic
              </label>
              <select
                id="topicId"
                name="topicId"
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
                className="select mt-2"
                required
              >
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.name}
                  </option>
                ))}
              </select>
              <p className="hint mt-2">
                Choose another topic in the current subject and chapter.
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">
                Question — English
              </label>
              <textarea
                name="prompt"
                className="textarea min-h-24"
                defaultValue={initial.prompt}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">
                Question — Urdu (optional)
              </label>
              <textarea
                name="promptUrdu"
                dir="rtl"
                lang="ur"
                className="textarea urdu min-h-24"
                defaultValue={initial.promptUrdu}
              />
            </div>
            {type === "mcq" && (
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-500 uppercase">
                    Options
                  </label>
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
                          <span className="text-[10px]">×</span>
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
                    <span className="text-[10px]">+</span> Add option
                  </button>
                  <span className="text-xs text-slate-400">
                    {options.length}/6 options
                  </span>
                </div>
                <p className="hint mt-3">
                  Each option needs text in English or Urdu. The selected option is
                  the correct answer; students see options in this order.
                </p>
              </div>
            )}
            {type !== "mcq" && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                    Model answer (English)
                  </label>
                  <textarea
                    name="modelAnswer"
                    className="textarea min-h-24"
                    defaultValue={initial.modelAnswer}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                    Model answer (Urdu, optional)
                  </label>
                  <textarea
                    name="modelAnswerUrdu"
                    dir="rtl"
                    lang="ur"
                    className="textarea urdu min-h-24"
                    defaultValue={initial.modelAnswerUrdu}
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                Explanation (English, optional)
              </label>
              <textarea
                name="explanation"
                className="textarea min-h-20"
                defaultValue={initial.explanation}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                Explanation (Urdu, optional)
              </label>
              <textarea
                name="explanationUrdu"
                dir="rtl"
                lang="ur"
                className="textarea urdu min-h-20"
                defaultValue={initial.explanationUrdu}
              />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900 uppercase tracking-wider">
            Marks, difficulty & classification
          </h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 uppercase">
                Marks
              </label>
              <input
                name="marks"
                type="number"
                min="0.5"
                max="100"
                step="0.5"
                defaultValue={initial.marks}
                className="input w-full sm:max-w-36"
                required
              />
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                Difficulty
              </span>
              <DifficultyPicker value={difficulty} onChange={setDifficulty} />
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                Classification
              </span>
              <PriorityPicker value={priority} onChange={setPriority} />
            </div>
            <div>
              <span className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                Full or ALP
              </span>
              <SyllabusPicker value={syllabus} onChange={setSyllabus} />
            </div>
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  name="difficultyLocked"
                  type="checkbox"
                  checked={locked}
                  onChange={(event) => setLocked(event.target.checked)}
                  className="checkbox"
                />
                Lock difficulty rating
              </label>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Link href="/teacher/review" className="btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn-primary">
            Save changes
          </button>
        </div>
      </form>

      <div className="mt-6 card p-5">
        <h2 className="mb-3 text-sm font-semibold text-slate-900 uppercase tracking-wider">
          Verification
        </h2>
        <form
          action={verifyQuestion}
          className="flex items-center gap-3"
        >
          <input type="hidden" name="questionId" value={initial.id} />
          <input type="hidden" name="verified" value={String(!isVerified)} />
          <button
            type="submit"
            className={`btn-ghost btn-sm px-3 ${
              isVerified
                ? "text-slate-500 hover:text-emerald-600"
                : "text-emerald-600 hover:bg-emerald-50"
            }`}
          >
            {isVerified ? "Mark as unverified" : "Mark as verified"}
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-500">
          Verified by:{isVerified && verifiedByName ? (
            <span className="font-medium">{verifiedByName}</span>
          ) : (
            " —"
          )}
        </p>
      </div>
    </>
  );
}
