import { describe, expect, it } from "vitest";
import {
  computePValue,
  decideDifficulty,
  difficultyFromP,
  DIFFICULTY_PRIOR,
  MIN_ATTEMPTS_FOR_AUTO,
  normalizeDifficulty,
  signalForAnswer,
} from "./difficulty";

describe("computePValue", () => {
  it("returns the difficulty prior when there are no attempts", () => {
    for (const difficulty of ["easy", "moderate", "difficult"] as const) {
      expect(
        computePValue({
          attemptCount: 0,
          signalSum: 0,
          currentDifficulty: difficulty,
        }),
      ).toBeCloseTo(DIFFICULTY_PRIOR[difficulty]);
    }
  });

  it("blends new performance data with the prior", () => {
    expect(
      computePValue({
        attemptCount: 5,
        signalSum: 5,
        currentDifficulty: "easy",
      }),
    ).toBeCloseTo(0.925);

    expect(
      computePValue({
        attemptCount: 5,
        signalSum: 0,
        currentDifficulty: "moderate",
      }),
    ).toBeCloseTo(0.275);
  });
});

describe("difficultyFromP", () => {
  it("uses the agreed thresholds", () => {
    expect(difficultyFromP(0.9)).toBe("easy");
    expect(difficultyFromP(0.75)).toBe("easy");
    expect(difficultyFromP(0.74)).toBe("moderate");
    expect(difficultyFromP(0.45)).toBe("moderate");
    expect(difficultyFromP(0.44)).toBe("difficult");
    expect(difficultyFromP(0)).toBe("difficult");
  });
});

describe("decideDifficulty", () => {
  it("does not change a question before the minimum attempt count", () => {
    const decision = decideDifficulty({
      currentDifficulty: "moderate",
      locked: false,
      attemptCount: MIN_ATTEMPTS_FOR_AUTO - 1,
      signalSum: 0,
    });

    expect(decision.shouldChange).toBe(false);
    expect(decision.nextDifficulty).toBe("moderate");
    expect(decision.pValue).toBeLessThan(0.45);
  });

  it("moves a question after enough consistently low attempts", () => {
    const decision = decideDifficulty({
      currentDifficulty: "moderate",
      locked: false,
      attemptCount: MIN_ATTEMPTS_FOR_AUTO,
      signalSum: 0,
    });

    expect(decision.shouldChange).toBe(true);
    expect(decision.nextDifficulty).toBe("difficult");
  });

  it("moves a question up when performance is strong", () => {
    const decision = decideDifficulty({
      currentDifficulty: "moderate",
      locked: false,
      attemptCount: MIN_ATTEMPTS_FOR_AUTO,
      signalSum: 5,
    });

    expect(decision.shouldChange).toBe(true);
    expect(decision.nextDifficulty).toBe("easy");
  });

  it("never changes a locked question", () => {
    const decision = decideDifficulty({
      currentDifficulty: "moderate",
      locked: true,
      attemptCount: 50,
      signalSum: 0,
    });

    expect(decision.shouldChange).toBe(false);
    expect(decision.nextDifficulty).toBe("moderate");
  });

  it("does not change when the suggestion matches the current rating", () => {
    const decision = decideDifficulty({
      currentDifficulty: "moderate",
      locked: false,
      attemptCount: 20,
      signalSum: 11,
    });

    expect(decision.nextDifficulty).toBe("moderate");
    expect(decision.shouldChange).toBe(false);
  });
});

describe("signalForAnswer", () => {
  it("uses correctness for multiple-choice questions", () => {
    expect(
      signalForAnswer({
        type: "mcq",
        isCorrect: true,
        manualMarks: null,
        marks: 1,
      }),
    ).toBe(1);
    expect(
      signalForAnswer({
        type: "mcq",
        isCorrect: false,
        manualMarks: null,
        marks: 1,
      }),
    ).toBe(0);
  });

  it("uses the awarded percentage for written answers", () => {
    expect(
      signalForAnswer({
        type: "short",
        isCorrect: null,
        manualMarks: 1.5,
        marks: 3,
      }),
    ).toBeCloseTo(0.5);
  });

  it("returns zero for ungraded written answers", () => {
    expect(
      signalForAnswer({
        type: "long",
        isCorrect: null,
        manualMarks: null,
        marks: 5,
      }),
    ).toBe(0);
  });

  it("clamps out-of-range manual marks", () => {
    expect(
      signalForAnswer({
        type: "short",
        isCorrect: null,
        manualMarks: 8,
        marks: 4,
      }),
    ).toBe(1);
    expect(
      signalForAnswer({
        type: "short",
        isCorrect: null,
        manualMarks: -2,
        marks: 4,
      }),
    ).toBe(0);
    expect(
      signalForAnswer({
        type: "short",
        isCorrect: null,
        manualMarks: 2,
        marks: 0,
      }),
    ).toBe(0);
  });
});

describe("normalizeDifficulty", () => {
  it("falls back to moderate for unknown values", () => {
    expect(normalizeDifficulty("easy")).toBe("easy");
    expect(normalizeDifficulty("difficult")).toBe("difficult");
    expect(normalizeDifficulty("expert")).toBe("moderate");
  });
});
