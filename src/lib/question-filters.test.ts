import { describe, expect, it } from "vitest";
import { hasQuestionFilters, questionFilterWhere } from "./question-filters";

describe("questionFilterWhere", () => {
  it("matches everything when no filters are set", () => {
    expect(questionFilterWhere({})).toEqual({});
  });

  it("narrows by each branch of the curriculum hierarchy", () => {
    expect(questionFilterWhere({ classId: "class-1" })).toEqual({
      topic: { chapter: { subject: { classId: "class-1" } } },
    });
    expect(questionFilterWhere({ subjectId: "subject-1" })).toEqual({
      topic: { chapter: { subjectId: "subject-1" } },
    });
    expect(questionFilterWhere({ chapterId: "chapter-1" })).toEqual({
      topic: { chapterId: "chapter-1" },
    });
    expect(questionFilterWhere({ topicId: "topic-1" })).toEqual({
      topicId: "topic-1",
    });
  });

  it("prefers the most specific curriculum filter", () => {
    expect(
      questionFilterWhere({
        classId: "class-1",
        subjectId: "subject-1",
        chapterId: "chapter-1",
        topicId: "topic-1",
      }),
    ).toEqual({ topicId: "topic-1" });
  });

  it("combines type, difficulty, classifications and search text", () => {
    expect(
      questionFilterWhere({
        type: "mcq",
        difficulty: "easy",
        priority: "board",
        syllabus: "alp",
        q: "algebra",
      }),
    ).toEqual({
      type: "mcq",
      difficulty: "easy",
      priority: "board",
      syllabus: { in: ["alp"] },
      OR: [
        { prompt: { contains: "algebra" } },
        { promptUrdu: { contains: "algebra" } },
      ],
    });
  });

  it("includes both Full and ALP questions when filtering by Full", () => {
    expect(questionFilterWhere({ syllabus: "full" })).toEqual({
      syllabus: { in: ["full", "alp"] },
    });
  });
});

describe("hasQuestionFilters", () => {
  it("ignores empty values", () => {
    expect(
      hasQuestionFilters({
        classId: "",
        subjectId: "",
        type: "",
        difficulty: "",
        priority: "",
        syllabus: "",
        q: "",
      }),
    ).toBe(false);
  });

  it("detects active filters", () => {
    expect(hasQuestionFilters({ difficulty: "difficult" })).toBe(true);
    expect(hasQuestionFilters({ priority: "board" })).toBe(true);
    expect(hasQuestionFilters({ syllabus: "alp" })).toBe(true);
  });
});
