# AGENTS.md

Instructions for coding agents (and people) working on arlint. `CLAUDE.md` imports this file.

## What arlint is

A zero-dependency npm package, `@mohammad-abou-ali/arlint`, with two faces: a CLI (`arlint`) and a typed library. It lints Arabic text in JSON locale files and Markdown: Latin punctuation in Arabic sentences, mixed digit systems, unisolated left-to-right runs, stray bidi controls, look-alike Persian letters, corrupted presentation forms, missing Arabic plural forms and placeholders that drifted from the source language. Safe problems come with autofixes.

## Commands

| Command              | What it does                                                                   |
| -------------------- | ------------------------------------------------------------------------------ |
| `pnpm install`       | Install dev dependencies (pnpm version pinned in `packageManager`)             |
| `pnpm build`         | Build `dist/` (CLI, library and type declarations) with tsdown                 |
| `pnpm dev <args>`    | Run the CLI from source (Node strips the TypeScript types)                     |
| `pnpm test`          | Run the Vitest suite                                                           |
| `pnpm test:coverage` | Same, with v8 coverage and the threshold ratchet                               |
| `pnpm check`         | Everything CI runs: typecheck, lint, format, build, coverage, publint and attw |

Run `pnpm check` before pushing.

## Layout

| Path              | Holds                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/`       | The rule engine and text helpers; returns plain data and never prints                                                                |
| `src/rules/`      | One file per rule, registered in `src/rules/index.ts`                                                                                |
| `src/formats/`    | File format parsers (JSON, Markdown) that turn a file into segments with offsets, and mark Markdown syntax that rules must not touch |
| `src/cli/`        | `run(argv, io)`, file discovery, source-locale files, `arlint.config.json`, suppressions, reporters and exit codes                   |
| `src/index.ts`    | The public library API                                                                                                               |
| `test/`           | Vitest: `unit/` (rules and pure functions), `integration/` (the CLI), `repo/` (issue forms, skill)                                   |
| `skills/`         | `arlint/` (the agent skill, not in the npm package) and `evals/arlint/` (its evals and fixtures)                                     |
| `.github/`        | `workflows/` (`ci.yml`: quality, Linux and Windows on Node 22/24/26; `release.yml`), `dependabot.yml`, issue forms, PR template      |
| `.github/assets/` | Brand assets: logo, banners, favicons; see `BRAND.md`                                                                                |

## Product rules

- **Zero runtime dependencies.** The CLI and the library use Node.js built-ins only.
- **The core never prints.** `src/core` and `src/rules` return plain data; output happens in `src/cli`.
- **Fixes are safe or absent.** An autofix only ships when it can't change meaning. Anything that needs judgment is a report or a suggestion, never a silent rewrite.
- **Arabic-only scope.** Rules only fire on text that contains Arabic script, so English strings in the same file are never touched. The exceptions are the rules with scope `translation`: `i18n/untranslated` reports strings of an Arabic locale file that are still in the source language, and `i18n/missing-keys` and `i18n/extra-keys` compare the keys of the whole file with its source file through the file-level `checkFile` hook.
- **Deterministic.** Results are sorted by file, line, then column.
- **Stdout is for the report only.** Messages and warnings go to stderr.
- **Cross-platform.** macOS, Linux and Windows, Node 22.12 or later.

## Keep everything in sync

Every change lands with its docs and tests in the same commit or branch: the rule table in `README.md`, the `--help` text, unit tests for each rule (a passing case, a failing case and the fix), the rule list in `.github/ISSUE_TEMPLATE/wrong_result.yml`, the agent skill in `skills/arlint/` (and its evals), `CONTRIBUTING.md`, and this file when the layout, commands or rules change. `test/repo/` fails when the issue form or the skill falls out of step with the rules or options.

## Workflow and conventions

- **Small conventional commits** (`feat:`, `fix:`, `perf:`, `refactor:`, `test:`, `docs:`, `ci:`, `build:`, `chore:`), enforced by commitlint, with a header of at most 100 characters. One feature or tool per commit, pushed right away.
- **No attribution lines, ever.** No `Co-Authored-By`, no "Generated with" footers and no tool or AI mentions in commits, pull requests, changelogs or docs.
- Don't start a commit body line with `word:`, because it parses as a git trailer.
- **README links are absolute** (`https://github.com/Mohammadabouali-svg/arlint/blob/main/...`), because npm renders the README outside the repository.

## Planning notes

The maintainer keeps a local, gitignored roadmap in `.project-planning/HANDOFF.md`. When it exists, read it before starting work and update it after each step.

## Gotchas

- `isolatedDeclarations` is on: exported values need explicit types.
- `pnpm dev` runs TypeScript directly, which needs Node 22.18 or later; the published package needs only 22.12.
- Coverage thresholds in `vitest.config.ts` are a ratchet: raise them as coverage grows, never lower them.
- Arabic test strings: write invisible characters (bidi marks, zero-width joiners) as `\u` escapes so a reviewer can see them.
