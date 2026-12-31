import { type NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildQuestionsCsv } from "@/lib/question-csv";
import { questionFilterWhere } from "@/lib/question-filters";

export async function GET(request: NextRequest) {
  await requireAdmin();

  const searchParams = request.nextUrl.searchParams;
  const where = questionFilterWhere({
    classId: searchParams.get("classId") || undefined,
    subjectId: searchParams.get("subjectId") || undefined,
    chapterId: searchParams.get("chapterId") || undefined,
    topicId: searchParams.get("topicId") || undefined,
    type: searchParams.get("type") || undefined,
    difficulty: searchParams.get("difficulty") || undefined,
    priority: searchParams.get("priority") || undefined,
    syllabus: searchParams.get("syllabus") || undefined,
    q: searchParams.get("q") || undefined,
  });

  const questions = await db.question.findMany({
    where,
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
  });

  const csv = buildQuestionsCsv(questions);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="questions-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
