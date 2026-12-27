# vocably

> A minimalist, keyboard-first English vocabulary trainer for Russian-speaking learners — designed around the calm editorial clarity of New York Times Games.

**vocably** helps learners build lasting English vocabulary through distraction-free focus sessions, customizable word folders with pre-practice study previews, adaptive SM-2 spaced repetition, weak-word tracking with confusion-pair analysis, weighted final exams, and single-player typing games.

---

## Highlights

- **Minimalist editorial UI**: Desktop-first (`≥ 1024px`), generous whitespace, crisp `1px` borders, warm paper Light & soft charcoal Dark themes (plus OS `system` sync), `Source Serif 4` / `Inter` (Latin + Cyrillic) / `JetBrains Mono`.
- **Word Folders & Study Preview**: Organize words into custom-named folders, auto-split lists by any size (defaults to 10 words per folder), move words effortlessly, and review translations, definitions, and examples (with a Hide/Show toggle) before entering Focus Mode.
- **True Focus Mode**: During practice, exams, and games, only the thin `2px` progress/timer bar, current exercise, and up to 3 quiet corner controls are visible; session context fades in gently on top-edge hover.
- **Smart Weak-Word Tracking**: Scores every user-word pair (`0–100`) from recency-weighted errors, time since last mistake, slow response time, repeated confusion pairs (`WordConfusion`), and spelling mistakes (`WordSpellingError`) — with streak decay as mastery returns.
- **Adaptive SM-2 Spaced Repetition**: Harder words surface more often with shortened intervals, and confused counterparts are paired together in sessions and injected as distractors.
- **Weighted Final & Mock Exams**: ~65% hardest/weakest words and ~35% maintenance words, scaling with goal progress, forced spelling questions for prior spelling misses, and PostgreSQL-persisted pause & resume.
- **Onboarding Survey & Goals**: Shown once after first registration (never for guests). Skipping any question always lands on **Set your goal** (presets + custom + *Decide later*).
- **Single-Player Typing Games**: *Spelling Sprint* (`30 / 60 / 90s`), *Speed Typing* (`60s / 25 / 50 words` with live character highlighting & caret), and *Daily Challenge* (10 deterministic words per UTC day, one attempt per day, NYT-style square share output).

---

## Tech Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 + TypeScript |
| Styling & Motion | Tailwind CSS v4 (CSS variable tokens) + Framer Motion |
| Client State | Zustand (optimistic session queue & guest mode) |
| Auth & Database | Auth.js v5 (`next-auth`) + PostgreSQL + Prisma (`@auth/prisma-adapter`) |
| Validation & Security | Zod v4 + `bcryptjs` + hashed password-reset tokens |

---

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   npx auth secret
   ```
   Optional: set `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` to enable Google OAuth, and `RESEND_API_KEY` / `EMAIL_FROM` for password-reset emails (in development, reset links are logged to console and returned in the response preview).

3. **Start PostgreSQL**
   - **Docker**:
     ```bash
     docker compose up -d
     ```
   - **No Docker (local PGlite Postgres)**:
     ```bash
     npx prisma@7 dev --name vocab
     ```
     Paste the printed `postgres://...` URL into `.env` as `DATABASE_URL` and append `&pgbouncer=true&connection_limit=1&connect_timeout=0` to avoid prepared-statement collisions (`42P05`) with PGlite.

4. **Push schema & seed 210 starter words**
   ```bash
   npx prisma db push
   npm run db:seed
   ```
   *(Starter words are automatically grouped into folders of 10 on first sign-in.)*

5. **Run the app**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000). Guests can try one 8-item mixed session immediately without creating an account.

---

## Learning Modes & Keyboard Shortcuts

| Mode | Dashboard Key | Controls |
| --- | --- | --- |
| Mixed session | `1` | Cycles across all 5 exercise types |
| Spelling | `2` | Type English word, `Enter` to check & advance |
| Match definitions | `3` | Click pairs or drag English word onto its definition |
| Match translations (EN ↔ RU) | `4` | Click pairs or drag English word onto its Russian equivalent |
| Translate RU → EN | `5` | Keys `1–4` to answer, `Enter` to continue |
| Translate EN → RU | `6` | Keys `1–4` to answer, `Enter` to continue |

Inside Focus Mode: `Esc` exits (or pauses in exams/games).

---

## Word Folders & Study Preview

- **`/words`**: Displays all folders with word counts and known-word progress bars. Create folders, rename inline, delete safely (words move to *Unsorted*), move words across folders, or click **Split** to auto-group words by `10 / 15 / 20 / 25 / 30` or any custom count (`3–200`).
- **Pre-practice flow**: Selecting a mode on `/dashboard` opens **Choose a folder to train** → **Study preview** (English word, part of speech, IPA, Russian translation, definition, example, and a **Hide / Show answers** toggle) → **I’m ready — Start** (`Enter`).
- Clicking **Study & train** from any folder opens its preview immediately.
- **Games** pull directly from your real named folders.

---

## Smart Weak-Word Tracking (`src/lib/difficulty.ts`)

Every user-word pair maintains a tunable `0–100` difficulty score:

1. **Recent error rate** (last 10 attempts, recency-weighted) — up to `45` pts
2. **Time since last error** (exponential decay, 6-day half-life) — up to `20` pts
3. **Slow response time** (`3.5s` baseline → `12s` cap) — up to `12` pts
4. **Repeated confusion pairs** (`WordConfusion`) — up to `13` pts
5. **Spelling failures** (`WordSpellingError`) — up to `10` pts

Consecutive exact answers smoothly decay the score downward.

### Spaced Repetition (`src/lib/srs.ts`)
- Simplified **SM-2**: `wrong` resets repetitions for a 10-minute retry; `almost` (Damerau-Levenshtein minor typo tolerance) advances cautiously; `correct` expands `1d → 6d → interval × easeFactor`.
- High difficulty scores shorten review intervals (up to 45% shorter).
- Words graduate to **known** at `repetitions ≥ 3`, `intervalDays ≥ 6`, and `difficultyScore < 40`.

---

## Single-Player Typing Games (`/games`)

- **Spelling Sprint (`/games/sprint`)**: Exact spelling only (`30 / 60 / 90s`), Russian / Definition / Alternate cue, `-2s` mistake penalty, WPM/accuracy/missed-word review.
- **Speed Typing (`/games/speed`)**: 6-word lines with live character highlighting & caret (`60s / 25 / 50 words`), personal best tracking per mode.
- **Daily Challenge (`/games/daily`)**: Deterministic 10 words per UTC day from the built-in catalog, one attempt per day, daily streak, anonymous NYT-style green/red square **Share** output.

Game mistakes feed weak-word tracking and make missed words due sooner; correct answers inside games **do not alter SM-2 intervals** (`preserveScheduleOnCorrect: true`).

---

## CSV Import Format

On `/words`, click **Import CSV** and upload or paste:

```csv
english,russian,definition,partOfSpeech,example,ipa
serendipity,счастливая случайность,Finding pleasant things by chance.,noun,Meeting her there was pure serendipity.,/ˌserənˈdɪpəti/
```

Only `english`, `russian`, and `definition` are required. Duplicates are skipped automatically.

---

## Extending Learning Modes

1. Add the mode type and builder in `src/lib/modes/types.ts` and `src/lib/modes/registry.ts`.
2. Create a component in `src/components/practice/` accepting `{ exercise, onComplete, onAdvance }`.
3. Register one `case` branch in `src/components/practice/ExerciseRenderer.tsx`.

For deeper technical context and invariants, see [PROJECT_REVIEW.md](PROJECT_REVIEW.md).
