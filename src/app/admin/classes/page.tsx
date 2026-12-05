import Link from "next/link";
import { ArrowRight, FolderTree, GraduationCap, Plus, Upload } from "lucide-react";
import {
  createChapter,
  createClass,
  createSubject,
  createTopic,
  deleteChapter,
  deleteClass,
  deleteSubject,
  deleteTopic,
  renameChapter,
  renameClass,
  renameSubject,
  renameTopic,
} from "@/actions/curriculum";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { Alert, EmptyState, PageHeader } from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/submit-button";

export const metadata = { title: "Curriculum" };

type Search = {
  classId?: string | string[];
  subjectId?: string | string[];
  chapterId?: string | string[];
  success?: string | string[];
  error?: string | string[];
};

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CurriculumPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;

  const classes = await db.schoolClass.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: { select: { students: true, tests: true } },
      subjects: {
        orderBy: { name: "asc" },
        include: {
          _count: { select: { chapters: true } },
          chapters: {
            orderBy: { name: "asc" },
            include: {
              _count: { select: { topics: true } },
              topics: {
                orderBy: { name: "asc" },
                include: { _count: { select: { questions: true } } },
              },
            },
          },
        },
      },
    },
  });

  const testLinks = await db.testTopic.findMany({
    select: {
      testId: true,
      topic: {
        select: {
          id: true,
          chapterId: true,
          chapter: { select: { subjectId: true } },
        },
      },
    },
  });

  const subjectTestIds = new Map<string, Set<string>>();
  const chapterTestIds = new Map<string, Set<string>>();
  const topicTestIds = new Map<string, Set<string>>();

  const addTestId = (map: Map<string, Set<string>>, key: string, testId: string) => {
    const set = map.get(key) ?? new Set<string>();
    set.add(testId);
    map.set(key, set);
  };

  for (const link of testLinks) {
    addTestId(topicTestIds, link.topic.id, link.testId);
    addTestId(chapterTestIds, link.topic.chapterId, link.testId);
    addTestId(subjectTestIds, link.topic.chapter.subjectId, link.testId);
  }

  const classParam = one(params.classId);
  const subjectParam = one(params.subjectId);
  const chapterParam = one(params.chapterId);

  const selectedClass =
    classes.find((item) => item.id === classParam) ?? classes[0] ?? null;
  const selectedSubject =
    selectedClass?.subjects.find((item) => item.id === subjectParam) ??
    selectedClass?.subjects[0] ??
    null;
  const selectedChapter =
    selectedSubject?.chapters.find((item) => item.id === chapterParam) ??
    selectedSubject?.chapters[0] ??
    null;

  const query = new URLSearchParams();
  if (selectedClass) query.set("classId", selectedClass.id);
  if (selectedSubject) query.set("subjectId", selectedSubject.id);
  if (selectedChapter) query.set("chapterId", selectedChapter.id);
  const returnTo = `/admin/classes${query.size ? `?${query.toString()}` : ""}`;

  const success = one(params.success);
  const error = one(params.error);

  return (
    <>
      <PageHeader
        eyebrow="Curriculum"
        title="Class hierarchy"
        description="Organise your content as Class → Subject → Chapter → Topic. Questions and tests are scoped to this structure."
        action={
          <Link href="/admin/import" className="btn-secondary">
            <Upload className="h-4 w-4" /> Import from sheet
          </Link>
        }
      />

      {success ? <div className="mb-5"><Alert tone="green">{success}</Alert></div> : null}
      {error ? <div className="mb-5"><Alert tone="red">{error}</Alert></div> : null}

      <div className="grid gap-6 xl:grid-cols-[300px_1fr]">
        <div className="space-y-4">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="section-title">Classes</h2>
                <p className="text-xs text-slate-500">Choose a class to manage</p>
              </div>
              <GraduationCap className="h-5 w-5 text-slate-300" />
            </div>

            {classes.length === 0 ? (
              <EmptyState
                title="No classes yet"
                description="Create your first class below to start building the curriculum."
                icon={GraduationCap}
              />
            ) : (
              <div className="space-y-1 p-2">
                {classes.map((schoolClass) => {
                  const active = schoolClass.id === selectedClass?.id;
                  const link = new URLSearchParams({ classId: schoolClass.id });
                  return (
                    <Link
                      key={schoolClass.id}
                      href={`/admin/classes?${link.toString()}`}
                      className={`flex items-center gap-3 rounded-xl px-3 py-3 transition ${
                        active
                          ? "bg-indigo-50 ring-1 ring-indigo-100"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <GraduationCap className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-slate-900">
                          {schoolClass.name}
                          {schoolClass.section ? ` — ${schoolClass.section}` : ""}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {schoolClass.subjects.length} subjects ·{" "}
                          {schoolClass._count.students} students
                        </span>
                      </span>
                      <ArrowRight className="h-4 w-4 text-slate-300" />
                    </Link>
                  );
                })}
              </div>
            )}

            <details className="border-t border-slate-100">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-indigo-600 hover:bg-slate-50">
                <Plus className="h-4 w-4" /> Add class
              </summary>
              <form action={createClass} className="space-y-3 px-5 pb-5">
                <input type="hidden" name="returnTo" value={returnTo} />
                <div>
                  <label className="label" htmlFor="class-name">Class name</label>
                  <input
                    id="class-name"
                    name="name"
                    className="input"
                    placeholder="e.g. Class 10"
                    required
                  />
                </div>
                <div>
                  <label className="label" htmlFor="class-section">Section (optional)</label>
                  <input
                    id="class-section"
                    name="section"
                    className="input"
                    placeholder="e.g. A"
                  />
                </div>
                <SubmitButton small pendingText="Creating…">Create class</SubmitButton>
              </form>
            </details>
          </div>

          {selectedClass ? (
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Selected class
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {selectedClass.name}
                {selectedClass.section ? ` — ${selectedClass.section}` : ""}
              </p>
              <p className="text-sm text-slate-500">
                {selectedClass._count.students} students ·{" "}
                {selectedClass._count.tests} tests
              </p>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-slate-500 hover:text-indigo-600">
                  Rename class
                </summary>
                <form action={renameClass} className="mt-3 space-y-2">
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <input type="hidden" name="id" value={selectedClass.id} />
                  <input
                    name="name"
                    defaultValue={selectedClass.name}
                    className="input"
                    required
                  />
                  <input
                    name="section"
                    defaultValue={selectedClass.section ?? ""}
                    className="input"
                    placeholder="Section"
                  />
                  <div className="flex gap-2">
                    <SubmitButton small variant="secondary">Save</SubmitButton>
                  </div>
                </form>
                <form action={deleteClass} className="mt-2">
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <input type="hidden" name="id" value={selectedClass.id} />
                  <ConfirmSubmit
                    message="Delete this class? This only works when it is empty."
                  >
                    Delete class
                  </ConfirmSubmit>
                </form>
              </details>
            </div>
          ) : null}
        </div>

        {selectedClass ? (
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="card flex flex-col overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="section-title">Subjects</h2>
                <p className="text-xs text-slate-500">{selectedClass.name}</p>
              </div>
              <div className="flex-1 space-y-1 p-2">
                {selectedClass.subjects.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">
                    No subjects yet.
                  </p>
                ) : (
                  selectedClass.subjects.map((subject) => {
                    const active = subject.id === selectedSubject?.id;
                    const link = new URLSearchParams({
                      classId: selectedClass.id,
                      subjectId: subject.id,
                    });
                    return (
                      <div
                        key={subject.id}
                        className={`rounded-xl ${
                          active ? "bg-indigo-50 ring-1 ring-indigo-100" : ""
                        }`}
                      >
                        <Link
                          href={`/admin/classes?${link.toString()}`}
                          className="flex items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900">
                              {subject.name}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {subject._count.chapters} chapters ·{" "}
                              {subjectTestIds.get(subject.id)?.size ?? 0} tests
                            </span>
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                        </Link>
                        <div className="flex items-center gap-1 px-3 pb-2">
                          <details className="min-w-0">
                            <summary className="cursor-pointer list-none text-[11px] font-semibold text-slate-500 hover:text-indigo-600">
                              Edit
                            </summary>
                            <form action={renameSubject} className="mt-2 flex gap-1">
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <input type="hidden" name="id" value={subject.id} />
                              <input
                                name="name"
                                defaultValue={subject.name}
                                className="input px-2 py-1 text-xs"
                                required
                              />
                              <SubmitButton small variant="secondary">Save</SubmitButton>
                            </form>
                          </details>
                          <span className="text-slate-300">·</span>
                          <form action={deleteSubject}>
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <input type="hidden" name="id" value={subject.id} />
                            <ConfirmSubmit
                              message="Delete this subject? It must be empty first."
                              variant="ghost"
                              className="!px-1 !py-0 text-[11px] text-red-600"
                            >
                              Delete
                            </ConfirmSubmit>
                          </form>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <details className="border-t border-slate-100">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-indigo-600 hover:bg-slate-50">
                  <Plus className="h-4 w-4" /> Add subject
                </summary>
                <form action={createSubject} className="space-y-3 px-5 pb-5">
                  <input type="hidden" name="returnTo" value={returnTo} />
                  <input type="hidden" name="classId" value={selectedClass.id} />
                  <input
                    name="name"
                    className="input"
                    placeholder="e.g. Mathematics"
                    required
                  />
                  <SubmitButton small pendingText="Creating…">Add subject</SubmitButton>
                </form>
              </details>
            </section>

            <section className="card flex flex-col overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="section-title">Chapters</h2>
                <p className="truncate text-xs text-slate-500">
                  {selectedSubject ? selectedSubject.name : "Select a subject"}
                </p>
              </div>
              <div className="flex-1 space-y-1 p-2">
                {!selectedSubject ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">
                    Add a subject first.
                  </p>
                ) : selectedSubject.chapters.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">
                    No chapters yet.
                  </p>
                ) : (
                  selectedSubject.chapters.map((chapter) => {
                    const active = chapter.id === selectedChapter?.id;
                    const link = new URLSearchParams({
                      classId: selectedClass.id,
                      subjectId: selectedSubject.id,
                      chapterId: chapter.id,
                    });
                    return (
                      <div
                        key={chapter.id}
                        className={`rounded-xl ${
                          active ? "bg-indigo-50 ring-1 ring-indigo-100" : ""
                        }`}
                      >
                        <Link
                          href={`/admin/classes?${link.toString()}`}
                          className="flex items-center justify-between gap-2 px-3 py-2.5"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900">
                              {chapter.name}
                            </span>
                            <span className="block text-[11px] text-slate-500">
                              {chapter._count.topics} topics ·{" "}
                              {chapterTestIds.get(chapter.id)?.size ?? 0} tests
                            </span>
                          </span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
                        </Link>
                        <div className="flex items-center gap-1 px-3 pb-2">
                          <details>
                            <summary className="cursor-pointer list-none text-[11px] font-semibold text-slate-500 hover:text-indigo-600">
                              Edit
                            </summary>
                            <form action={renameChapter} className="mt-2 flex gap-1">
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <input type="hidden" name="id" value={chapter.id} />
                              <input
                                name="name"
                                defaultValue={chapter.name}
                                className="input px-2 py-1 text-xs"
                                required
                              />
                              <SubmitButton small variant="secondary">Save</SubmitButton>
                            </form>
                          </details>
                          <span className="text-slate-300">·</span>
                          <form action={deleteChapter}>
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <input type="hidden" name="id" value={chapter.id} />
                            <ConfirmSubmit
                              message="Delete this chapter? It must be empty first."
                              variant="ghost"
                              className="!px-1 !py-0 text-[11px] text-red-600"
                            >
                              Delete
                            </ConfirmSubmit>
                          </form>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              {selectedSubject ? (
                <details className="border-t border-slate-100">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-indigo-600 hover:bg-slate-50">
                    <Plus className="h-4 w-4" /> Add chapter
                  </summary>
                  <form action={createChapter} className="space-y-3 px-5 pb-5">
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <input type="hidden" name="subjectId" value={selectedSubject.id} />
                    <input
                      name="name"
                      className="input"
                      placeholder="e.g. Quadratic Equations"
                      required
                    />
                    <SubmitButton small pendingText="Creating…">Add chapter</SubmitButton>
                  </form>
                </details>
              ) : null}
            </section>

            <section className="card flex flex-col overflow-hidden">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="section-title">Topics</h2>
                <p className="truncate text-xs text-slate-500">
                  {selectedChapter ? selectedChapter.name : "Select a chapter"}
                </p>
              </div>
              <div className="flex-1 space-y-1 p-2">
                {!selectedChapter ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">
                    Add a chapter first.
                  </p>
                ) : selectedChapter.topics.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-slate-500">
                    No topics yet.
                  </p>
                ) : (
                  selectedChapter.topics.map((topic) => (
                    <div key={topic.id} className="rounded-xl px-3 py-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {topic.name}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {topic._count.questions} questions ·{" "}
                            {topicTestIds.get(topic.id)?.size ?? 0} tests
                          </p>
                        </div>
                        <FolderTree className="h-4 w-4 shrink-0 text-slate-300" />
                      </div>
                      <div className="mt-1 flex items-center gap-1">
                        <details>
                          <summary className="cursor-pointer list-none text-[11px] font-semibold text-slate-500 hover:text-indigo-600">
                            Edit
                          </summary>
                          <form action={renameTopic} className="mt-2 flex gap-1">
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <input type="hidden" name="id" value={topic.id} />
                            <input
                              name="name"
                              defaultValue={topic.name}
                              className="input px-2 py-1 text-xs"
                              required
                            />
                            <SubmitButton small variant="secondary">Save</SubmitButton>
                          </form>
                        </details>
                        <span className="text-slate-300">·</span>
                        <form action={deleteTopic}>
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <input type="hidden" name="id" value={topic.id} />
                          <ConfirmSubmit
                            message="Delete this topic? It must have no questions or tests."
                            variant="ghost"
                            className="!px-1 !py-0 text-[11px] text-red-600"
                          >
                            Delete
                          </ConfirmSubmit>
                        </form>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {selectedChapter ? (
                <details className="border-t border-slate-100">
                  <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-semibold text-indigo-600 hover:bg-slate-50">
                    <Plus className="h-4 w-4" /> Add topic
                  </summary>
                  <form action={createTopic} className="space-y-3 px-5 pb-5">
                    <input type="hidden" name="returnTo" value={returnTo} />
                    <input type="hidden" name="chapterId" value={selectedChapter.id} />
                    <input
                      name="name"
                      className="input"
                      placeholder="e.g. Quadratic Formula"
                      required
                    />
                    <SubmitButton small pendingText="Creating…">Add topic</SubmitButton>
                  </form>
                </details>
              ) : null}
            </section>
          </div>
        ) : (
          <div className="card">
            <EmptyState
              title="Start with a class"
              description="Once you create a class, you can add subjects, chapters, and topics in this workspace."
              icon={GraduationCap}
            />
          </div>
        )}
      </div>
    </>
  );
}
