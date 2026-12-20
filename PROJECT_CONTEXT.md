# PROJECT_CONTEXT.md — Scholarly (Student Testing System)

> Verified findings from source-code analysis. This document reflects the actual codebase as of the review date; it is regenerated when architecture changes materially.

---

## 1. Project Overview

**Name:** Scholarly — Student Testing System  
**Package name:** `student-testing-system`  
**Purpose:** A full-stack testing platform for schools. Teachers build tests from a curriculum-aligned question bank (MCQ, short answer, long answer), students take them with a timer and autosave, and written answers are graded manually before results are released. Includes adaptive question difficulty that auto-updates from graded attempts unless locked by a teacher.

**Primary users:** Teachers (admin role) and students.  
**Deployment target:** Vercel + Supabase (PostgreSQL).  
**Local DB:** Prisma dev.db (SQLite file, git-ignored, used as a local experiment/migration backup; not supported on Vercel).

---

## 2. Technology Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | Next.js | 16.4.6 | App Router, Server Actions |
| Language | TypeScript | ^5 | Type safety |
| Runtime | Node.js | 20.9+ (developed on 24) | Server |
| Styling | Tailwind CSS | ^3.4.17 | Utility-first CSS |
| ORM | Prisma | 6.19.3 | PostgreSQL data access |
| Database | PostgreSQL (Supabase) | — | Production data |
| Auth | Custom cookie sessions + bcryptjs | 3.0.3 | SHA-256 hashed session tokens, HTTP-only `sts_session` cookie |
| Validation | Zod | 4.6.7 | Form/action input validation |
| Maths rendering | KaTeX | ^0.19.1 | LaTeX in questions/answers (server-rendered HTML via `bilingual-html.ts`) |
| Icons | lucide-react | ^1.83.0 | UI icons |
| Testing | Vitest | ^5.1.2 | Unit tests for lib modules |
| Lint | ESLint | ^9 | `eslint-config-next` |
| Build tool | webpack | — | Next.js webpack build (`--webpack` flag in scripts) |

**Dev dependencies:** `@types/node`, `@types/react`, `@types/react-dom`, `autoprefixer`, `eslint-config-next`, `postcss`, `tailwindcss`, `tsx`, `vitest`.

---

## 3. Folder Structure & Important Files

```
prisma/
  schema.prisma   # Full data model (15 models)
  seed.ts         # Demo data seeder (admin + 6 students, curriculum, 51 questions, 5 tests, 2 attempts)
  dev.db          # Local SQLite file (git-ignored; local experiment / migration backup)
src/
  actions/        # Server Actions ("use server")
    auth.ts       # loginAction, changePasswordAction, logoutAction
    curriculum.ts # create/rename/delete Class, Subject, Chapter, Topic
    questions.ts  # saveQuestion, deleteQuestion
    tests.ts      # createTest, publishTest, addStudentsToTest, closeTest, deleteTest, setNewStudentsOption, addNewClassStudents
    grading.ts    # saveGrades (finalizes attempts)
    import.ts     # importCurriculumSheet, importQuestionSheet (CSV/TSV bulk import)
    attempts.ts   # startTestAction, saveAnswerAction, submitTestAction
    students.ts   # createStudent, updateStudent, deleteStudent
  app/            # Next.js App Router
    layout.tsx    # Root layout (Katex CSS, legacy polyfills, metadata)
    page.tsx      # Root redirect to /login, /admin, or /student by role
    login/
      page.tsx    # Login page
    admin/
      layout.tsx  # requireAdmin guard + DashboardShell
      page.tsx    # Admin dashboard (stats, recent tests/attempts/questions)
      classes/    # Curriculum hierarchy management
      questions/  # Question bank (list, new, edit, export)
      tests/      # Test management (list, new, [id] detail, [id]/print)
      grading/    # Manual grading queue ([attemptId] detail)
      students/   # Student account management ([id] detail)
      import/     # Bulk CSV/TSV import
      account/    # Admin password change
    student/
      layout.tsx  # requireStudent guard + DashboardShell
      page.tsx    # Student dashboard (assigned tests grouped by subject)
      tests/[id]/ # Test instructions & start
      attempt/[attemptId]/ # Test runner (timer, autosave, submit)
      results/    # Results list + [attemptId] detail
  components/     # Shared UI components
    ui.tsx        # Base UI primitives (Badge, PageHeader, StatCard, etc.)
    dashboard-shell.tsx  # Shared admin/student shell
    login-form.tsx, change-password-form.tsx
    test-builder.tsx, test-runner.tsx
    question-form.tsx, question-filters.tsx
    sheet-import-form.tsx, print-controls.tsx
    math-text.tsx, bilingual-text.tsx
    subject-chapter-performance.tsx, mobile-menu.tsx, page-skeleton.tsx, submit-button.tsx
  lib/            # Pure library modules (+ .test.ts files)
    db.ts         # Singleton PrismaClient
    auth.ts       # Session/cookie auth (getCurrentUser, requireAdmin, requireStudent, createSession, destroySession, hashPassword, verifyPassword)
    difficulty.ts # Adaptive difficulty engine (Bayesian-smoothed p-value)
    selection.ts  # Question auto-selection by type + difficulty
    scope.ts      # Test scope summarization (primarySubject, summarizeScope)
    performance.ts# Student performance aggregation by subject/chapter/topic
    attempts.ts   # startAttempt, saveAttemptAnswer, submitAttempt, finalizeAttempt
    hierarchy.ts  # Curriculum hierarchy tree query
    format.ts     # Date/marks/percent formatting, parseOptions
    math-text.ts  # LaTeX prose/math segmenter
    bilingual-html.ts # Server-rendered bilingual KaTeX HTML
    question-csv.ts # CSV export for questions
    sheet.ts      # CSV/TSV sheet parser (delimiter detection, header aliases)
    question-filters.ts # Prisma where builder for question lists
    class-assignments.ts # Whole-class test assignment sync
    test-assignment.ts # Assignment mode helpers
public/
  templates/      # Downloadable CSV import templates
  legacy-polyfills.js # ES5 shims for old Android tablet (globalThis, fetch credentials, Array.flat, etc.)
data/
  chemistry9-curriculum.csv   # Importable curriculum (Class 9 Chemistry)
  chemistry9-questions.csv    # Importable questions (bilingual English/Urdu)
scripts/
  cleanup-demo.ts   # Dry-run/delete demo data after real import
.next/            # Build output (git-ignored)
.vercel/          # Vercel project link metadata (git-ignored)
.env              # Local env (git-ignored; contains VERCEL_OIDC_TOKEN from Vercel CLI)
.env.local        # Local env override (git-ignored; VERCEL_OIDC_TOKEN)
.env.example      # Template for DATABASE_URL / DIRECT_URL (committed)
```

---

## 4. Application Architecture

**Pattern:** Next.js App Router with Server Actions. All mutations go through `"use server"` action functions in `src/actions/`. Page components are async Server Components that call `requireAdmin()`/`requireStudent()`/`getCurrentUser()` for authorization. No API routes; no middleware. Route guards live in layout components.

**Data flow:**
1. Browser submits a form → Next.js Server Action → validates with Zod → checks auth → Prisma query to PostgreSQL → revalidatePath + redirect.
2. Reads happen directly in Server Components via `db` (PrismaClient singleton).
3. Session: HTTP-only `sts_session` cookie contains a random token; only SHA-256 hash stored in `Session` table; expires after 7 days; `secure` flag only when `x-forwarded-proto` is HTTPS in production.

**No middleware** — authorization is enforced per-layout and per-action.

---

## 5. Frontend Architecture

- **Server Components** for all pages (async, data fetched directly with Prisma).
- **Client components** only where interactivity is needed (test runner timer, form state, import UI). Marked with `"use client"`.
- **Styling:** Tailwind CSS 3.4 with custom spacing/opacity extensions in `tailwind.config.ts`.
- **UI primitives:** `src/components/ui.tsx` exports Badge, PageHeader, StatCard, StatusBadge, DifficultyBadge, TypeBadge, EmptyState, etc.
- **Layout shells:** `dashboard-shell.tsx` shared by admin and student layouts (nav, user info, logout).
- **Bilingual support:** English + Urdu. Urdu rendered with `dir="rtl" lang="ur"`; optional Urdu fields on questions, tests, options, model answers, explanations.
- **Maths:** KaTeX rendered on the server via `bilingual-html.ts` → static HTML injected into client components, so the client bundle does not include KaTeX.
- **Legacy support:** `public/legacy-polyfills.js` (ES5 shims) and Next.js webpack `globalThis → window` substitution for Chrome 64 (Android 5.1 tablets).
- **Routing:** App Router file-system routes. Root page redirects by role. No client-side routing library.

---

## 6. Backend & API Architecture

- **No REST/GraphQL API routes.** All logic is in Next.js Server Actions (`src/actions/`).
- **Database client:** `src/lib/db.ts` — singleton PrismaClient with dev-mode global caching to avoid hot-reload connection exhaustion.
- **Auth layer:** `src/lib/auth.ts` — cookie-based sessions, bcrypt password hashing, role-based guards (`requireAdmin`, `requireStudent`, `requireUser`).
- **Business logic in `src/lib/`:** difficulty engine, question auto-selection, scope summarization, performance aggregation, attempt lifecycle (start/save/submit/finalize), sheet parsing, curriculum hierarchy.
- **Validation:** Zod schemas in each action file.
- **Error handling:** Actions return `{ error: string }` state or redirect with `?error=`/`?success=` query params. No global error boundary beyond Next.js conventions.

---

## 7. Database Schema & Relationships

**Provider:** PostgreSQL (`prisma/schema.prisma`, `@prisma/client` 6.19.3)

### Models & Relationships

| Model | Key Fields | Relationships |
|-------|-----------|---------------|
| `User` | id, name, email(@unique), passwordHash, role (admin\|student), active, classId | class → SchoolClass; sessions, attempts, assignments, createdQuestions, createdTests, gradedAnswers, difficultyChanges |
| `Session` | id, tokenHash(@unique), userId, expiresAt | user → User (Cascade) |
| `SchoolClass` | id, name, section? | subjects, students (User), tests |
| `Subject` | id, classId, name | class (Cascade), chapters |
| `Chapter` | id, subjectId, name | subject (Cascade), topics |
| `Topic` | id, chapterId, name | chapter (Restrict), questions, testScopes |
| `Question` | id, topicId, type (mcq\|short\|long), prompt, promptUrdu?, options?(JSON), optionsUrdu?(JSON), correctOption?(zero-based index), modelAnswer?, modelAnswerUrdu?, explanation?, explanationUrdu?, marks (Float, default 1), difficulty (easy\|moderate\|difficult, default moderate), difficultyLocked, difficultySource (admin\|auto), attemptCount, signalSum, correctCount, pValue?, createdById? | topic (Restrict), createdBy → User (SetNull), testQuestions, answers, difficultyHistory |
| `QuestionDifficultyHistory` | id, questionId, oldDifficulty, newDifficulty, source, pValue?, attemptCount, changedById?, createdAt | question (Cascade), changedBy → User (SetNull) |
| `Test` | id, title, instructions?, instructionsUrdu?, classId, mode (auto\|manual), assignmentMode (class\|class_all\|students), durationMinutes, shuffleQuestions, showAnswers, totalMarks, status (draft\|published\|closed), availableFrom?, availableUntil?, publishedAt?, createdById | class (Restrict), createdBy → User (Restrict), scopeTopics, questions (TestQuestion), assignments, attempts |
| `TestTopic` | testId, topicId (@@id composite) | test (Cascade), topic (Restrict) |
| `TestQuestion` | id, testId, questionId, position, marks? (override) | test (Cascade), question (Restrict), @@unique(testId, questionId) |
| `TestAssignment` | id, testId, studentId, assignedAt | test (Cascade), student → User (Cascade), @@unique(testId, studentId) |
| `Attempt` | id, testId, studentId, status (in_progress\|grading\|graded), questionOrder(JSON), startedAt, submittedAt?, gradedAt?, objectiveMarks, subjectiveMarks, totalMarks, maxMarks, statsApplied | test (Restrict), student → User (Cascade), answers, @@unique(testId, studentId) |
| `Answer` | id, attemptId, questionId, selectedOption?, answerText?, isCorrect?, autoMarks, manualMarks?, marksAwarded, feedback?, gradedById?, gradedAt? | attempt (Cascade), question (Restrict), gradedBy → User (SetNull), @@unique(attemptId, questionId) |

**Indexes:** `User(classId)`, `Session(userId)`, `SchoolClass` (none extra), `Subject(classId)`, `Chapter(subjectId)`, `Topic(chapterId)`, `Question(topicId, type, difficulty)`, `QuestionDifficultyHistory(questionId)`, `Test(classId, status)`, `TestTopic(topicId)`, `TestQuestion(testId)`, `TestAssignment(studentId)`, `Attempt(studentId, status)`, `Answer(attemptId)`.

---

## 8. Authentication & Authorization

- **Auth type:** Custom cookie sessions (not Supabase Auth, not NextAuth).
- **Cookie:** `sts_session`, HTTP-only, SameSite=Lax, path=/, expires after 7 days. Secure only in production when `x-forwarded-proto` is HTTPS (allows HTTP on LAN tablets).
- **Token:** 32-byte random base64url token; only SHA-256 hash stored in DB.
- **Passwords:** bcrypt with salt 10.
- **Roles:** `admin` (full access) and `student` (own data only). `User.active` flag can deactivate accounts.
- **Guards:** `requireAdmin()`, `requireStudent()`, `requireUser()` in `src/lib/auth.ts`; enforced in `admin/layout.tsx` and `student/layout.tsx`. No middleware.
- **Session cleanup:** `createSession` deletes expired sessions for the user before creating a new one. `revokeOtherSessions` used on password change.
- **No email delivery, no password-reset flow.** Passwords set/reset by admin only.

---

## 9. Existing Features & Workflows

### Teachers (Admin)
- Curriculum hierarchy: Class → Subject → Chapter → Topic (create/rename/delete with FK guards).
- Question bank: MCQ/short/long questions with marks, difficulty, model answers, explanations, optional Urdu versions, optional difficulty lock.
- Maths (LaTeX) via KaTeX in questions/options/answers/explanations/feedback.
- Bilingual English/Urdu content throughout.
- Bulk import from Google Sheets/CSV (curriculum + questions), with preview/check step, duplicate detection, all-or-nothing validation, max 1,000 rows.
- Test building: Auto mix (counts per difficulty/type) or Manual (hand-pick). Multi-chapter/multi-subject scope within a class.
- Test settings: duration, open/close window, shuffle, show answers after grading, draft/published/closed lifecycle.
- Assignment: whole class or selected students; `class_all` mode auto-assigns new students.
- Manual grading queue: mark short/long answers with marks + feedback; MCQs auto-scored.
- Results & analytics: per-test scores, class averages, question performance, difficulty history.
- Student management: create/edit/deactivate/delete students, reset passwords.
- Admin account password change.

### Students
- Dashboard with assigned tests grouped by subject, pending grading, average score.
- Test instructions, countdown timer, question navigation, autosave, auto-submit at 00:00.
- Review of answers and marks after grading; correct answers/explanations when enabled.

### Adaptive Difficulty
- Bayesian-smoothed success rate: `p = (signalSum + 5 × prior) / (attemptCount + 5)`.
- Priors: easy 0.85, moderate 0.55, difficult 0.30.
- Thresholds: p ≥ 0.75 → easy; 0.45 ≤ p < 0.75 → moderate; p < 0.45 → difficult.
- Auto-change only after ≥ 5 attempts and not locked; every change recorded in `QuestionDifficultyHistory`; admin can override anytime.

---

## 10. Third-Party Integrations

| Service | Purpose | Status |
|---------|---------|--------|
| Supabase | PostgreSQL database (production) | Configured via `DATABASE_URL` (pooled) + `DIRECT_URL` (direct). Not yet connected (no credentials in repo). |
| Vercel | Hosting / deployment | Project linked (`.vercel/project.json` present). Org: `team_AOxiNCzWk0L7MitTVARpgaq0`, Project: `scholarlyquizwebapp` (`prj_zrQjyPdo8sqmCtJt7XhMQMJLlCFz`). |
| GitHub | Source remote | `origin` → `https://github.com/ShahzadHaneef82/Scholarly-Quiz-Web-App` |
| KaTeX | Maths rendering | Installed, server-rendered. |
| bcryptjs | Password hashing | Installed. |
| Zod | Validation | Installed. |

No email provider, no file storage, no proctoring, no OAuth. CSV import is client-side parsed; only parsed rows sent to server.

---

## 11. Git Status & Remote Configuration

- **Git initialized:** Yes. Branch: `main`.
- **Remote:** `origin` → `https://github.com/ShahzadHaneef82/Scholarly-Quiz-Web-App` (fetch + push).
- **Tracking:** `main` is up to date with `origin/main`.
- **Last commit:** `b9b00f6` — "Render math on the server to shrink client bundles"
- **Uncommitted changes (modified):** 12 files — `prisma/schema.prisma`, `src/actions/students.ts`, `src/actions/tests.ts`, `src/app/admin/questions/page.tsx`, `src/app/admin/tests/[id]/page.tsx`, `src/app/admin/tests/page.tsx`, `src/app/globals.css`, `src/app/student/page.tsx`, `src/app/student/tests/[id]/page.tsx`, `src/components/dashboard-shell.tsx`, `src/components/test-builder.tsx`, `src/lib/attempts.ts` (+574/-210 lines).
- **Untracked files:** `src/app/admin/questions/export/`, `src/app/admin/tests/[id]/print/`, `src/components/print-controls.tsx`, `src/components/question-filters.tsx`, `src/lib/class-assignments.ts`, `src/lib/question-csv.test.ts`, `src/lib/question-csv.ts`, `src/lib/question-filters.test.ts`, `src/lib/question-filters.ts`, `src/lib/test-assignment.test.ts`, `src/lib/test-assignment.ts`.
- **.gitignore:** Present and comprehensive — excludes `node_modules`, `.next`, `.vercel`, `*.db`, `.env*` (except `.env.example`), `*.tsbuildinfo`, `next-env.d.ts`, coverage, logs, `.DS_Store`.
- **No commits or pushes made during this analysis.**

---

## 12. Vercel Deployment Readiness

- **Framework preset:** Next.js (supported by Vercel).
- **Build command:** `npm run build` (`next build --webpack`).
- **Install command:** `npm install` (runs `postinstall` → `prisma generate`).
- **Output directory:** Default Next.js (`.next/`).
- **vercel.json:** None present — not required for standard Next.js deployment.
- **Environment variables required on Vercel (Production + Preview):**
  - `DATABASE_URL` — Supabase transaction pooler (port 6543), append `?pgbouncer=true&connection_limit=5&sslmode=require`.
  - `DIRECT_URL` — Supabase direct connection (port 5432), append `?sslmode=require`. Required by `prisma generate` during build (fails with P1012 if missing).
- **Build-time DB dependency:** `prisma generate` runs via `postinstall` and validates the schema using `DIRECT_URL`; build fails without it.
- **Runtime DB dependency:** `DATABASE_URL` (pooled) used by the app.
- **Connection limits:** Keep `connection_limit` at 5 or lower to avoid P2024 pooler exhaustion.
- **`allowedDevOrigins`:** `["192.168.1.24"]` in `next.config.ts` for LAN tablet testing.
- **`serverExternalPackages`:** `["@prisma/client", "bcryptjs"]` in `next.config.ts`.
- **No `vercel.json` needed** unless custom routing/headers are required.
- **Vercel CLI OIDC token** present in `.env.local` / `.env` (from prior `vercel` login) — git-ignored.

---

## 13. Supabase Integration Status

- **Already integrated at the schema/config level:** Prisma schema uses `postgresql` provider with `DATABASE_URL` and `DIRECT_URL`. README documents Supabase pooled + direct connection strings.
- **Not yet connected:** No actual Supabase credentials in the repo (`.env.example` has placeholders only). `.env` exists locally but is git-ignored and was not inspected for secrets.
- **Intended use:** Database (PostgreSQL) only. Auth is custom cookie-based (not Supabase Auth). No Supabase Storage or Realtime usage.
- **Migrations:** None present. Schema changes applied via `prisma db push` (no migration history table). `db:push` uses `DIRECT_URL`.
- **Local dev.db:** SQLite file present, git-ignored. README says production DB was migrated from this file. Do not run `db:seed`/`db:reset` against production.
- **RLS:** Not configured in schema (Prisma does not manage Supabase RLS; RLS would need to be set up directly in Supabase if desired). Prisma bypasses RLS when using service-role key connection strings.
- **Potential conflicts:** None between existing architecture and Supabase — Prisma + PostgreSQL is the intended stack. Pooler (6543) for runtime, direct (5432) for CLI.

---

## 14. Environment Variables & Configuration

| Variable | Required | Purpose | Source |
|----------|----------|---------|--------|
| `DATABASE_URL` | Yes (runtime/build) | Supabase pooled connection string (app runtime) | `.env` / Vercel Env Vars |
| `DIRECT_URL` | Yes (build + CLI) | Supabase direct connection (Prisma CLI, `prisma generate`) | `.env` / Vercel Env Vars |
| `VERCEL_OIDC_TOKEN` | No (local only) | Vercel CLI auth token | `.env` / `.env.local` (git-ignored) |
| `NODE_ENV` | No | Set by Next.js/Vercel | Runtime |

`.env.example` committed with connection-string placeholders. `.env` and `.env.local` git-ignored.

---

## 15. Potential Technical Problems & Risks

1. **Uncommitted changes + untracked files:** 12 modified files and 11 untracked files exist. These represent in-progress work (print features, question filters, CSV export/import, class assignments) that is not yet committed. Review before committing.
2. **No database migrations:** Schema changes via `db:push` only; no migration history. Risky for production schema evolution.
3. **`dev.db` SQLite present locally:** Git-ignored, but could confuse developers about the actual DB provider. README clarifies it is not supported on Vercel.
4. **Custom auth (not Supabase Auth):** No email verification, password reset, MFA, or OAuth. Admin must manage passwords manually.
5. **No RLS:** Prisma bypasses Supabase RLS. If multi-tenant isolation is needed at the DB level, RLS must be configured separately in Supabase.
6. **No middleware:** Route protection is per-layout; any new route added outside `admin/` or `student/` layouts must implement its own guard.
7. **Build-time DB dependency:** `prisma generate` needs `DIRECT_URL` during Vercel build; missing it fails the build with P1012.
8. **npm audit advisories:** README notes advisories in the dev dependency tree; review before public exposure.
9. **Demo data:** `db:seed` is destructive; must never run against production.
10. **Legacy tablet support:** Chrome 64 polyfills add bundle complexity; maintained for a specific Android 5.1 tablet use case.

---

## 16. Recommended Improvements

1. **Add Prisma migrations** (`prisma migrate dev` / `prisma migrate deploy`) for production schema management instead of relying solely on `db:push`.
2. **Configure Supabase RLS** if database-level row security is required.
3. **Add email/password-reset flow** (Resend/SendGrid + Supabase Auth or custom token-based reset).
4. **Add middleware** for centralized route protection if the route surface grows.
5. **Review and fix npm audit advisories** before public deployment.
6. **Commit or stash the 12 modified + 11 untracked files** before integrating new work, to avoid losing in-progress changes.
7. **Add a `vercel.json`** only if custom headers/redirects are needed; otherwise rely on Next.js defaults.
8. **Document the local dev setup** with a real Supabase project (or Docker PostgreSQL) to replace the SQLite `dev.db` for local development fidelity.

---

## 17. Integration Readiness Checklist

| Item | Status | Notes |
|------|--------|-------|
| Git initialized | ✅ Configured | Branch `main`, tracking `origin/main` |
| GitHub remote | ✅ Configured | `https://github.com/ShahzadHaneef82/Scholarly-Quiz-Web-App` |
| `.gitignore` | ✅ Present | Excludes env, db, build, vercel, node_modules |
| Uncommitted changes | ⚠️ Pending | 12 modified, 11 untracked — review before commit |
| Next.js on Vercel | ✅ Ready | Framework preset supported |
| Vercel project linked | ✅ Configured | `.vercel/project.json` present |
| `DATABASE_URL` | ❌ Missing credentials | Needs Supabase pooled connection string |
| `DIRECT_URL` | ❌ Missing credentials | Needs Supabase direct connection string |
| Supabase project | ❌ Not connected | Create project, copy connection strings |
| Prisma migrations | ❌ Not set up | Using `db:push` only |
| Email/password reset | ❌ Not implemented | Custom auth only |
| RLS | ❌ Not configured | Prisma bypasses; optional Supabase-side config |
| Deploy to Vercel | ⏸️ Awaiting approval | Requires env vars + user permission |

**Requiring your credentials/authorization:**
- Supabase project credentials (DATABASE_URL, DIRECT_URL) for Vercel environment variables.
- GitHub push permission to push uncommitted changes.
- Vercel deployment permission.

**Not recommended / incompatible:**
- Running `db:seed` or `db:reset` against a production database (destructive).
- Using SQLite `dev.db` as the production database on Vercel (PostgreSQL only).
