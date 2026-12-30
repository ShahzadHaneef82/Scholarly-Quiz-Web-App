import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BilingualText } from "./bilingual-text";
import { MathText } from "./math-text";

describe("MathText", () => {
  it("keeps the shared wrapper class for plain text", () => {
    const html = renderToStaticMarkup(
      createElement(MathText, {
        text: "Speed = distance / time",
        className: "custom",
      }),
    );

    expect(html).toBe(
      '<span class="math-text whitespace-pre-wrap custom">Speed = distance / time</span>',
    );
  });

  it("renders inline maths as an isolated LTR KaTeX fragment", () => {
    const html = renderToStaticMarkup(
      createElement(MathText, { text: "Solve \\(x^2 = 4\\)." }),
    );

    expect(html).toContain("Solve ");
    expect(html).toContain(
      '<span dir="ltr" class="inline-block align-middle"><span class="katex">',
    );
    expect(html).not.toContain("katex-error");
  });

  it("renders display maths as an LTR block", () => {
    const html = renderToStaticMarkup(
      createElement(MathText, { text: "\\[x = \\frac{1}{2}\\]" }),
    );

    expect(html).toContain(
      '<span dir="ltr" class="my-2 block overflow-x-auto overflow-y-hidden"><span class="katex-display">',
    );
  });
});

describe("BilingualText", () => {
  it("renders English first and Urdu as an RTL block below it", () => {
    const html = renderToStaticMarkup(
      createElement(BilingualText, {
        text: "Solve \\(x = 2\\).",
        urdu: "\\(x = 2\\) حل کریں۔",
      }),
    );

    const englishIndex = html.indexOf('dir="auto"');
    const urduIndex = html.indexOf("urdu urdu-block block");

    expect(englishIndex).toBeGreaterThanOrEqual(0);
    expect(urduIndex).toBeGreaterThan(englishIndex);
    expect(html).toMatch(
      /class="urdu urdu-block block[^"]*" dir="rtl" lang="ur"/,
    );
  });
});
