import { describe, expect, it } from "vitest";
import { findDuplicateQuestionIds, parseVerifiedFilter } from "./question-review";

describe("findDuplicateQuestionIds", () => {
  it("flags duplicate prompts within the same topic", () => {
    const ids = findDuplicateQuestionIds([
      { id: "q1", topicId: "t1", prompt: "Solve x + 1 = 2", promptUrdu: null },
      { id: "q2", topicId: "t1", prompt: "  solve x + 1 = 2 ", promptUrdu: null },
      { id: "q3", topicId: "t2", prompt: "Solve x + 1 = 2", promptUrdu: null },
      { id: "q4", topicId: "t1", prompt: "Solve x + 2 = 3", promptUrdu: null },
    ]);

    expect([...ids].sort()).toEqual(["q1", "q2"]);
  });

  it("falls back to the Urdu prompt when English is blank", () => {
    const ids = findDuplicateQuestionIds([
      { id: "q1", topicId: "t1", prompt: "", promptUrdu: "سوال" },
      { id: "q2", topicId: "t1", prompt: "", promptUrdu: " سوال " },
    ]);

    expect([...ids].sort()).toEqual(["q1", "q2"]);
  });
});

describe("parseVerifiedFilter", () => {
  it("returns true for verified and false for unverified", () => {
    expect(parseVerifiedFilter("verified")).toBe(true);
    expect(parseVerifiedFilter("unverified")).toBe(false);
    expect(parseVerifiedFilter(" Verified ")).toBe(true);
  });

  it("returns undefined for empty or unknown values", () => {
    expect(parseVerifiedFilter("")).toBeUndefined();
    expect(parseVerifiedFilter(undefined)).toBeUndefined();
    expect(parseVerifiedFilter("pending")).toBeUndefined();
  });
});
