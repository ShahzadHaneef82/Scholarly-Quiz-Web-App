import { describe, expect, it } from "vitest";
import { parseManualMarks, signalDeltaForRegrade } from "./grading";

describe("parseManualMarks", () => {
  it("returns null for a blank mark field", () => {
    expect(parseManualMarks("", 5)).toEqual({ ok: true, marks: null });
    expect(parseManualMarks("   ", 5)).toEqual({ ok: true, marks: null });
    expect(parseManualMarks(null, 5)).toEqual({ ok: true, marks: null });
  });

  it("accepts marks within the question range", () => {
    expect(parseManualMarks("0", 5)).toEqual({ ok: true, marks: 0 });
    expect(parseManualMarks("2.5", 5)).toEqual({ ok: true, marks: 2.5 });
    expect(parseManualMarks("5", 5)).toEqual({ ok: true, marks: 5 });
  });

  it("rejects invalid or out-of-range marks", () => {
    expect(parseManualMarks("-1", 5)).toEqual({
      ok: false,
      message: "Marks for one answer must be between 0 and 5.",
    });
    expect(parseManualMarks("5.5", 5)).toEqual({
      ok: false,
      message: "Marks for one answer must be between 0 and 5.",
    });
    expect(parseManualMarks("abc", 5)).toEqual({
      ok: false,
      message: "Marks for one answer must be between 0 and 5.",
    });
  });
});

describe("signalDeltaForRegrade", () => {
  it("returns the change in performance signal after revising marks", () => {
    expect(
      signalDeltaForRegrade({
        type: "short",
        isCorrect: null,
        oldManualMarks: 1,
        newManualMarks: 4,
        marks: 5,
      }),
    ).toBeCloseTo(0.6);
  });

  it("returns a negative delta when marks are reduced", () => {
    expect(
      signalDeltaForRegrade({
        type: "long",
        isCorrect: null,
        oldManualMarks: 5,
        newManualMarks: 2.5,
        marks: 5,
      }),
    ).toBeCloseTo(-0.5);
  });

  it("returns zero when marks are unchanged", () => {
    expect(
      signalDeltaForRegrade({
        type: "short",
        isCorrect: null,
        oldManualMarks: 3,
        newManualMarks: 3,
        marks: 5,
      }),
    ).toBe(0);
  });
});
