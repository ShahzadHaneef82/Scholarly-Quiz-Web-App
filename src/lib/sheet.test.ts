import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SheetError,
  parseDifficultyCell,
  parseLockCell,
  parseMarksCell,
  parseOptionIndex,
  parsePriorityCell,
  parseQuestionTypeCell,
  parseSheet,
  parseSyllabusCell,
} from "./sheet";

describe("parseSheet", () => {
  it("parses CSV with quoted commas, newlines and escaped quotes", () => {
    const csv = `class,section,subject,chapter,topic,type,question,option_a,option_b,correct_option
Class 9,A,Mathematics,Algebra,Linear Equations,mcq,"Solve x, then check.","Line one
Line ""two""",7,B`;

    const sheet = parseSheet(csv, [
      "class",
      "subject",
      "chapter",
      "topic",
      "type",
      "question",
    ]);

    expect(sheet.delimiter).toBe(",");
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].rowNumber).toBe(2);
    expect(sheet.rows[0].values.question).toBe("Solve x, then check.");
    expect(sheet.rows[0].values.option_a).toBe('Line one\nLine "two"');
    expect(sheet.rows[0].values.correct_option).toBe("B");
  });

  it("parses tab-separated data copied from Google Sheets", () => {
    const tsv = `class\tsection\tsubject\tchapter\ttopic
Class 9\tA\tMathematics\tAlgebra\tLinear Equations`;

    const sheet = parseSheet(tsv, ["class", "subject", "chapter", "topic"]);

    expect(sheet.delimiter).toBe("\t");
    expect(sheet.rows[0].values).toMatchObject({
      class: "Class 9",
      section: "A",
      subject: "Mathematics",
      chapter: "Algebra",
      topic: "Linear Equations",
    });
  });

  it("accepts friendly header aliases and keeps sheet row numbers", () => {
    const text = `\uFEFFClass Name,Subject,Chapter,Topic

Class 9,Mathematics,Algebra,Linear Equations`;

    const sheet = parseSheet(text, ["class", "subject", "chapter", "topic"]);

    expect(sheet.headers).toEqual(["class", "subject", "chapter", "topic"]);
    expect(sheet.rows).toHaveLength(1);
    expect(sheet.rows[0].rowNumber).toBe(3);
    expect(sheet.rows[0].values.class).toBe("Class 9");
  });

  it("accepts bilingual Urdu column headers", () => {
    const csv = `class,subject,chapter,topic,type,question,question_urdu,option_a,option_a_urdu,option_b,option_b_urdu,correct_option
Class 9,Mathematics,Algebra,Linear Equations,mcq,Solve for x.,x کو حل کریں.,5,5,6,6,A`;

    const sheet = parseSheet(csv, [
      "class",
      "subject",
      "chapter",
      "topic",
      "type",
      "question",
    ]);

    expect(sheet.headers).toContain("question_urdu");
    expect(sheet.rows[0].values.question_urdu).toBe("x کو حل کریں.");
    expect(sheet.rows[0].values.option_a_urdu).toBe("5");
    expect(sheet.rows[0].values.option_b_urdu).toBe("6");
  });

  it("accepts Full or ALP header aliases", () => {
    const csv = `class,subject,chapter,topic,type,question,priority,Full or ALP
Class 9,Mathematics,Algebra,Linear Equations,mcq,Solve for x.,board,ALP`;

    const sheet = parseSheet(csv, [
      "class",
      "subject",
      "chapter",
      "topic",
      "type",
      "question",
    ]);

    expect(sheet.headers).toContain("syllabus");
    expect(sheet.rows[0].values.priority).toBe("board");
    expect(sheet.rows[0].values.syllabus).toBe("ALP");
  });

  it("rejects a missing required column", () => {
    expect(() =>
      parseSheet("class,subject\nClass 9,Mathematics", ["class", "subject", "chapter"]),
    ).toThrow(SheetError);
    expect(() =>
      parseSheet("class,subject\nClass 9,Mathematics", ["class", "subject", "chapter"]),
    ).toThrow(/chapter/);
  });

  it("rejects rows with more cells than the header", () => {
    const text = `class,subject,chapter,topic
Class 9,Mathematics,Algebra,Linear Equations,extra`;

    expect(() =>
      parseSheet(text, ["class", "subject", "chapter", "topic"]),
    ).toThrow(/more cells than the header/);
  });
});

describe("sheet value parsers", () => {
  it("normalizes question types", () => {
    expect(parseQuestionTypeCell("Multiple Choice")).toBe("mcq");
    expect(parseQuestionTypeCell("Quiz")).toBe("mcq");
    expect(parseQuestionTypeCell("Short Answer")).toBe("short");
    expect(parseQuestionTypeCell("Essay")).toBe("long");
    expect(parseQuestionTypeCell("unknown")).toBeNull();
  });

  it("normalizes difficulty, lock and marks values", () => {
    expect(parseDifficultyCell("")).toBe("moderate");
    expect(parseDifficultyCell("Medium")).toBe("moderate");
    expect(parseDifficultyCell("Hard")).toBe("difficult");
    expect(parseDifficultyCell("impossible")).toBeNull();

    expect(parseLockCell("")).toBe(false);
    expect(parseLockCell("Yes")).toBe(true);
    expect(parseLockCell("no")).toBe(false);
    expect(parseLockCell("maybe")).toBeNull();

    expect(parseMarksCell("")).toBe(1);
    expect(parseMarksCell("2.5")).toBe(2.5);
    expect(parseMarksCell("0")).toBeNull();
    expect(parseMarksCell("not a number")).toBeNull();
  });

  it("normalizes question classifications", () => {
    expect(parsePriorityCell("")).toBe("normal");
    expect(parsePriorityCell("Board")).toBe("board");
    expect(parsePriorityCell("Important")).toBe("important");
    expect(parsePriorityCell("Normal")).toBe("normal");
    expect(parsePriorityCell("Regular")).toBe("normal");
    expect(parsePriorityCell("unclassified")).toBeNull();
  });

  it("normalizes Full or ALP values", () => {
    expect(parseSyllabusCell("")).toBe("full");
    expect(parseSyllabusCell("Full")).toBe("full");
    expect(parseSyllabusCell("Full syllabus")).toBe("full");
    expect(parseSyllabusCell("ALP")).toBe("alp");
    expect(parseSyllabusCell("Alp syllabus")).toBe("alp");
    expect(parseSyllabusCell("other")).toBeNull();
  });

  it("matches correct options by letter, number or exact text", () => {
    const options = ["5", "6", "7", "8"];

    expect(parseOptionIndex("C", options)).toBe(2);
    expect(parseOptionIndex("3", options)).toBe(2);
    expect(parseOptionIndex("7", options)).toBe(2);
    expect(parseOptionIndex("Option B", options)).toBe(1);
    expect(parseOptionIndex("E", options)).toBeNull();
  });
});

describe("downloadable templates", () => {
  it("keeps the curriculum template readable", () => {
    const text = readFileSync(
      join(process.cwd(), "public/templates/curriculum-template.csv"),
      "utf8",
    );
    const sheet = parseSheet(text, ["class", "subject", "chapter", "topic"]);

    expect(sheet.rows.length).toBeGreaterThanOrEqual(8);
    expect(sheet.rows[3].values).toMatchObject({
      class: "Class 9",
      section: "A",
      subject: "Mathematics",
      chapter: "Geometry",
      topic: "Triangles",
    });
  });

  it("keeps the question template columns aligned", () => {
    const text = readFileSync(
      join(process.cwd(), "public/templates/questions-template.csv"),
      "utf8",
    );
    const sheet = parseSheet(text, [
      "class",
      "subject",
      "chapter",
      "topic",
      "type",
      "question",
    ]);

    expect(sheet.rows).toHaveLength(7);
    expect(sheet.headers).toContain("question_urdu");
    expect(sheet.headers).toContain("priority");
    expect(sheet.headers).toContain("syllabus");
    expect(sheet.rows[0].values).toMatchObject({
      type: "mcq",
      option_a: "5",
      option_b: "6",
      option_c: "7",
      option_d: "8",
      correct_option: "C",
      priority: "board",
      syllabus: "full",
      model_answer: "",
      question_urdu: "x + 5 = 12 کو حل کریں۔",
      explanation_urdu: "پانچ دونوں طرف سے نکالیں۔",
    });
    expect(sheet.rows[1].values.priority).toBe("important");
    expect(sheet.rows[1].values.syllabus).toBe("alp");
    expect(sheet.rows[2].values.priority).toBe("normal");
    expect(sheet.rows[1].values.explanation).toBe(
      "Add 7 to both sides, then divide by 3.",
    );
    expect(sheet.rows[2].values.model_answer).toBe("x = 7 because 7 + 5 = 12.");
    expect(sheet.rows[3].values.model_answer).toContain("(x - 2)");
    expect(sheet.rows[4].values.correct_option).toBe("B");
    expect(sheet.rows[5].values.correct_option).toBe("");
    expect(sheet.rows[6].values).toMatchObject({
      correct_option: "C",
      option_c: "\\(x=4\\)",
    });
    expect(sheet.rows[6].values.question).toContain("\\(2x + 3 = 11\\)");
  });
});
