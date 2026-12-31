import { parseOptions } from "./format";

export const QUESTION_CSV_HEADERS = [
  "class",
  "section",
  "subject",
  "chapter",
  "topic",
  "type",
  "question",
  "option_a",
  "option_b",
  "option_c",
  "option_d",
  "option_e",
  "option_f",
  "correct_option",
  "model_answer",
  "explanation",
  "marks",
  "difficulty",
  "priority",
  "syllabus",
  "lock_difficulty",
  "question_urdu",
  "option_a_urdu",
  "option_b_urdu",
  "option_c_urdu",
  "option_d_urdu",
  "option_e_urdu",
  "option_f_urdu",
  "model_answer_urdu",
  "explanation_urdu",
];

const OPTION_COUNT = 6;

export type CsvQuestion = {
  type: string;
  prompt: string;
  promptUrdu: string | null;
  options: string | null;
  optionsUrdu: string | null;
  correctOption: string | null;
  modelAnswer: string | null;
  modelAnswerUrdu: string | null;
  explanation: string | null;
  explanationUrdu: string | null;
  marks: number;
  difficulty: string;
  priority: string;
  syllabus: string;
  difficultyLocked: boolean;
  topic: {
    name: string;
    chapter: {
      name: string;
      subject: {
        name: string;
        class: {
          name: string;
          section: string | null;
        };
      };
    };
  };
};

function csvCell(value: unknown) {
  const text = value == null ? "" : String(value);
  if (!/[",\r\n]/.test(text)) return text;
  return `"${text.replace(/"/g, '""')}"`;
}

function optionCells(value: string | null) {
  const options = parseOptions(value);
  return Array.from({ length: OPTION_COUNT }, (_, index) => options[index] ?? "");
}

function correctOptionLetter(value: string | null, optionCount: number) {
  if (!value) return "";
  const index = Number(value);
  if (!Number.isInteger(index) || index < 0 || index >= optionCount) {
    return value;
  }
  return String.fromCharCode(65 + index);
}

export function buildQuestionsCsv(questions: CsvQuestion[]) {
  const lines = [QUESTION_CSV_HEADERS.join(",")];

  for (const question of questions) {
    const options = parseOptions(question.options);

    lines.push(
      [
        question.topic.chapter.subject.class.name,
        question.topic.chapter.subject.class.section ?? "",
        question.topic.chapter.subject.name,
        question.topic.chapter.name,
        question.topic.name,
        question.type,
        question.prompt,
        ...optionCells(question.options),
        correctOptionLetter(question.correctOption, options.length),
        question.modelAnswer ?? "",
        question.explanation ?? "",
        question.marks,
        question.difficulty,
        question.priority || "normal",
        question.syllabus || "full",
        question.difficultyLocked ? "yes" : "no",
        question.promptUrdu ?? "",
        ...optionCells(question.optionsUrdu),
        question.modelAnswerUrdu ?? "",
        question.explanationUrdu ?? "",
      ]
        .map(csvCell)
        .join(","),
    );
  }

  return `${lines.join("\r\n")}\r\n`;
}
