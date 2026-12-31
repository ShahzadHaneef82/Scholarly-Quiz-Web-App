import Link from "next/link";
import { Presentation } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import { parseOptions } from "@/lib/format";
import { EmptyState, PageHeader } from "@/components/ui";
import { QuizSlides } from "@/components/quiz-slides";
import { QuizSlidesSetup } from "./quiz-slides-setup";

export const metadata = { title: "Quiz slides" };

type Search = {
  classId?: string;
  subjectId?: string;
  chapterId?: string;
};

export default async function QuizSlidesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const hierarchy = await getHierarchyTree();

  const selectedClass = hierarchy.find((item) => item.id === params.classId);
  const selectedSubject = selectedClass?.subjects.find(
    (item) => item.id === params.subjectId,
  );
  const selectedChapter = selectedSubject?.chapters.find(
    (item) => item.id === params.chapterId,
  );

  const questions = selectedChapter
    ? await db.question.findMany({
        where: {
          topic: {
            chapterId: selectedChapter.id,
          },
        },
        orderBy: [{ topic: { name: "asc" } }, { createdAt: "asc" }],
        include: {
          topic: { select: { name: true } },
        },
      })
    : [];

  const slides = questions.map((question) => ({
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    promptUrdu: question.promptUrdu,
    options: parseOptions(question.options),
    optionsUrdu: parseOptions(question.optionsUrdu),
    correctOption: question.correctOption,
    modelAnswer: question.modelAnswer,
    modelAnswerUrdu: question.modelAnswerUrdu,
    explanation: question.explanation,
    explanationUrdu: question.explanationUrdu,
    marks: question.marks,
    difficulty: question.difficulty,
    priority: question.priority,
    syllabus: question.syllabus,
    topicName: question.topic.name,
  }));

  const classLabel = selectedClass
    ? selectedClass.section
      ? `${selectedClass.name} — ${selectedClass.section}`
      : selectedClass.name
    : "";
  const chapterLabel =
    selectedClass && selectedSubject && selectedChapter
      ? `${classLabel} · ${selectedSubject.name} · ${selectedChapter.name}`
      : "";

  return (
    <>
      <PageHeader
        eyebrow="Quiz preparation"
        title="Quiz slides"
        description="Choose a class, subject, and chapter to present its questions as slides. Click a slide to reveal the correct answer."
      />

      <QuizSlidesSetup
        key={[
          selectedClass?.id ?? "",
          selectedSubject?.id ?? "",
          selectedChapter?.id ?? "",
        ].join("|")}
        hierarchy={hierarchy}
        initialClassId={selectedClass?.id ?? ""}
        initialSubjectId={selectedSubject?.id ?? ""}
        initialChapterId={selectedChapter?.id ?? ""}
      />

      {selectedChapter && selectedClass && selectedSubject ? (
        <section className="mt-6">
          {slides.length > 0 ? (
            <>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
                    Chapter slides
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    {selectedChapter.name}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {classLabel} · {selectedSubject.name} · {slides.length}{" "}
                    question{slides.length === 1 ? "" : "s"}
                  </p>
                </div>
                <Link
                  href={`/admin/questions?classId=${selectedClass.id}&subjectId=${selectedSubject.id}&chapterId=${selectedChapter.id}`}
                  className="btn-secondary btn-sm"
                >
                  View chapter questions
                </Link>
              </div>
              <QuizSlides
                key={selectedChapter.id}
                questions={slides}
                chapterLabel={chapterLabel}
              />
            </>
          ) : (
            <div className="card">
              <EmptyState
                icon={Presentation}
                title="No questions in this chapter"
                description="Add questions to this chapter first, then come back to present them as quiz slides."
                action={
                  <Link href="/admin/questions/new" className="btn-primary">
                    New question
                  </Link>
                }
              />
            </div>
          )}
        </section>
      ) : (
        <div className="card mt-6 p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Presentation className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Choose a chapter to begin
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm leading-6 text-slate-500">
            Slides include every question from the selected chapter across its
            topics. Select a class, subject, and chapter above, then click
            Show slides.
          </p>
        </div>
      )}
    </>
  );
}
