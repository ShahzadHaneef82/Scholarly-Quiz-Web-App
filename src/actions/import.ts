"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Difficulty, QuestionType } from "@/lib/difficulty";
import { TYPE_LABELS } from "@/lib/format";
import type { QuestionPriority } from "@/lib/question-priority";
import type { QuestionSyllabus } from "@/lib/question-syllabus";
import {
  SheetError,
  cleanCell,
  nameKey,
  parseDifficultyCell,
  parseLockCell,
  parseMarksCell,
  parseOptionIndex,
  parsePriorityCell,
  parseQuestionTypeCell,
  parseSheet,
  parseSyllabusCell,
  type ParsedSheet,
} from "@/lib/sheet";

const CURRICULUM_REQUIRED = ["class", "subject", "chapter", "topic"];
const QUESTION_REQUIRED = ["class", "subject", "chapter", "topic", "type"];
const OPTION_KEYS = ["option_a", "option_b", "option_c", "option_d", "option_e", "option_f"];
const MAX_TEXT_LENGTH = 700_000;
const MAX_ROWS = 1_000;
const PREVIEW_LIMIT = 50;

export type ImportIssue = { row: number; message: string };

export type ImportPreviewRow = {
  row: number;
  label: string;
  detail: string;
  status: "ready" | "exists" | "error";
};

export type ImportEntityCounts = {
  classes?: number;
  subjects?: number;
  chapters?: number;
  topics?: number;
  questions?: number;
};

export type ImportSummary = {
  rows: number;
  ready: number;
  existing: number;
  duplicates: number;
  issues: number;
  newEntities?: ImportEntityCounts;
  created?: ImportEntityCounts;
};

export type ImportState = {
  status?: "checked" | "imported";
  error?: string;
  message?: string;
  issues?: ImportIssue[];
  preview?: ImportPreviewRow[];
  hiddenPreviewCount?: number;
  summary?: ImportSummary;
};

type TopicNode = { id: string; name: string };
type ChapterNode = { id: string; name: string; topics: TopicNode[] };
type SubjectNode = { id: string; name: string; chapters: ChapterNode[] };
type ClassNode = {
  id: string;
  name: string;
  section: string | null;
  subjects: SubjectNode[];
};

type CurriculumPath = {
  row: number;
  className: string;
  section: string;
  subjectName: string;
  chapterName: string;
  topicName: string;
  key: string;
};

type QuestionDraft = {
  row: number;
  topicId: string;
  topicLabel: string;
  prompt: string;
  promptUrdu: string | null;
  type: QuestionType;
  options: string[] | null;
  optionsUrdu: string[] | null;
  correctOption: string | null;
  modelAnswer: string | null;
  modelAnswerUrdu: string | null;
  explanation: string | null;
  explanationUrdu: string | null;
  marks: number;
  difficulty: Difficulty;
  priority: QuestionPriority;
  syllabus: QuestionSyllabus;
  difficultyLocked: boolean;
  duplicateKey: string;
};

function classLabel(name: string, section: string | null) {
  return section ? `${name} — ${section}` : name;
}

function pathLabel(path: CurriculumPath) {
  return `${classLabel(path.className, path.section)} · ${path.subjectName} · ${path.chapterName} · ${path.topicName}`;
}

function curriculumKeys(path: CurriculumPath) {
  const classKey = `${nameKey(path.className)}|${nameKey(path.section)}`;
  const subjectKey = `${classKey}|${nameKey(path.subjectName)}`;
  const chapterKey = `${subjectKey}|${nameKey(path.chapterName)}`;
  return {
    classKey,
    subjectKey,
    chapterKey,
    topicKey: `${chapterKey}|${nameKey(path.topicName)}`,
  };
}

function matchClass(classes: ClassNode[], name: string, section: string) {
  const targetName = nameKey(name);
  const targetSection = nameKey(section);

  if (targetSection) {
    return {
      classNode:
        classes.find(
          (item) =>
            nameKey(item.name) === targetName &&
            nameKey(item.section ?? "") === targetSection,
        ) ?? null,
      ambiguous: false,
    };
  }

  const noSection = classes.find(
    (item) => nameKey(item.name) === targetName && !item.section,
  );
  if (noSection) return { classNode: noSection, ambiguous: false };

  const sameName = classes.filter((item) => nameKey(item.name) === targetName);
  if (sameName.length === 1) return { classNode: sameName[0], ambiguous: false };
  if (sameName.length > 1) return { classNode: null, ambiguous: true };
  return { classNode: null, ambiguous: false };
}

function findSubject(classNode: ClassNode, name: string) {
  return classNode.subjects.find((item) => nameKey(item.name) === nameKey(name)) ?? null;
}

function findChapter(subject: SubjectNode, name: string) {
  return subject.chapters.find((item) => nameKey(item.name) === nameKey(name)) ?? null;
}

function findTopic(chapter: ChapterNode, name: string) {
  return chapter.topics.find((item) => nameKey(item.name) === nameKey(name)) ?? null;
}

function missingValueMessage(fields: string[]) {
  if (fields.length === 1) return `${fields[0]} is required.`;
  return `Missing values for ${fields.join(", ")}.`;
}

function readRequestSheet(formData: FormData, required: string[]) {
  const raw = String(formData.get("sheet") ?? "");
  if (raw.length > MAX_TEXT_LENGTH) {
    throw new SheetError(
      "This sheet is too large. Split it into smaller files of 1,000 rows or fewer.",
    );
  }
  const sheet = parseSheet(raw, required);
  if (sheet.rows.length > MAX_ROWS) {
    throw new SheetError(
      `This sheet has ${sheet.rows.length} data rows. Import at most ${MAX_ROWS} rows at a time.`,
    );
  }
  return sheet;
}

function requestIntent(formData: FormData): "preview" | "import" {
  return String(formData.get("intent") ?? "") === "import" ? "import" : "preview";
}

function errorState(error: unknown): ImportState {
  if (error instanceof SheetError) {
    return { error: error.message };
  }
  console.error(error);
  return {
    error:
      "The sheet could not be read. Check the column headers and make sure every row has the same number of columns.",
  };
}

function readCurriculumPaths(sheet: ParsedSheet) {
  const paths = new Map<string, CurriculumPath>();
  const issues: ImportIssue[] = [];
  let duplicates = 0;

  for (const row of sheet.rows) {
    const className = cleanCell(row.values.class ?? "");
    const section = cleanCell(row.values.section ?? "");
    const subjectName = cleanCell(row.values.subject ?? "");
    const chapterName = cleanCell(row.values.chapter ?? "");
    const topicName = cleanCell(row.values.topic ?? "");

    const missing: string[] = [];
    if (!className) missing.push("class");
    if (!subjectName) missing.push("subject");
    if (!chapterName) missing.push("chapter");
    if (!topicName) missing.push("topic");

    if (missing.length > 0) {
      issues.push({ row: row.rowNumber, message: missingValueMessage(missing) });
      continue;
    }

    const key = [
      nameKey(className),
      nameKey(section),
      nameKey(subjectName),
      nameKey(chapterName),
      nameKey(topicName),
    ].join("|");

    if (paths.has(key)) {
      duplicates += 1;
      continue;
    }

    paths.set(key, {
      row: row.rowNumber,
      className,
      section,
      subjectName,
      chapterName,
      topicName,
      key,
    });
  }

  return { paths: [...paths.values()], duplicates, issues };
}

function analyzeCurriculum(paths: CurriculumPath[], classes: ClassNode[]) {
  const issues: ImportIssue[] = [];
  const preview: ImportPreviewRow[] = [];
  const newClasses = new Set<string>();
  const newSubjects = new Set<string>();
  const newChapters = new Set<string>();
  const newTopics = new Set<string>();
  let ready = 0;
  let existing = 0;

  for (const path of paths) {
    const match = matchClass(classes, path.className, path.section);
    const label = pathLabel(path);

    if (match.ambiguous) {
      issues.push({
        row: path.row,
        message: `"${path.className}" exists with more than one section. Add a section value for this row.`,
      });
      preview.push({
        row: path.row,
        label,
        detail: "Add a section to continue",
        status: "error",
      });
      continue;
    }

    const classNode = match.classNode;
    const keys = curriculumKeys({
      ...path,
      className: classNode?.name ?? path.className,
      section: classNode?.section ?? path.section,
    });

    if (!classNode) newClasses.add(keys.classKey);

    const subject = classNode ? findSubject(classNode, path.subjectName) : null;
    if (!subject) newSubjects.add(keys.subjectKey);

    const chapter = subject ? findChapter(subject, path.chapterName) : null;
    if (!chapter) newChapters.add(keys.chapterKey);

    const topic = chapter ? findTopic(chapter, path.topicName) : null;
    if (!topic) newTopics.add(keys.topicKey);

    const missing: string[] = [];
    if (!classNode) missing.push("class");
    if (!subject) missing.push("subject");
    if (!chapter) missing.push("chapter");
    if (!topic) missing.push("topic");

    if (missing.length === 0) {
      existing += 1;
      preview.push({
        row: path.row,
        label,
        detail: "Already in your curriculum",
        status: "exists",
      });
    } else {
      ready += 1;
      preview.push({
        row: path.row,
        label,
        detail:
          missing.length === 4
            ? "Creates class, subject, chapter and topic"
            : `Creates ${missing.join(" + ")}`,
        status: "ready",
      });
    }
  }

  return {
    issues,
    preview,
    ready,
    existing,
    newEntities: {
      classes: newClasses.size,
      subjects: newSubjects.size,
      chapters: newChapters.size,
      topics: newTopics.size,
    },
  };
}

function previewState({
  rows,
  ready,
  existing,
  duplicates,
  issues,
  preview,
  newEntities,
}: {
  rows: number;
  ready: number;
  existing: number;
  duplicates: number;
  issues: ImportIssue[];
  preview: ImportPreviewRow[];
  newEntities?: ImportEntityCounts;
}): ImportState {
  return {
    status: "checked",
    message:
      issues.length > 0
        ? "Fix the problems below. Nothing has been imported."
        : ready > 0
          ? "The sheet is ready. Review the preview, then import."
          : "Everything in this sheet already exists. Nothing new will be imported.",
    issues,
    preview: preview.slice(0, PREVIEW_LIMIT),
    hiddenPreviewCount: Math.max(0, preview.length - PREVIEW_LIMIT),
    summary: {
      rows,
      ready,
      existing,
      duplicates,
      issues: issues.length,
      newEntities,
    },
  };
}

function createdMessage(counts: ImportEntityCounts) {
  const parts: string[] = [];
  if (counts.classes) {
    parts.push(`${counts.classes} class${counts.classes === 1 ? "" : "es"}`);
  }
  if (counts.subjects) {
    parts.push(`${counts.subjects} subject${counts.subjects === 1 ? "" : "s"}`);
  }
  if (counts.chapters) {
    parts.push(`${counts.chapters} chapter${counts.chapters === 1 ? "" : "s"}`);
  }
  if (counts.topics) {
    parts.push(`${counts.topics} topic${counts.topics === 1 ? "" : "s"}`);
  }
  if (counts.questions) {
    parts.push(
      `${counts.questions} question${counts.questions === 1 ? "" : "s"}`,
    );
  }
  return parts.length > 0
    ? `Import complete. Added ${parts.join(", ")}.`
    : "Import complete. Nothing new was needed.";
}

export async function importCurriculumSheet(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  await requireAdmin();

  let sheet: ParsedSheet;
  try {
    sheet = readRequestSheet(formData, CURRICULUM_REQUIRED);
  } catch (error) {
    return errorState(error);
  }

  const { paths, duplicates, issues: rowIssues } = readCurriculumPaths(sheet);
  const classes: ClassNode[] = await db.schoolClass.findMany({
    orderBy: [{ name: "asc" }, { section: "asc" }],
    include: {
      subjects: {
        include: {
          chapters: {
            include: { topics: true },
          },
        },
      },
    },
  });

  const analysis = analyzeCurriculum(paths, classes);
  const issues = [...rowIssues, ...analysis.issues];
  const summary = previewState({
    rows: sheet.rows.length,
    ready: analysis.ready,
    existing: analysis.existing,
    duplicates,
    issues,
    preview: analysis.preview,
    newEntities: analysis.newEntities,
  });

  if (issues.length > 0 || requestIntent(formData) !== "import") {
    return summary;
  }

  if (
    analysis.newEntities.classes === 0 &&
    analysis.newEntities.subjects === 0 &&
    analysis.newEntities.chapters === 0 &&
    analysis.newEntities.topics === 0
  ) {
    return {
      ...summary,
      status: "imported",
      message: "No changes were needed — every topic in this sheet already exists.",
      summary: {
        ...summary.summary!,
        created: {
          classes: 0,
          subjects: 0,
          chapters: 0,
          topics: 0,
        },
      },
    };
  }

  try {
    const created = await db.$transaction(
      async (tx) => {
        const counts: ImportEntityCounts = {
          classes: 0,
          subjects: 0,
          chapters: 0,
          topics: 0,
        };
        const workingClasses: ClassNode[] = classes.map((item) => ({
          ...item,
          subjects: item.subjects.map((subject) => ({
            ...subject,
            chapters: subject.chapters.map((chapter) => ({
              ...chapter,
              topics: [...chapter.topics],
            })),
          })),
        }));

        async function ensureClass(path: CurriculumPath) {
          const match = matchClass(workingClasses, path.className, path.section);
          if (match.ambiguous) {
            throw new Error("An ambiguous class was found during import.");
          }
          if (match.classNode) return match.classNode;

          const record = await tx.schoolClass.create({
            data: {
              name: path.className,
              section: path.section || null,
            },
            select: { id: true, name: true, section: true },
          });
          const node: ClassNode = { ...record, subjects: [] };
          workingClasses.push(node);
          counts.classes = (counts.classes ?? 0) + 1;
          return node;
        }

        async function ensureSubject(classNode: ClassNode, name: string) {
          const existing = findSubject(classNode, name);
          if (existing) return existing;

          const record = await tx.subject.create({
            data: { classId: classNode.id, name },
            select: { id: true, name: true },
          });
          const node: SubjectNode = { ...record, chapters: [] };
          classNode.subjects.push(node);
          counts.subjects = (counts.subjects ?? 0) + 1;
          return node;
        }

        async function ensureChapter(subject: SubjectNode, name: string) {
          const existing = findChapter(subject, name);
          if (existing) return existing;

          const record = await tx.chapter.create({
            data: { subjectId: subject.id, name },
            select: { id: true, name: true },
          });
          const node: ChapterNode = { ...record, topics: [] };
          subject.chapters.push(node);
          counts.chapters = (counts.chapters ?? 0) + 1;
          return node;
        }

        async function ensureTopic(chapter: ChapterNode, name: string) {
          const existing = findTopic(chapter, name);
          if (existing) return existing;

          const record = await tx.topic.create({
            data: { chapterId: chapter.id, name },
            select: { id: true, name: true },
          });
          chapter.topics.push(record);
          counts.topics = (counts.topics ?? 0) + 1;
          return record;
        }

        for (const path of paths) {
          const classNode = await ensureClass(path);
          const subject = await ensureSubject(classNode, path.subjectName);
          const chapter = await ensureChapter(subject, path.chapterName);
          await ensureTopic(chapter, path.topicName);
        }

        return counts;
      },
      { timeout: 30_000, maxWait: 5_000 },
    );

    revalidatePath("/admin");
    revalidatePath("/admin/classes");
    revalidatePath("/admin/questions");
    revalidatePath("/admin/tests");
    revalidatePath("/admin/tests/new");

    return {
      status: "imported",
      message: createdMessage(created),
      summary: {
        ...summary.summary!,
        created,
      },
    };
  } catch (error) {
    console.error(error);
    return {
      error:
        "The curriculum import could not be completed. Nothing was saved. Please try again.",
    };
  }
}

function readQuestionDrafts(sheet: ParsedSheet, classes: ClassNode[]) {
  const drafts: QuestionDraft[] = [];
  const issues: ImportIssue[] = [];
  const previewByRow = new Map<number, ImportPreviewRow>();

  for (const row of sheet.rows) {
    const className = cleanCell(row.values.class ?? "");
    const section = cleanCell(row.values.section ?? "");
    const subjectName = cleanCell(row.values.subject ?? "");
    const chapterName = cleanCell(row.values.chapter ?? "");
    const topicName = cleanCell(row.values.topic ?? "");
    const prompt = (row.values.question ?? "").trim();
    const promptUrdu = (row.values.question_urdu ?? "").trim();
    const rawType = row.values.type ?? "";
    const type = parseQuestionTypeCell(rawType);
    const marks = parseMarksCell(row.values.marks ?? "");
    const difficulty = parseDifficultyCell(row.values.difficulty ?? "");
    const priority = parsePriorityCell(row.values.priority ?? "");
    const syllabus = parseSyllabusCell(row.values.syllabus ?? "");
    const difficultyLocked = parseLockCell(row.values.lock_difficulty ?? "");
    const messages: string[] = [];

    if (!className) messages.push("Class is required.");
    if (!subjectName) messages.push("Subject is required.");
    if (!chapterName) messages.push("Chapter is required.");
    if (!topicName) messages.push("Topic is required.");
    if (!prompt && !promptUrdu) {
      messages.push("Question text is required in English or Urdu.");
    } else {
      if (prompt && prompt.length < 5) {
        messages.push("English question text must be at least 5 characters.");
      }
      if (promptUrdu && promptUrdu.length < 5) {
        messages.push("Urdu question text must be at least 5 characters.");
      }
    }
    if (!type) {
      messages.push("Type must be mcq, short, or long answer.");
    }
    if (marks == null) {
      messages.push("Marks must be a number greater than 0 and at most 100.");
    }
    if (difficulty == null) {
      messages.push("Difficulty must be easy, moderate, or difficult.");
    }
    if (priority == null) {
      messages.push("Classification must be board, important, or normal.");
    }
    if (syllabus == null) {
      messages.push("Full or ALP must be Full or ALP.");
    }
    if (difficultyLocked == null) {
      messages.push("Lock difficulty must be yes or no.");
    }

    let topicId: string | null = null;
    let topicLabelText = "";

    if (className && subjectName && chapterName && topicName) {
      const classMatch = matchClass(classes, className, section);
      if (classMatch.ambiguous) {
        messages.push(
          `"${className}" exists with more than one section. Add a section value.`,
        );
      } else if (!classMatch.classNode) {
        messages.push(
          `Class "${classLabel(className, section)}" was not found. Import the curriculum sheet first.`,
        );
      } else {
        const classNode = classMatch.classNode;
        const classText = classLabel(classNode.name, classNode.section);
        const subject = findSubject(classNode, subjectName);
        if (!subject) {
          messages.push(`Subject "${subjectName}" was not found in ${classText}.`);
        } else {
          const chapter = findChapter(subject, chapterName);
          if (!chapter) {
            messages.push(
              `Chapter "${chapterName}" was not found in ${classText} · ${subject.name}.`,
            );
          } else {
            const topic = findTopic(chapter, topicName);
            if (!topic) {
              messages.push(
                `Topic "${topicName}" was not found in ${classText} · ${subject.name} · ${chapter.name}. Import the curriculum sheet first.`,
              );
            } else {
              topicId = topic.id;
              topicLabelText = `${classText} · ${subject.name} · ${chapter.name} · ${topic.name}`;
            }
          }
        }
      }
    }

    let options: string[] | null = null;
    let optionsUrdu: string[] | null = null;
    let correctOption: string | null = null;
    let modelAnswer: string | null = null;
    let modelAnswerUrdu: string | null = null;
    let explanation: string | null = null;
    let explanationUrdu: string | null = null;

    if (type === "mcq") {
      const rawOptions = OPTION_KEYS.map((key) => (row.values[key] ?? "").trim());
      const rawOptionsUrdu = OPTION_KEYS.map((key) =>
        (row.values[`${key}_urdu`] ?? "").trim(),
      );
      const lastFilled = (values: string[]) => {
        let index = values.length - 1;
        while (index >= 0 && !values[index]) index -= 1;
        return index;
      };
      const optionCount =
        Math.max(lastFilled(rawOptions), lastFilled(rawOptionsUrdu)) + 1;

      if (optionCount < 2) {
        messages.push("MCQ questions need at least two options.");
      } else {
        const englishOptions = rawOptions.slice(0, optionCount);
        const urduOptions = rawOptionsUrdu.slice(0, optionCount);
        const gapIndex = englishOptions.findIndex(
          (option, index) => !option && !urduOptions[index],
        );

        if (gapIndex !== -1) {
          messages.push(
            `Option ${String.fromCharCode(65 + gapIndex)} is blank but a later option is filled. Fill options from A without gaps in either language.`,
          );
        } else {
          const correct = (row.values.correct_option ?? "").trim();
          if (!correct) {
            messages.push("Correct option is required for MCQ questions.");
          } else {
            const correctIndex = parseOptionIndex(
              correct,
              englishOptions.map(
                (option, index) => option || urduOptions[index],
              ),
            );
            if (correctIndex == null) {
              messages.push(
                "Correct option must be A-F, 1-6, or exactly match one of the options.",
              );
            } else {
              options = englishOptions;
              optionsUrdu = urduOptions.some(Boolean) ? urduOptions : null;
              correctOption = String(correctIndex);
            }
          }
        }
      }
    } else if (type) {
      modelAnswer = (row.values.model_answer ?? "").trim() || null;
      modelAnswerUrdu = (row.values.model_answer_urdu ?? "").trim() || null;
    }

    explanation = (row.values.explanation ?? "").trim() || null;
    explanationUrdu = (row.values.explanation_urdu ?? "").trim() || null;

    if (messages.length > 0) {
      issues.push({ row: row.rowNumber, message: messages.join(" ") });
      previewByRow.set(row.rowNumber, {
        row: row.rowNumber,
        label: prompt || promptUrdu ? (prompt || promptUrdu).slice(0, 90) : `Row ${row.rowNumber}`,
        detail: messages[0],
        status: "error",
      });
      continue;
    }

    if (
      !type ||
      !topicId ||
      marks == null ||
      !difficulty ||
      !priority ||
      !syllabus ||
      difficultyLocked == null
    ) {
      issues.push({
        row: row.rowNumber,
        message: "This row could not be read. Check the values and try again.",
      });
      previewByRow.set(row.rowNumber, {
        row: row.rowNumber,
        label: prompt || promptUrdu ? (prompt || promptUrdu).slice(0, 90) : `Row ${row.rowNumber}`,
        detail: "Check the values in this row",
        status: "error",
      });
      continue;
    }

    const draft: QuestionDraft = {
      row: row.rowNumber,
      topicId,
      topicLabel: topicLabelText,
      prompt,
      promptUrdu: promptUrdu || null,
      type,
      options,
      optionsUrdu,
      correctOption,
      modelAnswer,
      modelAnswerUrdu,
      explanation,
      explanationUrdu,
      marks,
      difficulty,
      priority,
      syllabus,
      difficultyLocked,
      duplicateKey: `${topicId}|${cleanCell(prompt || promptUrdu).toLowerCase()}`,
    };
    drafts.push(draft);
    previewByRow.set(row.rowNumber, {
      row: row.rowNumber,
      label: (prompt || promptUrdu).slice(0, 90),
      detail: `${topicLabelText} · ${TYPE_LABELS[type]} · ${marks} mark${marks === 1 ? "" : "s"}`,
      status: "ready",
    });
  }

  return { drafts, issues, previewByRow };
}

export async function importQuestionSheet(
  _previous: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const admin = await requireAdmin();

  let sheet: ParsedSheet;
  try {
    sheet = readRequestSheet(formData, QUESTION_REQUIRED);
  } catch (error) {
    return errorState(error);
  }

  if (
    !sheet.headers.includes("question") &&
    !sheet.headers.includes("question_urdu")
  ) {
    return { error: "Add a question or question_urdu column." };
  }

  const classes: ClassNode[] = await db.schoolClass.findMany({
    orderBy: [{ name: "asc" }, { section: "asc" }],
    include: {
      subjects: {
        include: {
          chapters: {
            include: { topics: true },
          },
        },
      },
    },
  });

  const { drafts, issues, previewByRow } = readQuestionDrafts(sheet, classes);
  const topicIds = [...new Set(drafts.map((draft) => draft.topicId))];
  const existingQuestions =
    topicIds.length > 0
      ? await db.question.findMany({
          where: { topicId: { in: topicIds } },
          select: { topicId: true, prompt: true, promptUrdu: true },
        })
      : [];
  const existingKeys = new Set(
    existingQuestions.map(
      (question) =>
        `${question.topicId}|${cleanCell(question.prompt || question.promptUrdu || "").toLowerCase()}`,
    ),
  );

  const ready: QuestionDraft[] = [];
  const seen = new Set<string>();
  let existing = 0;
  let duplicates = 0;

  for (const draft of drafts) {
    let problem: string | null = null;

    if (existingKeys.has(draft.duplicateKey)) {
      existing += 1;
      problem = "A question with this text already exists in this topic.";
    } else if (seen.has(draft.duplicateKey)) {
      duplicates += 1;
      problem = "This question appears more than once in the sheet.";
    } else {
      seen.add(draft.duplicateKey);
      ready.push(draft);
    }

    if (problem) {
      issues.push({ row: draft.row, message: problem });
      const preview = previewByRow.get(draft.row);
      if (preview) {
        previewByRow.set(draft.row, {
          ...preview,
          detail: problem,
          status: "error",
        });
      }
    }
  }

  const preview = [...previewByRow.values()].sort((a, b) => a.row - b.row);
  const summary = previewState({
    rows: sheet.rows.length,
    ready: ready.length,
    existing,
    duplicates,
    issues,
    preview,
  });

  if (issues.length > 0 || requestIntent(formData) !== "import") {
    return summary;
  }

  try {
    const result = await db.question.createMany({
      data: ready.map((draft) => ({
        topicId: draft.topicId,
        type: draft.type,
        prompt: draft.prompt,
        promptUrdu: draft.promptUrdu,
        options: draft.options ? JSON.stringify(draft.options) : null,
        optionsUrdu: draft.optionsUrdu ? JSON.stringify(draft.optionsUrdu) : null,
        correctOption: draft.correctOption,
        modelAnswer: draft.modelAnswer,
        modelAnswerUrdu: draft.modelAnswerUrdu,
        explanation: draft.explanation,
        explanationUrdu: draft.explanationUrdu,
        marks: draft.marks,
        difficulty: draft.difficulty,
        priority: draft.priority,
        syllabus: draft.syllabus,
        difficultyLocked: draft.difficultyLocked,
        difficultySource: "admin",
        createdById: admin.id,
      })),
    });

    revalidatePath("/admin");
    revalidatePath("/admin/classes");
    revalidatePath("/admin/questions");
    revalidatePath("/admin/tests");
    revalidatePath("/admin/tests/new");

    const created: ImportEntityCounts = { questions: result.count };
    return {
      status: "imported",
      message: createdMessage(created),
      summary: {
        ...summary.summary!,
        created,
      },
    };
  } catch (error) {
    console.error(error);
    return {
      error:
        "The question import could not be completed. Nothing was saved. Please try again.",
    };
  }
}
