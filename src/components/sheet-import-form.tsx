"use client";

import { useActionState, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import {
  importCurriculumSheet,
  importQuestionSheet,
  type ImportEntityCounts,
  type ImportState,
} from "@/actions/import";
import { MathText } from "@/components/math-text";
import { Alert, Badge } from "@/components/ui";

type Kind = "curriculum" | "questions";

type ColumnGuide = {
  name: string;
  required?: boolean;
  notes: string;
};

type ImportConfig = {
  title: string;
  description: string;
  templateHref: string;
  templateName: string;
  columns: ColumnGuide[];
  example: string;
  steps: string[];
  notes: string[];
};

const CURRICULUM_CONFIG: ImportConfig = {
  title: "Curriculum sheet",
  description:
    "One row per topic. Classes, subjects and chapters are matched by name — anything missing is created for you.",
  templateHref: "/templates/curriculum-template.csv",
  templateName: "curriculum-template.csv",
  columns: [
    { name: "class", required: true, notes: "Class name, for example Class 9." },
    {
      name: "section",
      notes: "Section such as A or B. Leave blank if your classes do not use sections.",
    },
    { name: "subject", required: true, notes: "Subject within the class, for example Mathematics." },
    { name: "chapter", required: true, notes: "Chapter within the subject, for example Algebra." },
    { name: "topic", required: true, notes: "Topic within the chapter, for example Linear Equations." },
  ],
  example: `class,section,subject,chapter,topic
Class 9,A,Mathematics,Algebra,Linear Equations
Class 9,A,Mathematics,Algebra,Polynomials
Class 9,A,Mathematics,Geometry,Triangles
Class 9,A,Science,Physics Fundamentals,Motion`,
  steps: [
    "In Google Sheets, put the headers in row 1 and one topic per row below it.",
    "Select the cells and copy them, then paste below — or download the CSV template and fill it in.",
    "Run Check sheet to preview exactly what will be created.",
    "Import when the preview looks right. Existing classes, subjects, chapters and topics are reused, not duplicated.",
  ],
  notes: [
    "Repeating the same class, section, subject and chapter on several rows is expected.",
    "Name matching ignores capitals and extra spaces.",
    "If a class name has more than one section, fill the section column so the importer knows which one to use.",
  ],
};

const QUESTION_CONFIG: ImportConfig = {
  title: "Question sheet",
  description:
    "One question per row. Import your curriculum first so the importer can match every class, subject, chapter and topic.",
  templateHref: "/templates/questions-template.csv",
  templateName: "questions-template.csv",
  columns: [
    { name: "class", required: true, notes: "Must match a class in your curriculum." },
    { name: "section", notes: "Section A/B/etc. Leave blank only if the class has no section or has a single section." },
    { name: "subject", required: true, notes: "Must match a subject in the curriculum." },
    { name: "chapter", required: true, notes: "Must match a chapter in the curriculum." },
    { name: "topic", required: true, notes: "Must match a topic in the curriculum." },
    {
      name: "type",
      required: true,
      notes: "mcq (quiz), short, or long. Short answer and long answer are graded manually.",
    },
    {
      name: "question",
      notes: "Question text. Required unless question_urdu is provided. Wrap it in quotes if it contains a comma.",
    },
    {
      name: "question_urdu",
      notes: "Optional Urdu version of the question. Use this on its own for Urdu-only rows, or alongside English for bilingual rows.",
    },
    {
      name: "option_a … option_d",
      notes: "MCQ choices. At least two are required. option_e and option_f are optional.",
    },
    {
      name: "option_a_urdu … option_f_urdu",
      notes: "Optional Urdu translations aligned with the English options.",
    },
    {
      name: "correct_option",
      notes: "MCQ only: A, B, C, D, E, F, 1–6, or the exact option text.",
    },
    {
      name: "model_answer",
      notes: "Recommended for long answers and useful while grading short answers.",
    },
    { name: "model_answer_urdu", notes: "Optional Urdu model answer." },
    { name: "explanation", notes: "Optional feedback shown with results when answer review is on." },
    { name: "explanation_urdu", notes: "Optional Urdu explanation." },
    { name: "marks", notes: "Optional. Defaults to 1. Decimals such as 2.5 are allowed." },
    {
      name: "difficulty",
      notes: "Optional: easy, moderate, or difficult. Defaults to moderate.",
    },
    {
      name: "priority",
      notes: "Optional: board, important, or normal. Defaults to normal. The header classification is also accepted.",
    },
    {
      name: "syllabus",
      notes: "Optional: full or alp. Defaults to full. The header full_alp is also accepted.",
    },
    {
      name: "lock_difficulty",
      notes: "Optional: yes or no. Defaults to no, so difficulty can adapt after 5 attempts.",
    },
  ],
  example: `class,section,subject,chapter,topic,type,question,option_a,option_b,option_c,option_d,correct_option,model_answer,explanation,marks,difficulty,priority,syllabus,lock_difficulty,question_urdu,option_a_urdu,option_b_urdu,option_c_urdu,option_d_urdu,model_answer_urdu,explanation_urdu
Class 9,A,Mathematics,Algebra,Linear Equations,mcq,"Solve for x: x + 5 = 12.",5,6,7,8,C,,Subtract 5 from both sides.,1,easy,board,full,no,"x + 5 = 12 کو حل کریں۔",5,6,7,8,,پانچ دونوں طرف سے نکالیں۔
Class 9,A,Mathematics,Algebra,Linear Equations,short,"Explain why x = 7 is the solution to x + 5 = 12.",,,,,,x = 7 because 7 + 5 = 12.,,2,moderate,important,alp,no,,,,,,,
Class 9,A,Mathematics,Algebra,Polynomials,long,"Describe how to factorise x² - 5x + 6.",,,,,,"Find two numbers that multiply to 6 and add to -5: -2 and -3, so (x - 2)(x - 3).",,4,difficult,normal,full,no,,,,,,,`,
  steps: [
    "Import the curriculum sheet first, or make sure every topic in this sheet already exists in the app.",
    "Put the headers in row 1 and one question per row below it.",
    "For MCQ rows, fill options from A without gaps and set correct_option. Leave options blank for written questions.",
    "Run Check sheet, review the rows, then import. A question that already exists in the same topic is flagged instead of duplicated.",
  ],
  notes: [
    "The question text can contain commas and line breaks when it is inside quotes.",
    "Urdu columns are optional. Add question_urdu, option_a_urdu … option_f_urdu, model_answer_urdu, and explanation_urdu when you want both languages.",
    "For short and long answers, option and correct_option columns are ignored.",
    "Accepted type spellings include quiz, multiple choice, short answer, and long answer.",
    "Maths: write LaTeX in any text cell. Use \\( ... \\) or $ ... $ for inline and \\[ ... \\] or $$ ... $$ for display. Currency amounts such as $5 stay text. Fields containing commas must be quoted.",
    "Use one question per row. Split large sheets into files of 1,000 rows or fewer.",
  ],
};

const TYPE_LABELS: Record<string, string> = {
  curriculum: "Curriculum",
  questions: "Questions",
};

function statusTone(status: string): "green" | "slate" | "red" {
  if (status === "ready") return "green";
  if (status === "exists") return "slate";
  return "red";
}

function statusLabel(status: string) {
  if (status === "ready") return "Ready";
  if (status === "exists") return "Exists";
  return "Problem";
}

function countItems(counts: ImportEntityCounts) {
  return [
    { label: "classes", singular: "class", value: counts.classes ?? 0 },
    { label: "subjects", singular: "subject", value: counts.subjects ?? 0 },
    { label: "chapters", singular: "chapter", value: counts.chapters ?? 0 },
    { label: "topics", singular: "topic", value: counts.topics ?? 0 },
    { label: "questions", singular: "question", value: counts.questions ?? 0 },
  ].filter((item) => item.value > 0);
}

function CreatedSummary({ counts }: { counts: ImportEntityCounts }) {
  const items = countItems(counts);

  if (items.length === 0) return null;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {items.map((item) => (
        <span
          key={item.label}
          className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800"
        >
          {item.value} {item.value === 1 ? item.singular : item.label}
        </span>
      ))}
    </div>
  );
}

function PendingEntities({ counts }: { counts: ImportEntityCounts }) {
  const items = countItems(counts);

  if (items.length === 0) return null;

  return (
    <p className="mt-1 text-xs leading-5">
      Missing items that will be created:{" "}
      {items.map((item, index) => (
        <span key={item.label}>
          {index > 0 ? ", " : ""}
          {item.value} {item.value === 1 ? item.singular : item.label}
        </span>
      ))}
      .
    </p>
  );
}

export function SheetImportForm({ kind }: { kind: Kind }) {
  const config = kind === "curriculum" ? CURRICULUM_CONFIG : QUESTION_CONFIG;
  const action = kind === "curriculum" ? importCurriculumSheet : importQuestionSheet;
  const [state, formAction, pending] = useActionState<ImportState, FormData>(
    action,
    {},
  );
  const [sheet, setSheet] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [clicked, setClicked] = useState<"preview" | "import" | null>(null);
  const [guideOpen, setGuideOpen] = useState(true);
  const fileInput = useRef<HTMLInputElement>(null);

  async function loadFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 700_000) {
      setFileError("That file is too large. Keep it under 700 KB or split it into smaller sheets.");
      return;
    }
    try {
      const text = await file.text();
      setSheet(text);
      setFileName(file.name);
      setFileError(null);
    } catch {
      setFileError("Could not read that file. Export it as CSV and try again.");
    }
  }

  const issues = state.issues ?? [];
  const preview = state.preview ?? [];
  const summary = state.summary;
  const imported = state.status === "imported";

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <div className="card card-pad">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
                {TYPE_LABELS[kind]} import
              </p>
              <h2 className="mt-1 text-lg font-bold tracking-tight text-slate-900">
                Paste or upload your sheet
              </h2>
              <p className="mt-1.5 max-w-xl text-sm leading-6 text-slate-500">
                {config.description}
              </p>
            </div>
            <a
              href={config.templateHref}
              download={config.templateName}
              className="btn-secondary btn-sm"
            >
              <Download className="h-3.5 w-3.5" /> Template
            </a>
          </div>

          <form action={formAction} className="mt-5">
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-secondary cursor-pointer">
                <FileSpreadsheet className="h-4 w-4" />
                Choose CSV file
                <input
                  ref={fileInput}
                  type="file"
                  accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
                  className="sr-only"
                  onChange={(event) => {
                    void loadFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setSheet(config.example);
                  setFileName(null);
                  setFileError(null);
                }}
              >
                <ClipboardPaste className="h-3.5 w-3.5" /> Use sample
              </button>
              {fileName ? (
                <span className="text-xs text-slate-500">Loaded {fileName}</span>
              ) : null}
              {sheet ? (
                <button
                  type="button"
                  className="text-xs font-semibold text-slate-400 hover:text-red-600"
                  onClick={() => {
                    setSheet("");
                    setFileName(null);
                    setFileError(null);
                    if (fileInput.current) fileInput.current.value = "";
                  }}
                >
                  Clear
                </button>
              ) : null}
            </div>

            {fileError ? (
              <div className="mt-3">
                <Alert tone="red">{fileError}</Alert>
              </div>
            ) : null}

            <div className="mt-4">
              <label className="label" htmlFor={`sheet-${kind}`}>
                Sheet contents
              </label>
              <textarea
                id={`sheet-${kind}`}
                name="sheet"
                className="textarea min-h-56 font-mono text-xs leading-5"
                value={sheet}
                onChange={(event) => setSheet(event.target.value)}
                placeholder={`Paste the header row and data rows here, or choose a CSV file above.\n\n${config.example.split("\n")[0]}`}
                spellCheck={false}
                required
              />
              <p className="hint">
                Copy the cells directly from Google Sheets (tab-separated) or upload a
                CSV. The first row must contain the column headers. Up to 1,000 data
                rows per import.
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="submit"
                name="intent"
                value="preview"
                disabled={pending || !sheet.trim()}
                className="btn-secondary"
                onClick={() => setClicked("preview")}
              >
                {pending && clicked === "preview" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                {pending && clicked === "preview" ? "Checking…" : "Check sheet"}
              </button>
              <button
                type="submit"
                name="intent"
                value="import"
                disabled={pending || !sheet.trim()}
                className="btn-primary"
                onClick={() => setClicked("import")}
              >
                {pending && clicked === "import" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {pending && clicked === "import"
                  ? "Importing…"
                  : kind === "curriculum"
                    ? "Import curriculum"
                    : "Import questions"}
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Check first to preview without changing anything. Import always validates
              the sheet again before saving.
            </p>
          </form>
        </div>

        <div className="card card-pad">
          <h2 className="section-title">How it works</h2>
          <ol className="mt-4 space-y-3">
            {config.steps.map((step, index) => (
              <li key={step} className="flex gap-3 text-sm leading-6 text-slate-600">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="mt-5 space-y-2 border-t border-slate-100 pt-4">
            {config.notes.map((note) => (
              <p key={note} className="flex gap-2 text-xs leading-5 text-slate-500">
                <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                {note}
              </p>
            ))}
          </div>
        </div>
      </div>

      {state.error ? <Alert tone="red">{state.error}</Alert> : null}

      {state.message && !state.error ? (
        <Alert tone={imported ? "green" : issues.length > 0 ? "amber" : "indigo"}>
          <div className="flex items-start gap-2">
            {imported ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            ) : issues.length > 0 ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : null}
            <div>
              <p className="font-semibold">{state.message}</p>
              {imported && summary?.created ? (
                <CreatedSummary counts={summary.created} />
              ) : null}
              {!imported && summary?.newEntities ? (
                <PendingEntities counts={summary.newEntities} />
              ) : null}
            </div>
          </div>
        </Alert>
      ) : null}

      {summary && !imported ? (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="section-title">Check results</h2>
              <p className="text-xs text-slate-500">
                Nothing is saved until you press the import button.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="slate">{summary.rows} row{summary.rows === 1 ? "" : "s"}</Badge>
              <Badge tone="green">{summary.ready} ready</Badge>
              {summary.existing > 0 ? (
                <Badge tone="slate">{summary.existing} already exist</Badge>
              ) : null}
              {summary.duplicates > 0 ? (
                <Badge tone="amber">{summary.duplicates} duplicate</Badge>
              ) : null}
              {summary.issues > 0 ? (
                <Badge tone="red">{summary.issues} problem{summary.issues === 1 ? "" : "s"}</Badge>
              ) : null}
            </div>
          </div>

          {issues.length > 0 ? (
            <div className="border-b border-red-100 bg-red-50/50 px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
                <AlertCircle className="h-4 w-4" /> Fix these rows before importing
              </div>
              <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
                {issues.map((issue, index) => (
                  <li
                    key={`${issue.row}-${index}`}
                    className="flex gap-2 text-xs leading-5 text-red-800"
                  >
                    <span className="shrink-0 rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
                      Row {issue.row}
                    </span>
                    <span>{issue.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {preview.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th className="w-16">Row</th>
                    <th>Item</th>
                    <th>Details</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((row) => (
                    <tr key={row.row}>
                      <td className="whitespace-nowrap font-mono text-xs text-slate-500">
                        {row.row}
                      </td>
                      <td className="max-w-md">
                        <p className="font-medium text-slate-900">
                          <MathText text={row.label} />
                        </p>
                      </td>
                      <td className="max-w-lg text-xs leading-5 text-slate-500">
                        {row.detail}
                      </td>
                      <td>
                        <Badge tone={statusTone(row.status)}>
                          {statusLabel(row.status)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {state.hiddenPreviewCount && state.hiddenPreviewCount > 0 ? (
                <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
                  Showing the first {preview.length} rows. {state.hiddenPreviewCount} more
                  rows are included in this import.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="card card-pad">
        <details
          open={guideOpen}
          onToggle={(event) => setGuideOpen(event.currentTarget.open)}
        >
          <summary className="cursor-pointer text-sm font-semibold text-slate-900">
            Sheet format reference
          </summary>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            Keep the header names exactly as shown for the simplest import. Common
            variations such as <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">Question Text</code>{" "}
            and <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">Correct Answer</code>{" "}
            are also accepted.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Column</th>
                  <th>Required</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {config.columns.map((column) => (
                  <tr key={column.name}>
                    <td className="whitespace-nowrap font-mono text-xs font-semibold text-slate-800">
                      {column.name}
                    </td>
                    <td>
                      {column.required ? (
                        <Badge tone="indigo">Required</Badge>
                      ) : (
                        <Badge tone="slate">Optional</Badge>
                      )}
                    </td>
                    <td className="text-xs leading-5 text-slate-600">{column.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Example</h3>
              <a
                href={config.templateHref}
                download={config.templateName}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <Download className="h-3.5 w-3.5" /> Download CSV template
              </a>
            </div>
            <pre className="mt-2 max-h-72 overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-slate-100">
              {config.example}
            </pre>
          </div>
        </details>
      </div>
    </div>
  );
}
