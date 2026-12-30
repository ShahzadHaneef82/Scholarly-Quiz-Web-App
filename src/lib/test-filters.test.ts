import { describe, expect, it } from "vitest";
import {
  hasTestCurriculumFilters,
  resolveTestStatusFilter,
  testFilterWhere,
} from "./test-filters";

describe("resolveTestStatusFilter", () => {
  it("defaults to published when no status is provided", () => {
    expect(resolveTestStatusFilter()).toBe("published");
    expect(resolveTestStatusFilter("")).toBe("published");
    expect(resolveTestStatusFilter("unknown")).toBe("published");
  });

  it("keeps supported status tabs", () => {
    expect(resolveTestStatusFilter("all")).toBe("all");
    expect(resolveTestStatusFilter("draft")).toBe("draft");
    expect(resolveTestStatusFilter("published")).toBe("published");
    expect(resolveTestStatusFilter("closed")).toBe("closed");
  });
});

describe("testFilterWhere", () => {
  it("shows published tests by default", () => {
    expect(testFilterWhere({})).toEqual({ status: "published" });
  });

  it("shows every status when the all tab is selected", () => {
    expect(testFilterWhere({ status: "all" })).toEqual({});
  });

  it("filters by class and by a subject inside the test scope", () => {
    expect(testFilterWhere({ classId: "class-1" })).toEqual({
      status: "published",
      classId: "class-1",
    });

    expect(testFilterWhere({ subjectId: "subject-1" })).toEqual({
      status: "published",
      scopeTopics: {
        some: {
          topic: {
            chapter: {
              subjectId: "subject-1",
            },
          },
        },
      },
    });
  });

  it("combines status, class and subject filters", () => {
    expect(
      testFilterWhere({
        status: "draft",
        classId: "class-1",
        subjectId: "subject-1",
      }),
    ).toEqual({
      status: "draft",
      classId: "class-1",
      scopeTopics: {
        some: {
          topic: {
            chapter: {
              subjectId: "subject-1",
            },
          },
        },
      },
    });
  });
});

describe("hasTestCurriculumFilters", () => {
  it("detects class and subject filters", () => {
    expect(hasTestCurriculumFilters({})).toBe(false);
    expect(hasTestCurriculumFilters({ classId: "class-1" })).toBe(true);
    expect(hasTestCurriculumFilters({ subjectId: "subject-1" })).toBe(true);
  });
});
