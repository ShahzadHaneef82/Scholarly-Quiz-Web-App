"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useActionState, useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Eye,
  FileQuestion,
  Layers,
  ListChecks,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wand2,
} from "lucide-react";
import { createTest, type TestFormState } from "@/actions/tests";
import { SubmitButton } from "@/components/submit-button";
import {
  DIFFICULTIES,
  DIFFICULTY_PRIOR,
  QUESTION_TYPES,
  type Difficulty,
  type QuestionType,
} from "@/lib/difficulty";
import {
  selectByTypeAndDifficulty,
  type DifficultyCounts,
  type TypeCounts,
} from "@/lib/selection";
import type { HierarchyClass } from "@/lib/hierarchy";
import {
  DifficultyBadge,
  PriorityBadge,
  SyllabusBadge,
  TypeBadge,
} from "@/components/ui";
import { formatMarks } from "@/lib/format";
import { matchesSyllabusFilter } from "@/lib/question-syllabus";
import { summarizeScope } from "@/lib/scope";
import {
  includesNewStudents,
  isWholeClassAssignment,
  type AssignmentMode,
} from "@/lib/test-assignment";

export type BuilderQuestion = {
  id: string;
  prompt: string;
  promptUrdu: string;
  promptHtml: string;
  options: string[];
  optionsUrdu: string[];
  type: string;
  difficulty: string;
  priority: string;
  syllabus: string;
  marks: number;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  chapterId: string;
  chapterName: string;
  topicId: string;
  topicName: string;
};

export type BuilderStudent = {
  id: string;
  name: string;
  email: string;
  classId: string | null;
};

// The preview bundles KaTeX, so keep it out of the builder's initial JS.
const StudentTestPreview = dynamic(
  () =>
    import("@/components/test-student-preview").then(
      (mod) => mod.StudentTestPreview,
    ),
  { ssr: false },
);

const initialState: TestFormState = {};

const DIFFICULTY_TONE: Record<Difficulty, string> = {
  easy: "border-emerald-200 bg-emerald-50",
  moderate: "border-amber-200 bg-amber-50",
  difficult: "border-red-200 bg-red-50",
};

const TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "MCQ",
  short: "Short",
  long: "Long",
};

export function TestBuilder({
  hierarchy,
  questions,
  students,
}: {
  hierarchy: HierarchyClass[];
  questions: BuilderQuestion[];
  students: BuilderStudent[];
}) {
  const [state, action] = useActionState(createTest, initialState);

  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [instructionsUrdu, setInstructionsUrdu] = useState("");
  const [classId, setClassId] = useState(hierarchy[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState("");
  const [scopeMode, setScopeMode] = useState<"all" | "selected">("all");
  const [scopeTopicIds, setScopeTopicIds] = useState<string[]>([]);
  const [mode, setMode] = useState<"auto" | "manual">("auto");
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [showAnswers, setShowAnswers] = useState(true);
  const [availableFrom, setAvailableFrom] = useState("");
  const [availableUntil, setAvailableUntil] = useState("");
  const [assignmentMode, setAssignmentMode] =
    useState<AssignmentMode>("class");
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [selected, setSelected] = useState<BuilderQuestion[]>([]);
  const [counts, setCounts] = useState<DifficultyCounts>({
    easy: 3,
    moderate: 2,
    difficult: 1,
  });
  const [typeCounts, setTypeCounts] = useState<TypeCounts>({
    mcq: 3,
    short: 2,
    long: 1,
  });
  const [autoDifficultyTargets, setAutoDifficultyTargets] =
    useState<DifficultyCounts | null>(null);
  const [shortages, setShortages] = useState<
    Partial<Record<QuestionType, number>>
  >({});
  const [manualSearch, setManualSearch] = useState("");
  const [manualType, setManualType] = useState("");
  const [manualDifficulty, setManualDifficulty] = useState("");
  const [manualPriority, setManualPriority] = useState("");
  const [manualSyllabus, setManualSyllabus] = useState("");
  const [localError, setLocalError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const closePreview = useCallback(() => setPreviewOpen(false), []);

  const selectedClass = hierarchy.find((item) => item.id === classId);
  const selectedSubject = selectedClass?.subjects.find((item) => item.id === subjectId);
  const classStudents = students.filter((student) => student.classId === classId);

  const scopeGroups = useMemo(
    () =>
      (selectedClass?.subjects ?? [])
        .filter((subject) => !subjectId || subject.id === subjectId)
        .map((subject) => ({
          id: subject.id,
          name: subject.name,
          chapters: subject.chapters,
        }))
        .filter((subject) => subject.chapters.length > 0),
    [selectedClass, subjectId],
  );

  const scopeTopicOptions = useMemo(
    () =>
      scopeGroups.flatMap((subject) =>
        subject.chapters.flatMap((chapter) =>
          chapter.topics.map((topic) => ({
            id: topic.id,
            name: topic.name,
            chapterId: chapter.id,
            chapterName: chapter.name,
            subjectId: subject.id,
            subjectName: subject.name,
          })),
        ),
      ),
    [scopeGroups],
  );

  const allScopeTopicIds = useMemo(
    () => scopeTopicOptions.map((topic) => topic.id),
    [scopeTopicOptions],
  );

  const selectedScopeIds =
    scopeMode === "all" ? allScopeTopicIds : scopeTopicIds;
  const selectedScopeSet = useMemo(
    () => new Set(selectedScopeIds),
    [selectedScopeIds],
  );

  const previewScopeLabel = useMemo(
    () =>
      summarizeScope(
        scopeTopicOptions
          .filter((topic) => selectedScopeSet.has(topic.id))
          .map((topic) => ({
            topic: {
              id: topic.id,
              name: topic.name,
              chapter: {
                id: topic.chapterId,
                name: topic.chapterName,
                subject: { id: topic.subjectId, name: topic.subjectName },
              },
            },
          })),
      ).label,
    [scopeTopicOptions, selectedScopeSet],
  );

  const previewClassLabel = selectedClass
    ? `${selectedClass.name}${
        selectedClass.section ? ` — ${selectedClass.section}` : ""
      }`
    : "";

  const selectedScopeChapterCount = useMemo(
    () =>
      new Set(
        scopeTopicOptions
          .filter((topic) => selectedScopeSet.has(topic.id))
          .map((topic) => topic.chapterId),
      ).size,
    [scopeTopicOptions, selectedScopeSet],
  );

  const scopedQuestions = useMemo(
    () =>
      questions.filter(
        (question) =>
          question.classId === classId &&
          (!subjectId || question.subjectId === subjectId) &&
          selectedScopeSet.has(question.topicId),
      ),
    [questions, classId, subjectId, selectedScopeSet],
  );

  const availableByType = useMemo(
    () =>
      QUESTION_TYPES.reduce(
        (result, type) => {
          result[type] = scopedQuestions.filter(
            (question) => question.type === type,
          ).length;
          return result;
        },
        {} as Record<QuestionType, number>,
      ),
    [scopedQuestions],
  );

  const availableCounts = useMemo(() => {
    const activeTypes = new Set(
      QUESTION_TYPES.filter((type) => (typeCounts[type] ?? 0) > 0),
    );
    return DIFFICULTIES.reduce(
      (result, difficulty) => {
        result[difficulty] = scopedQuestions.filter(
          (question) =>
            question.difficulty === difficulty &&
            (activeTypes.size === 0 || activeTypes.has(question.type as QuestionType)),
        ).length;
        return result;
      },
      { easy: 0, moderate: 0, difficult: 0 } as DifficultyCounts,
    );
  }, [scopedQuestions, typeCounts]);

  const manualQuestions = useMemo(() => {
    const selectedIds = new Set(selected.map((question) => question.id));
    return scopedQuestions.filter((question) => {
      if (selectedIds.has(question.id)) return false;
      if (manualType && question.type !== manualType) return false;
      if (manualDifficulty && question.difficulty !== manualDifficulty) return false;
      if (manualPriority && question.priority !== manualPriority) return false;
      if (!matchesSyllabusFilter(question.syllabus, manualSyllabus)) return false;
      if (manualSearch) {
        const needle = manualSearch.toLowerCase();
        const matches =
          question.prompt.toLowerCase().includes(needle) ||
          question.promptUrdu.toLowerCase().includes(needle);
        if (!matches) return false;
      }
      return true;
    });
  }, [
    scopedQuestions,
    selected,
    manualType,
    manualDifficulty,
    manualPriority,
    manualSyllabus,
    manualSearch,
  ]);

  const totalMarks = selected.reduce((sum, question) => sum + question.marks, 0);
  const selectedByDifficulty = DIFFICULTIES.reduce(
    (result, difficulty) => {
      result[difficulty] = selected.filter(
        (question) => question.difficulty === difficulty,
      ).length;
      return result;
    },
    { easy: 0, moderate: 0, difficult: 0 } as Record<Difficulty, number>,
  );
  const selectedByType = QUESTION_TYPES.reduce(
    (result, type) => {
      result[type] = selected.filter((question) => question.type === type).length;
      return result;
    },
    {} as Record<QuestionType, number>,
  );
  const typeTotal = QUESTION_TYPES.reduce(
    (sum, type) => sum + (typeCounts[type] ?? 0),
    0,
  );
  const difficultyTotal = DIFFICULTIES.reduce(
    (sum, difficulty) => sum + counts[difficulty],
    0,
  );
  const difficultyAdjusted =
    autoDifficultyTargets !== null &&
    selected.length > 0 &&
    DIFFICULTIES.some(
      (difficulty) =>
        selectedByDifficulty[difficulty] !== autoDifficultyTargets[difficulty],
    );

  const assignedCount = isWholeClassAssignment(assignmentMode)
    ? classStudents.length
    : selectedStudentIds.length;

  const resetSelection = () => {
    setSelected([]);
    setShortages({});
    setAutoDifficultyTargets(null);
  };

  const handleTypeCountChange = (type: QuestionType, rawValue: string) => {
    const value = Math.max(0, Number(rawValue) || 0);
    setTypeCounts((current) => ({ ...current, [type]: value }));
    setShortages({});
    setAutoDifficultyTargets(null);
  };

  const handleDifficultyCountChange = (
    difficulty: Difficulty,
    rawValue: string,
  ) => {
    const value = Math.max(0, Number(rawValue) || 0);
    setCounts((current) => ({ ...current, [difficulty]: value }));
    setShortages({});
    setAutoDifficultyTargets(null);
  };

  const handleClassChange = (nextClassId: string) => {
    setClassId(nextClassId);
    setSubjectId("");
    setScopeMode("all");
    setScopeTopicIds([]);
    setSelectedStudentIds([]);
    resetSelection();
  };

  const handleSubjectChange = (nextSubjectId: string) => {
    setSubjectId(nextSubjectId);
    setScopeMode("all");
    setScopeTopicIds([]);
    resetSelection();
  };

  const toggleScopeTopic = (topicId: string) => {
    setScopeTopicIds((current) =>
      current.includes(topicId)
        ? current.filter((id) => id !== topicId)
        : [...current, topicId],
    );
    resetSelection();
  };

  const toggleScopeChapter = (chapterTopicIds: string[]) => {
    setScopeTopicIds((current) => {
      const allSelected =
        chapterTopicIds.length > 0 &&
        chapterTopicIds.every((id) => current.includes(id));
      const next = new Set(current);
      for (const id of chapterTopicIds) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return [...next];
    });
    resetSelection();
  };

  const generateAuto = () => {
    if (typeTotal <= 0) {
      setLocalError("Enter at least one MCQ, short, or long question count.");
      return;
    }
    setLocalError("");
    const result = selectByTypeAndDifficulty({
      pool: scopedQuestions,
      typeCounts,
      difficultyCounts: counts,
    });
    setSelected(result.selected);
    setShortages(result.shortages);
    setAutoDifficultyTargets(result.difficultyTargets);
  };

  const addQuestion = (question: BuilderQuestion) => {
    setSelected((current) =>
      current.some((item) => item.id === question.id)
        ? current
        : [...current, question],
    );
    setShortages({});
    setAutoDifficultyTargets(null);
  };

  const removeQuestion = (questionId: string) => {
    setSelected((current) => current.filter((item) => item.id !== questionId));
    setShortages({});
    setAutoDifficultyTargets(null);
  };

  const moveQuestion = (index: number, direction: -1 | 1) => {
    setSelected((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const toggleStudent = (studentId: string) => {
    setSelectedStudentIds((current) =>
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId],
    );
  };

  const payload = {
    title,
    instructions,
    instructionsUrdu,
    classId,
    scopeTopicIds: selectedScopeIds,
    durationMinutes,
    shuffleQuestions,
    showAnswers,
    mode,
    assignmentMode,
    studentIds: selectedStudentIds,
    questions: selected.map((question) => ({ questionId: question.id })),
    availableFrom: availableFrom ? new Date(availableFrom).toISOString() : null,
    availableUntil: availableUntil ? new Date(availableUntil).toISOString() : null,
  };

  const error = localError || state.error;

  return (
    <form
      action={action}
      onSubmit={(event) => {
        const submitter = (event.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement | null;
        const intent = submitter?.value ?? "draft";
        if (title.trim().length < 3) {
          event.preventDefault();
          setLocalError("Enter a test title of at least 3 characters.");
          return;
        }
        if (selectedScopeIds.length === 0) {
          event.preventDefault();
          setLocalError("Choose at least one chapter or topic for this test.");
          return;
        }
        if (selected.length === 0) {
          event.preventDefault();
          setLocalError("Add at least one question before saving the test.");
          return;
        }
        if (
          intent === "publish" &&
          assignedCount === 0 &&
          !includesNewStudents(assignmentMode)
        ) {
          event.preventDefault();
          setLocalError(
            isWholeClassAssignment(assignmentMode)
              ? "This class has no active students. Add students, include new students, or assign individuals."
              : "Select at least one student before publishing.",
          );
          return;
        }
        setLocalError("");
      }}
      className="grid gap-6 xl:grid-cols-[1fr_340px]"
    >
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />

      <div className="space-y-6">
        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </div>
        ) : null}

        <section className="card card-pad">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              1
            </span>
            <h2 className="section-title">Test details</h2>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="label" htmlFor="test-title">Title</label>
              <input
                id="test-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Algebra Unit Test — Chapter 1"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="test-instructions">
                Instructions — English (optional)
              </label>
              <textarea
                id="test-instructions"
                className="textarea min-h-20"
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Anything students should know before they start…"
              />
            </div>
            <div>
              <label className="label" htmlFor="test-instructions-urdu">
                Instructions — Urdu (optional)
              </label>
              <textarea
                id="test-instructions-urdu"
                dir="rtl"
                lang="ur"
                className="textarea urdu min-h-20"
                value={instructionsUrdu}
                onChange={(event) => setInstructionsUrdu(event.target.value)}
                placeholder="شروع کرنے سے پہلے طلبہ کے لیے ہدایات…"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="test-class">Class</label>
                <select
                  id="test-class"
                  className="select"
                  value={classId}
                  onChange={(event) => handleClassChange(event.target.value)}
                  required
                >
                  <option value="">Select class</option>
                  {hierarchy.map((schoolClass) => (
                    <option key={schoolClass.id} value={schoolClass.id}>
                      {schoolClass.name}
                      {schoolClass.section ? ` — ${schoolClass.section}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="test-subject">Subject</label>
                <select
                  id="test-subject"
                  className="select"
                  value={subjectId}
                  onChange={(event) => handleSubjectChange(event.target.value)}
                  disabled={!selectedClass}
                >
                  <option value="">All subjects</option>
                  {selectedClass?.subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Layers className="h-4 w-4 text-indigo-600" /> Question scope
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-slate-500">
                    Include questions from one or many chapters and topics.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                  {selectedScopeIds.length} topic
                  {selectedScopeIds.length === 1 ? "" : "s"} ·{" "}
                  {selectedScopeChapterCount} chapter
                  {selectedScopeChapterCount === 1 ? "" : "s"}
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setScopeMode("all")}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    scopeMode === "all"
                      ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <CheckCircle2 className="h-4 w-4 text-indigo-600" /> All topics
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    Use every topic in{" "}
                    {selectedSubject?.name ?? selectedClass?.name ?? "this class"}.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScopeMode("selected")}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    scopeMode === "selected"
                      ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ListChecks className="h-4 w-4 text-indigo-600" /> Pick chapters & topics
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    Choose any combination of chapters, topics, or both.
                  </span>
                </button>
              </div>

              {scopeMode === "selected" ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-slate-200">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-2">
                    <span className="text-xs font-semibold text-slate-600">
                      {scopeTopicIds.length} topic
                      {scopeTopicIds.length === 1 ? "" : "s"} selected
                    </span>
                    <div className="flex items-center gap-3 text-xs font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setScopeTopicIds(allScopeTopicIds);
                          resetSelection();
                        }}
                        className="text-indigo-600 hover:text-indigo-700"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setScopeTopicIds([]);
                          resetSelection();
                        }}
                        className="text-slate-500 hover:text-slate-700"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="max-h-72 space-y-3 overflow-y-auto p-3">
                    {scopeGroups.length === 0 ? (
                      <p className="px-2 py-6 text-center text-sm text-slate-500">
                        No chapters in this class yet.
                      </p>
                    ) : (
                      scopeGroups.map((subject) => (
                        <div key={subject.id}>
                          {!subjectId ? (
                            <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
                              {subject.name}
                            </p>
                          ) : null}
                          <div className="space-y-2">
                            {subject.chapters.map((chapter) => {
                              const chapterTopicIds = chapter.topics.map(
                                (topic) => topic.id,
                              );
                              const chapterSelected =
                                chapterTopicIds.length > 0 &&
                                chapterTopicIds.every((id) =>
                                  selectedScopeSet.has(id),
                                );
                              const chapterPartial =
                                !chapterSelected &&
                                chapterTopicIds.some((id) =>
                                  selectedScopeSet.has(id),
                                );

                              return (
                                <div
                                  key={chapter.id}
                                  className="rounded-lg border border-slate-100 bg-white"
                                >
                                  <label className="flex cursor-pointer items-center gap-2.5 px-2.5 py-2">
                                    <input
                                      type="checkbox"
                                      checked={chapterSelected}
                                      onChange={() =>
                                        toggleScopeChapter(chapterTopicIds)
                                      }
                                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                                    />
                                    <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">
                                      {chapter.name}
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                      {chapterPartial
                                        ? `${chapterTopicIds.filter((id) => selectedScopeSet.has(id)).length}/${chapterTopicIds.length}`
                                        : `${chapterTopicIds.length} topics`}
                                    </span>
                                  </label>
                                  {chapter.topics.length > 0 ? (
                                    <div className="grid gap-1 border-t border-slate-100 px-2.5 py-1.5 pl-8 sm:grid-cols-2">
                                      {chapter.topics.map((topic) => (
                                        <label
                                          key={topic.id}
                                          className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-xs text-slate-600 hover:bg-slate-50"
                                        >
                                          <input
                                            type="checkbox"
                                            checked={selectedScopeSet.has(topic.id)}
                                            onChange={() =>
                                              toggleScopeTopic(topic.id)
                                            }
                                            className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                                          />
                                          {topic.name}
                                        </label>
                                      ))}
                                    </div>
                                  ) : (
                                    <p className="border-t border-slate-100 px-2.5 py-1.5 pl-8 text-[11px] text-slate-400">
                                      No topics yet.
                                    </p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {scopeTopicIds.length === 0 ? (
                    <p className="border-t border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                      Select at least one topic to save this test.
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="test-duration">
                  <Clock3 className="mr-1 inline h-3.5 w-3.5" /> Duration (minutes)
                </label>
                <input
                  id="test-duration"
                  type="number"
                  min="1"
                  max="600"
                  className="input"
                  value={durationMinutes}
                  onChange={(event) =>
                    setDurationMinutes(Number(event.target.value) || 0)
                  }
                  required
                />
              </div>
              <div>
                <label className="label" htmlFor="available-from">Opens (optional)</label>
                <input
                  id="available-from"
                  type="datetime-local"
                  className="input"
                  value={availableFrom}
                  onChange={(event) => setAvailableFrom(event.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="available-until">Closes (optional)</label>
                <input
                  id="available-until"
                  type="datetime-local"
                  className="input"
                  value={availableUntil}
                  onChange={(event) => setAvailableUntil(event.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(event) => setShuffleQuestions(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Shuffle question order
                  </span>
                  <span className="block text-xs leading-5 text-slate-500">
                    Each student sees a different sequence.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5">
                <input
                  type="checkbox"
                  checked={showAnswers}
                  onChange={(event) => setShowAnswers(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>
                  <span className="block text-sm font-semibold text-slate-800">
                    Show answers after grading
                  </span>
                  <span className="block text-xs leading-5 text-slate-500">
                    Students can review correct options and explanations.
                  </span>
                </span>
              </label>
            </div>
          </div>
        </section>

        <section className="card card-pad">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              2
            </span>
            <h2 className="section-title">Choose questions</h2>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setMode("auto")}
              className={`rounded-2xl border p-4 text-left transition ${
                mode === "auto"
                  ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Wand2 className="h-4 w-4 text-indigo-600" /> Auto mix
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                Choose how many MCQs, short, and long questions you want, then set
                the difficulty balance. We pick them at random from the selected
                scope.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              className={`rounded-2xl border p-4 text-left transition ${
                mode === "manual"
                  ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ListChecks className="h-4 w-4 text-indigo-600" /> Pick manually
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                Browse the filtered question bank and choose exactly which questions
                appear on the test.
              </span>
            </button>
          </div>

          {scopedQuestions.length === 0 ? (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-900">
              There are no questions in this scope.{" "}
              <Link href="/admin/questions/new" className="font-semibold underline">
                Add a question
              </Link>{" "}
              or widen the scope.
            </div>
          ) : mode === "auto" ? (
            <div className="mt-5 space-y-5">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Questions by type
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      Set how many MCQs, short answers, and long answers to include.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {typeTotal} question{typeTotal === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {QUESTION_TYPES.map((type) => (
                    <div
                      key={type}
                      className="rounded-xl border border-slate-200 bg-white p-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-slate-800">
                          {TYPE_LABELS[type]}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {availableByType[type]} available
                        </span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={typeCounts[type] ?? 0}
                        onChange={(event) =>
                          handleTypeCountChange(type, event.target.value)
                        }
                        className="input mt-2"
                        aria-label={`Number of ${TYPE_LABELS[type]} questions`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">
                      Difficulty mix
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      Set the desired easy, moderate, and difficult balance.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                    {difficultyTotal} question{difficultyTotal === 1 ? "" : "s"}
                  </span>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {DIFFICULTIES.map((difficulty) => (
                    <div
                      key={difficulty}
                      className={`rounded-xl border p-3.5 ${DIFFICULTY_TONE[difficulty]}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold capitalize text-slate-800">
                          {difficulty}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">
                          {availableCounts[difficulty]} available
                        </span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={counts[difficulty]}
                        onChange={(event) =>
                          handleDifficultyCountChange(
                            difficulty,
                            event.target.value,
                          )
                        }
                        className="input mt-2 bg-white/80"
                        aria-label={`Number of ${difficulty} questions`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <p className="max-w-xl text-xs leading-5 text-slate-500">
                  {typeTotal === 0
                    ? "Enter at least one question count to generate a mix."
                    : difficultyTotal === 0
                      ? "No difficulty preference: the mix will be balanced automatically."
                      : typeTotal === difficultyTotal
                        ? "Difficulty counts match the question total."
                        : `Difficulty counts will be scaled to ${typeTotal} question${
                            typeTotal === 1 ? "" : "s"
                          }.`}
                </p>
                <button
                  type="button"
                  onClick={generateAuto}
                  className="btn-primary btn-sm ml-auto"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selected.length > 0 ? "Regenerate mix" : "Generate mix"}
                </button>
              </div>

              {Object.keys(shortages).length > 0 ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900">
                  Not enough questions for:{" "}
                  {Object.entries(shortages)
                    .map(([type, missing]) => {
                      const label = TYPE_LABELS[type as QuestionType] ?? type;
                      return `${missing} more ${label} question${
                        missing === 1 ? "" : "s"
                      }`;
                    })
                    .join(", ")}
                  . Add questions or reduce the type counts.
                </div>
              ) : null}

              {difficultyAdjusted ? (
                <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-900">
                  The requested difficulty mix was adjusted to match the available
                  questions. Selected:{" "}
                  {DIFFICULTIES.map(
                    (difficulty) =>
                      `${selectedByDifficulty[difficulty]} ${difficulty}`,
                  ).join(" · ")}
                  .
                </div>
              ) : null}
            </div>
          ) : (
            <div className="mt-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    className="input pl-9"
                    placeholder="Search questions…"
                    value={manualSearch}
                    onChange={(event) => setManualSearch(event.target.value)}
                  />
                </div>
                <select
                  className="select sm:w-36"
                  value={manualType}
                  onChange={(event) => setManualType(event.target.value)}
                >
                  <option value="">All types</option>
                  <option value="mcq">Quiz</option>
                  <option value="short">Short</option>
                  <option value="long">Long</option>
                </select>
                <select
                  className="select sm:w-40"
                  value={manualDifficulty}
                  onChange={(event) => setManualDifficulty(event.target.value)}
                >
                  <option value="">All difficulties</option>
                  <option value="easy">Easy</option>
                  <option value="moderate">Moderate</option>
                  <option value="difficult">Difficult</option>
                </select>
                <select
                  className="select sm:w-40"
                  value={manualPriority}
                  onChange={(event) => setManualPriority(event.target.value)}
                >
                  <option value="">All classifications</option>
                  <option value="board">Board</option>
                  <option value="important">Important</option>
                  <option value="normal">Normal</option>
                </select>
                <select
                  className="select sm:w-36"
                  value={manualSyllabus}
                  onChange={(event) => setManualSyllabus(event.target.value)}
                >
                  <option value="">All Full or ALP</option>
                  <option value="full">Full (Full + ALP)</option>
                  <option value="alp">ALP</option>
                </select>
              </div>

              <div className="mt-3 max-h-80 space-y-2 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-2">
                {manualQuestions.length === 0 ? (
                  <p className="px-3 py-8 text-center text-sm text-slate-500">
                    No questions match these filters.
                  </p>
                ) : (
                  manualQuestions.map((question) => (
                    <div
                      key={question.id}
                      className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p
                          className="text-sm font-medium text-slate-800"
                          dangerouslySetInnerHTML={{ __html: question.promptHtml }}
                        />
                        <p className="mt-1 text-[11px] text-slate-500">
                          {question.subjectName} · {question.chapterName} ·{" "}
                          {question.topicName} · {question.marks} marks
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <TypeBadge type={question.type} />
                          <DifficultyBadge difficulty={question.difficulty} />
                          <PriorityBadge priority={question.priority} />
                          <SyllabusBadge syllabus={question.syllabus} />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => addQuestion(question)}
                        className="btn-secondary btn-sm shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>

        <section className="card card-pad">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
                3
              </span>
              <h2 className="section-title">Selected questions</h2>
            </div>
            <span className="text-sm font-semibold text-slate-500">
              {selected.length} · {formatMarks(totalMarks)} marks
            </span>
          </div>

          {selected.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
              <FileQuestion className="mx-auto h-7 w-7 text-slate-300" />
              <p className="mt-2 text-sm font-medium text-slate-600">
                No questions selected yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Generate an auto mix or add questions manually.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {selected.map((question, index) => (
                <div
                  key={question.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 p-3"
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-500">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-sm font-medium text-slate-800"
                      dangerouslySetInnerHTML={{ __html: question.promptHtml }}
                    />
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <TypeBadge type={question.type} />
                      <DifficultyBadge difficulty={question.difficulty} />
                      <PriorityBadge priority={question.priority} />
                      <SyllabusBadge syllabus={question.syllabus} />
                      <span className="text-[11px] text-slate-400">
                        {question.marks} marks
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveQuestion(index, -1)}
                      disabled={index === 0}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(index, 1)}
                      disabled={index === selected.length - 1}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-25"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQuestion(question.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Remove question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card card-pad">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">
              4
            </span>
            <h2 className="section-title">Assign students</h2>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                setAssignmentMode((current) =>
                  isWholeClassAssignment(current) ? current : "class",
                )
              }
              className={`rounded-2xl border p-4 text-left transition ${
                isWholeClassAssignment(assignmentMode)
                  ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-indigo-600" /> Whole class
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                Every active student in {selectedClass?.name ?? "the class"} gets the
                test ({classStudents.length} students).
              </span>
            </button>
            <button
              type="button"
              onClick={() => setAssignmentMode("students")}
              className={`rounded-2xl border p-4 text-left transition ${
                assignmentMode === "students"
                  ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <ClipboardList className="h-4 w-4 text-indigo-600" /> Selected students
              </span>
              <span className="mt-1 block text-xs leading-5 text-slate-500">
                Hand-pick exactly who receives this test.
              </span>
            </button>
          </div>

          {isWholeClassAssignment(assignmentMode) ? (
            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-slate-300">
              <input
                type="checkbox"
                checked={includesNewStudents(assignmentMode)}
                onChange={(event) =>
                  setAssignmentMode(event.target.checked ? "class_all" : "class")
                }
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-800">
                  Include new students
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-500">
                  {classStudents.length === 0
                    ? `You can publish now — students added to ${
                        selectedClass?.name ?? "this class"
                      } later will receive the test automatically.`
                    : `Students who join ${
                        selectedClass?.name ?? "this class"
                      } after publishing will receive the test automatically.`}
                </span>
              </span>
            </label>
          ) : null}

          {assignmentMode === "students" ? (
            <div className="mt-4 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {classStudents.length} students in this class
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedStudentIds(
                      selectedStudentIds.length === classStudents.length
                        ? []
                        : classStudents.map((student) => student.id),
                    )
                  }
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  {selectedStudentIds.length === classStudents.length
                    ? "Clear all"
                    : "Select all"}
                </button>
              </div>
              <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
                {classStudents.length === 0 ? (
                  <p className="px-4 py-6 text-center text-sm text-slate-500">
                    No active students in this class yet.
                  </p>
                ) : (
                  classStudents.map((student) => (
                    <label
                      key={student.id}
                      className="flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(student.id)}
                        onChange={() => toggleStudent(student.id)}
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-800">
                          {student.name}
                        </span>
                        <span className="block truncate text-xs text-slate-400">
                          {student.email}
                        </span>
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <div className="card card-pad">
          <h2 className="section-title">Test summary</h2>
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Questions</span>
              <span className="font-bold text-slate-900">{selected.length}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Total marks</span>
              <span className="font-bold text-slate-900">
                {formatMarks(totalMarks)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Duration</span>
              <span className="font-bold text-slate-900">{durationMinutes} min</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Scope</span>
              <span className="font-bold text-slate-900">
                {selectedScopeChapterCount} chapter
                {selectedScopeChapterCount === 1 ? "" : "s"} ·{" "}
                {selectedScopeIds.length} topic
                {selectedScopeIds.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-500">Assigned</span>
              <span className="text-right font-bold text-slate-900">
                {assignedCount}
                {includesNewStudents(assignmentMode) ? (
                  <span className="ml-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600">
                    + new
                  </span>
                ) : null}
              </span>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs">
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
              By type
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {QUESTION_TYPES.map((type) => (
                <div
                  key={type}
                  className="rounded-lg bg-white px-2 py-1.5 text-center"
                >
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-slate-400">
                    {TYPE_LABELS[type]}
                  </span>
                  <span className="text-sm font-semibold text-slate-800">
                    {selectedByType[type]}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-3 text-[10px] font-bold uppercase tracking-wide text-slate-400">
              By difficulty
            </p>
            <div className="mt-1.5 space-y-1.5">
              {DIFFICULTIES.map((difficulty) => (
                <div
                  key={difficulty}
                  className="flex items-center justify-between"
                >
                  <span className="capitalize text-slate-600">{difficulty}</span>
                  <span className="font-semibold text-slate-800">
                    {selectedByDifficulty[difficulty]}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-2 border-t border-slate-200 pt-1.5 text-[11px] text-slate-400">
              Auto-pick chance for an average question:{" "}
              {Math.round(DIFFICULTY_PRIOR.moderate * 100)}%
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="btn-secondary w-full"
            >
              <Eye className="h-4 w-4" /> View as student
            </button>
            <SubmitButton
              name="intent"
              value="publish"
              pendingText="Publishing…"
            >
              <CheckCircle2 className="h-4 w-4" /> Publish test
            </SubmitButton>
            <SubmitButton
              name="intent"
              value="draft"
              variant="secondary"
              pendingText="Saving…"
            >
              Save as draft
            </SubmitButton>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-slate-400">
            {includesNewStudents(assignmentMode)
              ? "Publishing makes the test visible to the whole class, including students who join later. Drafts stay private."
              : "Publishing makes the test visible to assigned students immediately. Drafts stay private."}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-indigo-800">
            <Sparkles className="h-3.5 w-3.5" /> Adaptive difficulty
          </p>
          <p className="mt-1.5 text-xs leading-5 text-indigo-900/80">
            The difficulty shown here is the current bank rating. Once students finish
            and written answers are graded, ratings can shift automatically.
          </p>
        </div>

        <Link
          href="/admin/questions/new"
          className="flex items-center justify-between rounded-2xl border border-dashed border-slate-300 bg-white/60 p-4 text-sm font-semibold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-700"
        >
          Need another question?
          <ChevronRight className="h-4 w-4" />
        </Link>
      </aside>

      {previewOpen ? (
        <StudentTestPreview
          title={title}
          instructions={instructions}
          instructionsUrdu={instructionsUrdu}
          classLabel={previewClassLabel}
          scopeLabel={previewScopeLabel}
          durationMinutes={durationMinutes}
          shuffleQuestions={shuffleQuestions}
          showAnswers={showAnswers}
          availableFrom={availableFrom}
          availableUntil={availableUntil}
          questions={selected}
          totalMarks={totalMarks}
          onClose={closePreview}
        />
      ) : null}
    </form>
  );
}
