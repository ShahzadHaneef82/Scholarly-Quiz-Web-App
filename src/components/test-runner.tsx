"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Send,
  Timer,
} from "lucide-react";
import { saveAnswerAction, submitTestAction } from "@/actions/attempts";
import { BilingualText } from "@/components/bilingual-text";
import { TypeBadge } from "@/components/ui";
import { formatMarks } from "@/lib/format";

export type RunnerQuestion = {
  id: string;
  prompt: string;
  promptUrdu: string;
  type: string;
  marks: number;
  options: string[];
  optionsUrdu: string[];
};

type AnswerValue = {
  selectedOption: string | null;
  answerText: string | null;
};

function formatTime(seconds: number) {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const padded = (value: number) => String(value).padStart(2, "0");
  return hours > 0
    ? `${padded(hours)}:${padded(minutes)}:${padded(secs)}`
    : `${padded(minutes)}:${padded(secs)}`;
}

function answered(value: AnswerValue | undefined) {
  if (!value) return false;
  return Boolean(value.selectedOption) || Boolean(value.answerText?.trim());
}

export function TestRunner({
  attemptId,
  testTitle,
  className,
  durationMinutes,
  deadline,
  serverNow,
  initialRemaining,
  questions,
  initialAnswers,
  initialError,
}: {
  attemptId: string;
  testTitle: string;
  className: string;
  durationMinutes: number;
  deadline: string;
  serverNow: string;
  initialRemaining: number;
  questions: RunnerQuestion[];
  initialAnswers: Record<string, AnswerValue>;
  initialError?: string;
}) {
  const firstUnanswered = questions.findIndex(
    (question) => !answered(initialAnswers[question.id]),
  );
  const [current, setCurrent] = useState(
    firstUnanswered >= 0 ? firstUnanswered : 0,
  );
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>(() => {
    const copy: Record<string, AnswerValue> = {};
    for (const question of questions) {
      copy[question.id] = initialAnswers[question.id] ?? {
        selectedOption: null,
        answerText: null,
      };
    }
    return copy;
  });
  const [remaining, setRemaining] = useState(initialRemaining);
  const [saveState, setSaveState] = useState<
    "saved" | "saving" | "dirty" | "error"
  >("saved");
  const [error, setError] = useState(initialError ?? "");
  const [isPending, startTransition] = useTransition();
  const [autoSubmitting, setAutoSubmitting] = useState(false);

  const dirtyRef = useRef<Record<string, AnswerValue>>({});
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const submittingRef = useRef(false);

  const persist = useCallback(
    async (questionId: string, value: AnswerValue) => {
      delete dirtyRef.current[questionId];
      setSaveState("saving");
      const result = await saveAnswerAction({
        attemptId,
        questionId,
        selectedOption: value.selectedOption,
        answerText: value.answerText,
      });
      if ("error" in result) {
        setError(result.error ?? "Could not save your answer.");
        setSaveState("error");
        return;
      }
      if (Object.keys(dirtyRef.current).length === 0) {
        setSaveState("saved");
      }
    },
    [attemptId],
  );

  const queueSave = useCallback(
    (questionId: string, value: AnswerValue) => {
      dirtyRef.current[questionId] = value;
      setSaveState("dirty");
      if (timersRef.current[questionId]) {
        clearTimeout(timersRef.current[questionId]);
      }
      timersRef.current[questionId] = setTimeout(() => {
        void persist(questionId, value);
      }, 650);
    },
    [persist],
  );

  const flush = useCallback(async () => {
    const entries = Object.entries(dirtyRef.current);
    dirtyRef.current = {};
    for (const [questionId, value] of entries) {
      if (timersRef.current[questionId]) {
        clearTimeout(timersRef.current[questionId]);
      }
      await saveAnswerAction({
        attemptId,
        questionId,
        selectedOption: value.selectedOption,
        answerText: value.answerText,
      });
    }
  }, [attemptId]);

  const submit = useCallback(
    async (automatic = false) => {
      if (submittingRef.current) return;
      submittingRef.current = true;
      if (automatic) setAutoSubmitting(true);
      setSaveState("saving");
      try {
        await flush();
      } catch {
        // The submit action will report the failure or finalize what was saved.
      }
      startTransition(() => {
        void submitTestAction(attemptId);
      });
    },
    [attemptId, flush],
  );

  useEffect(() => {
    const deadlineMs = new Date(deadline).getTime();
    const serverNowMs = new Date(serverNow).getTime();
    // The student's device clock can be wrong. Anchor the countdown to the
    // server clock instead of trusting Date.now() on its own.
    const clockOffsetMs = Number.isFinite(serverNowMs)
      ? Date.now() - serverNowMs
      : 0;

    const tick = () => {
      const next = Math.max(
        0,
        Math.floor((deadlineMs - (Date.now() - clockOffsetMs)) / 1000),
      );
      setRemaining(next);
      if (next <= 0) {
        void submit(true);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    // Catch up immediately after a tab switch instead of waiting for the
    // browser to resume a throttled interval.
    const resync = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("focus", tick);
    };
  }, [deadline, serverNow, submit]);

  useEffect(() => {
    // The navigation controls sit at the bottom of the card. Without this,
    // moving to another question leaves the viewport at the old scroll position
    // and the new prompt stays hidden above the fold.
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    // Bypass the app-wide smooth scroll so the next question appears
    // immediately, even on low-end tablets.
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, 0);
    root.style.scrollBehavior = previous;
  }, [current]);

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!submittingRef.current) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, []);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of Object.values(timers)) {
        clearTimeout(timer);
      }
    };
  }, []);

  const question = questions[current];
  const value = question
    ? answers[question.id] ?? { selectedOption: null, answerText: null }
    : null;

  const updateAnswer = (questionId: string, next: AnswerValue) => {
    setAnswers((currentAnswers) => ({
      ...currentAnswers,
      [questionId]: next,
    }));
    queueSave(questionId, next);
  };

  const answeredCount = questions.filter((item) =>
    answered(answers[item.id]),
  ).length;
  const lowTime = remaining <= 300;
  const disabled = isPending || autoSubmitting;

  if (!question || !value) {
    return (
      <div className="card card-pad">
        <p className="text-sm text-slate-600">This test has no questions.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="sticky top-16 z-20 -mx-4 mb-5 border-b border-slate-200 bg-[#f6f7fb]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{testTitle}</p>
            <p className="text-xs text-slate-500">
              {className} · {durationMinutes} minutes
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold tabular-nums ${
                lowTime
                  ? "bg-red-50 text-red-700 ring-1 ring-red-200"
                  : "bg-white text-slate-800 ring-1 ring-slate-200"
              }`}
            >
              <Timer className="h-4 w-4" />
              {formatTime(remaining)}
            </span>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    "Submit your test now? You cannot change your answers after submitting.",
                  )
                ) {
                  void submit(false);
                }
              }}
              disabled={disabled}
              className="btn-primary btn-sm"
            >
              {disabled ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {autoSubmitting ? "Submitting…" : "Submit"}
            </button>
          </div>
        </div>
      </div>

      {autoSubmitting ? (
        <div className="mb-4">
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
            Time is up. Submitting your answers now…
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="flex-1">{error}</span>
          <button
            type="button"
            onClick={() => setError("")}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Question {current + 1} of {questions.length}
              </span>
              <TypeBadge type={question.type} />
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {formatMarks(question.marks)} marks
            </span>
          </div>

          <div className="p-5 sm:p-6">
            <p className="whitespace-pre-wrap text-base font-medium leading-7 text-slate-900">
              <BilingualText text={question.prompt} urdu={question.promptUrdu} />
            </p>

            {question.type === "mcq" ? (
              <div className="mt-6 space-y-2.5">
                {question.options.map((option, index) => {
                  const selected = value.selectedOption === String(index);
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
                        name={`question-${question.id}`}
                        checked={selected}
                        onChange={() =>
                          updateAnswer(question.id, {
                            selectedOption: String(index),
                            answerText: null,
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
                <label className="label" htmlFor="written-answer">
                  Your answer
                </label>
                <textarea
                  id="written-answer"
                  className="textarea min-h-40"
                  value={value.answerText ?? ""}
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
              onClick={() => setCurrent((index) => Math.max(0, index - 1))}
              disabled={current === 0}
              className="btn-secondary"
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </button>
            <span className="hidden text-xs text-slate-400 sm:block">
              {answeredCount} of {questions.length} answered
            </span>
            {current === questions.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      "Submit your test now? You cannot change your answers after submitting.",
                    )
                  ) {
                    void submit(false);
                  }
                }}
                disabled={disabled}
                className="btn-primary"
              >
                Finish & submit <CheckCircle2 className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setCurrent((index) => Math.min(questions.length - 1, index + 1))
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
              <h2 className="text-sm font-bold text-slate-900">Questions</h2>
              <span className="text-[11px] text-slate-400">
                {answeredCount}/{questions.length}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {questions.map((item, index) => {
                const isAnswered = answered(answers[item.id]);
                const isCurrent = index === current;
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
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" /> Answered
              </p>
              <p className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Not answered
              </p>
            </div>
          </div>

          <div className="card p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              {saveState === "saved" ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> All changes
                  saved
                </>
              ) : saveState === "saving" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />{" "}
                  Saving…
                </>
              ) : saveState === "dirty" ? (
                <>
                  <Clock3 className="h-3.5 w-3.5 text-amber-500" /> Unsaved changes
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-red-500" /> Save failed
                </>
              )}
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-400">
              Answers autosave. You can move between questions freely before submitting.
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">
            <p className="font-semibold">Time remaining</p>
            <p className="mt-0.5">
              The test submits automatically at 00:00, even if you are still writing.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCurrent((index) => Math.max(0, index - 1))}
            className="btn-ghost w-full justify-start text-xs"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Previous question
          </button>
          <button
            type="button"
            onClick={() =>
              setCurrent((index) => Math.min(questions.length - 1, index + 1))
            }
            className="btn-ghost w-full justify-start text-xs"
          >
            <ArrowRight className="h-3.5 w-3.5" /> Next question
          </button>
        </aside>
      </div>
    </div>
  );
}
