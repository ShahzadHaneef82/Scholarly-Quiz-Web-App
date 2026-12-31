import Link from "next/link";
import { AlertTriangle, GraduationCap } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import { bilingualHtml } from "@/lib/bilingual-html";
import { parseOptions } from "@/lib/format";
import { BackLink, PageHeader } from "@/components/ui";
import { TestBuilder, type BuilderQuestion, type BuilderStudent } from "@/components/test-builder";

export const metadata = { title: "Create test" };

export default async function NewTestPage() {
  await requireAdmin();

  const [hierarchy, questions, students] = await Promise.all([
    getHierarchyTree(),
    db.question.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        topic: {
          include: {
            chapter: {
              include: { subject: { include: { class: true } } },
            },
          },
        },
      },
    }),
    db.user.findMany({
      where: { role: "student", active: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, email: true, classId: true },
    }),
  ]);

  const builderQuestions: BuilderQuestion[] = questions.map((question) => ({
    id: question.id,
    prompt: question.prompt,
    promptUrdu: question.promptUrdu ?? "",
    promptHtml: bilingualHtml(question.prompt, question.promptUrdu, {
      clamp: true,
    }),
    options: parseOptions(question.options),
    optionsUrdu: parseOptions(question.optionsUrdu),
    type: question.type,
    difficulty: question.difficulty,
    priority: question.priority,
    syllabus: question.syllabus,
    marks: question.marks,
    classId: question.topic.chapter.subject.classId,
    className: question.topic.chapter.subject.class.name,
    subjectId: question.topic.chapter.subjectId,
    subjectName: question.topic.chapter.subject.name,
    chapterId: question.topic.chapterId,
    chapterName: question.topic.chapter.name,
    topicId: question.topicId,
    topicName: question.topic.name,
  }));

  const builderStudents: BuilderStudent[] = students;

  return (
    <>
      <BackLink href="/admin/tests">Back to tests</BackLink>
      <PageHeader
        eyebrow="Test builder"
        title="Create a test"
        description="Set the scope and exam rules, then build the question set automatically or by hand."
      />

      {hierarchy.length === 0 ? (
        <div className="card">
          <div className="flex flex-col items-center px-6 py-12 text-center">
            <span className="rounded-2xl bg-amber-50 p-3 text-amber-600">
              <AlertTriangle className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              Build your curriculum first
            </h2>
            <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
              Tests need a class, subject, chapter, and topic structure before you can
              choose questions.
            </p>
            <Link href="/admin/classes" className="btn-primary mt-5">
              <GraduationCap className="h-4 w-4" /> Go to curriculum
            </Link>
          </div>
        </div>
      ) : (
        <TestBuilder
          hierarchy={hierarchy}
          questions={builderQuestions}
          students={builderStudents}
        />
      )}
    </>
  );
}
