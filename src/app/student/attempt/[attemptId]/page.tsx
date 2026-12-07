import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { attemptDeadline, remainingSeconds } from "@/lib/attempts";
import { parseOptions } from "@/lib/format";
import { bilingualHtml } from "@/lib/bilingual-html";
import { TestRunner, type RunnerQuestion } from "@/components/test-runner";

export const metadata = { title: "Taking test" };

export default async function AttemptPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const student = await requireStudent();
  const { attemptId } = await params;
  const query = await searchParams;

  const attempt = await db.attempt.findUnique({
    where: { id: attemptId },
    include: {
      test: {
        include: {
          class: true,
          questions: {
            include: { question: true },
          },
        },
      },
      answers: true,
    },
  });

  if (!attempt || attempt.studentId !== student.id) notFound();
  if (attempt.status !== "in_progress") {
    redirect(`/student/results/${attempt.id}`);
  }

  const testQuestionById = new Map(
    attempt.test.questions.map((item) => [item.questionId, item]),
  );

  let order: string[] = [];
  try {
    const parsed = JSON.parse(attempt.questionOrder);
    if (Array.isArray(parsed)) order = parsed.map(String);
  } catch {
    order = [];
  }

  if (order.length === 0) {
    order = attempt.test.questions.map((item) => item.questionId);
  }

  const questions: RunnerQuestion[] = order
    .map((questionId) => {
      const item = testQuestionById.get(questionId);
      if (!item) return null;
      const question = item.question;
      const options = parseOptions(question.options);
      const optionsUrdu = parseOptions(question.optionsUrdu);
      return {
        id: question.id,
        promptHtml: bilingualHtml(question.prompt, question.promptUrdu),
        type: question.type,
        marks: item.marks ?? question.marks,
        optionsHtml: options.map((option, index) =>
          bilingualHtml(option, optionsUrdu[index]),
        ),
      };
    })
    .filter((question): question is RunnerQuestion => question !== null);

  const initialAnswers: Record<
    string,
    { selectedOption: string | null; answerText: string | null }
  > = {};
  for (const answer of attempt.answers) {
    initialAnswers[answer.questionId] = {
      selectedOption: answer.selectedOption,
      answerText: answer.answerText,
    };
  }

  const deadline = attemptDeadline(attempt.startedAt, attempt.test.durationMinutes);
  const now = new Date();

  return (
    <TestRunner
      attemptId={attempt.id}
      testTitle={attempt.test.title}
      className={attempt.test.class.name}
      durationMinutes={attempt.test.durationMinutes}
      deadline={deadline.toISOString()}
      serverNow={now.toISOString()}
      initialRemaining={remainingSeconds(deadline, now)}
      questions={questions}
      initialAnswers={initialAnswers}
      initialError={query.error}
    />
  );
}
