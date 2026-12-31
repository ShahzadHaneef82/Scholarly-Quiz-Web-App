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

/**
 * Full papers include both Full and ALP questions; ALP papers include only ALP
 * questions. A blank filter does not restrict the result.
 */
export function syllabusFilterValues(
  filter: string | null | undefined,
): QuestionSyllabus[] | null {
  const selected = (filter ?? "").trim().toLowerCase();
  if (!selected) return null;
  if (selected === "full") return [...QUESTION_SYLLABUS_VALUES];
  if (selected === "alp") return ["alp"];
  return [normalizeSyllabus(selected)];
}

export function matchesSyllabusFilter(
  questionSyllabus: string | null | undefined,
  filter: string | null | undefined,
) {
  const allowed = syllabusFilterValues(filter);
  if (!allowed) return true;
  return allowed.includes(normalizeSyllabus(questionSyllabus));
}
