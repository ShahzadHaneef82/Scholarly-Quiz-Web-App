"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";

export function PrintControls({ autoPrint }: { autoPrint: boolean }) {
  useEffect(() => {
    if (!autoPrint) return;

    let cancelled = false;
    const print = () => {
      if (!cancelled) window.print();
    };

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (document.fonts?.ready) {
        void document.fonts.ready.then(print, print);
      } else {
        print();
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [autoPrint]);

  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      <Printer className="h-4 w-4" /> Print / Save as PDF
    </button>
  );
}
