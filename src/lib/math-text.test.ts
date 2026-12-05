import { describe, expect, it } from "vitest";
import { parseMathText } from "./math-text";

describe("parseMathText", () => {
  it("returns plain text untouched", () => {
    expect(parseMathText("Solve the equation.\nShow your work.")).toEqual([
      { type: "text", value: "Solve the equation.\nShow your work." },
    ]);
  });

  it("parses inline equations mixed with prose", () => {
    expect(parseMathText("Solve \\(x^2 + 5x + 6 = 0\\) for \\(x\\).")).toEqual([
      { type: "text", value: "Solve " },
      { type: "math", value: "x^2 + 5x + 6 = 0", display: false },
      { type: "text", value: " for " },
      { type: "math", value: "x", display: false },
      { type: "text", value: "." },
    ]);
  });

  it("parses bracket display equations", () => {
    expect(parseMathText("\\[ x = \\frac{-b}{2a} \\]")).toEqual([
      { type: "math", value: " x = \\frac{-b}{2a} ", display: true },
    ]);
  });

  it("parses double-dollar display equations", () => {
    expect(parseMathText("Area: $$\\pi r^2$$")).toEqual([
      { type: "text", value: "Area: " },
      { type: "math", value: "\\pi r^2", display: true },
    ]);
  });

  it("parses single-dollar inline equations", () => {
    expect(parseMathText("Solve $x^2 + 5x + 6 = 0$ for $x$.")).toEqual([
      { type: "text", value: "Solve " },
      { type: "math", value: "x^2 + 5x + 6 = 0", display: false },
      { type: "text", value: " for " },
      { type: "math", value: "x", display: false },
      { type: "text", value: "." },
    ]);
  });

  it("parses a pasted single-dollar equation", () => {
    expect(parseMathText("$\\frac{z + \\sqrt{-9}}{2} = 1 + 2i$")).toEqual([
      {
        type: "math",
        value: "\\frac{z + \\sqrt{-9}}{2} = 1 + 2i",
        display: false,
      },
    ]);
  });

  it("parses several equations in one cell", () => {
    expect(parseMathText("\\(a\\) and \\(b\\)")).toEqual([
      { type: "math", value: "a", display: false },
      { type: "text", value: " and " },
      { type: "math", value: "b", display: false },
    ]);
  });

  it("keeps an unmatched opener as text and still finds later equations", () => {
    expect(parseMathText("Broken \\(x and valid \\(y\\)")).toEqual([
      { type: "text", value: "Broken \\(x and valid " },
      { type: "math", value: "y", display: false },
    ]);
  });

  it("does not treat prices as equations", () => {
    expect(parseMathText("A pen costs $5 and a book costs $10.")).toEqual([
      { type: "text", value: "A pen costs $5 and a book costs $10." },
    ]);
    expect(parseMathText("Tickets cost $5-$10 at the door.")).toEqual([
      { type: "text", value: "Tickets cost $5-$10 at the door." },
    ]);
  });

  it("keeps empty equations as text", () => {
    expect(parseMathText("Nothing \\(\\) here")).toEqual([
      { type: "text", value: "Nothing \\(\\) here" },
    ]);
  });

  it("does not open maths from an escaped delimiter", () => {
    expect(parseMathText("Literal \\\\(x\\\\)")).toEqual([
      { type: "text", value: "Literal \\\\(x\\\\)" },
    ]);
  });
});
