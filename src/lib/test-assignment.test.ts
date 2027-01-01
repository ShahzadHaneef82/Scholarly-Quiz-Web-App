import { describe, expect, it } from "vitest";
import {
  assignmentModeHint,
  includesNewStudents,
  isAttemptSubmitted,
  isWholeClassAssignment,
} from "./test-assignment";

describe("test assignment modes", () => {
  it("treats both class modes as whole-class assignments", () => {
    expect(isWholeClassAssignment("class")).toBe(true);
    expect(isWholeClassAssignment("class_all")).toBe(true);
    expect(isWholeClassAssignment("students")).toBe(false);
    expect(isWholeClassAssignment(null)).toBe(false);
  });

  it("only opts in to future students with class_all", () => {
    expect(includesNewStudents("class_all")).toBe(true);
    expect(includesNewStudents("class")).toBe(false);
    expect(includesNewStudents("students")).toBe(false);
  });

  it("describes each assignment mode", () => {
    expect(assignmentModeHint("class_all")).toBe(
      "Whole class + new students",
    );
    expect(assignmentModeHint("class")).toBe("Whole class at publish time");
    expect(assignmentModeHint("students")).toBe("Selected students");
  });

  it("treats only submitted or graded attempts as submitted", () => {
    expect(isAttemptSubmitted(null)).toBe(false);
    expect(isAttemptSubmitted(undefined)).toBe(false);
    expect(isAttemptSubmitted({ status: "in_progress", submittedAt: null })).toBe(
      false,
    );
    expect(isAttemptSubmitted({ status: "grading", submittedAt: null })).toBe(
      true,
    );
    expect(isAttemptSubmitted({ status: "graded", submittedAt: null })).toBe(
      true,
    );
    expect(
      isAttemptSubmitted({
        status: "in_progress",
        submittedAt: new Date("2027-01-01T00:00:00Z"),
      }),
    ).toBe(true);
  });
});
