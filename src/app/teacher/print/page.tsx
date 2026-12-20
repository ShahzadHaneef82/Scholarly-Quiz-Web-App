import Link from "next/link";
import { Printer } from "lucide-react";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { PrintControls } from "@/components/print-controls";
import { formatMarks } from "@/lib/format";
import { PageHeader } from "@/components/ui";

type Language = "english" | "urdu" | "bilingual";

const LANGUAGE_LABELS: Record<Language, string> = {
  english: "English only",
  urdu: "Urdu only",
  bilingual: "Bilingual (English + Urdu)",
};

function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function parseJsonArray(value: string | null | undefined): string[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}

type Search = {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  mcqCount?: string;
  shortCount?: string;
  longCount?: string;
  language?: string;
  print?: string;
};

function toCount(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.min(100, Math.trunc(parsed)));
}

type PaperQuestion = {
  id: string;
  type: string;
  prompt: string;
  promptUrdu: string | null;
  options: string[];
  optionsUrdu: string[] | null;
  marks: number;
  topic: { name: string; chapter: { name: string; subject: { name: string } } };
};

function localizedText(
  text: string,
  urdu: string | null | undefined,
  language: Language,
) {
  if (language === "english") {
    return <span>{text}</span>;
  }
  if (language === "urdu") {
    const urduText = urdu?.trim();
    if (urduText) {
      return (
        <span dir="rtl" lang="ur" className="urdu urdu-block block">
          {urduText}
        </span>
      );
    }
    return <span>{text}</span>;
  }
  return <BilingualText text={text} urdu={urdu} />;
}

function typeLabel(type: string) {
  if (type === "mcq") return "MCQ";
  if (type === "short") return "Short";
  if (type === "long") return "Long";
  return type;
}

export default async function TeacherPrintPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireTeacher();
  const params = await searchParams;

  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (!user || user.role !== "teacher") {
    return null;
  }

  const mySubjectLinks = await db.teacherSubject.findMany({
    where: { teacherId: user.id },
    select: { subjectId: true },
  });
  const mySubjectIds = new Set(mySubjectLinks.map((ts) => ts.subjectId));

  const subjects = await db.subject.findMany({
    where: { id: { in: [...mySubjectIds] } },
    include: {
      class: true,
      chapters: { include: { topics: true } },
    },
    orderBy: [{ class: { name: "asc" } }, { name: "asc" }],
  });

  const mcqCount = toCount(params.mcqCount, 5);
  const shortCount = toCount(params.shortCount, 0);
  const longCount = toCount(params.longCount, 0);
  const requestedTotal = mcqCount + shortCount + longCount;
  const language: Language =
    params.language === "english" || params.language === "urdu"
      ? params.language
      : "bilingual";

  const hasScope = Boolean(
    params.subjectId || params.chapterId || params.topicId,
  );
  const hasCountParams =
    params.mcqCount !== undefined ||
    params.shortCount !== undefined ||
    params.longCount !== undefined ||
    params.language !== undefined;
  const showForm = !hasScope && !hasCountParams;

  let selectedQuestions: PaperQuestion[] = [];
  let scopeLabel = "All assigned subjects";

  if (!showForm) {
    const where = {
      topic: {
        chapter: {
          subjectId: params.subjectId
            ? { in: [params.subjectId] }
            : { in: [...mySubjectIds] },
          ...(params.chapterId ? { id: params.chapterId } : {}),
        },
        ...(params.topicId ? { id: params.topicId } : {}),
      },
    };

    const allQuestions = await db.question.findMany({
      where,
      include: {
        topic: {
          include: {
            chapter: { include: { subject: true } },
          },
        },
      },
    });

    const pool = {
      mcq: allQuestions.filter((question) => question.type === "mcq"),
      short: allQuestions.filter((question) => question.type === "short"),
      long: allQuestions.filter((question) => question.type === "long"),
    };

    const pick = (items: typeof allQuestions, count: number) =>
      shuffleArray(items).slice(0, count);

    selectedQuestions = [
      ...pick(pool.mcq, mcqCount),
      ...pick(pool.short, shortCount),
      ...pick(pool.long, longCount),
    ].map((question) => ({
      id: question.id,
      type: question.type,
      prompt: question.prompt,
      promptUrdu: question.promptUrdu,
      options:
        question.type === "mcq" ? parseJsonArray(question.options) : [],
      optionsUrdu:
        question.type === "mcq"
          ? parseJsonArray(question.optionsUrdu)
          : null,
      marks: question.marks,
      topic: {
        name: question.topic.name,
        chapter: {
          name: question.topic.chapter.name,
          subject: { name: question.topic.chapter.subject.name },
        },
      },
    }));

    const foundSubject = params.subjectId
      ? subjects.find((subject) => subject.id === params.subjectId)
      : undefined;
    const foundChapter = params.chapterId
      ? subjects.flatMap((subject) => subject.chapters).find(
          (chapter) => chapter.id === params.chapterId,
        )
      : undefined;
    const foundTopic = params.topicId
      ? subjects.flatMap((subject) =>
          subject.chapters.flatMap((chapter) => chapter.topics),
        ).find((topic) => topic.id === params.topicId)
      : undefined;

    scopeLabel =
      foundTopic?.name ??
      foundChapter?.name ??
      foundSubject?.name ??
      (hasScope ? "Selected topics" : "All assigned subjects");
  }

  const totalMarks = selectedQuestions.reduce(
    (sum, question) => sum + question.marks,
    0,
  );

  const selectedMcq = selectedQuestions.filter(
    (question) => question.type === "mcq",
  ).length;
  const selectedShort = selectedQuestions.filter(
    (question) => question.type === "short",
  ).length;
  const selectedLong = selectedQuestions.filter(
    (question) => question.type === "long",
  ).length;

  const summaryParts = [
    selectedMcq > 0 && `${selectedMcq} MCQs`,
    selectedShort > 0 && `${selectedShort} short`,
    selectedLong > 0 && `${selectedLong} long`,
  ].filter((part): part is string => Boolean(part));

  const summary = [
    ...summaryParts,
    `${formatMarks(totalMarks)} marks total`,
  ].join(" · ");

  return (
    <>
      {showForm ? (
        <>
          <PageHeader
            eyebrow="Printable test"
            title="Create test paper"
            description="Select chapters or topics and the number of MCQs, short, and long questions. The paper is generated on the fly and not saved to the database."
            action={
              <Link href="/teacher/review" className="btn-secondary">
                Back to review
              </Link>
            }
          />

          <div className="card p-5 max-w-2xl">
            <form method="get" className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                  Subject
                </label>
                <select
                  name="subjectId"
                  className="select w-full"
                  defaultValue={params.subjectId ?? ""}
                >
                  <option value="">All assigned subjects</option>
                  {subjects.map((subject) => {
                    const classLabel = subject.class.section
                      ? `${subject.class.name} — ${subject.class.section}`
                      : subject.class.name;
                    return (
                      <option key={subject.id} value={subject.id}>
                        {subject.name} — {classLabel}
                      </option>
                    );
                  })}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                  Chapter (optional)
                </label>
                <select
                  name="chapterId"
                  className="select w-full"
                  defaultValue={params.chapterId ?? ""}
                >
                  <option value="">All chapters</option>
                  {subjects.flatMap((subject) =>
                    subject.chapters.map((chapter) => (
                      <option key={chapter.id} value={chapter.id}>
                        {chapter.name}
                      </option>
                    )),
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                  Topic (optional)
                </label>
                <select
                  name="topicId"
                  className="select w-full"
                  defaultValue={params.topicId ?? ""}
                >
                  <option value="">All topics</option>
                  {subjects.flatMap((subject) =>
                    subject.chapters.flatMap((chapter) =>
                      chapter.topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.name}
                        </option>
                      )),
                    ),
                  )}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                    MCQs
                  </label>
                  <input
                    name="mcqCount"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={params.mcqCount ?? "5"}
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                    Short questions
                  </label>
                  <input
                    name="shortCount"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={params.shortCount ?? "0"}
                    className="input w-full"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                    Long questions
                  </label>
                  <input
                    name="longCount"
                    type="number"
                    min="0"
                    max="100"
                    defaultValue={params.longCount ?? "0"}
                    className="input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                  Language
                </label>
                <select
                  name="language"
                  className="select w-full"
                  defaultValue={params.language ?? "bilingual"}
                >
                  <option value="bilingual">Bilingual (English + Urdu)</option>
                  <option value="english">English only</option>
                  <option value="urdu">Urdu only</option>
                </select>
              </div>

              <button type="submit" className="btn-primary w-full">
                <Printer className="h-4 w-4 mr-2" /> Generate test paper
              </button>
            </form>
          </div>

          <div className="mt-6 card p-5">
            <h3 className="mb-3 text-xs font-semibold text-slate-500 uppercase">
              How it works
            </h3>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>
                Choose how many MCQs, short questions, and long questions to
                include.
              </li>
              <li>
                Pick English only, Urdu only, or bilingual (English + Urdu).
              </li>
              <li>Only questions from your assigned subjects are available.</li>
              <li>
                No answer key is printed; this is a question paper only.
              </li>
              <li>
                The test is not saved to the database — it is for printing only.
              </li>
              <li>
                Choose &ldquo;Save as PDF&rdquo; in the print dialog to create a PDF file.
              </li>
            </ul>
          </div>
        </>
      ) : requestedTotal === 0 ? (
        <div className="card p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            No questions selected
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            Choose at least one MCQ, short question, or long question.
          </p>
          <Link href="/teacher/print" className="btn-primary mt-5 inline-flex">
            Create a test paper
          </Link>
        </div>
      ) : (
        <>
          <PageHeader
            eyebrow="Printable test"
            title={scopeLabel}
            description={summary}
            action={
              <div className="flex items-center gap-2">
                <Link href="/teacher/print" className="btn-secondary">
                  Create another
                </Link>
                <PrintControls autoPrint={params.print === "1"} />
              </div>
            }
          />

          {selectedQuestions.length < requestedTotal ? (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Only {selectedQuestions.length} of {requestedTotal} requested
              questions are available in this scope.
            </div>
          ) : null}

          <div className="mx-auto max-w-[210mm]">
            <article className="print-paper rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
              <header className="border-b-2 border-slate-900 pb-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
                      Scholarly · Question paper
                    </p>
                    <h1 className="mt-1 text-2xl font-bold leading-tight text-slate-900">
                      {scopeLabel}
                    </h1>
                    <p className="mt-1 text-sm leading-6 text-slate-600">
                      {selectedQuestions.length} questions ·{" "}
                      {formatMarks(totalMarks)} marks
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs leading-6 text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-900">Language:</span>{" "}
                      {LANGUAGE_LABELS[language]}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-900">Answers:</span>{" "}
                      Not shown (question paper only)
                    </p>
                  </div>
                </div>
              </header>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <p className="border-b border-slate-400 pb-1">Name: ______________________</p>
                <p className="border-b border-slate-400 pb-1">Roll No: ___________________</p>
                <p className="border-b border-slate-400 pb-1">Date: ______________________</p>
              </div>

              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
                <span>{selectedMcq} MCQs</span>
                {selectedShort > 0 && <span>{selectedShort} short</span>}
                {selectedLong > 0 && <span>{selectedLong} long</span>}
                <span>{formatMarks(totalMarks)} marks in total</span>
              </div>

              {selectedQuestions.length === 0 ? (
                <p className="mt-8 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                  No questions found for the selected scope.
                </p>
              ) : (
                <ol className="mt-6 space-y-6">
                  {selectedQuestions.map((question, index) => {
                    const optionsUrdu = question.optionsUrdu;
                    return (
                      <li key={question.id} className="break-inside-avoid">
                        <div className="flex items-start gap-3">
                          <span className="w-7 shrink-0 text-sm font-bold leading-6 text-slate-900">
                            {index + 1}.
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0 text-sm font-medium leading-6 text-slate-900">
                                {localizedText(
                                  question.prompt,
                                  question.promptUrdu,
                                  language,
                                )}
                              </div>
                              <span className="shrink-0 whitespace-nowrap text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                {typeLabel(question.type)} ·{" "}
                                {formatMarks(question.marks)} mark
                                {question.marks === 1 ? "" : "s"}
                              </span>
                            </div>

                            {question.type === "mcq" ? (
                              <ol className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                                {question.options.map((option, optionIndex) => {
                                  const hasUrduOption = Boolean(
                                    optionsUrdu?.[optionIndex]?.trim(),
                                  );
                                  return (
                                    <li
                                      key={optionIndex}
                                      className={`flex items-start gap-2 text-sm leading-6 text-slate-800 ${
                                        hasUrduOption
                                          ? "flex-col items-end text-right"
                                          : ""
                                      }`}
                                    >
                                      <span className="w-4 shrink-0 font-semibold">
                                        {String.fromCharCode(65 + optionIndex)}.
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        {localizedText(
                                          option,
                                          optionsUrdu?.[optionIndex],
                                          language,
                                        )}
                                      </span>
                                    </li>
                                  );
                                })}
                              </ol>
                            ) : (
                              <div className="mt-3 space-y-3">
                                {Array.from({
                                  length: question.type === "long" ? 6 : 3,
                                }).map((_, lineIndex) => (
                                  <div
                                    key={lineIndex}
                                    className="h-6 border-b border-slate-300"
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}

              <p className="mt-8 border-t border-slate-200 pt-4 text-center text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
                End of test
              </p>
            </article>
          </div>
        </>
      )}
    </>
  );
}