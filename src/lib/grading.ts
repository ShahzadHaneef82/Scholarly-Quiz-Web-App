import { signalForAnswer, type QuestionType } from "@/lib/difficulty";

export function parseManualMarks(
  raw: unknown,
  maxMarks: number,
): { ok: true; marks: number | null } | { ok: false; message: string } {
  const value = raw == null ? "" : String(raw).trim();
  if (value === "") {
    return { ok: true, marks: null };
  }

  const marks = Number(value);
  if (!Number.isFinite(marks) || marks < 0 || marks > maxMarks) {
    return {
      ok: false,
      message: `Marks for one answer must be between 0 and ${maxMarks}.`,
    };
  }

  return { ok: true, marks };
}

export function signalDeltaForRegrade({
  type,
  isCorrect,
  oldManualMarks,
  newManualMarks,
  marks,
}: {
  type: QuestionType;
  isCorrect: boolean | null;
  oldManualMarks: number | null;
  newManualMarks: number | null;
  marks: number;
}) {
  return (
    signalForAnswer({
      type,
      isCorrect,
      manualMarks: newManualMarks,
      marks,
    }) -
    signalForAnswer({
      type,
      isCorrect,
      manualMarks: oldManualMarks,
      marks,
    })
  );
}
