import Link from "next/link";
import type { ReactNode } from "react";
import { BilingualText } from "@/components/bilingual-text";
import { MathText } from "@/components/math-text";
import { QuestionClassificationForm } from "@/components/question-classification-form";
import { ConfirmSubmit } from "@/components/submit-button";
import { TypeBadge } from "@/components/ui";
import { parseOptions } from "@/lib/format";

export type ReviewCardQuestion = {
  id: string;
  type: string;
  prompt: string;
  promptUrdu: string | null;
  options: string | null;
  optionsUrdu: string | null;
  correctOption: string | null;
  modelAnswer: string | null;
  modelAnswerUrdu: string | null;
  explanation: string | null;
  explanationUrdu: string | null;
  difficulty: string;
  priority: string;
  syllabus: string;
  verified: boolean;
  topic: {
    name: string;
    chapter: {
      name: string;
      subject: {
        name: string;
        class: { name: string };
      };
    };
  };
};

export function QuestionReviewCard({
  question,
  isDuplicate,
  classificationAction,
  verifyAction,
  deleteAction,
  editHref,
  meta,
}: {
  question: ReviewCardQuestion;
  isDuplicate: boolean;
  classificationAction: (input: {
    questionId: string;
    difficulty: string;
    priority: string;
    syllabus: string;
  }) => Promise<{ error?: string; success?: boolean }>;
  verifyAction: (formData: FormData) => Promise<void>;
  deleteAction: () => void | Promise<void>;
  editHref: string;
  meta?: ReactNode;
}) {
  const isVerified = Boolean(question.verified);
  const englishOptions =
    question.type === "mcq" ? parseOptions(question.options) : [];
  const urduOptions =
    question.type === "mcq" ? parseOptions(question.optionsUrdu) : [];
  const hasEnglishOptions = englishOptions.some(
    (option) => option.trim().length > 0,
  );
  const hasUrduOptions = urduOptions.some((option) => option.trim().length > 0);
  const hasEnglishAnswer = Boolean(
    question.modelAnswer?.trim() || question.explanation?.trim(),
  );
  const hasUrduAnswer = Boolean(
    question.modelAnswerUrdu?.trim() || question.explanationUrdu?.trim(),
  );

  return (
    <div className="card p-4 border border-slate-200">
      <div className="mb-3">
        <p className="font-medium text-slate-900 leading-relaxed">
          <BilingualText
            clamp
            text={question.prompt}
            urdu={question.promptUrdu}
          />
        </p>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          {question.topic.chapter.subject.class.name} ·
          {question.topic.chapter.subject.name} ·
          {question.topic.chapter.name} ·
          {question.topic.name}
        </p>
        {meta ? <div className="mt-1">{meta}</div> : null}
      </div>

      <div className="mb-3 space-y-3 rounded border border-slate-200 bg-slate-50 p-3">
        {question.type === "mcq" ? (
          hasEnglishOptions ? (
            <div dir="ltr" lang="en" className="text-left">
              <ol className="list-decimal list-inside space-y-1 text-[0.95rem] leading-relaxed">
                {englishOptions.map((opt, i) => {
                  const isCorrect =
                    String(i) === String(question.correctOption);
                  return (
                    <li
                      key={i}
                      className={
                        isCorrect ? "font-semibold text-emerald-700" : ""
                      }
                    >
                      <MathText text={opt} />
                      {isCorrect ? (
                        <span className="ml-1 whitespace-nowrap">
                          ✓ correct
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            </div>
          ) : null
        ) : hasEnglishAnswer ? (
          <div
            dir="ltr"
            lang="en"
            className="text-left text-[0.95rem] leading-relaxed"
          >
            <p className="font-medium text-slate-900">Answer</p>
            {question.modelAnswer?.trim() ? (
              <MathText text={question.modelAnswer} />
            ) : null}
            {question.explanation?.trim() ? (
              <p className="mt-1 text-slate-500">
                <MathText text={question.explanation} />
              </p>
            ) : null}
          </div>
        ) : null}
        {question.type === "mcq"
          ? hasUrduOptions && (
              <div
                dir="rtl"
                lang="ur"
                className={`text-right ${
                  hasEnglishOptions ? "border-t border-slate-200 pt-2" : ""
                }`}
              >
                <ol className="space-y-1 text-[0.95rem]">
                  {urduOptions.map((opt, i) => {
                    const isCorrect =
                      String(i) === String(question.correctOption);
                    return (
                      <li
                        key={i}
                        className="urdu urdu-block flex items-baseline"
                        dir="rtl"
                        lang="ur"
                      >
                        <span
                          dir="ltr"
                          className="ml-2 shrink-0 font-sans text-slate-500"
                        >
                          {i + 1}.
                        </span>
                        <span
                          dir="rtl"
                          lang="ur"
                          className={`min-w-0 flex-1 ${
                            isCorrect
                              ? "font-semibold text-emerald-700"
                              : ""
                          }`}
                        >
                          <MathText text={opt} />
                          {isCorrect ? (
                            <span
                              dir="ltr"
                              lang="en"
                              className="mr-1 inline-block whitespace-nowrap font-sans"
                            >
                              ✓ correct
                            </span>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )
          : hasUrduAnswer && (
              <div
                dir="rtl"
                lang="ur"
                className={`urdu urdu-block text-right text-[0.95rem] ${
                  hasEnglishAnswer ? "border-t border-slate-200 pt-2" : ""
                }`}
              >
                <p className="font-medium text-slate-900">جواب</p>
                {question.modelAnswerUrdu?.trim() ? (
                  <MathText text={question.modelAnswerUrdu} />
                ) : null}
                {question.explanationUrdu?.trim() ? (
                  <p className="mt-1 text-slate-500">
                    <MathText text={question.explanationUrdu} />
                  </p>
                ) : null}
              </div>
            )}
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium ${
            isVerified
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {isVerified ? "✓ Verified" : "○ Pending"}
        </span>
        {isDuplicate ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium bg-amber-50 text-amber-700">
            ⚠ Same topic
          </span>
        ) : null}
        <TypeBadge type={question.type} />
        <QuestionClassificationForm
          questionId={question.id}
          initialDifficulty={question.difficulty}
          initialPriority={question.priority}
          initialSyllabus={question.syllabus}
          updateAction={classificationAction}
        />
      </div>

      <div className="space-y-2">
        <form action={verifyAction}>
          <input type="hidden" name="questionId" value={question.id} />
          <input type="hidden" name="verified" value={String(!isVerified)} />
          <button
            type="submit"
            className={`w-full btn-ghost text-xs font-medium justify-center ${
              isVerified
                ? "text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                : "text-emerald-600 hover:bg-emerald-50 border border-emerald-200"
            }`}
          >
            {isVerified ? "Unverify" : "Verify"}
          </button>
        </form>
        <Link
          href={editHref}
          className="w-full btn-ghost text-xs font-medium justify-center text-slate-600 hover:bg-slate-50"
        >
          Edit question
        </Link>
        <form action={deleteAction}>
          <ConfirmSubmit
            message="Delete this question? This cannot be undone."
            variant="ghost"
            className="w-full !px-3 !py-2 text-xs font-medium text-red-600 hover:bg-red-50 border border-red-100 justify-center"
          >
            <span className="text-[10px]">Delete</span>
          </ConfirmSubmit>
        </form>
      </div>
    </div>
  );
}
