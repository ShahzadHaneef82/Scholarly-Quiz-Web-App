"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  DifficultyPicker,
  PriorityPicker,
  SyllabusPicker,
} from "@/components/classification-pickers";

type ClassificationUpdate = (input: {
  questionId: string;
  difficulty: string;
  priority: string;
  syllabus: string;
}) => Promise<{ error?: string; success?: boolean }>;

export function QuestionClassificationForm({
  questionId,
  initialDifficulty,
  initialPriority,
  initialSyllabus,
  updateAction,
}: {
  questionId: string;
  initialDifficulty: string;
  initialPriority: string;
  initialSyllabus: string;
  updateAction: ClassificationUpdate;
}) {
  const [difficulty, setDifficulty] = useState(initialDifficulty || "moderate");
  const [priority, setPriority] = useState(initialPriority || "normal");
  const [syllabus, setSyllabus] = useState(initialSyllabus || "full");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await updateAction({
        questionId,
        difficulty,
        priority,
        syllabus,
      });
      if (result.error) {
        setMessage({ type: "error", text: result.error });
      } else {
        setMessage({ type: "success", text: "Saved." });
      }
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-wrap items-center gap-x-2 gap-y-1.5"
    >
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Difficulty
        </span>
        <DifficultyPicker
          compact
          value={difficulty}
          onChange={(value) => {
            setDifficulty(value);
            setMessage(null);
          }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Classification
        </span>
        <PriorityPicker
          compact
          value={priority}
          onChange={(value) => {
            setPriority(value);
            setMessage(null);
          }}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Full or ALP
        </span>
        <SyllabusPicker
          compact
          value={syllabus}
          onChange={(value) => {
            setSyllabus(value);
            setMessage(null);
          }}
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="btn-primary btn-sm"
      >
        {pending ? "Saving…" : "Save"}
      </button>
      {message ? (
        <span
          role={message.type === "error" ? "alert" : "status"}
          className={`text-xs font-semibold ${
            message.type === "error" ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {message.text}
        </span>
      ) : null}
    </form>
  );
}
