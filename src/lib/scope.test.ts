import { describe, expect, it } from "vitest";
import { primarySubject, summarizeScope, type ScopeLink } from "@/lib/scope";

function link(subject: string, chapter: string, topic: string): ScopeLink {
  return {
    topic: {
      id: `topic:${subject}:${chapter}:${topic}`,
      name: topic,
      chapter: {
        id: `chapter:${chapter}`,
        name: chapter,
        subject: { id: `subject:${subject}`, name: subject },
      },
    },
  };
}

describe("primarySubject", () => {
  it("returns the only subject in the scope", () => {
    expect(
      primarySubject([
        link("Mathematics", "Algebra", "Linear Equations"),
        link("Mathematics", "Algebra", "Polynomials"),
      ]),
    ).toEqual({ id: "subject:Mathematics", name: "Mathematics" });
  });

  it("falls back to General when the scope is empty", () => {
    expect(primarySubject([])).toEqual({ id: "general", name: "General" });
  });

  it("flags scopes that span multiple subjects", () => {
    expect(
      primarySubject([
        link("Mathematics", "Algebra", "Linear Equations"),
        link("Science", "Physics Fundamentals", "Motion"),
      ]),
    ).toEqual({ id: "mixed", name: "Multiple subjects" });
  });
});

describe("summarizeScope", () => {
  it("handles an empty scope", () => {
    const summary = summarizeScope([]);
    expect(summary.label).toBe("No topics");
    expect(summary.topicCount).toBe(0);
    expect(summary.chapterCount).toBe(0);
    expect(summary.subjectCount).toBe(0);
  });

  it("names a single topic", () => {
    const summary = summarizeScope([link("Mathematics", "Algebra", "Linear Equations")]);
    expect(summary.label).toBe("Linear Equations");
    expect(summary.topicCount).toBe(1);
    expect(summary.chapterCount).toBe(1);
  });

  it("summarises multiple topics in one chapter", () => {
    const summary = summarizeScope([
      link("Mathematics", "Algebra", "Linear Equations"),
      link("Mathematics", "Algebra", "Polynomials"),
      link("Mathematics", "Algebra", "Factorisation"),
    ]);
    expect(summary.label).toBe("Mathematics · Algebra · 3 topics");
    expect(summary.chapterCount).toBe(1);
  });

  it("summarises multiple chapters in one subject", () => {
    const summary = summarizeScope([
      link("Mathematics", "Algebra", "Linear Equations"),
      link("Mathematics", "Algebra", "Polynomials"),
      link("Mathematics", "Geometry", "Triangles"),
      link("Mathematics", "Geometry", "Circles"),
    ]);
    expect(summary.label).toBe("Mathematics · 2 chapters · 4 topics");
    expect(summary.chapterNames).toEqual(["Algebra", "Geometry"]);
  });

  it("de-duplicates topics shared across links", () => {
    const summary = summarizeScope([
      link("Mathematics", "Algebra", "Linear Equations"),
      link("Mathematics", "Algebra", "Linear Equations"),
    ]);
    expect(summary.topicCount).toBe(1);
    expect(summary.label).toBe("Linear Equations");
  });

  it("counts distinct topics even when names match", () => {
    const summary = summarizeScope([
      link("Mathematics", "Algebra", "Revision"),
      link("Mathematics", "Geometry", "Revision"),
    ]);
    expect(summary.topicCount).toBe(2);
    expect(summary.chapterCount).toBe(2);
  });

  it("summarises a scope across subjects", () => {
    const summary = summarizeScope([
      link("Mathematics", "Algebra", "Linear Equations"),
      link("Science", "Physics Fundamentals", "Motion"),
    ]);
    expect(summary.label).toBe("2 subjects · 2 chapters");
    expect(summary.subjectNames.sort()).toEqual(["Mathematics", "Science"]);
  });
});
