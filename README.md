# vocably

A minimalist, desktop-only (≥ 1024px) English vocabulary trainer for Russian-speaking learners, designed with the calm editorial aesthetic of New York Times Games.

## Stack & Architecture

- **Framework**: Next.js 15 (App Router) + TypeScript + Tailwind CSS v4
- **Motion & State**: Framer Motion (subtle 150–250ms transitions) + Zustand (optimistic session updates & preloaded exercise queue)
- **Auth + Database**: **Auth.js v5 (`next-auth`) + PostgreSQL with Prisma (`@auth/prisma-adapter`)**
  - *Why*: Keeps accounts, OAuth tokens, password resets, vocabulary lists, and SM-2 spaced repetition state in one relational schema with no vendor lock-in. Runs locally via Docker or Prisma Postgres (`npx prisma@7 dev`).
  - Supports email/password (bcrypt + reset link flow) and optional Google OAuth (`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`).

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`:
   ```bash
   cp .env.example .env
   npx auth secret
   ```

3. **Start PostgreSQL**
   - With Docker:
     ```bash
     docker compose up -d
     ```
   - Without Docker (built-in local PGlite PostgreSQL):
     ```bash
     npx prisma@7 dev --name vocab
     ```
     Then paste the printed `postgres://...` URL into `.env` as `DATABASE_URL` and append `&pgbouncer=true&connection_limit=1` to avoid prepared-statement collisions (`42P05`) with PGlite.

4. **Push schema & seed 210 words**
   ```bash
   npx prisma db push
   npm run db:seed
   ```

5. **Run the dev server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

> Note: Guests can try one 8-item mixed session immediately from the landing page without signing up or touching the database.

## Learning Modes & Keyboard Shortcuts

| Mode | Shortcut | Controls |
| --- | --- | --- |
| Mixed session | `1` on Dashboard | Cycles across all 5 exercise types |
| Spelling | `2` | Type English word, `Enter` to check & advance |
| Match definitions | `3` | Click pairs or drag English word onto its definition |
| Match translations (EN ↔ RU) | `4` | Click pairs or drag English word onto its Russian equivalent |
| Choose translation (RU → EN) | `5` | Keys `1–4` to answer, `Enter` to continue |
| Choose translation (EN → RU) | `6` | Keys `1–4` to answer, `Enter` to continue |

During **Focus Mode** (`/practice`), only the thin progress bar, the current exercise, and 3 quiet controls (`Exit` / `Esc`, `Skip`, `Theme`) are shown. Session context fades in when hovering the top edge.

### Adding a New Learning Mode

1. Add the mode type and builder function in `src/lib/modes/types.ts` and `src/lib/modes/registry.ts` (and append it to `MODE_REGISTRY`).
2. Create a component in `src/components/practice/` that accepts `{ exercise, onComplete, onAdvance }`.
3. Add one `case` branch in `src/components/practice/ExerciseRenderer.tsx`.

## Smart Weak-Word Tracking & Difficulty Score

`src/lib/difficulty.ts` computes a `0–100` difficulty score per user-word pair from:

1. **Recent error rate** (last 10 attempts, recency-weighted) — up to `45` pts
2. **Time since last error** (exponential decay, 6-day half-life) — up to `20` pts
3. **Slow response time** (above calm `3.5s` baseline, capped at `12s`) — up to `12` pts
4. **Repeated confusion pairs** (`WordConfusion` table: word A mistaken for word B) — up to `13` pts
5. **Spelling failures** (`WordSpellingError` table) — up to `10` pts

Consecutive exact answers smoothly decay the score downward. This score drives:
- Normal session ordering and shorter SM-2 intervals for harder words
- Automatic inclusion of confused counterparts together in sessions and as multiple-choice distractors
- The quiet **Weak words** count on `/dashboard` linking to `/weak-words` with one-click **Practice weak words** (`/practice?mode=weak`)

## Onboarding Survey & Goal

First-time registered users are routed once to `/onboarding` (never shown to guests). Every survey question has a **Skip** button, and both finishing and skipping **always** land on the final **Set your goal** screen (target word count + deadline, with smart suggested defaults or neutral defaults if skipped). Choosing **Decide later** keeps the dashboard calm with a quiet prompt to set a goal later; exams unlock once a goal exists. All answers and goals remain editable in `/settings`.

## Final & Mock Exams (`/exam`)

- Weighted by difficulty score: **~65%** from the hardest/weakest words, **~35%** from the rest so easy words stay fresh.
- Confusion pairs are tested together in matching rounds or as distractors; prior spelling failures always receive a spelling question.
- Exam lengths scale with learned/goal word count (with estimated duration shown before starting).
- **Pause & resume** are persisted in PostgreSQL (`ExamAttempt`).
- **Exam results** (`/exam/results`) show score, percentage mastered, and "still weak" words with their confused counterparts and a one-click **Turn into review batch** button.

## Single-Player Typing Games (`/games`)

Three distraction-free, keyboard-first games sharing the focus-mode shell (`src/components/games/GameFocusShell.tsx`) and deterministic engine (`src/lib/games/engine.ts`):

- **Spelling Sprint (`/games/sprint`)**: Exact English spelling from Russian translation, definition, or alternating (`30 / 60 / 90s`). Mistakes shake gently, reveal the correct spelling briefly, and deduct `2s`.
- **Speed Typing (`/games/speed`)**: Short lines of 6 words with live character-by-character highlighting and a thin caret (`60s`, `25 words`, or `50 words`). Tracks WPM, accuracy, mistakes by word, and personal bests.
- **Daily Challenge (`/games/daily`)**: Ten deterministic words per UTC day from the built-in seed catalog (same for everyone, one attempt per day). Ends with a daily streak counter, a NYT-style **Share** button copying green/red squares without revealing words, and a calm “Come back tomorrow” state.

### Game Learning Integration
- Every mistake feeds weak-word tracking (`attempts`, `wrongCount`, `spellingFailCount`, `WordSpellingError`, `responseMs`) and makes the missed word due sooner.
- Correct answers inside games count toward stats and gently decay difficulty **without altering SM-2 spaced-repetition intervals** (`preserveScheduleOnCorrect: true` in `src/lib/review-service.ts`).
- Subtle Web Audio sounds are **off by default** and toggleable in Settings or each game’s start screen.

## How Spaced Repetition Works

`src/lib/srs.ts` implements a simplified **SM-2** scheduler:

- **Queue priority**: Overdue `learning`/`known` words (earliest `dueAt` first) → `new` words → remaining upcoming words.
- **Exact answer (`q = 5`)**: Increases repetition count and expands interval (`1 day → 6 days → interval × easeFactor`).
- **Almost (`q = 3`, minor typo via Damerau-Levenshtein)**: Tolerates 1 edit for words of length 4–6 and 2 edits for length ≥ 7 (including adjacent transpositions). Advances more cautiously with a slight ease adjustment.
- **Wrong (`q = 1`)**: Resets repetitions to `0`, drops ease slightly (floor `1.3`), and schedules a retry in 10 minutes.
- **Status mapping**: Words start as `new`, move to `learning` once reviewed, and graduate to `known` at `repetitions ≥ 3` and `intervalDays ≥ 6`.

## Design System

- **Typography**: `Source Serif 4` (headings & exercise target words), `Inter` (UI & Russian text, Latin + Cyrillic subsets), `JetBrains Mono` (IPA & keycap hints).
- **Light theme (warm paper)**: `--bg #FAF8F4`, `--surface #F2EFE9`, `--surface-elevated #FFFFFF`, `--border #E2DDD3`, `--text #1C1B18`, `--correct #2F6043`, `--almost #8C5C1D`, `--incorrect #963832`.
- **Dark theme (soft charcoal)**: `--bg #151513`, `--surface #1D1C19`, `--surface-elevated #24231F`, `--border #2F2D28`, `--text #ECE9E2`, `--correct #84B898`, `--almost #DFAF68`, `--incorrect #DC837D`.

## CSV Import Format

On `/words`, click **Import CSV** and upload or paste rows using:

```csv
english,russian,definition,partOfSpeech,example,ipa
serendipity,счастливая случайность,Finding pleasant things by chance.,noun,Meeting her there was pure serendipity.,/ˌserənˈdɪpəti/
```

Only `english`, `russian`, and `definition` are required. Duplicates already in your list are skipped automatically.
