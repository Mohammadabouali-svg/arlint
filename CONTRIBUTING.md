# Contributing to arlint

Thanks for helping improve arlint. People run it in CI and let it rewrite their Arabic text with `--fix`, so every report has to be right and every fix has to be safe. This guide covers how to report a problem, how to set up the project, and what a pull request needs before it can be merged.

By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Contents

- [Ways to contribute](#ways-to-contribute)
- [Reporting a wrong result](#reporting-a-wrong-result)
- [Development setup](#development-setup)
- [Project layout](#project-layout)
- [Product rules](#product-rules)
- [Adding or changing a rule](#adding-or-changing-a-rule)
- [Agent skill](#agent-skill)
- [Commit messages](#commit-messages)
- [Pull requests](#pull-requests)
- [How releases work](#how-releases-work)

## Ways to contribute

| You want to                                              | Do this                                                                                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Report a false positive, a missed problem or a wrong fix | Open a [wrong result](https://github.com/Mohammadabouali-svg/arlint/issues/new?template=wrong_result.yml) issue. These are the most valuable reports |
| Report arlint crashing or misbehaving                    | Open a [bug report](https://github.com/Mohammadabouali-svg/arlint/issues/new?template=bug_report.yml)                                                |
| Propose a new rule, file format or option                | Open a [feature request](https://github.com/Mohammadabouali-svg/arlint/issues/new?template=feature_request.yml) before writing code                  |
| Fix the docs                                             | Open a pull request, or a [documentation issue](https://github.com/Mohammadabouali-svg/arlint/issues/new?template=documentation.yml)                 |
| Report a security vulnerability                          | Don't open an issue. Follow [SECURITY.md](SECURITY.md)                                                                                               |

For anything larger than a small fix, open an issue first, so we can agree on what a rule should report and leave alone before you build it.

## Reporting a wrong result

A false positive teaches people to ignore arlint, and a bad fix corrupts their text. To make one reproducible:

1. Find the smallest string that shows it. For a JSON file, keep the key; for an `i18n/` rule, include the source text too.
2. Write invisible characters (bidi marks, zero-width joiners, tatweel runs that matter) as `\u` escapes, such as `\u200F`, so they survive copying.
3. Run arlint with `--format json` to get the exact offsets, and say what a careful Arabic writer would expect, with a reference if you have one.

## Development setup

You need:

- macOS, Linux or Windows.
- Node.js 22.18 or later. The published package runs on 22.12, but `pnpm dev` and the tests run the TypeScript sources directly through Node's built-in type stripping.
- pnpm, at the version pinned in `packageManager` in `package.json` (`npm install --global pnpm@<version>`).

```bash
git clone https://github.com/Mohammadabouali-svg/arlint.git
cd arlint
pnpm install
pnpm check
```

`pnpm install` also sets up a Git hook that checks commit messages.

| Command                         | What it does                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `pnpm dev <args>`               | Run the CLI from `src/` without building, e.g. `pnpm dev locales/ar`           |
| `pnpm build`                    | Bundle `dist/` with tsdown, including type declarations                        |
| `pnpm test` / `pnpm test:watch` | Run the test suite once, or in watch mode                                      |
| `pnpm test:coverage`            | Run the tests with coverage and its thresholds                                 |
| `pnpm typecheck`                | Type-check with TypeScript                                                     |
| `pnpm lint` / `pnpm lint:fix`   | oxlint with type-aware rules; warnings fail                                    |
| `pnpm format`                   | Format everything with Prettier                                                |
| `pnpm check`                    | Everything CI runs: typecheck, lint, format, build, coverage, publint and attw |

## Project layout

```text
src/
  core/        the rule engine, protected spans, placeholders and text helpers
  rules/       one file per rule, registered in src/rules/index.ts
  formats/     JSON and Markdown parsers that turn a file into segments with offsets
  cli/         run(argv, io), file discovery, source-locale files, config, suppressions, reporters
  index.ts     the public library API
test/
  unit/        rules and pure functions
  integration/ the CLI, in-process, on temporary folders
  repo/        the community files, the issue forms and the agent skill
skills/
  arlint/        the agent skill (SKILL.md and its reference); not part of the npm package
  evals/arlint/  eval prompts and fixtures, kept out of the installed skill
.github/
  assets/      brand assets: logo, banners, favicons; see BRAND.md
```

[AGENTS.md](AGENTS.md) is the reference for the layout, the commands and the gotchas.

## Product rules

These rules decide whether a change can be merged. [AGENTS.md](AGENTS.md#product-rules) states them in full.

- **Zero runtime dependencies.** The CLI and the library use Node.js built-ins only.
- **The core never prints.** `src/core` and `src/rules` return plain data; output happens in `src/cli`.
- **Fixes are safe or absent.** An autofix only ships when it can't change meaning. Anything that needs judgment is a report.
- **Arabic-only scope.** Rules only fire on text that contains Arabic script, so English strings are never touched. Translation rules such as `i18n/untranslated` also see strings that have a source text, and a rule can check a whole file at once with `checkFile`, as `i18n/missing-keys` does.
- **Deterministic.** Results are sorted by file, line, then column.
- **Stdout is for the report only.** Messages and warnings go to stderr.
- **Cross-platform.** macOS, Linux and Windows, Node 22.12 or later.

## Adding or changing a rule

1. Open an issue with examples: text to report, text to leave alone, and the fix if one is safe.
2. Add `src/rules/<group>-<name>.ts` and register it in `src/rules/index.ts`; `allRules` is sorted by id. Export it from `src/index.ts`.
3. Add `test/unit/rules/<group>-<name>.test.ts` with a passing case, a failing case and the fix. Write invisible characters as `\u` escapes so a reviewer can see them. Every bug fix comes with a test that fails without it.
4. A new rule id changes a few lists: the rule table and notes in `README.md`, the rule dropdown in `.github/ISSUE_TEMPLATE/wrong_result.yml`, and the agent skill. Tests fail when the issue form or the skill falls out of step with the rules.
5. Run `pnpm check`. Coverage thresholds only go up.

## Agent skill

`skills/arlint/SKILL.md` teaches coding agents to run arlint and act on its findings. When you add or rename a rule or an option, or change the JSON report, update the skill too: `test/repo/skill.test.ts` fails when the skill names a rule or an option that arlint doesn't have. See [skills/README.md](skills/README.md) for installing the skill and running its evals.

## Commit messages

Commits follow [Conventional Commits](https://www.conventionalcommits.org), checked by commitlint. Keep commits small, one change each, with a header of at most 100 characters.

| Type                                               | Use it for                                                          | Releases        |
| -------------------------------------------------- | ------------------------------------------------------------------- | --------------- |
| Any type with `!`, or a `BREAKING CHANGE` footer   | A change that breaks the CLI, config, report formats or library API | A major version |
| `feat`                                             | A new rule, file format, option or library API                      | A minor version |
| `fix`, `perf`                                      | A bug fix, or faster linting                                        | A patch version |
| `docs(readme)`                                     | A README change that should reach npm                               | A patch version |
| `docs`, `test`, `refactor`, `build`, `ci`, `chore` | Everything else                                                     | Nothing         |

Since 1.0.0 arlint is stable: removing or renaming an option, a rule id or a library export, changing an exit code, removing or renaming a JSON or SARIF field, or dropping a Node.js version counts as breaking. npm shows the README from the last published version, which is why a README fix that users should see is a `docs(readme)` commit. In a commit body, don't start a line with a single word followed by a colon: Git reads it as a trailer.

## Pull requests

- Fill in the pull request template, including how you verified the change.
- CI runs the quality checks and the test suite on Linux and Windows with Node 22, 24 and 26.
- The maintainer reviews and merges.

## How releases work

Merging to `main` is the release. [semantic-release](https://github.com/semantic-release/semantic-release) reads the commits since the last tag, picks the version, updates `CHANGELOG.md`, creates the GitHub release and publishes to npm from CI through trusted publishing, with [provenance](https://docs.npmjs.com/generating-provenance-statements). Nobody publishes from a laptop.
