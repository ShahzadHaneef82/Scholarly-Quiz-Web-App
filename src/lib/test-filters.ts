import type { Prisma } from "@prisma/client";

export const TEST_STATUS_FILTERS = [
  "all",
  "draft",
  "published",
  "closed",
] as const;

export type TestStatusFilter = (typeof TEST_STATUS_FILTERS)[number];

export type TestFilterParams = {
  status?: string | null;
  classId?: string;
  subjectId?: string;
};

export function resolveTestStatusFilter(
  status?: string | null,
): TestStatusFilter {
  return TEST_STATUS_FILTERS.find((value) => value === status) ?? "published";
}

export function testFilterWhere(
  params: TestFilterParams,
): Prisma.TestWhereInput {
  const status = resolveTestStatusFilter(params.status);

  return {
    ...(status === "all" ? {} : { status }),
    ...(params.classId ? { classId: params.classId } : {}),
    ...(params.subjectId
      ? {
          scopeTopics: {
            some: {
              topic: {
                chapter: {
                  subjectId: params.subjectId,
                },
              },
            },
          },
        }
      : {}),
  };
}

export function hasTestCurriculumFilters(
  params: Pick<TestFilterParams, "classId" | "subjectId">,
) {
  return Boolean(params.classId || params.subjectId);
}
