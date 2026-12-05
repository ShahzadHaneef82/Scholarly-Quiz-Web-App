export type Difficulty = "easy" | "moderate" | "difficult";
export type QuestionType = "mcq" | "short" | "long";

export const DIFFICULTIES: Difficulty[] = ["easy", "moderate", "difficult"];
export const QUESTION_TYPES: QuestionType[] = ["mcq", "short", "long"];

export const DIFFICULTY_PRIOR: Record<Difficulty, number> = {
  easy: 0.85,
  moderate: 0.55,
  difficult: 0.3,
};

export const MIN_ATTEMPTS_FOR_AUTO = 5;
const PRIOR_WEIGHT = 5;

export function normalizeDifficulty(value: string): Difficulty {
  return DIFFICULTIES.includes(value as Difficulty)
    ? (value as Difficulty)
    : "moderate";
}

export function normalizeQuestionType(value: string): QuestionType {
  return QUESTION_TYPES.includes(value as QuestionType)
    ? (value as QuestionType)
    : "mcq";
}

export function computePValue({
  attemptCount,
  signalSum,
  currentDifficulty,
}: {
  attemptCount: number;
  signalSum: number;
  currentDifficulty: Difficulty;
}) {
  const prior = DIFFICULTY_PRIOR[currentDifficulty];
  return (signalSum + PRIOR_WEIGHT * prior) / (attemptCount + PRIOR_WEIGHT);
}

export function difficultyFromP(pValue: number): Difficulty {
  if (pValue >= 0.75) return "easy";
  if (pValue >= 0.45) return "moderate";
  return "difficult";
}

export type DifficultyDecision = {
  pValue: number;
  nextDifficulty: Difficulty;
  shouldChange: boolean;
};

export function decideDifficulty({
  currentDifficulty,
  locked,
  attemptCount,
  signalSum,
}: {
  currentDifficulty: Difficulty;
  locked: boolean;
  attemptCount: number;
  signalSum: number;
}): DifficultyDecision {
  const pValue = computePValue({
    attemptCount,
    signalSum,
    currentDifficulty,
  });
  const suggested = difficultyFromP(pValue);
  const shouldChange =
    !locked && attemptCount >= MIN_ATTEMPTS_FOR_AUTO && suggested !== currentDifficulty;

  return {
    pValue,
    nextDifficulty: shouldChange ? suggested : currentDifficulty,
    shouldChange,
  };
}

export function signalForAnswer({
  type,
  isCorrect,
  manualMarks,
  marks,
}: {
  type: QuestionType;
  isCorrect: boolean | null;
  manualMarks: number | null;
  marks: number;
}) {
  if (type === "mcq") return isCorrect ? 1 : 0;
  if (manualMarks == null || marks <= 0) return 0;
  return Math.min(1, Math.max(0, manualMarks / marks));
}
