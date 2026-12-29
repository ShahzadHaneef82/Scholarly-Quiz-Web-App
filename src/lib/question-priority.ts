export const QUESTION_PRIORITY_VALUES = [
  "board",
  "important",
  "normal",
] as const;

export type QuestionPriority = (typeof QUESTION_PRIORITY_VALUES)[number];

export const QUESTION_PRIORITIES: ReadonlyArray<{
  value: QuestionPriority;
  label: string;
}> = [
  { value: "board", label: "Board" },
  { value: "important", label: "Important" },
  { value: "normal", label: "Normal" },
];

export function normalizePriority(
  value: string | null | undefined,
): QuestionPriority {
  const key = (value ?? "").trim().toLowerCase();
  return QUESTION_PRIORITY_VALUES.includes(key as QuestionPriority)
    ? (key as QuestionPriority)
    : "normal";
}

export function priorityLabel(value: string | null | undefined) {
  const normalized = normalizePriority(value);
  return (
    QUESTION_PRIORITIES.find((item) => item.value === normalized)?.label ??
    "Normal"
  );
}
