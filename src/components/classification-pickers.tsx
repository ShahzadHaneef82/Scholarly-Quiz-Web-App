"use client";

type PickerOption = {
  value: string;
  label: string;
  activeClass: string;
};

function ChoiceGroup({
  name,
  label,
  value,
  options,
  onChange,
  compact = false,
}: {
  name: string;
  label: string;
  value: string;
  options: PickerOption[];
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid ${
        options.length === 2 ? "grid-cols-2" : "grid-cols-3"
      } ${compact ? "gap-1" : "gap-2"}`}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <label
            key={option.value}
            className={`flex cursor-pointer items-center justify-center border text-center font-semibold transition focus-within:ring-2 focus-within:ring-indigo-300 ${
              compact
                ? "rounded-lg px-2 py-1 text-[11px]"
                : "rounded-xl px-2 py-2.5 text-xs sm:text-sm"
            } ${
              selected
                ? option.activeClass
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={selected}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        );
      })}
    </div>
  );
}

const DIFFICULTY_OPTIONS: PickerOption[] = [
  {
    value: "easy",
    label: "Easy",
    activeClass: "border-emerald-500 bg-emerald-50 text-emerald-800",
  },
  {
    value: "moderate",
    label: "Moderate",
    activeClass: "border-amber-500 bg-amber-50 text-amber-800",
  },
  {
    value: "difficult",
    label: "Difficult",
    activeClass: "border-red-500 bg-red-50 text-red-800",
  },
];

const PRIORITY_OPTIONS: PickerOption[] = [
  {
    value: "board",
    label: "Board",
    activeClass: "border-violet-500 bg-violet-50 text-violet-800",
  },
  {
    value: "important",
    label: "Important",
    activeClass: "border-amber-500 bg-amber-50 text-amber-800",
  },
  {
    value: "normal",
    label: "Normal",
    activeClass: "border-slate-500 bg-slate-100 text-slate-800",
  },
];

const SYLLABUS_OPTIONS: PickerOption[] = [
  {
    value: "full",
    label: "Full",
    activeClass: "border-sky-500 bg-sky-50 text-sky-800",
  },
  {
    value: "alp",
    label: "ALP",
    activeClass: "border-rose-500 bg-rose-50 text-rose-800",
  },
];

export function DifficultyPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <ChoiceGroup
      name="difficulty"
      label="Difficulty"
      value={value}
      options={DIFFICULTY_OPTIONS}
      onChange={onChange}
      compact={compact}
    />
  );
}

export function PriorityPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <ChoiceGroup
      name="priority"
      label="Classification"
      value={value}
      options={PRIORITY_OPTIONS}
      onChange={onChange}
      compact={compact}
    />
  );
}

export function SyllabusPicker({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  return (
    <ChoiceGroup
      name="syllabus"
      label="Full or ALP"
      value={value}
      options={SYLLABUS_OPTIONS}
      onChange={onChange}
      compact={compact}
    />
  );
}
