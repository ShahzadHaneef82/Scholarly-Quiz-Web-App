"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, KeyRound, LockKeyhole } from "lucide-react";
import { changePasswordAction, type ChangePasswordState } from "@/actions/auth";
import { SubmitButton } from "@/components/submit-button";

const initialState: ChangePasswordState = {};

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, initialState);
  const [showPasswords, setShowPasswords] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={action} className="space-y-5">
      {state.error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {state.error}
        </div>
      ) : null}

      {state.success ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {state.success}
        </div>
      ) : null}

      <div>
        <label className="label" htmlFor="currentPassword">
          Current password
        </label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="currentPassword"
            name="currentPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="current-password"
            required
            placeholder="Enter your current password"
            className="input pl-10"
          />
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="newPassword">
            New password
          </label>
          <input
            id="newPassword"
            name="newPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder="At least 8 characters"
            className="input"
          />
        </div>
        <div>
          <label className="label" htmlFor="confirmPassword">
            Confirm new password
          </label>
          <input
            id="confirmPassword"
            name="confirmPassword"
            type={showPasswords ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={72}
            placeholder="Repeat the new password"
            className="input"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setShowPasswords((value) => !value)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-indigo-600"
        >
          {showPasswords ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          {showPasswords ? "Hide passwords" : "Show passwords"}
        </button>

        <SubmitButton pendingText="Updating…">
          <KeyRound className="h-4 w-4" />
          Update password
        </SubmitButton>
      </div>
    </form>
  );
}
