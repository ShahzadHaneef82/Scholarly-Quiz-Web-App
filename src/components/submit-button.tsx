"use client";

import { useFormStatus } from "react-dom";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  ghost: "btn-ghost",
  danger: "btn-danger",
};

export function SubmitButton({
  children,
  pendingText = "Saving…",
  variant = "primary",
  className = "",
  small = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  pendingText?: string;
  variant?: Variant;
  small?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || props.disabled}
      className={`${VARIANTS[variant]} ${small ? "btn-sm" : ""} ${className}`}
      {...props}
    >
      {pending ? pendingText : children}
    </button>
  );
}

export function ConfirmSubmit({
  children,
  message,
  pendingText = "Working…",
  variant = "danger",
  className = "",
  small = true,
}: {
  children: ReactNode;
  message: string;
  pendingText?: string;
  variant?: Variant;
  className?: string;
  small?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
      className={`${VARIANTS[variant]} ${small ? "btn-sm" : ""} ${className}`}
    >
      {pending ? pendingText : children}
    </button>
  );
}
