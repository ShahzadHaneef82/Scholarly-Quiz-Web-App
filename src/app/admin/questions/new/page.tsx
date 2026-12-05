import { BackLink, PageHeader } from "@/components/ui";
import { QuestionForm } from "@/components/question-form";
import { getHierarchyTree } from "@/lib/hierarchy";
import { requireAdmin } from "@/lib/auth";

export const metadata = { title: "New question" };

export default async function NewQuestionPage() {
  await requireAdmin();
  const hierarchy = await getHierarchyTree();

  return (
    <>
      <BackLink href="/admin/questions">Back to question bank</BackLink>
      <PageHeader
        eyebrow="Question bank"
        title="Create a question"
        description="Add a quiz question for instant grading, or a written question for manual review."
      />
      <QuestionForm hierarchy={hierarchy} />
    </>
  );
}
