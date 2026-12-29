"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useFormStatus } from "react-dom";
import { createPortal } from "react-dom";
import { AlertTriangle, XCircle } from "lucide-react";
import { closeTest } from "@/actions/tests";

function CloseSubmitButton({
  disabled,
  onComplete,
}: {
  disabled: boolean;
  onComplete: () => void;
}) {
  const { pending } = useFormStatus();
  const wasPending = useRef(false);

  useEffect(() => {
    if (pending) {
      wasPending.current = true;
      return;
    }
    if (wasPending.current) {
      wasPending.current = false;
      onComplete();
    }
  }, [pending, onComplete]);

  return (
    <button
      type="submit"
      disabled={disabled || pending}
      className="btn-danger w-full sm:w-auto"
    >
      <XCircle className="h-4 w-4" />
      {pending ? "Closing…" : "Close test"}
    </button>
  );
}

export function CloseTestDialog({
  testId,
  testTitle,
}: {
  testId: string;
  testTitle: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const matches = confirmation.trim().toLowerCase() === "close";

  const closeDialog = useCallback(() => {
    setOpen(false);
    setConfirmation("");
  }, []);

  useEffect(() => {
    if (!open) return;

    inputRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDialog();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closeDialog]);

  return (
    <>
      <button
        type="button"
        className="btn-secondary"
        onClick={() => {
          setConfirmation("");
          setOpen(true);
        }}
      >
        <XCircle className="h-4 w-4" /> Close test
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <button
                type="button"
                aria-label="Cancel closing test"
                className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
                onClick={closeDialog}
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="close-test-title"
                aria-describedby="close-test-description"
                className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-2xl"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
                    <AlertTriangle className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      id="close-test-title"
                      className="text-base font-semibold text-slate-900"
                    >
                      Close this test?
                    </h2>
                    <p
                      id="close-test-description"
                      className="mt-1 text-sm leading-6 text-slate-500"
                    >
                      <span className="font-medium text-slate-700">
                        {testTitle}
                      </span>{" "}
                      will be closed. Students will no longer be able to start
                      it. Existing attempts and results are kept.
                    </p>
                  </div>
                </div>

                <form action={closeTest} className="mt-5">
                  <input type="hidden" name="testId" value={testId} />
                  <label
                    htmlFor="close-test-confirmation"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Type{" "}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-semibold text-slate-800">
                      close
                    </span>{" "}
                    to confirm
                  </label>
                  <input
                    ref={inputRef}
                    id="close-test-confirmation"
                    name="confirmation"
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    className="input mt-2"
                    placeholder="close"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                  />
                  <p className="hint">
                    This action cannot be undone from this page.
                  </p>

                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      className="btn-secondary w-full sm:w-auto"
                      onClick={closeDialog}
                    >
                      Cancel
                    </button>
                    <CloseSubmitButton
                      disabled={!matches}
                      onComplete={closeDialog}
                    />
                  </div>
                </form>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
