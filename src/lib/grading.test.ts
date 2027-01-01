import { describe, expect, it } from "vitest";
import {
  parseManualMarks,
  signalDeltaForRegrade,
  statsAfterAttemptRemoval,
} from "./grading";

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

describe("statsAfterAttemptRemoval", () => {
  it("removes one attempt's count, signal, and correct count", () => {
    expect(
      statsAfterAttemptRemoval({
        attemptCount: 2,
        signalSum: 1.5,
        correctCount: 1,
        difficulty: "moderate",
        locked: false,
        signal: 1,
        wasCorrect: true,
      }),
    ).toEqual({
      attemptCount: 1,
      signalSum: 0.5,
      correctCount: 0,
      pValue: expect.closeTo(0.5416666666666666),
      nextDifficulty: "moderate",
      shouldChange: false,
    });
  });

  it("clears the p-value when the final attempt is removed", () => {
    expect(
      statsAfterAttemptRemoval({
        attemptCount: 1,
        signalSum: 0.5,
        correctCount: 0,
        difficulty: "difficult",
        locked: false,
        signal: 0.5,
        wasCorrect: false,
      }),
    ).toEqual({
      attemptCount: 0,
      signalSum: 0,
      correctCount: 0,
      pValue: null,
      nextDifficulty: "difficult",
      shouldChange: false,
    });
  });

  it("does not auto-change difficulty when the question is locked", () => {
    const result = statsAfterAttemptRemoval({
      attemptCount: 6,
      signalSum: 6,
      correctCount: 6,
      difficulty: "moderate",
      locked: true,
      signal: 0,
      wasCorrect: false,
    });

    expect(result.attemptCount).toBe(5);
    expect(result.shouldChange).toBe(false);
    expect(result.nextDifficulty).toBe("moderate");
  });

  it("re-evaluates difficulty after removing an attempt", () => {
    const result = statsAfterAttemptRemoval({
      attemptCount: 6,
      signalSum: 6,
      correctCount: 6,
      difficulty: "moderate",
      locked: false,
      signal: 0,
      wasCorrect: false,
    });

    expect(result.attemptCount).toBe(5);
    expect(result.signalSum).toBe(6);
    expect(result.shouldChange).toBe(true);
    expect(result.nextDifficulty).toBe("easy");
  });
});
