import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { BilingualText } from "@/components/bilingual-text";
import { PrintControls } from "@/components/print-controls";
import { TYPE_SHORT_LABELS, formatMarks, parseOptions } from "@/lib/format";
import { summarizeScope } from "@/lib/scope";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const test = await db.test.findUnique({
    where: { id },
    select: { title: true },
  });
  return { title: test ? `${test.title} — Question paper` : "Print test" };
}

function countLabel(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export default async function PrintTestPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ print?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const query = await searchParams;

  const test = await db.test.findUnique({
    where: { id },
    include: {
      class: true,
      scopeTopics: {
        include: {
          topic: {
            include: {
              chapter: { include: { subject: true } },
            },
          },
        },
      },
      questions: {
        orderBy: { position: "asc" },
        include: {
          question: {
            include: {
              topic: {
                include: {
                  chapter: { include: { subject: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!test) notFound();

  const counts = { mcq: 0, short: 0, long: 0 };
  for (const item of test.questions) {
    if (item.question.type === "mcq") counts.mcq += 1;
    else if (item.question.type === "short") counts.short += 1;
    else counts.long += 1;
  }

  const classLabel = `${test.class.name}${
    test.class.section ? ` — ${test.class.section}` : ""
  }`;
  const scope = summarizeScope(test.scopeTopics).label;

  return (
    <div className="mx-auto max-w-[210mm]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/tests/${test.id}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-indigo-600"
        >
          <ArrowLeft className="h-4 w-4" /> Back to test
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p className="text-xs text-slate-500">
            Choose <span className="font-semibold">Save as PDF</span> in the print dialog.
          </p>
          <PrintControls autoPrint={query.print === "1"} />
        </div>
      </div>

      <article className="print-paper rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <header className="border-b-2 border-slate-900 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-slate-500">
                Scholarly · Question paper
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight text-slate-900">
                {test.title}
              </h1>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {classLabel} · {scope}
              </p>
            </div>
            <div className="shrink-0 text-right text-xs leading-6 text-slate-600">
              <p>
                <span className="font-semibold text-slate-900">Time allowed:</span>{" "}
                {test.durationMinutes} min
              </p>
              <p>
                <span className="font-semibold text-slate-900">Total marks:</span>{" "}
                {formatMarks(test.totalMarks)}
              </p>
            </div>
          </div>
        </header>

        <div className="mt-4 grid gap-3 text-sm text-slate-700 sm:grid-cols-3">
          <p className="border-b border-slate-400 pb-1">Name: ______________________</p>
          <p className="border-b border-slate-400 pb-1">Roll No: ___________________</p>
          <p className="border-b border-slate-400 pb-1">Date: ______________________</p>
        </div>

        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
          <span>{countLabel(counts.mcq, "MCQ", "MCQs")}</span>
          <span>{countLabel(counts.short, "short answer", "short answers")}</span>
          <span>{countLabel(counts.long, "long answer", "long answers")}</span>
          <span>{countLabel(test.questions.length, "question", "questions")} in total</span>
        </div>

        <section className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700 print:bg-white">
          <p className="font-semibold text-slate-900">Instructions</p>
          {test.instructions || test.instructionsUrdu ? (
            <div className="mt-1">
              <BilingualText
                text={test.instructions}
                urdu={test.instructionsUrdu}
              />
            </div>
          ) : (
            <div className="mt-1">
              <p>Answer all questions. Write your name and roll number clearly.</p>
              <p className="urdu urdu-block mt-1" dir="rtl" lang="ur">
                تمام سوالات کے جوابات دیں۔ اپنا نام اور رول نمبر واضح لکھیں۔
              </p>
            </div>
          )}
        </section>

        {test.questions.length === 0 ? (
          <p className="mt-8 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
            This test has no questions yet.
          </p>
        ) : (
          <ol className="mt-6 space-y-6">
            {test.questions.map((item, index) => {
              const question = item.question;
              const marks = item.marks ?? question.marks;
              const options = parseOptions(question.options);
              const optionsUrdu = parseOptions(question.optionsUrdu);
              const typeLabel =
                TYPE_SHORT_LABELS[question.type] ?? question.type;

              return (
                <li key={item.id} className="break-inside-avoid">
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
                          {typeLabel} · {formatMarks(marks)}{" "}
                          {marks === 1 ? "mark" : "marks"}
                        </span>
                      </div>

                      {question.type === "mcq" && options.length > 0 ? (
                        <ol className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
                          {options.map((option, optionIndex) => (
                            <li
                              key={optionIndex}
                              className="flex items-start gap-2 text-sm leading-6 text-slate-800"
                            >
                              <span className="w-4 shrink-0 font-semibold">
                                {String.fromCharCode(65 + optionIndex)}.
                              </span>
                              <span className="min-w-0">
                                <BilingualText
                                  text={option}
                                  urdu={optionsUrdu[optionIndex]}
                                />
                              </span>
                            </li>
                          ))}
                        </ol>
                      ) : (
                        <div className="mt-3 space-y-6" aria-hidden="true">
                          {Array.from(
                            { length: question.type === "long" ? 8 : 3 },
                            (_, line) => (
                              <div
                                key={line}
                                className="border-b border-slate-300"
                              />
                            ),
                          )}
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
  );
}
