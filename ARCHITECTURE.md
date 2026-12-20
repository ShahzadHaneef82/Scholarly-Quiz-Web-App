# ARCHITECTURE.md — Scholarly (Student Testing System)

## System Overview

Scholarly is a full-stack student testing platform built on Next.js 16 (App Router) with a PostgreSQL database (Supabase) accessed via Prisma 6. It serves two user roles: teachers (admins) who build and manage tests, and students who take them. Authentication uses custom cookie sessions; there is no third-party auth provider.

## High-Level Architecture Diagram

```mermaid
graph TD
    Browser[Browser / Tablet] -->|HTTPS / HTTP| NextJS[Next.js 16 App Router]
    NextJS -->|Server Actions| Actions[src/actions/]
    NextJS -->|Server Components| Pages[src/app/]
    Actions -->|Prisma Client| DB[(PostgreSQL / Supabase)]
    Pages -->|Prisma Client| DB
    Actions -->|Zod validation| Validation[Input Validation]
    Actions -->|bcrypt| Auth[Cookie Session Auth]
    Browser -->|Cookie sts_session| NextJS
    NextJS -->|Server-rendered KaTeX HTML| Browser
    
    subgraph Client
        Browser
    end
    
    subgraph Server
        NextJS
        Actions
        Pages
        Auth
        Validation
    end
    
    subgraph Data
        DB
    end
```

## Layer Architecture

### 1. Presentation Layer (Next.js App Router)

All pages are Server Components under `src/app/`. Routes are organized by role:

| Route Group | Guard | Purpose |
|-------------|-------|---------|
| `/` | Redirect by role | Login → admin/dashboard → student/dashboard |
| `/login` | None (redirects if authed) | Sign-in page |
| `/admin/*` | `requireAdmin()` | Teacher dashboard, curriculum, questions, tests, grading, students, import, account |
| `/student/*` | `requireStudent()` | Student dashboard, test runner, results |

Layouts enforce authorization. There is **no middleware**; every protected layout calls its guard directly.

### 2. Action Layer (Server Actions)

All mutations are Next.js Server Actions (`"use server"`) in `src/actions/`:

| File | Actions |
|------|---------|
| `auth.ts` | login, changePassword, logout |
| `curriculum.ts` | CRUD for Class, Subject, Chapter, Topic |
| `questions.ts` | saveQuestion, deleteQuestion |
| `tests.ts` | createTest, publishTest, addStudentsToTest, closeTest, deleteTest, setNewStudentsOption, addNewClassStudents |
| `grading.ts` | saveGrades (finalizes attempts, updates difficulty) |
| `import.ts` | importCurriculumSheet, importQuestionSheet |
| `attempts.ts` | startTestAction, saveAnswerAction, submitTestAction |
| `students.ts` | createStudent, updateStudent, deleteStudent |

Each action validates input with Zod, checks authorization, performs Prisma operations, then calls `revalidatePath` and `redirect`.

### 3. Business Logic Layer (`src/lib/`)

Pure and data-access modules used by both pages and actions:

| Module | Responsibility |
|--------|---------------|
| `db.ts` | Singleton PrismaClient |
| `auth.ts` | Session management, cookie get/set/delete, password hash/verify, role guards |
| `difficulty.ts` | Adaptive difficulty engine (Bayesian-smoothed p-value) |
| `selection.ts` | Auto-selection of questions by type + difficulty with shortage reporting |
| `scope.ts` | Test scope summarization for UI labels |
| `performance.ts` | Student performance aggregation by subject/chapter/topic |
| `attempts.ts` | Attempt lifecycle: start, save answer, submit, finalize (marks + difficulty update) |
| `hierarchy.ts` | Curriculum hierarchy tree query |
| `format.ts` | Date/marks/percent formatting, JSON option parsing |
| `math-text.ts` | LaTeX prose/math segmenter |
| `bilingual-html.ts` | Server-rendered bilingual KaTeX HTML |
| `question-csv.ts` | CSV export for questions |
| `sheet.ts` | CSV/TSV parser with delimiter detection and header aliases |
| `question-filters.ts` | Prisma where builder for question lists |
| `class-assignments.ts` | Whole-class test assignment sync |
| `test-assignment.ts` | Assignment mode helpers |

### 4. Data Access Layer (Prisma + PostgreSQL)

PrismaClient singleton (`src/lib/db.ts`) with dev-mode global caching. All database access goes through Prisma. No raw SQL.

### 5. Client Layer

Client components are used sparingly for interactivity (test runner timer, forms, import UI). Maths is pre-rendered to HTML on the server so the client bundle does not include KaTeX. Legacy polyfills (`public/legacy-polyfills.js`) support Chrome 64 on Android 5.1 tablets.

## Data Model

15 models in `prisma/schema.prisma`:

```
User ──┬── Session (Cascade)
       ├── Attempt (Cascade)
       ├── TestAssignment (Cascade)
       ├── Question (createdBy, SetNull)
       ├── Test (createdBy, Restrict)
       ├── Answer (gradedBy, SetNull)
       └── QuestionDifficultyHistory (changedBy, SetNull)

SchoolClass ──┬── Subject (Cascade)
              ├── Student (User)
              └── Test

Subject ──┬── Chapter (Cascade)
Chapter ──┬── Topic (Cascade)
Topic ──┬── Question (Restrict)
       └── TestTopic

Test ──┬── TestTopic
      ├── TestQuestion (Cascade)
      ├── TestAssignment (Cascade)
      └── Attempt (Restrict)

TestQuestion ── Question (Restrict)
TestAssignment ── Student (User, Cascade)
Attempt ── Answer (Cascade)
Answer ── Question (Restrict)
Answer ── Grader (User, SetNull)
Question ── QuestionDifficultyHistory (Cascade)
```

## Authentication Flow

1. User submits email/password to `loginAction`.
2. Action looks up user by email, verifies bcrypt hash.
3. `createSession` generates a 32-byte random token, stores SHA-256 hash in `Session` table with 7-day expiry.
4. Token set as HTTP-only `sts_session` cookie (Secure only on HTTPS in production).
5. `getCurrentUser()` (cached with React `cache`) reads cookie, hashes token, looks up session, validates expiry and user.active.
6. Layouts call `requireAdmin()` / `requireStudent()` / `requireUser()` to enforce access.

## Attempt & Grading Lifecycle

1. Student starts test → `startAttempt` creates `Attempt` (status `in_progress`) with `Answer` rows for each question, stores `questionOrder` JSON.
2. Student saves answers → `saveAttemptAnswer` updates `selectedOption`/`answerText` (autosave).
3. Timer expires or student submits → `submitAttempt` scores MCQs automatically, sets written answers to pending, status → `grading`.
4. Teacher grades written answers → `saveGrades` sets `manualMarks` + `feedback`, then `finalizeAttempt` computes totals, status → `graded`, applies stats.
5. `finalizeAttempt` updates each `Question`'s `attemptCount`, `signalSum`, `correctCount`, recomputes `pValue`, and auto-changes difficulty if not locked and ≥ 5 attempts. Records change in `QuestionDifficultyHistory`.

## Adaptive Difficulty Engine

- Prior by current difficulty: easy 0.85, moderate 0.55, difficult 0.30.
- Signal: MCQ = 1/0; written = manualMarks/marks clamped to 0–1.
- Smoothed p-value: `p = (signalSum + 5 × prior) / (attemptCount + 5)`.
- Thresholds: p ≥ 0.75 → easy; 0.45 ≤ p < 0.75 → moderate; p < 0.45 → difficult.
- Auto-change only when `attemptCount ≥ 5`, not locked, and suggested differs from current.
- Admin overrides recorded in `QuestionDifficultyHistory` with `source: "admin"`.

## Deployment Architecture

- **Platform:** Vercel (Next.js framework preset).
- **Build:** `npm run build` → `next build --webpack`; `postinstall` runs `prisma generate`.
- **Output:** `.next/` (default Next.js).
- **Environment variables:** `DATABASE_URL` (pooled, runtime), `DIRECT_URL` (direct, build + CLI).
- **Database:** Supabase PostgreSQL; transaction pooler (port 6543) for runtime, direct (port 5432) for Prisma CLI.
- **No `vercel.json`** required for standard Next.js deployment.

## Security Considerations

- Session tokens hashed (SHA-256) before storage; only hash in DB.
- Passwords hashed with bcrypt (salt 10).
- HTTP-only, SameSite=Lax session cookie; Secure flag conditional on HTTPS proxy header.
- Custom role-based access control in layouts and actions.
- No SQL injection risk (Prisma parameterized queries).
- Zod validation on all action inputs.
- No email delivery, no password reset, no MFA, no OAuth.
- Prisma bypasses Supabase RLS; RLS not configured.
- `serverExternalPackages: ["@prisma/client", "bcryptjs"]` in `next.config.ts`.

## Known Limitations & Risks

- No database migrations (only `db:push`).
- Custom auth lacks email verification, password reset, MFA.
- No middleware for centralized route protection.
- No RLS configured at database level.
- `npm audit` advisories in dev dependency tree.
- Destructive seed scripts must never run against production.
- 12 modified files + 11 untracked files represent uncommitted in-progress work.
