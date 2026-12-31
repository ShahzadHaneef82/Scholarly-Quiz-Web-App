import { describe, expect, it } from "vitest";
import { normalizeSyllabus, syllabusLabel } from "./question-syllabus";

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
});
