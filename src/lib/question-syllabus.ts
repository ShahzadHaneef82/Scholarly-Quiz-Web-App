export const QUESTION_SYLLABUS_VALUES = ["full", "alp"] as const;

export type QuestionSyllabus = (typeof QUESTION_SYLLABUS_VALUES)[number];

export const QUESTION_SYLLABI: ReadonlyArray<{
  value: QuestionSyllabus;
  label: string;
}> = [
  { value: "full", label: "Full" },
  { value: "alp", label: "ALP" },
];

export function normalizeSyllabus(
  value: string | null | undefined,
): QuestionSyllabus {
  const key = (value ?? "").trim().toLowerCase();
  return QUESTION_SYLLABUS_VALUES.includes(key as QuestionSyllabus)
    ? (key as QuestionSyllabus)
    : "full";
}

export function syllabusLabel(value: string | null | undefined) {
  const normalized = normalizeSyllabus(value);
  return (
    QUESTION_SYLLABI.find((item) => item.value === normalized)?.label ?? "Full"
  );
}
