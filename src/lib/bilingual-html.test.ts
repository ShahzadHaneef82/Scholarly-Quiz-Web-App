import { describe, expect, it } from "vitest";
import { bilingualHtml } from "./bilingual-html";

describe("bilingualHtml", () => {
  it("keeps maths LTR inside both English and RTL Urdu text", () => {
    const html = bilingualHtml("Solve \\(x^2 = 4\\).", "\\(x^2 = 4\\) حل کریں۔");

    expect(html.match(/<span dir="ltr" class="inline-block align-middle">/g)).toHaveLength(2);
    expect(html).toMatch(
      /<span class="urdu urdu-block block[^"]*" dir="rtl" lang="ur">/,
    );
    expect(html.indexOf('dir="auto"')).toBeLessThan(
      html.indexOf("urdu urdu-block block"),
    );
  });

  it("escapes plain text when no maths is present", () => {
    const html = bilingualHtml("What is <b>speed</b>?", "رفتار کیا ہے؟");

    expect(html).toContain("What is &lt;b&gt;speed&lt;/b&gt;?");
    expect(html).not.toContain("<b>speed</b>");
  });
});
