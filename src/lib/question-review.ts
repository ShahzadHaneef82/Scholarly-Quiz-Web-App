export type DuplicateCheckQuestion = {
  id: string;
  topicId: string;
  prompt: string;
  promptUrdu: string | null;
};

export function parseVerifiedFilter(
  value: string | null | undefined,
): boolean | undefined {
  const key = (value ?? "").trim().toLowerCase();
  if (key === "verified") return true;
  if (key === "unverified") return false;
  return undefined;
}

export function findDuplicateQuestionIds(
  questions: DuplicateCheckQuestion[],
): Set<string> {
  const groups = new Map<string, string[]>();
  for (const question of questions) {
    const key = `${question.topicId}|${(
      question.prompt ||
      question.promptUrdu ||
      ""
    )
      .trim()
      .toLowerCase()}`;
    const existing = groups.get(key);
    if (existing) existing.push(question.id);
    else groups.set(key, [question.id]);
  }

  const duplicateIds = new Set<string>();
  for (const ids of groups.values()) {
    if (ids.length > 1) {
      for (const id of ids) duplicateIds.add(id);
    }
  }
  return duplicateIds;
}
