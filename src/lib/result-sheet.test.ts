import { describe, expect, it } from "vitest";
import {
  buildStudentResultSheet,
  gradeForPercentage,
  parseResultSheetDate,
  validateResultSheetDateRange,
  type ResultSheetAttemptInput,
} from "./result-sheet";

const math = { id: "subject-math", name: "Mathematics" };
const science = { id: "subject-science", name: "Science" };

function answer(
  questionId: string,
  marksAwarded: number,
  marks: number,
  subject: typeof math | typeof science,
): ResultSheetAttemptInput["answers"][number] {
  return {
    questionId,
    marksAwarded,
    question: {
      marks,
      topic: {
        chapter: { subject },
      },
    },
  };
}

function testQuestion(questionId: string, marks: number | null = null) {
  return { questionId, marks };
}

function attempt({
  id,
  title,
  date,
  questions,
  answers,
}: {
  id: string;
  title: string;
  date: Date;
  questions: ResultSheetAttemptInput["test"]["questions"];
  answers: ResultSheetAttemptInput["answers"];
}): ResultSheetAttemptInput {
  return {
    id,
    testId: `test-${id}`,
    startedAt: date,
    submittedAt: date,
    gradedAt: date,
    answers,
    test: { title, questions },
  };
}

const attempts: ResultSheetAttemptInput[] = [
  attempt({
    id: "attempt-1",
    title: "Algebra Quiz",
    date: new Date("2026-01-10T10:00:00.000Z"),
    questions: [
      testQuestion("q1"),
      testQuestion("q2"),
      testQuestion("q3"),
    ],
    answers: [
      answer("q1", 2, 2, math),
      answer("q2", 1, 3, math),
      answer("q3", 4, 5, science),
    ],
  }),
  attempt({
    id: "attempt-2",
    title: "Motion Test",
    date: new Date("2026-02-05T10:00:00.000Z"),
    questions: [testQuestion("q4")],
    answers: [answer("q4", 2, 4, science)],
  }),
  attempt({
    id: "attempt-3",
    title: "Mixed Test",
    date: new Date("2026-03-01T10:00:00.000Z"),
    questions: [testQuestion("q5")],
    answers: [answer("q5", 0, 5, math)],
  }),
];

describe("gradeForPercentage", () => {
  it("maps percentages to grades with a 50% pass mark", () => {
    expect(gradeForPercentage(95)).toBe("A+");
    expect(gradeForPercentage(90)).toBe("A+");
    expect(gradeForPercentage(89)).toBe("A");
    expect(gradeForPercentage(80)).toBe("A");
    expect(gradeForPercentage(70)).toBe("B");
    expect(gradeForPercentage(60)).toBe("C");
    expect(gradeForPercentage(50)).toBe("D");
    expect(gradeForPercentage(49)).toBe("F");
    expect(gradeForPercentage(null)).toBe("—");
  });
});

describe("parseResultSheetDate", () => {
  it("parses valid YYYY-MM-DD dates as UTC boundaries", () => {
    expect(parseResultSheetDate("2026-02-05")?.toISOString()).toBe(
      "2026-02-05T00:00:00.000Z",
    );
    expect(parseResultSheetDate("2026-02-05", true)?.toISOString()).toBe(
      "2026-02-05T23:59:59.999Z",
    );
  });

  it("rejects malformed or impossible dates", () => {
    expect(parseResultSheetDate("")).toBeNull();
    expect(parseResultSheetDate("2026-2-5")).toBeNull();
    expect(parseResultSheetDate("2026-02-30")).toBeNull();
    expect(parseResultSheetDate("not-a-date")).toBeNull();
  });
});

describe("validateResultSheetDateRange", () => {
  it("accepts empty, valid and equal ranges", () => {
    expect(validateResultSheetDateRange("", "")).toBeNull();
    expect(validateResultSheetDateRange("2026-01-01", "2026-12-31")).toBeNull();
    expect(validateResultSheetDateRange("2026-01-01", "2026-01-01")).toBeNull();
  });

  it("reports invalid ranges", () => {
    expect(validateResultSheetDateRange("2026-02-01", "2026-01-01")).toMatch(
      /on or before/,
    );
    expect(validateResultSheetDateRange("2026-02-30", "")).toMatch(/valid/);
    expect(validateResultSheetDateRange("", "bad")).toMatch(/valid/);
  });
});

describe("buildStudentResultSheet", () => {
  it("aggregates all subjects across every graded attempt", () => {
    const sheet = buildStudentResultSheet(attempts);

    expect(sheet.testCount).toBe(3);
    expect(sheet.questionCount).toBe(5);
    expect(sheet.awarded).toBe(9);
    expect(sheet.maxMarks).toBe(19);
    expect(sheet.percentage).toBe(47);
    expect(sheet.grade).toBe("F");

    expect(sheet.subjects).toEqual([
      {
        id: "subject-math",
        name: "Mathematics",
        tests: 2,
        questions: 3,
        awarded: 3,
        maxMarks: 10,
        percentage: 30,
        grade: "F",
      },
      {
        id: "subject-science",
        name: "Science",
        tests: 2,
        questions: 2,
        awarded: 6,
        maxMarks: 9,
        percentage: 67,
        grade: "C",
      },
    ]);

    expect(sheet.rows.map((row) => row.title)).toEqual([
      "Mixed Test",
      "Motion Test",
      "Algebra Quiz",
    ]);

    const algebra = sheet.rows.find((row) => row.title === "Algebra Quiz");
    expect(algebra).toMatchObject({
      attemptId: "attempt-1",
      subjects: ["Mathematics", "Science"],
      subjectIds: ["subject-math", "subject-science"],
      questions: 3,
      awarded: 7,
      maxMarks: 10,
      percentage: 70,
      grade: "B",
    });

    const mixed = sheet.rows.find((row) => row.title === "Mixed Test");
    expect(mixed).toMatchObject({
      awarded: 0,
      maxMarks: 5,
      percentage: 0,
      grade: "F",
    });
  });

  it("counts unanswered questions as zero marks", () => {
    const sheet = buildStudentResultSheet(attempts, { subjectId: "subject-math" });
    const mixed = sheet.rows.find((row) => row.testId === "test-attempt-3");
    expect(mixed).toMatchObject({ awarded: 0, maxMarks: 5, questions: 1 });
  });

  it("uses per-test mark overrides when added up", () => {
    const sheet = buildStudentResultSheet([
      attempt({
        id: "override",
        title: "Override Test",
        date: new Date("2026-04-01T10:00:00.000Z"),
        questions: [testQuestion("q1", 2)],
        answers: [answer("q1", 1, 5, math)],
      }),
    ]);

    expect(sheet.rows[0]).toMatchObject({
      awarded: 1,
      maxMarks: 2,
      percentage: 50,
      grade: "D",
    });
    expect(sheet.subjects[0]).toMatchObject({
      awarded: 1,
      maxMarks: 2,
      percentage: 50,
    });
  });

  it("filters to a single subject using only that subject's questions", () => {
    const sheet = buildStudentResultSheet(attempts, { subjectId: "subject-math" });

    expect(sheet.subjectId).toBe("subject-math");
    expect(sheet.rows.map((row) => row.title)).toEqual([
      "Mixed Test",
      "Algebra Quiz",
    ]);
    expect(sheet.testCount).toBe(2);
    expect(sheet.questionCount).toBe(3);
    expect(sheet.awarded).toBe(3);
    expect(sheet.maxMarks).toBe(10);
    expect(sheet.percentage).toBe(30);

    expect(sheet.subjects).toEqual([
      {
        id: "subject-math",
        name: "Mathematics",
        tests: 2,
        questions: 3,
        awarded: 3,
        maxMarks: 10,
        percentage: 30,
        grade: "F",
      },
    ]);

    const algebra = sheet.rows.find((row) => row.title === "Algebra Quiz");
    expect(algebra).toMatchObject({
      subjects: ["Mathematics"],
      questions: 2,
      awarded: 3,
      maxMarks: 5,
      percentage: 60,
      grade: "C",
    });
  });

  it("filters inclusively by graded date", () => {
    const january = buildStudentResultSheet(attempts, {
      from: "2026-01-01",
      to: "2026-01-31",
    });
    expect(january.rows.map((row) => row.title)).toEqual(["Algebra Quiz"]);
    expect(january.awarded).toBe(7);
    expect(january.maxMarks).toBe(10);
    expect(january.percentage).toBe(70);

    const singleDay = buildStudentResultSheet(attempts, {
      from: "2026-02-05",
      to: "2026-02-05",
    });
    expect(singleDay.rows.map((row) => row.title)).toEqual(["Motion Test"]);
    expect(singleDay.percentage).toBe(50);
    expect(singleDay.grade).toBe("D");
  });

  it("includes the full start and end days of the selected range", () => {
    const base = attempts[0];
    const sheet = buildStudentResultSheet(
      [
        {
          ...base,
          id: "before",
          gradedAt: new Date("2026-01-31T23:59:59.999Z"),
          startedAt: new Date("2026-01-31T23:59:59.999Z"),
          submittedAt: new Date("2026-01-31T23:59:59.999Z"),
        },
        {
          ...base,
          id: "start",
          gradedAt: new Date("2026-02-01T00:00:00.000Z"),
          startedAt: new Date("2026-02-01T00:00:00.000Z"),
          submittedAt: new Date("2026-02-01T00:00:00.000Z"),
        },
        {
          ...base,
          id: "end",
          gradedAt: new Date("2026-02-05T23:59:59.999Z"),
          startedAt: new Date("2026-02-05T23:59:59.999Z"),
          submittedAt: new Date("2026-02-05T23:59:59.999Z"),
        },
        {
          ...base,
          id: "after",
          gradedAt: new Date("2026-02-06T00:00:00.000Z"),
          startedAt: new Date("2026-02-06T00:00:00.000Z"),
          submittedAt: new Date("2026-02-06T00:00:00.000Z"),
        },
      ],
      { from: "2026-02-01", to: "2026-02-05" },
    );

    expect(sheet.rows.map((row) => row.attemptId).sort()).toEqual([
      "end",
      "start",
    ]);
  });

  it("combines subject and date range filters", () => {
    const sheet = buildStudentResultSheet(attempts, {
      subjectId: "subject-science",
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(sheet.rows.map((row) => row.title)).toEqual(["Motion Test"]);
    expect(sheet.subjects).toHaveLength(1);
    expect(sheet.subjects[0]).toMatchObject({
      name: "Science",
      tests: 1,
      awarded: 2,
      maxMarks: 4,
      percentage: 50,
      grade: "D",
    });
  });

  it("returns an empty sheet when nothing matches", () => {
    const sheet = buildStudentResultSheet(attempts, {
      from: "2027-01-01",
      to: "2027-12-31",
    });
    expect(sheet.rows).toEqual([]);
    expect(sheet.subjects).toEqual([]);
    expect(sheet.testCount).toBe(0);
    expect(sheet.questionCount).toBe(0);
    expect(sheet.awarded).toBe(0);
    expect(sheet.maxMarks).toBe(0);
    expect(sheet.percentage).toBeNull();
    expect(sheet.grade).toBe("—");
    expect(sheet.from).toBe("2027-01-01");
    expect(sheet.to).toBe("2027-12-31");
  });

  it("falls back to submittedAt when gradedAt is missing", () => {
    const sheet = buildStudentResultSheet([
      {
        ...attempts[1],
        gradedAt: null,
        submittedAt: new Date("2026-02-05T12:00:00.000Z"),
      },
    ]);
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].date.toISOString()).toBe("2026-02-05T12:00:00.000Z");
  });
});
