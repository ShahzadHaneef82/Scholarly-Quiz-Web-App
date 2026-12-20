export const ASSIGNMENT_MODES = ["class", "class_all", "students"] as const;

export type AssignmentMode = (typeof ASSIGNMENT_MODES)[number];

/**
 * Whole-class tests assign everyone in the class. `class_all` also keeps
 * assigning students who join the class after the test is published.
 */
export function isWholeClassAssignment(
  mode: string | null | undefined,
): boolean {
  return mode === "class" || mode === "class_all";
}

export function includesNewStudents(mode: string | null | undefined): boolean {
  return mode === "class_all";
}

export function assignmentModeHint(mode: string | null | undefined): string {
  if (mode === "class_all") return "Whole class + new students";
  if (mode === "class") return "Whole class at publish time";
  return "Selected students";
}
