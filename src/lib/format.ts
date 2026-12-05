export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "Easy",
  moderate: "Moderate",
  difficult: "Difficult",
};

export const TYPE_LABELS: Record<string, string> = {
  mcq: "Quiz (MCQ)",
  short: "Short answer",
  long: "Long answer",
};

export const TYPE_SHORT_LABELS: Record<string, string> = {
  mcq: "MCQ",
  short: "Short",
  long: "Long",
};

export const STATUS_LABELS: Record<string, string> = {
  draft: "Draft",
  published: "Published",
  closed: "Closed",
  in_progress: "In progress",
  grading: "Awaiting grading",
  graded: "Graded",
};

export function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatMarks(value: number | null | undefined) {
  if (value == null) return "—";
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
}

export function formatPercent(value: number | null | undefined) {
  if (value == null) return "—";
  return `${Math.round(value)}%`;
}

export function percent(score: number, max: number) {
  if (!max) return 0;
  return Math.round((score / max) * 100);
}

export function parseOptions(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
