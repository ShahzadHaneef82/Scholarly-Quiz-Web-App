"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { assignStudentToOpenClassTests } from "@/lib/class-assignments";
import { db } from "@/lib/db";

const createSchema = z.object({
  name: z.string().trim().min(2, "Enter the student's full name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  classId: z.string().min(1, "Choose a class."),
});

const updateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2, "Enter the student's full name."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().optional(),
  classId: z.string().min(1, "Choose a class."),
  active: z.boolean(),
});

function withMessage(path: string, key: "error" | "success", message: string) {
  const [base, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  params.set(key, message);
  return `${base}?${params.toString()}`;
}

export async function createStudent(formData: FormData) {
  await requireAdmin();

  const parsed = createSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    classId: String(formData.get("classId") ?? ""),
  });

  if (!parsed.success) {
    redirect(
      withMessage(
        "/admin/students",
        "error",
        parsed.error.issues[0]?.message ?? "Check the form.",
      ),
    );
  }

  const data = parsed.data;
  const schoolClass = await db.schoolClass.findUnique({
    where: { id: data.classId },
  });
  if (!schoolClass) {
    redirect(withMessage("/admin/students", "error", "Class not found."));
  }

  const existing = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });
  if (existing) {
    redirect(
      withMessage("/admin/students", "error", "That email address is already in use."),
    );
  }

  const student = await db.user.create({
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash: await hashPassword(data.password),
      role: "student",
      classId: data.classId,
    },
  });

  await assignStudentToOpenClassTests(student.id, student.classId);

  revalidatePath("/admin/students");
  revalidatePath("/student");
  redirect(withMessage("/admin/students", "success", "Student account created."));
}

export async function updateStudent(formData: FormData) {
  await requireAdmin();

  const parsed = updateSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    classId: String(formData.get("classId") ?? ""),
    active: formData.get("active") === "on",
  });

  if (!parsed.success) {
    const id = String(formData.get("id") ?? "");
    redirect(
      withMessage(
        `/admin/students/${id}/edit`,
        "error",
        parsed.error.issues[0]?.message ?? "Check the form.",
      ),
    );
  }

  const data = parsed.data;
  const student = await db.user.findUnique({ where: { id: data.id } });
  if (!student || student.role !== "student") {
    redirect(withMessage("/admin/students", "error", "Student not found."));
  }

  const duplicate = await db.user.findUnique({
    where: { email: data.email.toLowerCase() },
  });
  if (duplicate && duplicate.id !== data.id) {
    redirect(
      withMessage(
        `/admin/students/${data.id}/edit`,
        "error",
        "That email address is already in use.",
      ),
    );
  }

  const schoolClass = await db.schoolClass.findUnique({
    where: { id: data.classId },
  });
  if (!schoolClass) {
    redirect(
      withMessage(`/admin/students/${data.id}/edit`, "error", "Class not found."),
    );
  }

  const updatedStudent = await db.user.update({
    where: { id: data.id },
    data: {
      name: data.name,
      email: data.email.toLowerCase(),
      classId: data.classId,
      active: data.active,
      ...(data.password && data.password.length > 0
        ? { passwordHash: await hashPassword(data.password) }
        : {}),
    },
  });

  if (updatedStudent.active) {
    await assignStudentToOpenClassTests(updatedStudent.id, updatedStudent.classId);
  }

  revalidatePath("/admin/students");
  revalidatePath(`/admin/students/${data.id}`);
  revalidatePath(`/admin/students/${data.id}/edit`);
  revalidatePath("/student");
  redirect(withMessage("/admin/students", "success", "Student updated."));
}

export async function deleteStudent(studentId: string) {
  await requireAdmin();

  const student = await db.user.findUnique({
    where: { id: studentId },
    select: {
      role: true,
      _count: { select: { attempts: true } },
    },
  });

  if (!student || student.role !== "student") {
    redirect("/admin/students?error=Student+not+found.");
  }
  if (student._count.attempts > 0) {
    redirect(
      "/admin/students?error=This+student+has+test+results.+Deactivate+the+account+instead+of+deleting+it.",
    );
  }

  await db.user.delete({ where: { id: studentId } });
  revalidatePath("/admin/students");
  redirect("/admin/students?success=Student+deleted.");
}
