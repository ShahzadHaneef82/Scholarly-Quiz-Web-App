import { describe, expect, it } from "vitest";
import {
  matchesSyllabusFilter,
  normalizeSyllabus,
  syllabusFilterValues,
  syllabusLabel,
} from "./question-syllabus";

describe("question syllabus helpers", () => {
  it("accepts full and alp values", () => {
    expect(normalizeSyllabus("full")).toBe("full");
    expect(normalizeSyllabus("ALP")).toBe("alp");
    expect(normalizeSyllabus("alp")).toBe("alp");
    expect(normalizeSyllabus(" Full ")).toBe("full");
  });

  it("defaults missing or unknown values to full", () => {
    expect(normalizeSyllabus("")).toBe("full");
    expect(normalizeSyllabus(null)).toBe("full");
    expect(normalizeSyllabus("other")).toBe("full");
  });

  it("returns display labels", () => {
    expect(syllabusLabel("full")).toBe("Full");
    expect(syllabusLabel("alp")).toBe("ALP");
  });

  it("expands the Full filter to include ALP questions", () => {
    expect(syllabusFilterValues("full")).toEqual(["full", "alp"]);
    expect(syllabusFilterValues("alp")).toEqual(["alp"]);
    expect(syllabusFilterValues("")).toBeNull();
  });

  it("matches questions against the selected filter", () => {
    expect(matchesSyllabusFilter("full", "full")).toBe(true);
    expect(matchesSyllabusFilter("alp", "full")).toBe(true);
    expect(matchesSyllabusFilter("alp", "alp")).toBe(true);
    expect(matchesSyllabusFilter("full", "alp")).toBe(false);
    expect(matchesSyllabusFilter("full", "")).toBe(true);
  });
});
