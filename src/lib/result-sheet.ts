export type ResultSheetSubjectInput = {
  id: string;
  name: string;
};

export type ResultSheetTestQuestionInput = {
  questionId: string;
  marks: number | null;
};

export type ResultSheetAnswerInput = {
  questionId: string;
  marksAwarded: number;
  question: {
    marks: number;
    topic: {
      chapter: {
        subject: ResultSheetSubjectInput;
      };
    };
  };
};

export type ResultSheetAttemptInput = {
  id: string;
  testId: string;
  startedAt: Date;
  submittedAt: Date | null;
  gradedAt: Date | null;
  answers: ResultSheetAnswerInput[];
  test: {
    title: string;
    questions: ResultSheetTestQuestionInput[];
  };
};

export type ResultSheetSubjectSummary = {
  id: string;
  name: string;
  tests: number;
  questions: number;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  grade: string;
};

export type ResultSheetAttemptRow = {
  attemptId: string;
  testId: string;
  title: string;
  date: Date;
  subjects: string[];
  subjectIds: string[];
  questions: number;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  grade: string;
};

export type StudentResultSheet = {
  rows: ResultSheetAttemptRow[];
  subjects: ResultSheetSubjectSummary[];
  testCount: number;
  questionCount: number;
  awarded: number;
  maxMarks: number;
  percentage: number | null;
  grade: string;
  subjectId: string | null;
  from: string | null;
  to: string | null;
};

export type ResultSheetOptions = {
  subjectId?: string | null;
  from?: string | null;
  to?: string | null;
};

function percentageOf(awarded: number, maxMarks: number): number | null {
  if (maxMarks <= 0) return null;
  return Math.round((awarded / maxMarks) * 100);
}

export function gradeForPercentage(percentage: number | null): string {
  if (percentage == null) return "—";
  if (percentage >= 90) return "A+";
  if (percentage >= 80) return "A";
  if (percentage >= 70) return "B";
  if (percentage >= 60) return "C";
  if (percentage >= 50) return "D";
  return "F";
}

/**
 * Parses a YYYY-MM-DD date input as a UTC boundary. Invalid dates return null.
 */
export function parseResultSheetDate(
  value: string | null | undefined,
  endOfDay = false,
): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const date = new Date(
    `${trimmed}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`,
  );
  if (Number.isNaN(date.getTime())) return null;
  if (date.toISOString().slice(0, 10) !== trimmed) return null;
  return date;
}

export function validateResultSheetDateRange(
  from?: string | null,
  to?: string | null,
): string | null {
  const fromValue = from?.trim() || "";
  const toValue = to?.trim() || "";
  if (!fromValue && !toValue) return null;

  const fromDate = fromValue ? parseResultSheetDate(fromValue) : null;
  const toDate = toValue ? parseResultSheetDate(toValue) : null;

  if (fromValue && !fromDate) return "Enter a valid start date.";
  if (toValue && !toDate) return "Enter a valid end date.";
  if (fromDate && toDate && fromDate.getTime() > toDate.getTime()) {
    return "Start date must be on or before the end date.";
  }
  return null;
}

export function buildStudentResultSheet(
  attempts: ResultSheetAttemptInput[],
  options: ResultSheetOptions = {},
): StudentResultSheet {
  const requestedSubjectId = options.subjectId?.trim() || null;
  const fromDate = parseResultSheetDate(options.from);
  const toDate = parseResultSheetDate(options.to, true);
  const fromTime = fromDate?.getTime() ?? null;
  const toTime = toDate?.getTime() ?? null;

  const subjectBuckets = new Map<
    string,
    {
      id: string;
      name: string;
      testIds: Set<string>;
      questions: number;
      awarded: number;
      maxMarks: number;
    }
  >();
  const rows: ResultSheetAttemptRow[] = [];

  for (const attempt of attempts) {
    const date = attempt.gradedAt ?? attempt.submittedAt ?? attempt.startedAt;
    const time = date.getTime();
    if (fromTime != null && time < fromTime) continue;
    if (toTime != null && time > toTime) continue;

    const marksOverrides = new Map(
      attempt.test.questions.map((item) => [item.questionId, item.marks]),
    );

    const perSubject = new Map<
      string,
      {
        id: string;
        name: string;
        questions: number;
        awarded: number;
        maxMarks: number;
      }
    >();

    for (const answer of attempt.answers) {
      const maxMarks =
        marksOverrides.get(answer.questionId) ?? answer.question.marks;
      if (!Number.isFinite(maxMarks) || maxMarks <= 0) continue;

      const subject = answer.question.topic.chapter.subject;
      let bucket = perSubject.get(subject.id);
      if (!bucket) {
        bucket = {
          id: subject.id,
          name: subject.name,
          questions: 0,
          awarded: 0,
          maxMarks: 0,
        };
        perSubject.set(subject.id, bucket);
      }

      const awarded = Math.max(0, Math.min(maxMarks, answer.marksAwarded));
      bucket.questions += 1;
      bucket.awarded += awarded;
      bucket.maxMarks += maxMarks;
    }

    if (requestedSubjectId && !perSubject.has(requestedSubjectId)) continue;

    const included = requestedSubjectId
      ? [perSubject.get(requestedSubjectId)!]
      : [...perSubject.values()];
    if (included.length === 0) continue;

    const rowQuestions = included.reduce((sum, item) => sum + item.questions, 0);
    const rowAwarded = included.reduce((sum, item) => sum + item.awarded, 0);
    const rowMax = included.reduce((sum, item) => sum + item.maxMarks, 0);
    const rowPercentage = percentageOf(rowAwarded, rowMax);

    for (const item of included) {
      let bucket = subjectBuckets.get(item.id);
      if (!bucket) {
        bucket = {
          id: item.id,
          name: item.name,
          testIds: new Set<string>(),
          questions: 0,
          awarded: 0,
          maxMarks: 0,
        };
        subjectBuckets.set(item.id, bucket);
      }
      bucket.testIds.add(attempt.id);
      bucket.questions += item.questions;
      bucket.awarded += item.awarded;
      bucket.maxMarks += item.maxMarks;
    }

    rows.push({
      attemptId: attempt.id,
      testId: attempt.testId,
      title: attempt.test.title,
      date,
      subjects: included
        .map((item) => item.name)
        .sort((left, right) => left.localeCompare(right)),
      subjectIds: included.map((item) => item.id),
      questions: rowQuestions,
      awarded: rowAwarded,
      maxMarks: rowMax,
      percentage: rowPercentage,
      grade: gradeForPercentage(rowPercentage),
    });
  }

  rows.sort(
    (left, right) =>
      right.date.getTime() - left.date.getTime() ||
      left.title.localeCompare(right.title),
  );

  const subjects = [...subjectBuckets.values()]
    .map((bucket) => {
      const percentage = percentageOf(bucket.awarded, bucket.maxMarks);
      return {
        id: bucket.id,
        name: bucket.name,
        tests: bucket.testIds.size,
        questions: bucket.questions,
        awarded: bucket.awarded,
        maxMarks: bucket.maxMarks,
        percentage,
        grade: gradeForPercentage(percentage),
      };
    })
    .sort((left, right) => left.name.localeCompare(right.name));

  const testCount = rows.length;
  const questionCount = rows.reduce((sum, row) => sum + row.questions, 0);
  const awarded = rows.reduce((sum, row) => sum + row.awarded, 0);
  const maxMarks = rows.reduce((sum, row) => sum + row.maxMarks, 0);
  const percentage = percentageOf(awarded, maxMarks);

  return {
    rows,
    subjects,
    testCount,
    questionCount,
    awarded,
    maxMarks,
    percentage,
    grade: gradeForPercentage(percentage),
    subjectId: requestedSubjectId,
    from: fromDate ? fromDate.toISOString().slice(0, 10) : null,
    to: toDate ? toDate.toISOString().slice(0, 10) : null,
  };
}
