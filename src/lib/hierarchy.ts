import { db } from "@/lib/db";

export async function getHierarchyTree() {
  return db.schoolClass.findMany({
    orderBy: [{ name: "asc" }, { section: "asc" }],
    include: {
      subjects: {
        orderBy: { name: "asc" },
        include: {
          chapters: {
            orderBy: { name: "asc" },
            include: {
              topics: { orderBy: { name: "asc" } },
            },
          },
        },
      },
    },
  });
}

export type HierarchyTree = Awaited<ReturnType<typeof getHierarchyTree>>;
export type HierarchyClass = HierarchyTree[number];
export type HierarchySubject = HierarchyClass["subjects"][number];
export type HierarchyChapter = HierarchySubject["chapters"][number];
export type HierarchyTopic = HierarchyChapter["topics"][number];
