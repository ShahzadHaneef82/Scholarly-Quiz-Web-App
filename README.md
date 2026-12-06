# Scholarly — Student Testing System

A full-stack testing platform for schools. Teachers build tests from a curriculum-aligned question bank, students take them with a timer and autosave, and written answers are graded manually before results are released.

Built with Next.js App Router, TypeScript, Tailwind CSS, Prisma, and PostgreSQL. The production deployment uses Supabase for the database and Vercel for hosting.

## Features

### For teachers
- **Curriculum hierarchy** — organise content as Class → Subject → Chapter → Topic.
- **Question bank** — quiz (MCQ), short answer, and long answer questions with marks, difficulty, model answers, explanations, and optional difficulty locking.
- **Maths-ready questions** — write LaTeX inside question text, options, model answers, explanations, and feedback; the app renders it with KaTeX.
- **Bilingual English and Urdu questions** — add optional Urdu versions of the question, options, model answer, explanation, and test instructions. Students see both languages together, with Urdu displayed right-to-left.
- **Bulk import from sheets** — paste cells copied from Google Sheets or upload a CSV to create curriculum and questions in bulk. Downloadable templates are included, including optional `_urdu` columns for bilingual questions.
- **Two test-building modes**
  - **Auto mix** — request counts per difficulty (for example 4 easy + 3 difficult) and let the app pick matching questions.
  - **Manual** — browse the filtered bank and hand-pick every question.
- **Multi-chapter scope** — pick one or many chapters and topics, even across subjects in the same class. Auto mix and manual browsing both use the full selected scope.
- **Assignment** — give a test to a whole class or selected students.
- **Test settings** — duration, open/close window, shuffle questions, and show correct answers after grading.
- **Lifecycle** — save as draft, publish, close, or delete.
- **Manual grading queue** — mark short and long answers with optional feedback; MCQ answers are scored automatically.
- **Results and analytics** — per-test scores, class averages, question performance, and difficulty history.
- **Student progress reports** — open any student to review every assigned test, attempt status, score, and grading action in one place.
- **Student management** — create and edit student accounts, assign classes, reset passwords, deactivate accounts.

### For students
- Personal dashboard with assigned tests, pending grading, and average score.
- Test instructions before the timer starts.
- Countdown timer, question navigation, autosave, and automatic submission at 00:00.
- Clear review of answers and marks after grading.
- Correct answers and explanations when the teacher enables answer review.

### Adaptive difficulty
Each question carries an easy, moderate, or difficult rating. After a test is fully graded, every answer feeds the question's performance record. Once a question has at least **5 attempts**, its difficulty can change automatically unless the teacher has locked it.

The engine uses a Bayesian-smoothed success rate:

```
p = (signalSum + 5 × prior) / (attemptCount + 5)
```

| Current difficulty | Prior |
| --- | --- |
| Easy | 0.85 |
| Moderate | 0.55 |
| Difficult | 0.30 |

Thresholds:

- `p >= 0.75` → easy
- `0.45 <= p < 0.75` → moderate
- `p < 0.45` → difficult

MCQ signal is `1` for correct and `0` for incorrect. Written answers contribute `manualMarks / marks`, clamped to `0–1`. Teachers can override a rating at any time; every change is recorded in the difficulty history.

## Tech stack

- **Framework:** Next.js 16 (App Router, Server Actions)
- **Language:** TypeScript
- **Styling:** Tailwind CSS 3.4
- **Database:** PostgreSQL (Supabase) via Prisma 6
- **Auth:** Custom cookie sessions with bcrypt password hashing
- **Validation:** Zod
- **Maths rendering:** KaTeX
- **Tests:** Vitest

## Getting started

### Requirements

- Node.js 20.9 or newer (developed on Node 24)
- npm 10 or newer

### Setup

```bash
npm install
```

Create `.env` in the project root. Use the **pooled** Supabase connection string at runtime and the **direct** connection string for Prisma CLI commands:

```env
# Pooled connection (app runtime, Vercel)
DATABASE_URL="postgresql://postgres.<project-ref>:<password>@aws-1-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=5&sslmode=require"

# Direct connection (Prisma CLI: db push, migrate)
DIRECT_URL="postgresql://postgres:<password>@db.<project-ref>.supabase.co:5432/postgres?sslmode=require"
```

Quote both values. The `&` characters in the pooled URL are part of the connection options.

Apply the Prisma schema to the database:

```bash
npm run db:push
```

`db:push` creates or updates tables without deleting existing application rows. It uses `DIRECT_URL`, so it works with Supabase even when the pooled connection is restricted to the app runtime.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

The seed script creates these accounts. They only exist after `npm run db:seed` is run against an empty database:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@example.com` | `Admin@123` |
| Student | `ayesha@example.com` | `Student@123` |
| Student | `bilal@example.com` | `Student@123` |
| Student | `hamza@example.com` | `Student@123` |
| Student | `zara@example.com` | `Student@123` |
| Student | `maryam@example.com` | `Student@123` |
| Student | `usman@example.com` | `Student@123` |

The seed creates two classes, six students, a full curriculum, 51 questions, five tests (four published, one draft), and two sample attempts — one graded and one awaiting grading.

The real school database used in production was migrated from the earlier local SQLite file. It keeps its existing admin, student, question, test, attempt, and assignment records. Do **not** run `db:seed` or `db:reset` against that database.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Run the production build |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Type-check with `tsc --noEmit` |
| `npm run test` | Run the Vitest suite |
| `npm run db:push` | Apply the Prisma schema without resetting data |
| `npm run db:seed` | Load demo data |
| `npm run db:reset` | Reset the database and reload demo data |

`db:seed` and `db:reset` are destructive. `db:seed` deletes existing application data before inserting demo data; `db:reset` also drops and recreates the schema. Never run either against the production database. Use `db:push` for schema changes.

## Deploying to Vercel with Supabase

1. Create a Supabase project and copy both connection strings from **Project Settings → Database → Connection string**:
   - **Transaction pooler** (port `6543`) for the app runtime. Append `?pgbouncer=true&connection_limit=5&sslmode=require`.
   - **Direct connection** (port `5432`) for Prisma CLI commands. Append `?sslmode=require`.
2. In the Vercel project, open **Settings → Environment Variables** and add both variables for **Production** and **Preview**:
   - `DATABASE_URL` — the pooled URL.
   - `DIRECT_URL` — the direct URL.

   Paste the raw URLs **without surrounding quotes** in the Vercel UI. Quotes are only needed in a local `.env` file. Both variables are required: `prisma generate` validates the schema during the Vercel build and fails with `P1012` if `DIRECT_URL` is missing.
3. Apply the schema from a machine that can reach Supabase:

   ```bash
   npm run db:push
   ```

   `prisma generate` also runs automatically through `postinstall` during the Vercel build.
4. Redeploy the project. The Vercel build command is `npm run build`; the framework preset is Next.js.
5. After deployment, verify:
   - `/login` accepts the existing admin account.
   - `/admin` shows the migrated classes, questions, tests, attempts, and grading queue.
   - `/admin/tests/new` generates a test with the requested MCQ, short, and long counts.
   - A student can start and submit an attempt.

The pooled URL is only for the running app. Prisma CLI commands such as `db:push` use `DIRECT_URL`. If a deployment reports `P1001` it cannot reach the database; check the Supabase project is awake and the Vercel environment variables match the project. If it reports `P2024`, the pooler is exhausted; keep `connection_limit` at `5` or lower.

### Moving existing data

The current production database was migrated from `prisma/dev.db`, which remains in the local working copy as a backup (it is ignored by Git). When moving data from another machine, keep a copy of the SQLite file before switching `DATABASE_URL`, import the rows into Postgres in foreign-key order, and compare row counts before pointing the app at the new database.

## How it works

### Curriculum and question scope

Every question belongs to a topic. The topic belongs to a chapter, the chapter to a subject, and the subject to a class. A test stores one or more topics as its scope, so a single test can span multiple chapters or subjects within the chosen class. Auto-selection only considers questions inside the selected topics.

### Test creation

1. Choose the class, then optionally narrow to a subject and pick any combination of chapters and topics for the question scope.
2. Set the title, instructions, duration, optional window, shuffle, and answer-review settings.
3. Build the question set:
   - **Auto mix** requests exact counts of MCQs, short answers, and long answers, plus a difficulty balance. The difficulty counts scale to the type total and are rebalanced within each type. The selector reports shortages or adjustments instead of silently under-filling the test.
   - **Manual** lets the teacher search and filter the bank, then add or remove individual questions.
4. Choose whole-class or selected-student assignment.
5. Save as a draft or publish immediately.

Publishing creates or refreshes assignment rows for the selected audience. Draft tests stay invisible to students.

### Bulk import from Google Sheets

Open **Admin → Import** (`/admin/import`). The page has two tabs:

1. **Curriculum** — create classes, sections, subjects, chapters, and topics.
2. **Questions** — create MCQs, short answers, and long answers inside existing topics.

For either tab you can:

- Copy cells directly from Google Sheets and paste them into the text box. Google Sheets copies tab-separated data.
- Download the CSV template, fill it in, and upload it.
- Press **Check sheet** to preview exactly what will be created. Nothing is saved during the check.
- Press **Import** to validate the sheet again and save it.

Matching is case-insensitive and ignores extra spaces. Existing hierarchy items are reused; they are not duplicated. A question with the same text in the same topic is flagged instead of imported twice. If any row has a problem, the whole import is blocked so partial or malformed data is not saved.

#### Curriculum sheet format

One row per topic. Repeated class, section, subject, and chapter values are expected.

| Column | Required | Notes |
| --- | --- | --- |
| `class` | Yes | Class name, e.g. `Class 9` |
| `section` | No | Section such as `A` or `B`. Leave blank when classes have no sections. |
| `subject` | Yes | Subject within the class, e.g. `Mathematics` |
| `chapter` | Yes | Chapter within the subject, e.g. `Algebra` |
| `topic` | Yes | Topic within the chapter, e.g. `Linear Equations` |

```csv
class,section,subject,chapter,topic
Class 9,A,Mathematics,Algebra,Linear Equations
Class 9,A,Mathematics,Algebra,Polynomials
Class 9,A,Mathematics,Geometry,Triangles
Class 9,A,Science,Physics Fundamentals,Motion
```

If a class name has more than one section, include the section value so the importer knows which class to use.

#### Question sheet format

One question per row. Import the curriculum first so every topic exists.

| Column | Required | Notes |
| --- | --- | --- |
| `class` | Yes | Must match the curriculum |
| `section` | No | `A`, `B`, etc.; blank is allowed when the class has no section or only one section |
| `subject` | Yes | Must match the curriculum |
| `chapter` | Yes | Must match the curriculum |
| `topic` | Yes | Must match the curriculum |
| `type` | Yes | `mcq`, `short`, or `long`. `quiz`, `multiple choice`, `short answer`, and `long answer` are also accepted. |
| `question` | Yes | Question text. Wrap it in quotes if it contains a comma. |
| `option_a` … `option_d` | For MCQ | At least two options, filled from A without gaps. `option_e` and `option_f` are optional. |
| `correct_option` | For MCQ | `A`–`F`, `1`–`6`, or the exact option text |
| `model_answer` | No | Recommended for long answers; used while grading |
| `explanation` | No | Shown with results when answer review is enabled |
| `marks` | No | Defaults to `1`; decimals such as `2.5` are allowed |
| `difficulty` | No | `easy`, `moderate`, or `difficult`; defaults to `moderate` |
| `lock_difficulty` | No | `yes` or `no`; defaults to `no` |

```csv
class,section,subject,chapter,topic,type,question,option_a,option_b,option_c,option_d,correct_option,model_answer,explanation,marks,difficulty,lock_difficulty
Class 9,A,Mathematics,Algebra,Linear Equations,mcq,"Solve for x: x + 5 = 12.",5,6,7,8,C,,Subtract 5 from both sides.,1,easy,no
Class 9,A,Mathematics,Algebra,Linear Equations,short,"Explain why x = 7 is the solution to x + 5 = 12.",,,,,,x = 7 because 7 + 5 = 12.,,2,moderate,no
Class 9,A,Mathematics,Algebra,Polynomials,long,"Describe how to factorise x^2 - 5x + 6.",,,,,,"Find two numbers that multiply to 6 and add to -5: -2 and -3, so (x - 2)(x - 3).",,4,difficult,no
```

For written questions, leave the option columns and `correct_option` blank. The question text may contain commas, quotes, and line breaks when it is correctly wrapped in quotes. Up to 1,000 data rows can be imported at a time.

#### Math equations in sheets

Write maths as LaTeX inside the same text columns. No separate column is needed: the database stores the LaTeX source, and the app renders it with KaTeX in questions, options, model answers, explanations, and teacher feedback.

| Style | Delimiters | Sheet example |
| --- | --- | --- |
| Inline | `\( ... \)` or `$ ... $` | `Solve for \(x\): \(2x + 3 = 11\).` or `Solve for $x$: $2x + 3 = 11$.` |
| Display | `\[ ... \]` or `$$ ... $$` | `\[ x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a} \]` |

Keep these points in mind:

- Quote the entire CSV field when it contains a comma. Backslashes are typed normally.
- To include a literal double quote inside a quoted CSV field, write it twice (`""`).
- Single `$...$` is treated as maths when the content clearly looks mathematical, so `$\frac{1}{2}$` renders. Currency such as `$5`, `$1,200`, or `$5 and $10` stays as text.
- In Google Sheets, type the LaTeX directly into the cell. Do not paste an equation image or a Google Docs equation object; those do not copy as text.
- For `correct_option`, a letter is simpler than copying the full equation: use `C` instead of `\(x=4\)`.

```csv
class,section,subject,chapter,topic,type,question,option_a,option_b,option_c,option_d,correct_option,model_answer,explanation,marks,difficulty,lock_difficulty
Class 9,A,Mathematics,Algebra,Linear Equations,mcq,"Solve for \(x\): \(2x + 3 = 11\).",\(x=2\),\(x=3\),\(x=4\),\(x=5\),C,,"Subtract 3 from both sides, then divide by 2.",1,easy,no
```

Downloadable templates live in [`public/templates/curriculum-template.csv`](public/templates/curriculum-template.csv) and [`public/templates/questions-template.csv`](public/templates/questions-template.csv).

### Attempts and grading

- Starting a test creates an `in_progress` attempt and starts the timer.
- Answers autosave as the student moves through questions.
- Submitting scores MCQs immediately and moves the attempt to `grading` when written answers are present.
- A test with only MCQs is finalized immediately.
- The grading queue shows written answers with the student response, model answer, marks input, and feedback field.
- Saving grades finalizes the attempt, releases the result, and updates question statistics.

### Results

Students see a provisional quiz score while written answers are pending. Final scores, percentages, per-question marks, model answers, and teacher feedback appear after grading. Correct options and explanations are only shown when the test's **Show answers after grading** setting is enabled.

### Sessions

Login creates a random session token stored in an HTTP-only `sts_session` cookie. Only a SHA-256 hash of the token is stored in the database. Sessions expire after seven days. Route guards live in the admin and student layouts; there is no middleware.

## Project structure

```
prisma/
  schema.prisma        Data model
  seed.ts              Demo data
src/
  actions/             Server actions (auth, curriculum, questions, tests, attempts, grading, students, import)
  app/
    admin/             Admin dashboard, curriculum, questions, import, tests, grading, students
    student/           Student dashboard, test instructions, attempt runner, results
    login/             Shared login page
  components/          UI shell, forms, test builder, test runner, sheet import form, maths renderer
  lib/                 Auth, database client, difficulty engine, selection, sheet parsing, maths parsing, formatting, hierarchy
public/
  templates/           Downloadable CSV templates for curriculum and question imports
```

## Data model

| Model | Purpose |
| --- | --- |
| `User` | Admins and students, optional class membership, active flag |
| `Session` | Hashed session tokens with expiry |
| `SchoolClass` | Class name and section |
| `Subject` | Belongs to a class |
| `Chapter` | Belongs to a subject |
| `Topic` | Belongs to a chapter |
| `Question` | Type, prompt, options, correct option, model answer, explanation, marks, difficulty, lock, performance stats |
| `Test` | Settings, status, build mode, creator |
| `TestTopic` | Multi-topic test scope (chapters can span one or more subjects in the class) |
| `TestQuestion` | Ordered test/question join with optional per-test marks |
| `TestAssignment` | Per-student assignment |
| `Attempt` | Student attempt, status, score, timestamps |
| `Answer` | Selected option, written response, auto/manual marks, grader, feedback |
| `QuestionDifficultyHistory` | Audit trail of difficulty changes |

## Testing

```bash
npm run test
```

The suite covers the difficulty engine (priors, smoothing, thresholds, locking, signal calculation), auto-selection (exact type counts, difficulty scaling and rebalancing, scope filtering, shortages, randomness boundaries), sheet parsing (CSV/TSV, quoted cells, header aliases, option matching, and template alignment), and maths parsing (inline/display delimiters, mixed prose, unmatched delimiters, and currency-safe dollar handling).

## Notes and limitations

- Production requires PostgreSQL. The Prisma schema uses the PostgreSQL provider; SQLite is only useful for a separate local experiment and is not supported on Vercel.
- There is no email delivery, password-reset email, proctoring, or file attachment storage. CSV import files are read in the browser and only the parsed rows are sent to the server.
- Tests auto-submit when the timer expires; the attempt page polls the server for remaining time and submits on expiry.
- Session cookies are marked `secure` when the request is served over HTTPS; plain HTTP is still accepted for local network testing. Use HTTPS for any public deployment.
- `npm audit` currently reports advisories in the development dependency tree. Review them before exposing the app publicly.
