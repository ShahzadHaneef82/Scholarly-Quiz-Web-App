import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { normalizePriority, priorityLabel } from "@/lib/question-priority";
import { normalizeSyllabus, syllabusLabel } from "@/lib/question-syllabus";

type Tone = "slate" | "indigo" | "green" | "amber" | "red" | "blue" | "violet";

const TONES: Record<Tone, string> = {
  slate: "bg-slate-100 text-slate-700",
  indigo: "bg-indigo-50 text-indigo-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-red-50 text-red-700",
  blue: "bg-sky-50 text-sky-700",
  violet: "bg-violet-50 text-violet-700",
};

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: Tone;
}) {
  return <span className={`badge ${TONES[tone]}`}>{children}</span>;
}

export function DifficultyBadge({ difficulty }: { difficulty: string }) {
  const tone: Tone =
    difficulty === "easy" ? "green" : difficulty === "difficult" ? "red" : "amber";
  const label =
    difficulty === "easy"
      ? "Easy"
      : difficulty === "difficult"
        ? "Difficult"
        : "Moderate";
  return <Badge tone={tone}>{label}</Badge>;
}

export function PriorityBadge({ priority }: { priority: string }) {
  const value = normalizePriority(priority);
  const tone: Tone =
    value === "board" ? "violet" : value === "important" ? "amber" : "slate";
  return <Badge tone={tone}>{priorityLabel(value)}</Badge>;
}

export function SyllabusBadge({ syllabus }: { syllabus: string }) {
  const value = normalizeSyllabus(syllabus);
  const tone: Tone = value === "alp" ? "violet" : "blue";
  return <Badge tone={tone}>{syllabusLabel(value)}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    draft: { tone: "slate", label: "Draft" },
    published: { tone: "green", label: "Published" },
    closed: { tone: "red", label: "Closed" },
    in_progress: { tone: "blue", label: "In progress" },
    grading: { tone: "amber", label: "Awaiting grading" },
    graded: { tone: "green", label: "Graded" },
  };
  const item = map[status] ?? { tone: "slate" as Tone, label: status };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function ScoreBar({
  percentage,
  className = "",
}: {
  percentage: number | null;
  className?: string;
}) {
  if (percentage == null) {
    return <span className="text-xs text-slate-400">—</span>;
  }

  const value = Math.max(0, Math.min(100, percentage));
  const color =
    value >= 75 ? "bg-emerald-500" : value >= 40 ? "bg-amber-500" : "bg-red-500";

  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span className="block h-2 min-w-[64px] flex-1 overflow-hidden rounded-full bg-slate-100">
        <span
          className={`block h-full rounded-full ${color}`}
          style={{ width: `${Math.max(value > 0 ? 4 : 0, value)}%` }}
        />
      </span>
      <span className="w-10 shrink-0 text-right text-xs font-semibold text-slate-700">
        {Math.round(value)}%
      </span>
    </span>
  );
}

export function TypeBadge({ type }: { type: string }) {
  const map: Record<string, { tone: Tone; label: string }> = {
    mcq: { tone: "indigo", label: "MCQ" },
    short: { tone: "violet", label: "Short" },
    long: { tone: "blue", label: "Long" },
  };
  const item = map[type] ?? { tone: "slate" as Tone, label: type };
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-slate-500">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "indigo",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: Tone;
}) {
  return (
    <div className="card card-pad">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
        </div>
        {Icon ? (
          <div className={`rounded-xl p-2.5 ${TONES[tone]}`}>
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon ? (
        <div className="mb-4 rounded-2xl bg-slate-100 p-3 text-slate-400">
          <Icon className="h-6 w-6" />
        </div>
      ) : null}
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm leading-6 text-slate-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Alert({
  tone = "amber",
  children,
}: {
  tone?: "amber" | "red" | "green" | "blue" | "indigo";
  children: ReactNode;
}) {
  const map = {
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    red: "border-red-200 bg-red-50 text-red-800",
    green: "border-emerald-200 bg-emerald-50 text-emerald-800",
    blue: "border-sky-200 bg-sky-50 text-sky-800",
    indigo: "border-indigo-200 bg-indigo-50 text-indigo-800",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 text-sm leading-6 ${map[tone]}`}>
      {children}
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
    >
      <span aria-hidden>←</span>
      {children}
    </Link>
  );
}
