export type MathSegment =
  | { type: "text"; value: string }
  | { type: "math"; value: string; display: boolean };

type Delimiter = {
  open: string;
  close: string;
  display: boolean;
};

type FoundDelimiter = Delimiter & {
  index: number;
  /** Set when the closing delimiter was already resolved. */
  closeIndex?: number;
};

const DELIMITERS: Delimiter[] = [
  { open: "\\[", close: "\\]", display: true },
  { open: "$$", close: "$$", display: true },
  { open: "\\(", close: "\\)", display: false },
];

// A dollar amount on its own must stay as text, even though it is a valid
// candidate for a single-dollar maths pair.
const CURRENCY_ONLY = /^\d[\d,.]*\s*$/;

// Characters allowed in a simple formula that does not use a TeX command.
const SIMPLE_FORMULA = /^[a-zA-Z0-9\s.,+\-*/×÷=<>()[\]{}|]+$/;

/**
 * Single-dollar maths is common in pasted LaTeX, but "$5 and $10" is clearly
 * currency. Only accept a pair when the content has a strong maths signal,
 * such as a TeX command, an equals sign, a script, or a bare expression.
 */
function looksLikeInlineMath(value: string) {
  const trimmed = value.trim();
  if (!trimmed || /[\r\n]/.test(value)) return false;
  if (CURRENCY_ONLY.test(trimmed)) return false;

  // TeX commands, relations, scripts, grouping, and maths symbols.
  if (/\\[a-zA-Z]+/.test(trimmed)) return true;
  if (/[=^_{}<>±×÷≤≥≠≈√π∞∑∫]/.test(trimmed)) return true;

  if (!SIMPLE_FORMULA.test(trimmed)) return false;
  if (!/[a-zA-Z0-9]/.test(trimmed)) return false;
  // Do not pair "$5 -" with "$10" in prose like "from $5 - $10".
  if (/[+\-*/=^,]\s*$/.test(trimmed)) return false;

  const hasOperator = /[+\-*/]/.test(trimmed);
  const hasGrouping = /[()[\]{}]/.test(trimmed);
  if (!hasOperator && !hasGrouping && !/^[a-zA-Z0-9]+$/.test(trimmed)) {
    return false;
  }

  // Reject prose such as "$5 off $10" while allowing "$x$", "$xy$", "$5x$",
  // "$f(x)$", "$x + 1$", and "$2+2$".
  return !/[A-Za-z]{2,}/.test(trimmed);
}

function isEscaped(text: string, index: number) {
  let backslashes = 0;
  for (let i = index - 1; i >= 0 && text[i] === "\\"; i -= 1) {
    backslashes += 1;
  }
  return backslashes % 2 === 1;
}

function isSingleDollar(text: string, index: number) {
  return (
    text[index] === "$" &&
    text[index - 1] !== "$" &&
    text[index + 1] !== "$" &&
    !isEscaped(text, index)
  );
}

function findInlineDollar(text: string, from: number): FoundDelimiter | null {
  let open = text.indexOf("$", from);

  while (open !== -1) {
    if (!isSingleDollar(text, open)) {
      open = text.indexOf("$", open + 1);
      continue;
    }

    let close = text.indexOf("$", open + 1);
    while (close !== -1 && !isSingleDollar(text, close)) {
      close = text.indexOf("$", close + 1);
    }

    if (close !== -1 && looksLikeInlineMath(text.slice(open + 1, close))) {
      return {
        open: "$",
        close: "$",
        display: false,
        index: open,
        closeIndex: close,
      };
    }

    open = text.indexOf("$", open + 1);
  }

  return null;
}

function findDelimiter(text: string, from: number) {
  let best: FoundDelimiter | null = null;

  for (const delimiter of DELIMITERS) {
    let index = text.indexOf(delimiter.open, from);
    while (index !== -1 && isEscaped(text, index)) {
      index = text.indexOf(delimiter.open, index + delimiter.open.length);
    }
    if (index !== -1 && (!best || index < best.index)) {
      best = { ...delimiter, index };
    }
  }

  const inlineDollar = findInlineDollar(text, from);
  if (inlineDollar && (!best || inlineDollar.index < best.index)) {
    best = inlineDollar;
  }

  return best;
}

function findClose(text: string, from: number, delimiter: Delimiter) {
  let index = text.indexOf(delimiter.close, from);
  while (index !== -1 && isEscaped(text, index)) {
    index = text.indexOf(delimiter.close, index + delimiter.close.length);
  }
  return index;
}

function pushText(segments: MathSegment[], value: string) {
  if (!value) return;
  const last = segments[segments.length - 1];
  if (last?.type === "text") {
    last.value += value;
  } else {
    segments.push({ type: "text", value });
  }
}

/**
 * Splits mixed prose and LaTeX into text and maths segments.
 *
 * Supported delimiters:
 *   \( ... \)   inline maths
 *   $ ... $     inline maths (only when the content looks mathematical)
 *   \[ ... \]   display maths
 *   $$ ... $$   display maths
 *
 * Single-dollar pairs with currency-like content are left as text, so
 * "$5 and $10" does not turn into an equation.
 */
export function parseMathText(text: string): MathSegment[] {
  const segments: MathSegment[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const delimiter = findDelimiter(text, cursor);
    if (!delimiter) {
      pushText(segments, text.slice(cursor));
      break;
    }

    const contentStart = delimiter.index + delimiter.open.length;
    const closeIndex =
      delimiter.closeIndex ?? findClose(text, contentStart, delimiter);
    const nested = closeIndex === -1 ? null : findDelimiter(text, contentStart);

    if (closeIndex === -1 || (nested && nested.index < closeIndex)) {
      // Leave the unmatched opener as ordinary text and keep looking for a
      // later, valid equation.
      pushText(segments, text.slice(cursor, contentStart));
      cursor = contentStart;
      continue;
    }

    pushText(segments, text.slice(cursor, delimiter.index));
    const value = text.slice(contentStart, closeIndex);

    if (value.trim()) {
      segments.push({ type: "math", value, display: delimiter.display });
    } else {
      pushText(segments, text.slice(delimiter.index, closeIndex + delimiter.close.length));
    }

    cursor = closeIndex + delimiter.close.length;
  }

  return segments;
}
