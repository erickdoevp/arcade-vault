# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Usa siempre /frontend-design para diseñar interfaces de usuario.

## Project

Arcade Vault is an online platform for playing games and competing for the highest score. It has real accounts, a game catalog and leaderboards in Supabase, and a contact form that sends email with Resend.

The interface, code comments, specs and commit messages are in Spanish. Code names (files, functions, routes) are in English, except game ids and engines (`caida`, `createCaida`).

## Workflow

Work follows **Spec Driven Design**. For new features, write or update a spec first, then implement it.

1. Write the spec in `specs/NN-slug.md`, with state `Borrador`.
2. The user reviews it and changes the state to `Aprobado`. Never approve it yourself.
3. The user runs `/spec-impl NN-slug`. It creates the branch `spec-NN-slug` (`specs/.spec-config.yml`).
4. The branch reaches `main` through a pull request.

Read the specs for past decisions. When a spec and the code disagree, trust the code.

### Project skills

They live in `.agents/skills/`; `.claude/skills/` only has links to them. `skills-lock.json` tracks the three installed from GitHub.

| Skill              | Use it for                                                                                                                                                            |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/spec`            | Writing the spec of a feature. Only the user can start it.                                                                                                            |
| `/spec-impl`       | Implementing an approved spec. Only the user can start it.                                                                                                            |
| `/spec-impl-game`  | Implementing an approved game spec like `/spec-impl`, then running `skin-designer` and `mobile-porter` on that game, one after the other. Only the user can start it. |
| `/nuevo-juego`     | Writing the spec of a playable game, or making a simulated one real. Made for this project; writes no code.                                                           |
| `/frontend-design` | Any interface design.                                                                                                                                                 |

### Project agents

They live in `.claude/agents/`.

| Agent           | Use it for                                                                                                                                                                                                                                                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `game-planner`  | Deciding which game to add or make real, and recording what the user accepts or rejects. It goes before `/nuevo-juego`; writes no specs and no code.                                                                                                                                                                               |
| `game-jam`      | Turning a theme into one new game spec, without asking questions. Writes only `specs/game-jam/[game-id]/spec.md`, always as `Borrador`; writes no code.                                                                                                                                                                            |
| `skin-designer` | Checking that every game has at least three skins (`neon` by default, `retro`, `clasico`) and adding the missing ones in code. Changes only colours and glow, never rules or Supabase.                                                                                                                                             |
| `mobile-porter` | Checking that every page and the touch pad of the real games work on a phone (portrait, landscape, home screen), following SPEC 10. Records the state in `references/mobile-audit.md` and fixes one page or game per run, only the one the user names. Reviews the code, without Playwright. Never changes game rules or Supabase. |

`game-planner` keeps its suggestions in `references/game-suggestions-todo.md` and its reasons in `.claude/agent-memory/game-planner/`. Both are shared through git. Let the agent update them.

`skin-designer` records the skins of every game in `references/game-with-themes.md`. It adds skins to one game per run, only the one the user names.

Specs in `specs/game-jam/` are proposals, not accepted games. To accept one, the user moves it to `specs/NN-[game-id]-jugable.md`, puts the number in its title and sets `Aprobado`. `/spec-impl` names the branch after the file, so don't run it on `spec.md`.

## Commands

- `npm run dev` — dev server (Turbopack) at http://localhost:3000
- `npm run build` — production build and main type-check. **Needs Supabase:** it reads the catalog and fails without it
- `npm run start` — serve the production build
- `npm run lint` — ESLint 9 flat config
- `npm run format` / `npm run format:check` — Prettier on the whole repo. Don't run `format` unasked: many files use another style

No test framework is configured. Check changes in the browser with Playwright and save screenshots in `.playwright-screenshots/`.

## Stack and non-default configuration

- **Next.js 16.4 / React 19.3, App Router only.** Per AGENTS.md, check `node_modules/next/dist/docs/` before writing framework code.
- `next.config.ts` enables `cacheComponents` and `partialPrefetching`. Caching is opt-in with `"use cache"`, and dynamic content must sit inside `<Suspense>`.
- **`proxy.ts`** (not `middleware.ts`) renews the Supabase session on each visit.
- **Tailwind CSS v4** runs through a Turbopack loader in `next.config.ts`. There is no `postcss.config` or `tailwind.config`. Theme tokens and game covers (`cover-*`) live in `app/globals.css`. Dark theme only.
- Route props use generated global types (`LayoutProps<"/">`, `PageProps<"/games/[id]">`).
- Import alias: `@/*` maps to the repo root.
- **Edit hook:** `.claude/hooks/format-and-lint.sh` runs after `Edit`/`Write`. It formats the **whole** file, and removes blank lines from JS/TS, CSS, JSON, YAML, HTML and shell files. Check `git diff --stat` afterwards; if it changed more than you meant to, keep only your changes without discarding the user's work.
- `references/` holds original prototypes and games. Read them, never edit them. Exceptions: `game-planner` updates `game-suggestions-todo.md`, `skin-designer` updates `game-with-themes.md`, and `mobile-porter` updates `mobile-audit.md` there.

## Routes

| Route              | Content                                                          |
| ------------------ | ---------------------------------------------------------------- |
| `/`                | Landing page                                                     |
| `/games`           | Game library                                                     | (see references/implemented-games.md when you need to check wich games are implemented and how to implement new ones.) |
| `/games/[id]`      | Game details and leaderboard                                     |
| `/games/[id]/play` | The game                                                         |
| `/hall-of-fame`    | Rankings by game                                                 |
| `/login`           | Sign in and sign up                                              |
| `/auth/confirm`    | Receives the confirmation email link                             |
| `/about`           | About and contact form (Server Action in `app/about/actions.ts`) |

## Supabase

Pick the client by where the code runs. All of them return `null` if the variables are missing:

| File in `lib/supabase/` | Use                                                                       |
| ----------------------- | ------------------------------------------------------------------------- |
| `client.ts`             | Browser                                                                   |
| `server.ts`             | Server, with the user's session                                           |
| `public.ts`             | Public data with no session; the only one that works inside `"use cache"` |

- **Auth:** email and password, with email confirmation. Read the user with `useUser()` (`components/user-provider.tsx`); rules and messages are in `lib/auth.ts`.
- **Catalog:** `lib/catalog.ts` (server only). `getGames()` is cached, so changes in `games` can take about an hour to show. On pages, wrap reads in `attempt()` and show `<LoadError />` on failure.
- **Scores:** `lib/scores.ts` and `components/use-leaderboard.ts`, from the browser and uncached.
- **Tables:** `profiles`, `games`, `scores`, all with row-level security (RLS). **Views:** `leaderboard`, `game_stats`.
- The `check_score` trigger only accepts scores for games with `scores_enabled`, up to `max_score`, with 10 seconds between one player's submissions. It does not prove that a game was really played.
- **There is one remote database, so migrations affect the published site.** Ask before applying one. Save the same SQL in `supabase/migrations/{version}_{name}.sql`, using the real version.
- After a schema change, regenerate `lib/supabase/database.types.ts`.

## Games

Nine games are in the catalog. Four are real and save scores:

| Game          | Engine                 | Player                                |
| ------------- | ---------------------- | ------------------------------------- |
| ASTEROIDES    | `lib/asteroids.ts`     | `components/asteroids-player.tsx`     |
| BLOQUE BUSTER | `lib/bloque-buster.ts` | `components/bloque-buster-player.tsx` |
| CAÍDA         | `lib/caida.ts`         | `components/caida-player.tsx`         |
| SERPENTINA    | `lib/serpentina.ts`    | `components/serpentina-player.tsx`    |

The other five (GLOTÓN, INVASORES, ROCAS, RANARIA, DUELO PIXEL) use `GamePlayer`, a simulation whose points rise on their own. Never enable scores for a game while it is simulated.

How a real game fits together:

- **Engine** (`lib/`): rules, keyboard, loop and canvas drawing, without React. It follows the types in `lib/game-engine.ts`.
- **Player** (`components/`): a small client component that passes its engine and controls to `CanvasGamePlayer`.
- **`CanvasGamePlayer`**: shared start screen, HUD, pause and end window. `GameOverModal` saves the score; engines never do.
- **`app/games/[id]/play/page.tsx`**: picks the player by game id. Add new games here.

Start new games with `/nuevo-juego`. Its guides, `motor.md` and `plataforma.md`, are in `.agents/skills/nuevo-juego/references/`. Enable the ranking in the **last** migration, once the engine works.

## Environment variables

They go in `.env.local`. See `README.md` for details and Supabase dashboard settings.

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — required. Never use a secret Supabase key.
- `RESEND_API_KEY`, `CONTACT_TO_EMAIL` — needed by the contact form. Server only: never add `NEXT_PUBLIC_`.
- `CONTACT_FROM_EMAIL` — optional sender.
