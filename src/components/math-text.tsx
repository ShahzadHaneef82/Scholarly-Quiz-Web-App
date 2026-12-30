import katex from "katex";
import { parseMathText } from "@/lib/math-text";

type MathTextProps = {
  text: string;
  className?: string;
};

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

export function MathText({ text, className }: MathTextProps) {
  const segments = parseMathText(text);
  const hasMath = segments.some((segment) => segment.type === "math");
  const rootClass = ["math-text whitespace-pre-wrap", className]
    .filter(Boolean)
    .join(" ");

  if (!hasMath) {
    return <span className={rootClass}>{text}</span>;
  }

  return (
    <span className={rootClass}>
      {segments.map((segment, index) => {
        if (segment.type === "text") {
          return <span key={index}>{segment.value}</span>;
        }

        const html = renderMath(segment.value, segment.display);
        const source = segment.display
          ? `\\[${segment.value}\\]`
          : `\\(${segment.value}\\)`;

        if (!html) {
          return (
            <code key={index} className="rounded bg-red-50 px-1 py-0.5 text-xs text-red-700">
              {source}
            </code>
          );
        }

        return (
          <span
            key={index}
            dir="ltr"
            className={
              segment.display
                ? "my-2 block overflow-x-auto overflow-y-hidden"
                : "inline-block align-middle"
            }
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      })}
    </span>
  );
}
