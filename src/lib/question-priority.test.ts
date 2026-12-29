import { describe, expect, it } from "vitest";
import { normalizePriority, priorityLabel } from "./question-priority";

describe("question priority helpers", () => {
  it("accepts board, important and normal values", () => {
    expect(normalizePriority("board")).toBe("board");
    expect(normalizePriority("IMPORTANT")).toBe("important");
    expect(normalizePriority(" normal ")).toBe("normal");
  });

  it("defaults missing or unknown values to normal", () => {
    expect(normalizePriority("")).toBe("normal");
    expect(normalizePriority(null)).toBe("normal");
    expect(normalizePriority("unclassified")).toBe("normal");
  });

  it("returns display labels", () => {
    expect(priorityLabel("board")).toBe("Board");
    expect(priorityLabel("important")).toBe("Important");
    expect(priorityLabel("normal")).toBe("Normal");
  });
});
