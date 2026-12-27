# PROJECT_REVIEW.md — AI Handoff & Architecture Overview

> Complete technical summary of **vocably**, written so another AI agent or engineer can understand, debug, or extend the codebase immediately without rediscovering invariants, formulas, or environment quirks.

---

## 1. Product Summary

- **What it is**: Minimalist, desktop-only (`min-width: 1024px`) English vocabulary trainer tailored for Russian-speaking learners.
- **Design reference**: New York Times Games (calm editorial whitespace, serif display wordmarks/prompts, crisp `1px` borders, zero heavy shadows/gradients, keyboard-first UX).
- **Two themes**: Light (warm off-white paper) and Dark (soft near-black charcoal), plus OS `system` detection and per-user DB persistence.
- **Focus mode**: During `/practice` and `/exam/[id]`, ONLY the thin 2px progress bar, the current exercise, and 3 quiet corner controls (`Exit/Pause`, `Skip`, `Theme`) are shown. Context fades in on top-edge hover.

---

## 2. Tech Stack & Key Versions

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Framework | Next.js (App Router) | `15.5.31` |
| UI | React + TypeScript | `19.1.0` / TS `5` |
| Styling | Tailwind CSS | `v4` (`@tailwindcss/postcss`, `@theme inline` tokens) |
| Animation | Framer Motion | `15.0.3` (150–250ms transitions, `MotionConfig reducedMotion="user"`) |
| Client State | Zustand | `5.1.0` (`src/store/useSessionStore.ts`) |
| Auth | Auth.js v5 (`next-auth`) + `@auth/prisma-adapter` | `5.0.0-beta.32`, JWT session strategy (required for Credentials + OAuth coexistence) |
| Password Hashing | `bcryptjs` | Pure JS (avoids native Windows build issues) |
| Validation | `zod` | `4.6.7` (uses `.issues[0]?.message`) |
| Database / ORM | PostgreSQL + Prisma | `@prisma/client@6.19.3` / `prisma@6.19.3` |
| Icons | `lucide-react` | `1.94.0` |
| Seed runner | `tsx` | Run via `npx prisma db seed` so `.env` loads automatically |

---

## 3. Critical Environment & Windows Gotchas

1. **PowerShell script policy**: `npm` may fail with `PSSecurityException` on Windows PowerShell 5.1; use `npm.cmd` and `npx.cmd`.
2. **No Docker / native Postgres locally**: Development uses **Prisma Postgres local server (PGlite)** via:
   ```bash
   npx prisma@7 dev --name vocab
   ```
   Standard Docker Compose is also provided in `docker-compose.yml`.
3. **PGlite prepared-statement error (`42P05`)**: When connecting Prisma 6 to the PGlite server (`localhost:51214`), append `&pgbouncer=true&connection_limit=1&connect_timeout=0` to `DATABASE_URL` in `.env` — without this, `POST /api/auth/signup` and concurrent queries throw `prepared statement "s1" already exists`.
4. **Prisma seed & `.env`**: `tsx prisma/seed.ts` does not load `.env` on its own. Always use `npm run db:seed` (mapped to `prisma db seed` in `package.json`).
5. **`.env` keys** (see `.env.example`):
   - `DATABASE_URL` (PostgreSQL connection string)
   - `AUTH_SECRET` (required for Auth.js JWT)
   - `AUTH_URL` (`http://localhost:3000`)
   - `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` (optional — Google button is auto-hidden when empty)
   - `RESEND_API_KEY`, `EMAIL_FROM` (optional — in non-production, forgot-password returns `devResetUrl` and logs it to console)
6. **Build safety without DB**: `src/app/layout.tsx` wraps `auth()` + theme DB lookup in `try/catch` so builds and guest pages do not crash if Postgres is offline.

---

## 4. Complete File Map

```text
prisma/
  schema.prisma                                         # Full relational schema (PostgreSQL)
  seed.ts                                               # Idempotent seed for 210 starter words
  migrations/20261220_smart_weak_words_exams_onboarding/
    migration.sql                                       # Generated SQL migration diff

src/data/
  seed-words.ts                                         # 210 curated words (60 noun, 55 verb, 60 adj, 35 adv)

src/lib/
  auth.ts                                               # Auth.js v5 config (Credentials + optional Google, JWT, createUser starter seeding)
  prisma.ts                                             # Global PrismaClient singleton
  user-data.ts                                          # ensureSeedWordsExist, ensureUserStarterWords, getUserPracticeWords (enriched), getGuestPracticeWords
  validators.ts                                         # All Zod schemas for auth, onboarding, words, settings, review, exams
  csv.ts                                                # RFC 4180 CSV parser (handles quoted commas, Cyrillic, optional headers)
  typo.ts                                               # Damerau-Levenshtein spelling checker (exact | almost | wrong)
  srs.ts                                                # Simplified SM-2 scheduler + difficulty-score interval scaling + streak calculator
  difficulty.ts                                         # Single source of truth for 0..100 weak-word difficulty score formula & weights
  review-service.ts                                     # Shared server write path for practice & exam reviews (stats, confusions, typos, difficulty, SM-2)
  onboarding.ts                                         # Survey options, goal presets, daily target math, survey-based goal suggestions
  modes/
    types.ts                                            # PracticeWord, ExerciseItem union, SessionModeId, ExerciseResultPayload
    registry.ts                                         # MODE_REGISTRY, prioritizeWords, pickDistractors, buildSessionQueue, buildWeakWordsQueue, buildExamPlan

src/store/
  useSessionStore.ts                                    # Zustand store for practice session queue, optimistic results, guest trial flag, lastSummary

src/components/
  Providers.tsx                                         # SessionProvider + ThemeProvider + MotionConfig
  ThemeProvider.tsx                                     # Light/Dark/System theme state synced to localStorage & /api/settings
  ThemeToggle.tsx                                       # Quiet/bordered theme toggle button
  TopNav.tsx                                            # Main nav (Dashboard, Words, Exam, Settings, Theme, Sign out)
  PageTransition.tsx                                    # 200ms subtle Framer Motion fade+lift wrapper
  auth/LoginForm.tsx                                    # Credentials + optional Google login
  auth/SignupForm.tsx                                   # Registration -> auto sign-in -> redirects to /onboarding
  onboarding/OnboardingClient.tsx                       # 4-question survey + Skip -> ALWAYS lands on "Set your goal"
  dashboard/DashboardClient.tsx                         # Hero CTA, streak/due/weak/known cards, goal/exam strip, mode selector (keys 1-6)
  words/WordsClient.tsx                                 # Search, filter, status cycling, add/edit modal, delete, CSV import modal
  weak-words/WeakWordsClient.tsx                        # Ranked weak-word list with difficulty bars, typos, avg response, confused counterpart
  practice/
    PracticeSessionClient.tsx                           # Focus-mode runner (guest trial guard, background sync to /api/practice/review)
    ExerciseRenderer.tsx                                # Single dispatch switch for exercise kinds
    SpellingExerciseView.tsx                            # Type EN word, typo tolerance, tracks responseMs + typedSpelling
    MatchExerciseView.tsx                               # Unified row-aligned CSS grid, click or drag, tracks responseMs + confusedWithWordId
    ChoiceExerciseView.tsx                              # RU->EN & EN->RU, keys 1-4, tracks responseMs + confusedWithWordId
  results/ResultsClient.tsx                             # Session summary, accuracy, streak, missed words, guest signup prompt
  exam/
    ExamHubClient.tsx                                   # Goal gate, duration estimates, Final & Mock cards, Resume banner, recent attempts
    ExamRunnerClient.tsx                                # Focus-mode exam runner with Pause & Resume persisted to PostgreSQL
    ExamResultsClient.tsx                               # Score, mastered %, still-weak breakdown, one-click "Turn into review batch"
  settings/SettingsClient.tsx                           # Theme, session length, goal editor, survey profile editor, account, SRS note

src/app/
  layout.tsx                                            # Loads Source Serif 4, Inter (latin+cyrillic), JetBrains Mono + anti-FOUC theme script
  globals.css                                           # CSS variables for Light/Dark themes, .kbd, min-width: 1024px
  page.tsx                                              # Landing page with live interactive "ambiguity" preview + guest session CTA
  login/page.tsx, signup/page.tsx, forgot-password/page.tsx, reset-password/page.tsx
  onboarding/page.tsx                                   # Authenticated, redirects away once onboardingCompletedAt is set
  dashboard/page.tsx                                    # Redirects first-time users (!onboardingCompletedAt) to /onboarding
  words/page.tsx, weak-words/page.tsx, practice/page.tsx, results/page.tsx, settings/page.tsx
  exam/page.tsx, exam/[id]/page.tsx, exam/results/page.tsx
  api/
    auth/[...nextauth]/route.ts
    auth/signup/route.ts
    auth/forgot-password/route.ts
    auth/reset-password/route.ts
    onboarding/route.ts
    settings/route.ts
    words/route.ts, words/[id]/route.ts, words/import/route.ts
    weak-words/route.ts, weak-words/batch/route.ts
    practice/words/route.ts, practice/review/route.ts, practice/complete/route.ts
    exam/route.ts, exam/[id]/route.ts
```

---

## 5. Database Schema Summary (`prisma/schema.prisma`)

- **Auth.js models**: `User`, `Account`, `Session`, `VerificationToken`, `PasswordResetToken`.
- **`User` extensions**:
  - Preferences & streak: `theme`, `sessionLength` (default `12`), `streakCurrent`, `streakLongest`, `lastPracticeDate`.
  - Onboarding & goal: `onboardingCompletedAt`, `surveySkipped`, `surveyReason`, `surveyRole`, `surveyLevel`, `surveyDailyMinutes`, `goalWordCount`, `goalDeadline`.
- **`Word`**: Shared seed words (`isSeed = true`) + user-created custom words (`createdById`). Editing a seed word via `PATCH /api/words/[id]` clones it into a custom word so other users are unaffected.
- **`UserWord`**: Per-user vocabulary row with SRS fields (`status`, `repetitions`, `intervalDays`, `easeFactor`, `dueAt`) AND smart weak-word stats (`attempts`, `correctCount`, `wrongCount`, `spellingFailCount`, `avgResponseMs`, `recentHistory` Json array of last 10, `lastErrorAt`, `lastReviewedAt`, `difficultyScore` `0..100`). Unique on `(userId, wordId)`.
- **`WordConfusion`**: Directed pair `(userId, wordId, confusedWithWordId)` with `count` and `lastAt`. Tracks when word A was mistaken for word B in choice or matching exercises.
- **`WordSpellingError`**: Stores each wrong typed spelling (`userId`, `wordId`, `typed`, `createdAt`).
- **`PracticeSession`**: Completed normal session logs (`mode`, `totalItems`, `correctCount`, `almostCount`, `wrongCount`, `durationSec`).
- **`ExamAttempt`**: Persisted Final/Mock exam state (`kind`, `status`: `in_progress | paused | completed`, `totalItems`, `currentIndex`, `estimatedSec`, `elapsedSec`, serialized `questions` Json, `answers` Json, `scorePercent`, `masteredPct`, `weakWordIds` Json, timestamps).

---

## 6. Core Algorithms & Invariants

### 6.1 Difficulty Score (`src/lib/difficulty.ts`, range `0..100`)
All weights are centralized in `DIFFICULTY_WEIGHTS`:
1. **Recent error rate** (last `10` entries in `recentHistory`, recency-weighted where newest counts more; `wrong = 1.0`, `almost = 0.45`, `correct = 0`): up to **45 pts**
2. **Time since last error** (exponential decay, `6`-day half-life): up to **20 pts**
3. **Slow response time** (linear ramp between `3500ms` baseline and `12000ms` cap; outliers clamped at `60000ms`, blended `0.7 prev + 0.3 next`): up to **12 pts**
4. **Repeated confusion pairs** (saturates at `4+` confusions): up to **13 pts**
5. **Spelling failures** (saturates at `3+` fails): up to **10 pts**
- **Streak decay**: `2+` consecutive exact answers at the tail of `recentHistory` multiply raw score by `0.84^steps` (up to `5` steps).
- **Weak threshold**: `difficultyScore >= 30` (`DIFFICULTY_WEIGHTS.weakThreshold`).

### 6.2 Spaced Repetition (`src/lib/srs.ts`)
- Simplified SM-2: `wrong` (`q=1`) resets `repetitions=0`, drops ease by `0.2` (floor `1.3`), schedules retry in `10m`; `almost` (`q=3`) advances cautiously (`1d -> 3d -> interval * ease * 0.8`); `correct` (`q=5`) advances `1d -> 6d -> interval * ease`.
- **Difficulty scaling**: If `difficultyScore >= 25` and `intervalDays > 1`, interval is shortened by `max(0.55, 1 - (difficultyScore / 100) * 0.45)`.
- **Known graduation**: `repetitions >= 3 && intervalDays >= 6 && difficultyScore < 40`.

### 6.3 Typo Tolerance (`src/lib/typo.ts`)
Damerau-Levenshtein distance (adjacent transpositions count as 1 edit):
- length `<= 3`: exact only
- length `4..6`: distance `1` → `almost`
- length `>= 7`: distance `<= 2` → `almost`

### 6.4 Exercise Ordering, Confusions & Distractors (`src/lib/modes/registry.ts`)
- **Normal session priority**: overdue words (highest difficulty first) → weak upcoming words (`>= 30`) → shuffled `new` words → upcoming words. Confusion partners are pulled adjacent to each other so both appear in the same session.
- **Distractor priority** (`pickDistractors`): known confusion counterparts first → same part of speech → fallback pool.
- **Spelling forcing**: In `mixed` / `weak` / exams, words with `spellingFailCount > 0` are forced into spelling exercises.
- **Match exercise UX invariant**: `MatchExerciseView.tsx` uses a **unified row-aligned CSS grid** (`contents` rows + `items-stretch` + `h-full`), `max-w-[720px]` (`0.82fr / 1.18fr`) for `match-ru`, `max-w-[820px]` (`260px / 1fr`) for `match-def`, and only the quiet eyebrow label (no redundant heading/instructions).

### 6.5 Weighted Final & Mock Exams (`buildExamPlan`)
- Requires a user goal (`goalWordCount` & `goalDeadline`); otherwise `POST /api/exam` returns `400` and `/exam` displays a calm locked state.
- Uses learned words (`status !== 'new'`), or falls back to the first `min(all, goalWordCount)` words if fewer than 4 words have been learned.
- Split: **~65%** hardest/weakest words, **~35%** maintenance words. Repeats are capped cleanly (at most 1 extra pass for genuinely weak words when the weak pool is smaller than `desiredHard`).
- Confusion pairs are grouped into matching rounds when both are selected in `selectedHard`; prior spelling failures get spelling questions.
- Scale: `mock` = `8–14` items; `final` = `16–180` items (up to ~1–1.5 hours). Estimates: choice `16s`, spelling `24s`, match-ru `34s`, match-def `48s`.
- Pause/resume persists full `questions`, `answers`, `currentIndex`, and `elapsedSec` in `ExamAttempt`.
- Completing an exam computes `scorePercent`, `masteredPct`, and `weakWordIds`; clicking **Turn into review batch** calls `POST /api/weak-words/batch` (sets `status: "learning", dueAt: now`) and navigates to `/practice?mode=weak`.

### 6.6 Onboarding Invariant
- Shown **once**, immediately after first registration (`SignupForm` → `/onboarding`; `/dashboard` also redirects when `onboardingCompletedAt === null`). **Never** shown to guests.
- Clicking **Skip** on any question **does not end onboarding** — it **always** navigates to step `4` (**Set your goal**).
- If questions were answered, `suggestGoalFromSurvey()` proposes defaults; if skipped, neutral defaults (`200` words, `2 months`) are pre-selected.
- Choosing **Decide later** sets `onboardingCompletedAt = now` with `goalWordCount = null, goalDeadline = null` — leaving a quiet goal prompt on `/dashboard` and locking `/exam` until set in `/settings`.

---

## 7. API Endpoints Summary

| Route | Auth | Purpose |
| --- | --- | --- |
| `POST /api/auth/signup` | Public | Creates user (`bcrypt` cost 12) and assigns 210 starter words |
| `POST /api/auth/forgot-password` | Public | Generates hashed 1h token; sends via Resend or returns `devResetUrl` in dev |
| `POST /api/auth/reset-password` | Public | Verifies token hash, updates password, clears tokens |
| `GET/POST /api/onboarding` | User | Reads or completes onboarding survey + goal / `decideLater` |
| `GET/PATCH /api/settings` | User | Name, theme, sessionLength, goal, and survey profile answers |
| `GET/POST /api/words` | User | Lists filtered words + status summary; creates custom word |
| `PATCH/DELETE /api/words/[id]` | User | Edits (clones seed words if needed) or removes from user list |
| `POST /api/words/import` | User | RFC 4180 CSV bulk import with case-insensitive deduplication |
| `GET /api/weak-words` | User | Weak/missed words ranked by `difficultyScore` + top confusion + typos |
| `POST /api/weak-words/batch` | User | Schedules specified `wordIds` as `learning` + `dueAt: now` |
| `GET /api/practice/words` | Public/User | Returns guest 60-word subset (no DB writes) or full enriched user word list |
| `POST /api/practice/review` | User | Runs `recordWordReview` (stats, confusion, typo, difficulty, SM-2) |
| `POST /api/practice/complete` | User | Logs `PracticeSession` and updates daily streak |
| `GET/POST /api/exam` | User | Eligibility, estimates, active attempt, recent attempts / starts new weighted exam |
| `GET/PATCH /api/exam/[id]` | User | Fetches attempt (plus enriched `stillWeak` if completed) / pauses, resumes, saves progress, completes |

---

## 8. How to Extend Cleanly

- **Adding a new learning mode**:
  1. Extend `ExerciseModeId` / `ExerciseItem` in `src/lib/modes/types.ts`.
  2. Add metadata + builder in `src/lib/modes/registry.ts` (`MODE_REGISTRY` and `buildSessionQueue`).
  3. Create `src/components/practice/<Mode>View.tsx` accepting `{ exercise, onComplete, onAdvance }`.
  4. Register it in `src/components/practice/ExerciseRenderer.tsx` (automatically works in both `/practice` and `/exam/[id]`).
- **Tuning weak-word sensitivity**: Edit only `DIFFICULTY_WEIGHTS` in `src/lib/difficulty.ts`.

---

## 9. Verification Status

- `npx prisma db push` & `npx prisma generate`: succeeded against live local Prisma Postgres (`localhost:51214`, seeded with `210` words).
- `npx tsc --noEmit`, `npm run lint`, `npm run build`: **0 errors, 0 warnings** across all **23 routes**.
- Automated end-to-end API flow verified: register → `/dashboard` redirect (`307`) → exam locked before goal (`400`) → skip survey + save goal → deliberate wrong choice (confusion pair) + wrong spelling + slow response → difficulty score (`80.4` vs `0`) → `/api/weak-words` → weighted mock exam (spelling forced, repeats capped at `2`) → pause/resume/complete → results + review batch scheduling → SSR `200` on `/weak-words`, `/exam`, `/exam/results`, `/settings` → cleanup (`210` seed words, `0` test users).
- **Known limitation / not yet visually audited**: Automated Chrome browser QA could not attach earlier because Chrome remote debugging wasn't enabled on this host. Visual spot-check of `/onboarding`, `/weak-words`, `/exam`, and dark-theme contrast is recommended in a real browser.

## 10. Recent Addition: Word Folders & Study Preview (2026-12-27)

- Added `WordFolder` model (`id`, `userId`, `name`, `position`) and nullable `UserWord.folderId` (`onDelete: SetNull`, migration in `prisma/migrations/20261227_word_folders/`).
- Helpers in `src/lib/folders.ts`: `splitUserWordsIntoFolders`, `ensureUserDefaultFolders` (defaults to 10 words per folder), and `getUserFoldersSummary`.
- API routes: `GET/POST /api/folders`, `PATCH/DELETE /api/folders/[id]`, `POST /api/folders/split`.
- `/words` displays a folder grid with progress bars, inline rename/delete, custom folder creation, `Split` modal (`10/15/20/25/30` or custom `3–200`), and per-word folder dropdown.
- `/practice` now runs a 2-step pre-session flow for signed-in learners: **Pick a folder** → **Study preview** (translations, definitions, examples, Hide/Show toggle, `Enter` to start) → distraction-free Focus Mode strictly scoped to that folder.
- `/api/games` exposes real user folders as game source batches.

## 11. Suggested Future Improvements

1. Add a **bidirectional confusion view** or dedicated "Confusable pairs" mini-mode directly from `/weak-words`.
2. Add **Web Speech API / audio pronunciation** (optional quiet speaker button inside feedback state, zero clutter).
3. Add **CSV export** on `/words` so learners can back up custom word lists + stats.
4. Add **unit tests** (Vitest) committed to the repo for `src/lib/difficulty.ts`, `src/lib/srs.ts`, `src/lib/typo.ts`, `src/lib/csv.ts`, and `src/lib/modes/registry.ts`.
5. Migrate `package.json#prisma` seed config to `prisma.config.ts` if upgrading to Prisma 7+.
6. Add a subtle **inline keyboard shortcut** for pausing/skipping inside `/practice` & `/exam` if desired (`Esc` already exits/pauses).
