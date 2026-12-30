import katex from "katex";
import { parseMathText } from "@/lib/math-text";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMath(value: string, display: boolean) {
  try {
    return katex.renderToString(value, {
      displayMode: display,
      throwOnError: false,
      strict: "ignore",
      trust: false,
      output: "htmlAndMathml",
      errorColor: "#dc2626",
    });
  } catch {
    return null;
  }
}

function mathTextHtml(text: string, className?: string) {
  const segments = parseMathText(text);
  const hasMath = segments.some((segment) => segment.type === "math");

  if (!hasMath) {
    return `<span${className ? ` class="${className}"` : ""}>${escapeHtml(text)}</span>`;
  }

  const body = segments
    .map((segment) => {
      if (segment.type === "text") {
        return `<span>${escapeHtml(segment.value)}</span>`;
      }

      const html = renderMath(segment.value, segment.display);
      const source = segment.display
        ? `\\[${segment.value}\\]`
        : `\\(${segment.value}\\)`;

      if (!html) {
        return `<code class="rounded bg-red-50 px-1 py-0.5 text-xs text-red-700">${escapeHtml(source)}</code>`;
      }

      const wrapperClass = segment.display
        ? "my-2 block overflow-x-auto overflow-y-hidden"
        : "inline-block align-middle";

      return `<span dir="ltr" class="${wrapperClass}">${html}</span>`;
    })
    .join("");

  const rootClass = ["math-text whitespace-pre-wrap", className]
    .filter(Boolean)
    .join(" ");

  return `<span class="${rootClass}">${body}</span>`;
}

/**
 * Render bilingual text (including KaTeX maths) to static HTML on the server.
 * Client components can then inject the HTML without bundling KaTeX.
 */
export function bilingualHtml(
  text: string | null | undefined,
  urdu?: string | null,
  options: { clamp?: boolean } = {},
) {
  const primary = text?.trim() ?? "";
  const secondary = urdu?.trim() ?? "";
  if (!primary && !secondary) return "";

  const clamp = options.clamp ?? false;
  const parts: string[] = [];

  if (primary) {
    const className = clamp ? "line-clamp-2" : "";
    parts.push(
      `<span${className ? ` class="${className}"` : ""} dir="auto">${mathTextHtml(primary)}</span>`,
    );
  }

  if (secondary) {
    const classes = [
      "urdu urdu-block",
      clamp ? "line-clamp-2" : "block",
      primary ? "mt-1.5" : "",
    ]
      .filter(Boolean)
      .join(" ");
    parts.push(
      `<span class="${classes}" dir="rtl" lang="ur">${mathTextHtml(secondary)}</span>`,
    );
  }

  return parts.join("");
}
