"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

function safeReturn(value: FormDataEntryValue | null) {
  const path = typeof value === "string" ? value : "/admin/classes";
  return path.startsWith("/admin/classes") ? path : "/admin/classes";
}

function withMessage(path: string, key: "error" | "success", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(key, message);
  return `${base}?${params.toString()}`;
}

export async function createClass(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const name = String(formData.get("name") ?? "").trim();
  const section = String(formData.get("section") ?? "").trim();

  if (name.length < 2) {
    redirect(withMessage(returnTo, "error", "Class name must be at least 2 characters."));
  }

  const duplicate = await db.schoolClass.findFirst({
    where: { name, section: section || null },
  });
  if (duplicate) {
    redirect(withMessage(returnTo, "error", "That class already exists."));
  }

  await db.schoolClass.create({
    data: { name, section: section || null },
  });

  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Class created."));
}

export async function renameClass(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const section = String(formData.get("section") ?? "").trim();

  if (!id || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Enter a valid class name."));
  }

  await db.schoolClass.update({
    where: { id },
    data: { name, section: section || null },
  });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Class updated."));
}

export async function deleteClass(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");

  const counts = await db.schoolClass.findUnique({
    where: { id },
    select: {
      _count: { select: { subjects: true, tests: true, students: true } },
    },
  });

  if (!counts) redirect(withMessage(returnTo, "error", "Class not found."));
  if (
    counts._count.subjects > 0 ||
    counts._count.tests > 0 ||
    counts._count.students > 0
  ) {
    redirect(
      withMessage(
        returnTo,
        "error",
        "This class still has subjects, tests, or students. Remove them first.",
      ),
    );
  }

  await db.schoolClass.delete({ where: { id } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Class deleted."));
}

export async function createSubject(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const classId = String(formData.get("classId") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!classId || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Choose a class and enter a subject name."));
  }

  await db.subject.create({ data: { classId, name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Subject created."));
}

export async function renameSubject(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!id || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Enter a valid subject name."));
  }

  await db.subject.update({ where: { id }, data: { name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Subject updated."));
}

export async function deleteSubject(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");

  const counts = await db.subject.findUnique({
    where: { id },
    select: {
      _count: { select: { chapters: true } },
    },
  });

  if (!counts) redirect(withMessage(returnTo, "error", "Subject not found."));
  if (counts._count.chapters > 0) {
    redirect(
      withMessage(
        returnTo,
        "error",
        "This subject still has chapters. Remove them first.",
      ),
    );
  }

  await db.subject.delete({ where: { id } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Subject deleted."));
}

export async function createChapter(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const subjectId = String(formData.get("subjectId") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!subjectId || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Choose a subject and enter a chapter name."));
  }

  await db.chapter.create({ data: { subjectId, name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Chapter created."));
}

export async function renameChapter(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!id || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Enter a valid chapter name."));
  }

  await db.chapter.update({ where: { id }, data: { name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Chapter updated."));
}

export async function deleteChapter(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");

  const counts = await db.chapter.findUnique({
    where: { id },
    select: {
      _count: { select: { topics: true } },
    },
  });

  if (!counts) redirect(withMessage(returnTo, "error", "Chapter not found."));
  if (counts._count.topics > 0) {
    redirect(
      withMessage(
        returnTo,
        "error",
        "This chapter still has topics. Remove them first.",
      ),
    );
  }

  await db.chapter.delete({ where: { id } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Chapter deleted."));
}

export async function createTopic(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const chapterId = String(formData.get("chapterId") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!chapterId || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Choose a chapter and enter a topic name."));
  }

  await db.topic.create({ data: { chapterId, name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Topic created."));
}

export async function renameTopic(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");
  const name = String(formData.get("name") ?? "").trim();

  if (!id || name.length < 2) {
    redirect(withMessage(returnTo, "error", "Enter a valid topic name."));
  }

  await db.topic.update({ where: { id }, data: { name } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Topic updated."));
}

export async function deleteTopic(formData: FormData) {
  await requireAdmin();
  const returnTo = safeReturn(formData.get("returnTo"));
  const id = String(formData.get("id") ?? "");

  const counts = await db.topic.findUnique({
    where: { id },
    select: {
      _count: { select: { questions: true, testScopes: true } },
    },
  });

  if (!counts) redirect(withMessage(returnTo, "error", "Topic not found."));
  if (counts._count.questions > 0 || counts._count.testScopes > 0) {
    redirect(
      withMessage(
        returnTo,
        "error",
        "This topic still has questions or tests. Remove them first.",
      ),
    );
  }

  await db.topic.delete({ where: { id } });
  revalidatePath("/admin/classes");
  revalidatePath("/admin/tests/new");
  redirect(withMessage(returnTo, "success", "Topic deleted."));
}
