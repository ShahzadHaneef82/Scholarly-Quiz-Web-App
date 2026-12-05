import { describe, expect, it } from "vitest";
import {
  selectByDifficulty,
  selectByTypeAndDifficulty,
  type PoolQuestion,
} from "./selection";

const pool: PoolQuestion[] = [
  { id: "e1", type: "mcq", difficulty: "easy", marks: 1 },
  { id: "e2", type: "short", difficulty: "easy", marks: 2 },
  { id: "e3", type: "mcq", difficulty: "easy", marks: 1 },
  { id: "m1", type: "mcq", difficulty: "moderate", marks: 1 },
  { id: "m2", type: "long", difficulty: "moderate", marks: 4 },
  { id: "d1", type: "short", difficulty: "difficult", marks: 2 },
  { id: "d2", type: "mcq", difficulty: "difficult", marks: 1 },
];

const fixedRandom = () => 0.5;

describe("selectByDifficulty", () => {
  it("selects the requested number of questions per difficulty", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 2, moderate: 2, difficult: 1 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(5);
    expect(result.shortages).toEqual({});
    expect(
      result.selected.filter((question) => question.difficulty === "easy"),
    ).toHaveLength(2);
    expect(
      result.selected.filter((question) => question.difficulty === "moderate"),
    ).toHaveLength(2);
    expect(
      result.selected.filter((question) => question.difficulty === "difficult"),
    ).toHaveLength(1);
  });

  it("reports shortages when the bank cannot fill a difficulty", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 5, moderate: 0, difficult: 1 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(4);
    expect(result.shortages).toEqual({ easy: 2 });
  });

  it("filters by question type", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 3, moderate: 2, difficult: 2 },
      types: ["short"],
      random: fixedRandom,
    });

    expect(result.selected.map((question) => question.id).sort()).toEqual([
      "d1",
      "e2",
    ]);
  });

  it("excludes questions already in use", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 3, moderate: 0, difficult: 0 },
      excludeIds: new Set(["e1"]),
      random: fixedRandom,
    });

    expect(result.selected.map((question) => question.id).sort()).toEqual([
      "e2",
      "e3",
    ]);
  });

  it("returns nothing when all counts are zero", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 0, moderate: 0, difficult: 0 },
      random: fixedRandom,
    });

    expect(result.selected).toEqual([]);
    expect(result.shortages).toEqual({});
  });

  it("does not select more than the pool holds", () => {
    const result = selectByDifficulty({
      pool,
      counts: { easy: 10, moderate: 10, difficult: 10 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(pool.length);
    expect(new Set(result.selected.map((question) => question.id)).size).toBe(
      pool.length,
    );
  });
});

describe("selectByTypeAndDifficulty", () => {
  function countByType(questions: PoolQuestion[]) {
    return questions.reduce<Record<string, number>>((result, question) => {
      result[question.type] = (result[question.type] ?? 0) + 1;
      return result;
    }, {});
  }

  it("selects exact question-type totals", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { mcq: 2, short: 1, long: 1 },
      difficultyCounts: { easy: 1, moderate: 1, difficult: 2 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(4);
    expect(countByType(result.selected)).toEqual({ mcq: 2, short: 1, long: 1 });
    expect(result.shortages).toEqual({});
    expect(result.difficultyTargets).toEqual({
      easy: 1,
      moderate: 1,
      difficult: 2,
    });
  });

  it("scales the difficulty counts to the number of requested questions", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { mcq: 2, short: 1 },
      difficultyCounts: { easy: 3, moderate: 1, difficult: 0 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(3);
    expect(result.difficultyTargets).toEqual({
      easy: 2,
      moderate: 1,
      difficult: 0,
    });
    expect(result.shortages).toEqual({});
  });

  it("keeps type totals when the difficulty mix is impossible for a type", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { short: 2, long: 1 },
      difficultyCounts: { easy: 3, moderate: 0, difficult: 0 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(3);
    expect(countByType(result.selected)).toEqual({ short: 2, long: 1 });
    expect(result.shortages).toEqual({});
  });

  it("reports a shortage when a type has too few questions", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { long: 3, mcq: 1 },
      difficultyCounts: { easy: 0, moderate: 1, difficult: 0 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(2);
    expect(result.shortages).toEqual({ long: 2 });
  });

  it("balances difficulties when no difficulty counts are given", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { mcq: 3 },
      difficultyCounts: { easy: 0, moderate: 0, difficult: 0 },
      random: fixedRandom,
    });

    expect(result.selected).toHaveLength(3);
    expect(result.difficultyTargets).toEqual({
      easy: 1,
      moderate: 1,
      difficult: 1,
    });
    expect(result.shortages).toEqual({});
  });

  it("returns nothing when every type count is zero", () => {
    const result = selectByTypeAndDifficulty({
      pool,
      typeCounts: { mcq: 0, short: 0, long: 0 },
      difficultyCounts: { easy: 2, moderate: 2, difficult: 2 },
      random: fixedRandom,
    });

    expect(result.selected).toEqual([]);
    expect(result.shortages).toEqual({});
  });
});
