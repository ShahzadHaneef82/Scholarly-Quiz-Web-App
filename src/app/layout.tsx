import type { Metadata } from "next";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Scholarly — Student Testing System",
    template: "%s · Scholarly",
  },
  description:
    "A complete student testing platform with quizzes, manual grading, curriculum hierarchy, and adaptive question difficulty.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Browser extensions (VPN, PDF tools, etc.) can add attributes to <html>/<body>
  // before React hydrates. Suppress those root-level false-positive mismatches.
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "window.globalThis||(window.globalThis=window);",
          }}
        />
        <link
          rel="preload"
          href="/fonts/noto-nastaliq-urdu-arabic.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        {/* Synchronous on purpose: this must run before the Next.js chunks. */}
        {/* eslint-disable-next-line @next/next/no-sync-scripts */}
        <script src="/legacy-polyfills.js" />
      </head>
      <body className="min-h-screen" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
