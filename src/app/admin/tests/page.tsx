import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  Clock3,
  Plus,
  Printer,
  Sparkles,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { getHierarchyTree } from "@/lib/hierarchy";
import {
  Alert,
  Badge,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/ui";
import { formatDate, formatMarks } from "@/lib/format";
import { primarySubject, summarizeScope } from "@/lib/scope";
import { includesNewStudents } from "@/lib/test-assignment";
import {
  hasTestCurriculumFilters,
  resolveTestStatusFilter,
  testFilterWhere,
} from "@/lib/test-filters";
import { TestFilters } from "./test-filters";

export const metadata = { title: "Tests" };

type Search = {
  status?: string;
  classId?: string;
  subjectId?: string;
  success?: string;
  error?: string;
};

export default async function TestsPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const hierarchy = await getHierarchyTree();
  const classes = hierarchy.map((schoolClass) => ({
    id: schoolClass.id,
    name: schoolClass.name,
    section: schoolClass.section,
    subjects: schoolClass.subjects.map((subject) => ({
      id: subject.id,
      name: subject.name,
    })),
  }));
  const status = resolveTestStatusFilter(params.status);
  const filtered = hasTestCurriculumFilters(params);

  const tests = await db.test.findMany({
    where: testFilterWhere(params),
    orderBy: { createdAt: "desc" },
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
      _count: { select: { questions: true, assignments: true, attempts: true } },
    },
  });

  const groupsById = new Map<
    string,
    { id: string; name: string; classLabel: string; tests: typeof tests }
  >();
  for (const test of tests) {
    const subject = primarySubject(test.scopeTopics);
    const classLabel = `${test.class.name}${
      test.class.section ? ` — ${test.class.section}` : ""
    }`;
    const key = `${subject.id}:${test.classId}`;
    let group = groupsById.get(key);
    if (!group) {
      group = { id: key, name: subject.name, classLabel, tests: [] };
      groupsById.set(key, group);
    }
    group.tests.push(test);
  }

  const groups = [...groupsById.values()].sort((left, right) => {
    if (left.name === "Multiple subjects") return 1;
    if (right.name === "Multiple subjects") return -1;
    return (
      left.name.localeCompare(right.name) ||
      left.classLabel.localeCompare(right.classLabel, undefined, { numeric: true })
    );
  });

  const tabs = [
    { value: "all", label: "All tests" },
    { value: "draft", label: "Drafts" },
    { value: "published", label: "Published" },
    { value: "closed", label: "Closed" },
  ];

  const tabHref = (value: string) => {
    const next = new URLSearchParams();
    if (params.classId) next.set("classId", params.classId);
    if (params.subjectId) next.set("subjectId", params.subjectId);
    if (value !== "published") next.set("status", value);
    const query = next.toString();
    return query ? `/admin/tests?${query}` : "/admin/tests";
  };

  return (
    <>
      <PageHeader
        eyebrow="Assessments"
        title="Tests"
        description="Build assessments in two ways: choose questions yourself, or ask for a mix of easy, moderate, and difficult questions."
        action={
          <Link href="/admin/tests/new" className="btn-primary">
            <Plus className="h-4 w-4" /> Create test
          </Link>
        }
      />

      {params.success ? (
        <div className="mb-5"><Alert tone="green">{params.success}</Alert></div>
      ) : null}
      {params.error ? (
        <div className="mb-5"><Alert tone="red">{params.error}</Alert></div>
      ) : null}

      <TestFilters
        key={[params.classId, params.subjectId].join("|")}
        classes={classes}
        classId={params.classId}
        subjectId={params.subjectId}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = status === tab.value;
          return (
            <Link
              key={tab.value}
              href={tabHref(tab.value)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {tests.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={ClipboardCheck}
            title={filtered ? "No tests match these filters" : "No tests here yet"}
            description="Create a test, add questions automatically by difficulty or pick them manually, then publish it to a class."
            action={
              <Link href="/admin/tests/new" className="btn-primary">
                <Plus className="h-4 w-4" /> Create test
              </Link>
            }
          />
        </div>
      ) : (
        <div className="card divide-y divide-slate-200 overflow-hidden">
          {groups.map((group) => (
            <section key={group.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      {group.name}
                    </h2>
                    <span className="text-xs text-slate-400">
                      {group.tests.length} test
                      {group.tests.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{group.classLabel}</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th className="w-[38%]">Test</th>
                      <th>Scope</th>
                      <th>Build mode</th>
                      <th>Questions</th>
                      <th>Assigned</th>
                      <th>Status</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.tests.map((test) => (
                      <tr key={test.id}>
                        <td>
                          <Link
                            href={`/admin/tests/${test.id}`}
                            className="font-semibold text-slate-900 hover:text-indigo-600"
                          >
                            {test.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {formatMarks(test.totalMarks)} marks ·{" "}
                            {test.durationMinutes} min · {formatDate(test.createdAt)}
                          </p>
                        </td>
                        <td>
                          <p className="text-sm font-medium text-slate-700">
                            {test.class.name}
                            {test.class.section ? ` — ${test.class.section}` : ""}
                          </p>
                          <p className="text-xs text-slate-500">
                            {summarizeScope(test.scopeTopics).label}
                          </p>
                        </td>
                        <td>
                          {test.mode === "auto" ? (
                            <Badge tone="violet">
                              <Sparkles className="h-3 w-3" /> Auto mix
                            </Badge>
                          ) : (
                            <Badge tone="slate">Manual</Badge>
                          )}
                        </td>
                        <td>
                          <p className="font-medium">{test._count.questions}</p>
                          <p className="text-xs text-slate-400">
                            {test._count.attempts} attempt
                            {test._count.attempts === 1 ? "" : "s"}
                          </p>
                        </td>
                        <td>
                          {includesNewStudents(test.assignmentMode) ? (
                            <span
                              className="inline-flex items-center gap-1.5 text-sm"
                              title="Whole class, including students who join later"
                            >
                              <Users className="h-3.5 w-3.5 text-slate-400" />
                              Class
                              <span className="rounded bg-indigo-50 px-1 py-0.5 text-[10px] font-semibold text-indigo-600">
                                + new
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-sm">
                              <Users className="h-3.5 w-3.5 text-slate-400" />
                              {test._count.assignments}
                            </span>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={test.status} />
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-3">
                            {test._count.questions > 0 ? (
                              <Link
                                href={`/admin/tests/${test.id}/print?print=1`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-600"
                                title="Open a print-ready question paper"
                              >
                                <Printer className="h-3.5 w-3.5" /> PDF
                              </Link>
                            ) : null}
                            <Link
                              href={`/admin/tests/${test.id}`}
                              className="inline-flex items-center gap-1 text-sm font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                              Open <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      )}

      <div className="mt-5 flex items-center gap-2 text-xs text-slate-400">
        <Clock3 className="h-3.5 w-3.5" />
        Published tests are visible to assigned students until closed or past their
        availability window.
      </div>
    </>
  );
}
