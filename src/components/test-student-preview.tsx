"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  Hourglass,
  ListChecks,
  PlayCircle,
  Send,
  Shuffle,
  Timer,
  X,
} from "lucide-react";
import { BilingualText } from "@/components/bilingual-text";
import { Badge, PageHeader, TypeBadge } from "@/components/ui";
import { formatDateTime, formatMarks } from "@/lib/format";

export type StudentPreviewQuestion = {
  id: string;
  prompt: string;
  promptUrdu: string;
  options: string[];
  optionsUrdu: string[];
  type: string;
  marks: number;
};

type PreviewAnswer = {
  selectedOption: string | null;
  answerText: string;
};

type PreviewMode = "instructions" | "questions";

function parseDate(value: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const padded = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${padded(hours)}:${padded(minutes)}:${padded(secs)}`
    : `${padded(minutes)}:${padded(secs)}`;
}

function hasAnswer(value: PreviewAnswer | undefined) {
  if (!value) return false;
  return Boolean(value.selectedOption) || Boolean(value.answerText.trim());
}

/**
 * Client-side preview of the student test experience while a test is still
 * being built. Kept in sync with `src/app/student/tests/[id]/page.tsx` and
 * `src/components/test-runner.tsx` so admins see the real instructions page
 * and question runner before saving or publishing.
 */
export function StudentTestPreview({
  title,
  instructions,
  instructionsUrdu,
  classLabel,
  scopeLabel,
  durationMinutes,
  shuffleQuestions,
  showAnswers,
  availableFrom,
  availableUntil,
  questions,
  totalMarks,
  onClose,
}: {
  title: string;
  instructions: string;
  instructionsUrdu: string;
  classLabel: string;
  scopeLabel: string;
  durationMinutes: number;
  shuffleQuestions: boolean;
  showAnswers: boolean;
  availableFrom: string;
  availableUntil: string;
  questions: StudentPreviewQuestion[];
  totalMarks: number;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<PreviewMode>("instructions");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, PreviewAnswer>>({});
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [onClose]);

  useEffect(() => {
    // Match the student runner, which jumps back to the top when the
    // question changes so the new prompt is not hidden above the fold.
    if (panelRef.current) panelRef.current.scrollTop = 0;
  }, [mode, current]);

  const counts = useMemo(() => {
    const result = { mcq: 0, short: 0, long: 0 };
    for (const question of questions) {
      if (question.type === "mcq") result.mcq += 1;
      else if (question.type === "short") result.short += 1;
      else result.long += 1;
    }
    return result;
  }, [questions]);

  const fromDate = parseDate(availableFrom);
  const untilDate = parseDate(availableUntil);
  const now = new Date();
  const closed = untilDate != null && untilDate < now;
  const upcoming = fromDate != null && fromDate > now;
  const displayTitle = title.trim() || "Untitled test";
  const displayClass = classLabel || "No class selected";
  const hasInstructions = Boolean(
    instructions.trim() || instructionsUrdu.trim(),
  );
  const safeDuration = Math.max(0, durationMinutes);
  const previewTime = formatTime(safeDuration * 60);
  const safeCurrent =
    questions.length > 0 ? Math.min(current, questions.length - 1) : 0;
  const question = questions[safeCurrent];
  const answer = question
    ? answers[question.id] ?? { selectedOption: null, answerText: "" }
    : null;
  const answeredCount = questions.filter((item) =>
    hasAnswer(answers[item.id]),
  ).length;

  const updateAnswer = (questionId: string, next: PreviewAnswer) => {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: next,
    }));
  };

  const instructionsPanel = (
    <>
      <span className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500">
        <span aria-hidden>←</span> Back to dashboard
      </span>
      <PageHeader
        eyebrow={displayClass}
        title={displayTitle}
        description={`${scopeLabel} · ${questions.length} questions · ${formatMarks(totalMarks)} marks`}
        action={
          <Badge tone="indigo">
            <Eye className="h-3 w-3" /> Preview
          </Badge>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="card card-pad">
            <div className="flex items-center gap-2">
              <BookOpenCheck className="h-5 w-5 text-indigo-600" />
              <h3 className="section-title">Before you start</h3>
            </div>

            {hasInstructions ? (
              <div className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
                <BilingualText
                  text={instructions}
                  urdu={instructionsUrdu}
                />
              </div>
            ) : (
              <p className="mt-3 text-sm leading-6 text-slate-500">
                Read each question carefully. You can move between questions and
                change your answers before submitting.
              </p>
            )}

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Clock3 className="h-3.5 w-3.5" /> Time limit
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {durationMinutes} minutes
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  The test submits automatically when time runs out.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Award className="h-3.5 w-3.5" /> Marks
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {formatMarks(totalMarks)} total
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {counts.mcq} quiz · {counts.short} short · {counts.long} long
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <Shuffle className="h-3.5 w-3.5" /> Question order
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {shuffleQuestions ? "Shuffled for you" : "Fixed order"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Review
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {showAnswers
                    ? "Answers shown after grading"
                    : "Answers hidden after grading"}
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-5 text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Once you start, the timer cannot be paused. Make sure you have a
              stable connection and enough time to finish.
            </div>
          </div>

          <div className="card card-pad">
            <h3 className="section-title">What happens after you submit?</h3>
            <div className="mt-4 space-y-4">
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <ListChecks className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Quiz answers are scored instantly
                  </p>
                  <p className="text-xs leading-5 text-slate-500">
                    Multiple-choice questions are checked as soon as you submit.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                  <Hourglass className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    Written answers go to your teacher
                  </p>
                  <p className="text-xs leading-5 text-slate-500">
                    Short and long answers are marked manually. Your final result
                    is released when grading is complete.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <div className="card card-pad">
            <h3 className="section-title">Ready?</h3>

            {closed ? (
              <div className="mt-3 rounded-xl bg-slate-100 p-3 text-sm text-slate-600">
                This test is closed. You can no longer start it.
              </div>
            ) : upcoming ? (
              <div className="mt-3 rounded-xl bg-sky-50 p-3 text-sm text-sky-800">
                This test opens on {formatDateTime(fromDate)}.
              </div>
            ) : (
              <>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Starting creates your attempt and begins the{" "}
                  {durationMinutes}-minute timer.
                </p>
                <button
                  type="button"
                  onClick={() => setMode("questions")}
                  className="btn-primary mt-4 w-full"
                >
                  <PlayCircle className="h-4 w-4" /> Start test
                </button>
              </>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" /> {questions.length}{" "}
                questions
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock3 className="h-3.5 w-3.5" /> {durationMinutes} min
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-xs leading-5 text-indigo-900">
            <p className="font-semibold">One attempt only</p>
            <p className="mt-1">
              Your answers autosave while you work. Submit when you&apos;re
              finished, or let the timer submit for you.
            </p>
          </div>

          <Badge tone="slate">
            <Clock3 className="h-3 w-3" /> Opens{" "}
            {formatDateTime(fromDate)} · Closes {formatDateTime(untilDate)}
          </Badge>
        </aside>
      </div>
    </>
  );

  const questionsPanel = (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-0 z-10 -mx-4 -mt-5 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#f6f7fb]/95 px-4 pb-3 pt-5 backdrop-blur sm:-mx-6 sm:-mt-6 sm:px-6 sm:pt-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">
            {displayTitle}
          </p>
          <p className="text-xs text-slate-500">
            {displayClass} · {durationMinutes} minutes
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-bold tabular-nums text-slate-800 ring-1 ring-slate-200">
            <Timer className="h-4 w-4" />
            {previewTime}
          </span>
          <button
            type="button"
            disabled
            title="Submitting is disabled in preview"
            className="btn-primary btn-sm"
          >
            <Send className="h-3.5 w-3.5" /> Submit
          </button>
        </div>
      </div>

      {!question || !answer ? (
        <div className="card card-pad">
          <p className="text-sm text-slate-600">
            This test has no questions yet. Add or generate questions to preview
            the student test.
          </p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-medium leading-5 text-indigo-900">
            <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Preview only: answers you select here are not saved and the timer
              is not running.
              {shuffleQuestions
                ? " Shuffle is on, so each student may see these questions in a different order."
                : ""}
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
            <div className="card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                    Question {safeCurrent + 1} of {questions.length}
                  </span>
                  <TypeBadge type={question.type} />
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {formatMarks(question.marks)} marks
                </span>
              </div>

              <div className="p-5 sm:p-6">
                <p className="whitespace-pre-wrap text-base font-medium leading-7 text-slate-900">
                  <BilingualText
                    text={question.prompt}
                    urdu={question.promptUrdu}
                  />
                </p>

                {question.type === "mcq" ? (
                  <div className="mt-6 space-y-2.5">
                    {question.options.map((option, index) => {
                      const selected = answer.selectedOption === String(index);
                      return (
                        <label
                          key={index}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                            selected
                              ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-200"
                              : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`preview-question-${question.id}`}
                            checked={selected}
                            onChange={() =>
                              updateAnswer(question.id, {
                                selectedOption: String(index),
                                answerText: "",
                              })
                            }
                            className="mt-0.5 h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-500 ring-1 ring-slate-200">
                            {String.fromCharCode(65 + index)}
                          </span>
                          <span className="flex-1 text-sm leading-6 text-slate-700">
                            <BilingualText
                              text={option}
                              urdu={question.optionsUrdu[index]}
                            />
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="mt-6">
                    <label className="label" htmlFor="preview-written-answer">
                      Your answer
                    </label>
                    <textarea
                      id="preview-written-answer"
                      className="textarea min-h-40"
                      value={answer.answerText}
                      onChange={(event) =>
                        updateAnswer(question.id, {
                          selectedOption: null,
                          answerText: event.target.value,
                        })
                      }
                      placeholder={
                        question.type === "short"
                          ? "Write a concise answer…"
                          : "Write a complete answer with your reasoning…"
                      }
                    />
                    <p className="hint">
                      Your teacher will mark this manually after you submit.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setCurrent(Math.max(0, safeCurrent - 1))}
                  disabled={safeCurrent === 0}
                  className="btn-secondary"
                >
                  <ChevronLeft className="h-4 w-4" /> Previous
                </button>
                <span className="hidden text-xs text-slate-400 sm:block">
                  {answeredCount} of {questions.length} answered
                </span>
                {safeCurrent === questions.length - 1 ? (
                  <button
                    type="button"
                    disabled
                    title="Submitting is disabled in preview"
                    className="btn-primary"
                  >
                    Finish &amp; submit{" "}
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrent(
                        Math.min(questions.length - 1, safeCurrent + 1),
                      )
                    }
                    className="btn-primary"
                  >
                    Next <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <aside className="space-y-4">
              <div className="card card-pad">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    Questions
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    {answeredCount}/{questions.length}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-5 gap-1.5">
                  {questions.map((item, index) => {
                    const isAnswered = hasAnswer(answers[item.id]);
                    const isCurrent = index === safeCurrent;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setCurrent(index)}
                        className={`flex h-8 items-center justify-center rounded-lg text-xs font-bold transition ${
                          isCurrent
                            ? "bg-indigo-600 text-white ring-2 ring-indigo-200"
                            : isAnswered
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-slate-100 text-slate-500 hover:bg-slate-200"
                        }`}
                        aria-label={`Go to question ${index + 1}`}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-4 space-y-1.5 text-[11px] text-slate-500">
                  <p className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />{" "}
                    Answered
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Not
                    answered
                  </p>
                </div>
              </div>

              <div className="card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <Eye className="h-3.5 w-3.5 text-indigo-500" /> Preview only
                </div>
                <p className="mt-2 text-[11px] leading-5 text-slate-400">
                  Your selections here are temporary. In the real test, answers
                  autosave and you can move between questions freely before
                  submitting.
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">
                <p className="font-semibold">Time limit</p>
                <p className="mt-0.5">
                  In the real test, the countdown runs and the test submits
                  automatically at 00:00.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCurrent(Math.max(0, safeCurrent - 1))}
                disabled={safeCurrent === 0}
                className="btn-ghost w-full justify-start text-xs disabled:opacity-40"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Previous question
              </button>
              <button
                type="button"
                onClick={() =>
                  setCurrent(Math.min(questions.length - 1, safeCurrent + 1))
                }
                disabled={safeCurrent === questions.length - 1}
                className="btn-ghost w-full justify-start text-xs disabled:opacity-40"
              >
                <ArrowRight className="h-3.5 w-3.5" /> Next question
              </button>
            </aside>
          </div>
        </>
      )}
    </div>
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <button
        type="button"
        aria-label="Close student view"
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-preview-title"
        className="relative flex h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Eye className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2
                id="student-preview-title"
                className="text-sm font-bold text-slate-900"
              >
                Student view
              </h2>
              <p className="truncate text-xs text-slate-500">
                Preview only — nothing is saved or published.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Student preview step"
              className="inline-flex rounded-xl bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                id="student-preview-instructions-tab"
                aria-selected={mode === "instructions"}
                aria-controls="student-preview-panel"
                onClick={() => setMode("instructions")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${
                  mode === "instructions"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Instructions
              </button>
              <button
                type="button"
                role="tab"
                id="student-preview-questions-tab"
                aria-selected={mode === "questions"}
                aria-controls="student-preview-panel"
                onClick={() => setMode("questions")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 ${
                  mode === "questions"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Questions ({questions.length})
              </button>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              className="btn-secondary btn-sm"
              aria-label="Close student view"
            >
              <X className="h-3.5 w-3.5" /> Close
            </button>
          </div>
        </div>

        <div
          ref={panelRef}
          id="student-preview-panel"
          role="tabpanel"
          aria-labelledby={
            mode === "instructions"
              ? "student-preview-instructions-tab"
              : "student-preview-questions-tab"
          }
          className="flex-1 overflow-y-auto bg-[#f6f7fb] px-4 py-5 sm:px-6 sm:py-6"
        >
          {mode === "instructions" ? instructionsPanel : questionsPanel}
        </div>
      </div>
    </div>,
    document.body,
  );
}
