"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lightbulb,
  MousePointerClick,
} from "lucide-react";
import { MathText } from "@/components/math-text";
import { formatMarks } from "@/lib/format";

export type QuizSlideQuestion = {
  id: string;
  type: string;
  prompt: string;
  promptUrdu: string | null;
  options: string[];
  optionsUrdu: string[];
  correctOption: string | null;
  modelAnswer: string | null;
  modelAnswerUrdu: string | null;
  explanation: string | null;
  explanationUrdu: string | null;
  marks: number;
  difficulty: string;
  priority: string;
  syllabus: string;
  topicName: string;
};

const OPTION_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function typeLabel(type: string) {
  if (type === "mcq") return "Quiz (MCQ)";
  if (type === "short") return "Short answer";
  if (type === "long") return "Long answer";
  return type;
}

export function QuizSlides({
  questions,
  chapterLabel,
}: {
  questions: QuizSlideQuestion[];
  chapterLabel: string;
}) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const total = questions.length;
  const question = questions[index];

  const goTo = useCallback((nextIndex: number) => {
    setIndex(nextIndex);
    setRevealed(false);
  }, []);

  const goPrevious = useCallback(() => {
    if (index > 0) goTo(index - 1);
  }, [goTo, index]);

  const goNext = useCallback(() => {
    if (index < total - 1) goTo(index + 1);
  }, [goTo, index, total]);

  const toggleReveal = useCallback(() => {
    setRevealed((current) => !current);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName ?? "";
      if (
        tagName === "INPUT" ||
        tagName === "TEXTAREA" ||
        tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        goNext();
        return;
      }
      if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        goPrevious();
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        if (tagName === "BUTTON" || tagName === "A") return;
        event.preventDefault();
        toggleReveal();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [goNext, goPrevious, toggleReveal]);

  if (!question) return null;

  const optionCount = Math.max(
    question.options.length,
    question.optionsUrdu.length,
  );
  const correctIndex = Number(question.correctOption);
  const hasCorrectOption =
    question.type === "mcq" &&
    Number.isInteger(correctIndex) &&
    correctIndex >= 0 &&
    correctIndex < optionCount;

  const hasPrompt = Boolean(question.prompt?.trim());
  const hasPromptUrdu = Boolean(question.promptUrdu?.trim());
  const hasEnglishAnswer = Boolean(question.modelAnswer?.trim());
  const hasUrduAnswer = Boolean(question.modelAnswerUrdu?.trim());
  const hasEnglishExplanation = Boolean(question.explanation?.trim());
  const hasUrduExplanation = Boolean(question.explanationUrdu?.trim());
  const progress = ((index + 1) / total) * 100;

  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-indigo-600 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="shrink-0 text-xs font-semibold text-slate-500">
          {index + 1} / {total}
        </span>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label={
          revealed
            ? "Click to hide the correct answer"
            : "Click to show the correct answer"
        }
        onClick={toggleReveal}
        className="group relative cursor-pointer rounded-3xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-900/5 outline-none transition hover:border-indigo-200 focus-visible:ring-2 focus-visible:ring-indigo-300 sm:p-8 lg:p-10"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {question.topicName}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {typeLabel(question.type)}
          </span>
          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {formatMarks(question.marks)} mark
            {question.marks === 1 ? "" : "s"}
          </span>
          <span className="ml-auto hidden text-xs font-medium text-slate-400 sm:inline">
            {chapterLabel}
          </span>
        </div>

        <div className="mt-6">
          {hasPrompt ? (
            <p
              dir="auto"
              className="text-xl font-semibold leading-relaxed text-slate-900 sm:text-2xl lg:text-[1.75rem] lg:leading-relaxed"
            >
              <MathText text={question.prompt} />
            </p>
          ) : null}
          {hasPromptUrdu ? (
            <p
              dir="rtl"
              lang="ur"
              className="urdu urdu-block mt-4 text-right text-xl leading-loose text-slate-800 sm:text-2xl"
            >
              <MathText text={question.promptUrdu ?? ""} />
            </p>
          ) : null}
        </div>

        {question.type === "mcq" && optionCount > 0 ? (
          <div
            className={`mt-8 grid gap-3 ${
              optionCount > 2 ? "sm:grid-cols-2" : ""
            }`}
          >
            {Array.from({ length: optionCount }, (_, optionIndex) => {
              const english = question.options[optionIndex]?.trim() ?? "";
              const urdu = question.optionsUrdu[optionIndex]?.trim() ?? "";
              const isCorrect =
                revealed && String(optionIndex) === String(question.correctOption);
              const isMuted = revealed && !isCorrect;
              return (
                <div
                  key={optionIndex}
                  className={`flex items-start gap-3 rounded-2xl border p-4 transition ${
                    isCorrect
                      ? "border-emerald-400 bg-emerald-50 shadow-sm"
                      : isMuted
                        ? "border-slate-200 bg-white/70 opacity-55"
                        : "border-slate-200 bg-slate-50 group-hover:border-indigo-200"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                      isCorrect
                        ? "bg-emerald-600 text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {OPTION_LETTERS[optionIndex] ?? optionIndex + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    {english ? (
                      <p
                        dir="auto"
                        className={`leading-relaxed ${
                          isCorrect
                            ? "font-semibold text-emerald-900"
                            : "text-slate-800"
                        }`}
                      >
                        <MathText text={english} />
                      </p>
                    ) : null}
                    {urdu ? (
                      <p
                        dir="rtl"
                        lang="ur"
                        className={`urdu urdu-block text-right leading-loose ${
                          isCorrect
                            ? "font-semibold text-emerald-900"
                            : "text-slate-700"
                        }`}
                      >
                        <MathText text={urdu} />
                      </p>
                    ) : null}
                  </div>
                  {isCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Correct
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {revealed && question.type === "mcq" ? (
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {hasCorrectOption
              ? `Correct answer: ${
                  OPTION_LETTERS[correctIndex] ?? correctIndex + 1
                }`
              : "No correct option is saved for this question."}
          </div>
        ) : null}

        {revealed && question.type !== "mcq" ? (
          <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              Correct answer
            </p>
            {hasEnglishAnswer || hasUrduAnswer ? (
              <div className="mt-3 space-y-3">
                {hasEnglishAnswer ? (
                  <p
                    dir="auto"
                    className="leading-relaxed text-slate-800"
                  >
                    <MathText text={question.modelAnswer ?? ""} />
                  </p>
                ) : null}
                {hasUrduAnswer ? (
                  <p
                    dir="rtl"
                    lang="ur"
                    className="urdu urdu-block text-right leading-loose text-slate-800"
                  >
                    <MathText text={question.modelAnswerUrdu ?? ""} />
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-sm text-emerald-900/80">
                No model answer is saved for this question.
              </p>
            )}
          </div>
        ) : null}

        {revealed && (hasEnglishExplanation || hasUrduExplanation) ? (
          <div className="mt-4 rounded-2xl border border-sky-200 bg-sky-50/70 p-5">
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-800">
              <Lightbulb className="h-4 w-4" />
              Explanation
            </p>
            <div className="mt-3 space-y-3">
              {hasEnglishExplanation ? (
                <p dir="auto" className="leading-relaxed text-slate-700">
                  <MathText text={question.explanation ?? ""} />
                </p>
              ) : null}
              {hasUrduExplanation ? (
                <p
                  dir="rtl"
                  lang="ur"
                  className="urdu urdu-block text-right leading-loose text-slate-700"
                >
                  <MathText text={question.explanationUrdu ?? ""} />
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {!revealed ? (
          <div className="mt-7 flex items-center justify-center gap-2 rounded-xl border border-dashed border-indigo-200 bg-indigo-50/60 px-4 py-3 text-sm font-medium text-indigo-700">
            <MousePointerClick className="h-4 w-4" />
            Click anywhere on this slide to reveal the correct answer
          </div>
        ) : (
          <p className="mt-7 text-center text-xs text-slate-400">
            Click the slide to hide the answer
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={goPrevious}
          disabled={index === 0}
          className="btn-secondary"
        >
          <ChevronLeft className="h-4 w-4" />
          Previous
        </button>
        <button
          type="button"
          onClick={toggleReveal}
          className={revealed ? "btn-secondary" : "btn-primary"}
        >
          {revealed ? (
            <>
              <EyeOff className="h-4 w-4" />
              Hide answer
            </>
          ) : (
            <>
              <Eye className="h-4 w-4" />
              Show correct answer
            </>
          )}
        </button>
        <button
          type="button"
          onClick={goNext}
          disabled={index === total - 1}
          className="btn-secondary"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>Click a slide or press Space to show or hide the answer.</span>
        <span>Use ← and → to move between questions.</span>
      </div>
    </div>
  );
}
