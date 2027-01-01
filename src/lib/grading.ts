import {
  decideDifficulty,
  signalForAnswer,
  type Difficulty,
  type QuestionType,
} from "@/lib/difficulty";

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

export function statsAfterAttemptRemoval({
  attemptCount,
  signalSum,
  correctCount,
  difficulty,
  locked,
  signal,
  wasCorrect,
}: {
  attemptCount: number;
  signalSum: number;
  correctCount: number;
  difficulty: Difficulty;
  locked: boolean;
  signal: number;
  wasCorrect: boolean;
}) {
  const nextAttemptCount = Math.max(0, attemptCount - 1);
  const nextSignalSum = Math.max(0, signalSum - signal);
  const nextCorrectCount = wasCorrect
    ? Math.max(0, correctCount - 1)
    : correctCount;

  if (nextAttemptCount === 0) {
    return {
      attemptCount: 0,
      signalSum: 0,
      correctCount: 0,
      pValue: null,
      nextDifficulty: difficulty,
      shouldChange: false,
    };
  }

  const decision = decideDifficulty({
    currentDifficulty: difficulty,
    locked,
    attemptCount: nextAttemptCount,
    signalSum: nextSignalSum,
  });

  return {
    attemptCount: nextAttemptCount,
    signalSum: nextSignalSum,
    correctCount: nextCorrectCount,
    pValue: decision.pValue,
    nextDifficulty: decision.nextDifficulty,
    shouldChange: decision.shouldChange,
  };
}
