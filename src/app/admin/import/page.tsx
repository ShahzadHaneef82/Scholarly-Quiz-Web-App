import Link from "next/link";
import { BookOpen, FileQuestion } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { SheetImportForm } from "@/components/sheet-import-form";

export const metadata = { title: "Import from sheet" };

type Tab = "curriculum" | "questions";

export default async function ImportPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const tab: Tab = params.tab === "questions" ? "questions" : "curriculum";

  const tabs: {
    id: Tab;
    step: string;
    title: string;
    description: string;
    icon: typeof BookOpen;
  }[] = [
    {
      id: "curriculum",
      step: "Step 1",
      title: "Curriculum",
      description: "Classes, sections, subjects, chapters and topics.",
      icon: BookOpen,
    },
    {
      id: "questions",
      step: "Step 2",
      title: "Questions",
      description: "MCQs, short answers and long answers for existing topics.",
      icon: FileQuestion,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Bulk import"
        title="Import from Google Sheets"
        description="Copy cells from Google Sheets or upload a CSV. Add your curriculum first, then add questions to those topics."
        action={
          <Link href="/admin/classes" className="btn-secondary">
            <BookOpen className="h-4 w-4" /> Manage curriculum
          </Link>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = item.id === tab;
          return (
            <Link
              key={item.id}
              href={`/admin/import?tab=${item.id}`}
              className={`rounded-2xl border p-4 transition ${
                active
                  ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-200"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    active ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="min-w-0">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-600">
                    {item.step}
                  </span>
                  <span className="mt-0.5 block text-sm font-bold text-slate-900">
                    {item.title}
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    {item.description}
                  </span>
                </span>
              </div>
            </Link>
          );
        })}
      </div>

      <SheetImportForm key={tab} kind={tab} />
    </>
  );
}
