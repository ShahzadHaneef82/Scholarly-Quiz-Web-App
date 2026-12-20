import Link from "next/link";
import { Printer } from "lucide-react";
import { db } from "@/lib/db";
import { requireTeacher } from "@/lib/auth";
import { BilingualText } from "@/components/bilingual-text";
import { PrintControls } from "@/components/print-controls";
import { formatMarks } from "@/lib/format";
import { PageHeader } from "@/components/ui";

function shuffleArray<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

type Search = {
  subjectId?: string;
  chapterId?: string;
  topicId?: string;
  mcqCount?: string;
  print?: string;
};

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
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

  const mcqCount = Math.max(
    1,
    Math.min(100, Number(params.mcqCount) || 5),
  );

  let selectedQuestions: Array<{
    id: string;
    prompt: string;
    promptUrdu: string | null;
    options: string[];
    optionsUrdu: string[] | null;
    marks: number;
    topic: { name: string; chapter: { name: string; subject: { name: string } } };
  }> = [];

  let scopeLabel = "Selected topics";

  if (params.subjectId || params.chapterId || params.topicId) {
    const where: {
      topic: {
        chapter: {
          subjectId: { in: string[] };
          id?: string;
        };
        id?: string;
      };
      type: string;
    } = {
      topic: {
        chapter: {
          subjectId: { in: [...mySubjectIds] },
        },
      },
      type: "mcq",
    };

    if (params.subjectId) {
      where.topic.chapter.subjectId = { in: [params.subjectId] };
    }
    if (params.chapterId) {
      where.topic.chapter.id = params.chapterId;
    }
    if (params.topicId) {
      where.topic.id = params.topicId;
    }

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

    // Shuffle and take mcqCount
    const shuffled = shuffleArray(allQuestions);
    selectedQuestions = shuffled.slice(0, mcqCount).map((q) => {
      const options = q.options ? JSON.parse(q.options) : [];
      const optionsUrdu = q.optionsUrdu ? JSON.parse(q.optionsUrdu) : null;
      return {
        id: q.id,
        prompt: q.prompt,
        promptUrdu: q.promptUrdu,
        options,
        optionsUrdu,
        marks: q.marks,
        topic: {
          name: q.topic.name,
          chapter: { name: q.topic.chapter.name, subject: { name: q.topic.chapter.subject.name } },
        },
      };
    });

    const parts: string[] = [];
    if (params.topicId) {
      const topic = selectedQuestions[0]?.topic;
      parts.push(topic?.name ?? "Topic");
    } else if (params.chapterId) {
      const chapter = selectedQuestions[0]?.topic;
      parts.push(chapter?.chapter.name ?? "Chapter");
    } else if (params.subjectId) {
      const subject = selectedQuestions[0]?.topic;
      parts.push(subject?.chapter.subject.name ?? "Subject");
    } else {
      parts.push(`${subjects.length} subject${subjects.length === 1 ? "" : "s"}`);
    }
    scopeLabel = parts.join(" · ");
  }

  const totalMarks = selectedQuestions.reduce(
    (sum, q) => sum + q.marks,
    0,
  );

  return (
    <>
      {!params.subjectId && !params.chapterId && !params.topicId ? (
        <>
          <PageHeader
            eyebrow="Printable test"
            title="Create test paper"
            description="Select chapters or topics and the number of MCQs. The paper is generated on the fly and not saved to the database."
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
              <div>
                <label className="block text-xs font-semibold text-slate-500 uppercase mb-2">
                  Number of MCQs
                </label>
                <input
                  name="mcqCount"
                  type="number"
                  min="1"
                  max="100"
                  defaultValue={params.mcqCount ?? "5"}
                  className="input w-full"
                />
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
                Only questions from your assigned subjects are available.
              </li>
              <li>
                Only MCQ (quiz) questions are included — no written answers.
              </li>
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
      ) : (
        <>
          <PageHeader
            eyebrow="Printable test"
            title={scopeLabel}
            description={`${countLabel(selectedQuestions.length, "MCQ", "MCQs")} · ${formatMarks(totalMarks)} marks total`}
            action={
              <div className="flex items-center gap-2">
                <Link
                  href="/teacher/print"
                  className="btn-secondary"
                >
                  Create another
                </Link>
                <PrintControls autoPrint={params.print === "1"} />
              </div>
            }
          />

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
                      {selectedQuestions.length} MCQs · {formatMarks(totalMarks)} marks
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs leading-6 text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-900">Type:</span>{" "}
                      Multiple choice (MCQ)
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
                <span>{countLabel(selectedQuestions.length, "MCQ", "MCQs")}</span>
                <span>{formatMarks(totalMarks)} marks in total</span>
              </div>

              {selectedQuestions.length === 0 ? (
                <p className="mt-8 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                  No MCQ questions found for the selected scope.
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
                              <p className="min-w-0 text-sm font-medium leading-6 text-slate-900">
                                <BilingualText
                                  text={question.prompt}
                                  urdu={question.promptUrdu}
                                />
                              </p>
                              <span className="shrink-0 whitespace-nowrap text-right text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                MCQ · {formatMarks(question.marks)} mark
                                {question.marks === 1 ? "" : "s"}
                              </span>
                            </div>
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
                                  <span className="min-w-0">
                                    <BilingualText
                                      text={option}
                                      urdu={optionsUrdu?.[optionIndex]}
                                    />
                                  </span>
                                </li>
                                );
                              })}
                            </ol>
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
