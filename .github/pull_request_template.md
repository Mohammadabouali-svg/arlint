## Summary

<!-- What this changes and why. Link the issue it resolves, e.g. "Closes #123". -->

## Type of change

<!-- The commit type decides the release: feat = minor, fix, perf and docs(readme) = patch, anything else = no release. -->

- [ ] `feat`: a new rule, file format, option or library function
- [ ] `fix`: a bug fix, a false positive or a wrong fix
- [ ] `perf`: faster or lighter linting
- [ ] `docs`: documentation only (`docs(readme)` to publish the README to npm)
- [ ] `test`, `refactor`, `build`, `ci` or `chore`

## Product rules

<!-- https://github.com/Mohammadabouali-svg/arlint/blob/main/AGENTS.md#product-rules -->

- [ ] The CLI and the library still have no runtime dependencies.
- [ ] Rules only fire on Arabic text (or, for translation rules, on strings that have a source text).
- [ ] Every autofix is safe: it can't change meaning. Anything that needs judgment is a report.
- [ ] `src/core` and `src/rules` return plain data and never print.
- [ ] Rule ids, config keys, exit codes and library exports are unchanged, or only added to.

<!-- If a box doesn't hold, say why here. -->

## Kept in sync

<!-- Tick what this change touched, or strike through what doesn't apply. -->

- [ ] Unit tests for each rule: a passing case, a failing case and the fix
- [ ] The rule table and notes in `README.md`
- [ ] The `--help` text (`src/cli/help.ts`)
- [ ] `skills/arlint/` and its evals, for a new or changed rule, option or JSON field
- [ ] The rule list in `.github/ISSUE_TEMPLATE/wrong_result.yml`
- [ ] `AGENTS.md` and `CONTRIBUTING.md`: layout, commands, rules or workflow

## Verification

- [ ] `pnpm check` passes
- [ ] Tested on: <!-- macOS, Linux, Windows -->
