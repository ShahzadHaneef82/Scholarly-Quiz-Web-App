import { describe, expect, it } from "vitest";
import { QUESTION_CSV_HEADERS, buildQuestionsCsv, type CsvQuestion } from "./question-csv";
import { parseSheet } from "./sheet";

function makeQuestion(overrides: Partial<CsvQuestion> = {}): CsvQuestion {
  return {
    type: "mcq",
    prompt: "Solve the equation.",
    promptUrdu: "مساوات حل کریں۔",
    options: JSON.stringify(["5", "6", "7"]),
    optionsUrdu: null,
    correctOption: "1",
    modelAnswer: null,
    modelAnswerUrdu: null,
    explanation: "Subtract 5 from both sides.",
    explanationUrdu: null,
    marks: 2,
    difficulty: "easy",
    priority: "board",
    syllabus: "alp",
    difficultyLocked: true,
    topic: {
      name: "Linear Equations",
      chapter: {
        name: "Algebra",
        subject: {
          name: "Mathematics",
          class: { name: "Class 9", section: "A" },
        },
      },
    },
    ...overrides,
  };
}

describe("buildQuestionsCsv", () => {
  it("writes the import-compatible header row", () => {
    const csv = buildQuestionsCsv([]);
    expect(csv.split("\r\n")[0]).toBe(QUESTION_CSV_HEADERS.join(","));
    expect(QUESTION_CSV_HEADERS).toHaveLength(30);
  });

  it("round-trips through the sheet parser with commas, quotes and newlines", () => {
    const csv = buildQuestionsCsv([
      makeQuestion({
        prompt: 'Solve x, then check "both" values.\nSecond line',
        options: JSON.stringify(["5", '6, "seven"', "line one\nline two"]),
        explanation: null,
      }),
    ]);

    const sheet = parseSheet(csv, [
      "class",
      "subject",
      "chapter",
      "topic",
      "type",
      "question",
    ]);

    expect(sheet.headers).toHaveLength(QUESTION_CSV_HEADERS.length);
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].values).toMatchObject({
      class: "Class 9",
      section: "A",
      subject: "Mathematics",
      chapter: "Algebra",
      topic: "Linear Equations",
      type: "mcq",
      question: 'Solve x, then check "both" values.\nSecond line',
      question_urdu: "مساوات حل کریں۔",
      option_a: "5",
      option_b: '6, "seven"',
      option_c: "line one\nline two",
      option_d: "",
      correct_option: "B",
      explanation: "",
      marks: "2",
      difficulty: "easy",
      priority: "board",
      syllabus: "alp",
      lock_difficulty: "yes",
      model_answer_urdu: "",
      explanation_urdu: "",
    });
  });

  it("leaves MCQ option columns empty for written answers", () => {
    const csv = buildQuestionsCsv([
      makeQuestion({
        type: "short",
        options: null,
        correctOption: null,
        modelAnswer: "x = 7",
      }),
    ]);

    const sheet = parseSheet(csv, ["class", "subject", "chapter", "topic", "type"]);
    expect(sheet.rows[0].values).toMatchObject({
      option_a: "",
      option_f: "",
      correct_option: "",
      model_answer: "x = 7",
    });
  });
});
