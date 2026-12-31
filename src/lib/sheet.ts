import type { Difficulty, QuestionType } from "@/lib/difficulty";
import type { QuestionPriority } from "@/lib/question-priority";
import type { QuestionSyllabus } from "@/lib/question-syllabus";

export class SheetError extends Error {
  row?: number;

  constructor(message: string, row?: number) {
    super(message);
    this.name = "SheetError";
    this.row = row;
  }
}

export type SheetDataRow = {
  rowNumber: number;
  values: Record<string, string>;
};

export type ParsedSheet = {
  headers: string[];
  rows: SheetDataRow[];
  delimiter: "," | "\t";
};

const HEADER_ALIASES: Record<string, string> = {
  class: "class",
  classname: "class",
  grade: "class",
  gradelevel: "class",
  section: "section",
  classsection: "section",
  subject: "subject",
  subjectname: "subject",
  chapter: "chapter",
  chaptername: "chapter",
  topic: "topic",
  topicname: "topic",
  type: "type",
  questiontype: "type",
  format: "type",
  question: "question",
  questiontext: "question",
  prompt: "question",
  text: "question",
  questionurdu: "question_urdu",
  urduquestion: "question_urdu",
  prompturdu: "question_urdu",
  questiontexturdu: "question_urdu",
  optiona: "option_a",
  a: "option_a",
  choicea: "option_a",
  option1: "option_a",
  optionaurdu: "option_a_urdu",
  aurdu: "option_a_urdu",
  choiceaurdu: "option_a_urdu",
  option1urdu: "option_a_urdu",
  optionb: "option_b",
  b: "option_b",
  choiceb: "option_b",
  option2: "option_b",
  optionburdu: "option_b_urdu",
  burdu: "option_b_urdu",
  choiceburdu: "option_b_urdu",
  option2urdu: "option_b_urdu",
  optionc: "option_c",
  c: "option_c",
  choicec: "option_c",
  option3: "option_c",
  optioncurdu: "option_c_urdu",
  curdu: "option_c_urdu",
  choicecurdu: "option_c_urdu",
  option3urdu: "option_c_urdu",
  optiond: "option_d",
  d: "option_d",
  choiced: "option_d",
  option4: "option_d",
  optiondurdu: "option_d_urdu",
  durdu: "option_d_urdu",
  choicedurdu: "option_d_urdu",
  option4urdu: "option_d_urdu",
  optione: "option_e",
  e: "option_e",
  choicee: "option_e",
  option5: "option_e",
  optioneurdu: "option_e_urdu",
  eurdu: "option_e_urdu",
  choiceeurdu: "option_e_urdu",
  option5urdu: "option_e_urdu",
  optionf: "option_f",
  f: "option_f",
  choicef: "option_f",
  option6: "option_f",
  optionfurdu: "option_f_urdu",
  furdu: "option_f_urdu",
  choicefurdu: "option_f_urdu",
  option6urdu: "option_f_urdu",
  correctoption: "correct_option",
  correctanswer: "correct_option",
  correct: "correct_option",
  answerkey: "model_answer",
  modelanswer: "model_answer",
  model: "model_answer",
  sampleanswer: "model_answer",
  modelanswerurdu: "model_answer_urdu",
  answerurdu: "model_answer_urdu",
  sampleanswerurdu: "model_answer_urdu",
  explanation: "explanation",
  reason: "explanation",
  rationale: "explanation",
  explanationurdu: "explanation_urdu",
  reasonurdu: "explanation_urdu",
  rationaleurdu: "explanation_urdu",
  marks: "marks",
  mark: "marks",
  points: "marks",
  difficulty: "difficulty",
  level: "difficulty",
  priority: "priority",
  classification: "priority",
  questionpriority: "priority",
  questionclassification: "priority",
  category: "priority",
  syllabus: "syllabus",
  fullalp: "syllabus",
  fulloralp: "syllabus",
  lockdifficulty: "lock_difficulty",
  difficultylocked: "lock_difficulty",
  lock: "lock_difficulty",
};

function headerKey(value: string) {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

function canonicalHeader(value: string) {
  const key = headerKey(value);
  return key ? HEADER_ALIASES[key] ?? null : null;
}

function isEmptyRow(row: string[]) {
  return row.every((cell) => cell.trim() === "");
}

function detectDelimiter(text: string): "," | "\t" {
  const firstLine = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  let commas = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let index = 0; index < firstLine.length; index += 1) {
    const character = firstLine[index];
    if (character === '"') {
      if (inQuotes && firstLine[index + 1] === '"') {
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (inQuotes) continue;
    if (character === ",") commas += 1;
    if (character === "\t") tabs += 1;
  }

  return tabs > commas ? "\t" : ",";
}

export function parseDelimited(text: string): {
  rows: string[][];
  delimiter: "," | "\t";
} {
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const source = text.replace(/^\uFEFF/, "");

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"') {
        if (source[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
      continue;
    }

    if (character === '"') {
      inQuotes = true;
    } else if (character === delimiter) {
      row.push(field);
      field = "";
    } else if (character === "\r") {
      if (source[index + 1] === "\n") index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (character === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return { rows, delimiter };
}

export function parseSheet(text: string, requiredHeaders: string[]): ParsedSheet {
  if (!text.trim()) {
    throw new SheetError("Paste a sheet or upload a CSV file first.");
  }

  const { rows: parsedRows, delimiter } = parseDelimited(text);
  const headerIndex = parsedRows.findIndex((row) => !isEmptyRow(row));

  if (headerIndex === -1) {
    throw new SheetError("The sheet is empty.");
  }

  const headerCells = parsedRows[headerIndex].map((cell) => cell.trim());
  const columns: { index: number; key: string; raw: string }[] = [];
  const seen = new Map<string, string>();

  headerCells.forEach((raw, index) => {
    const key = canonicalHeader(raw);
    if (!key) return;
    const previous = seen.get(key);
    if (previous) {
      throw new SheetError(
        `Columns "${previous}" and "${raw}" both map to the same field. Keep one of them.`,
      );
    }
    seen.set(key, raw);
    columns.push({ index, key, raw });
  });

  const missing = requiredHeaders.filter((header) => !seen.has(header));
  if (missing.length > 0) {
    throw new SheetError(
      `Missing required column${missing.length === 1 ? "" : "s"}: ${missing.join(", ")}.`,
    );
  }

  const rows: SheetDataRow[] = [];

  for (let index = headerIndex + 1; index < parsedRows.length; index += 1) {
    const cells = parsedRows[index];
    if (isEmptyRow(cells)) continue;

    const lastFilled = cells.reduce(
      (last, cell, cellIndex) => (cell.trim() ? cellIndex : last),
      -1,
    );
    if (lastFilled >= headerCells.length) {
      throw new SheetError(
        `Row ${index + 1} has more cells than the header. Check for a comma or tab inside a value that is not wrapped in quotes.`,
        index + 1,
      );
    }

    const values: Record<string, string> = {};
    for (const column of columns) {
      values[column.key] = cells[column.index]?.trim() ?? "";
    }

    rows.push({ rowNumber: index + 1, values });
  }

  if (rows.length === 0) {
    throw new SheetError("No data rows found below the header row.");
  }

  return {
    headers: columns.map((column) => column.key),
    rows,
    delimiter,
  };
}

export function cleanCell(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function nameKey(value: string) {
  return cleanCell(value).toLowerCase();
}

export function parseQuestionTypeCell(value: string): QuestionType | null {
  const key = headerKey(value);
  if (["mcq", "quiz", "multiplechoice", "multiplechoicequestion", "objective"].includes(key)) {
    return "mcq";
  }
  if (["short", "shortanswer", "brief", "briefanswer", "sa"].includes(key)) {
    return "short";
  }
  if (["long", "longanswer", "essay", "extended", "extendedanswer", "la"].includes(key)) {
    return "long";
  }
  return null;
}

export function parseDifficultyCell(value: string): Difficulty | null {
  const key = headerKey(value);
  if (!key) return "moderate";
  if (["easy", "simple", "basic"].includes(key)) return "easy";
  if (["moderate", "medium", "normal", "intermediate"].includes(key)) return "moderate";
  if (["difficult", "hard", "challenging", "advanced"].includes(key)) return "difficult";
  return null;
}

export function parsePriorityCell(value: string): QuestionPriority | null {
  const key = headerKey(value);
  if (!key) return "normal";
  if (["board", "boardquestion", "boardlevel"].includes(key)) return "board";
  if (["important", "imp", "importantquestion"].includes(key)) return "important";
  if (["normal", "regular", "standard", "normalquestion"].includes(key)) {
    return "normal";
  }
  return null;
}

export function parseSyllabusCell(value: string): QuestionSyllabus | null {
  const key = headerKey(value);
  if (!key) return "full";
  if (["full", "fullsyllabus", "complete", "all"].includes(key)) return "full";
  if (["alp", "alpsyllabus", "alpquestion"].includes(key)) return "alp";
  return null;
}

export function parseLockCell(value: string): boolean | null {
  const key = headerKey(value);
  if (!key) return false;
  if (["yes", "y", "true", "1", "locked", "lock"].includes(key)) return true;
  if (["no", "n", "false", "0", "unlocked", "unlock"].includes(key)) return false;
  return null;
}

export function parseMarksCell(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return 1;
  const marks = Number(trimmed);
  if (!Number.isFinite(marks) || marks <= 0 || marks > 100) return null;
  return marks;
}

export function parseOptionIndex(value: string, options: string[]): number | null {
  const trimmed = value.trim();
  if (!trimmed || options.length === 0) return null;

  const exact = options.findIndex((option) => nameKey(option) === nameKey(trimmed));
  if (exact !== -1) return exact;

  const key = headerKey(trimmed);
  const letterMatch = /^(?:option|choice)?([a-f])$/.exec(key);
  if (letterMatch) {
    const index = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    return index >= 0 && index < options.length ? index : null;
  }

  if (/^\d+$/.test(trimmed)) {
    const index = Number(trimmed) - 1;
    return Number.isInteger(index) && index >= 0 && index < options.length ? index : null;
  }

  return null;
}
