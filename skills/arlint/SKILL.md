---
name: arlint
description: Check and fix Arabic text in locale files (JSON) and Markdown with the arlint CLI: Latin punctuation in Arabic sentences, mixed digit systems, look-alike Persian letters, broken presentation forms, stray or missing bidi isolation, and translation problems against the source language (missing or leftover keys, placeholders that drifted, missing Arabic plural forms, untranslated strings). Use when someone asks to review, lint, proofread or fix Arabic translations, ar.json or locales/ar files, RTL display problems, or Arabic docs such as README.ar.md, or wants such checks in CI.
license: MIT
compatibility: Requires Node.js 22.12 or later and a shell. Runs @mohammad-abou-ali/arlint 0.6 or later (below 2) from npm, installed or through npx; network access is needed only if npx must download it.
metadata:
  author: Mohammad Abouali
  version: '1.1.0'
  homepage: https://github.com/Mohammadabouali-svg/arlint
---

# arlint

Answer questions about Arabic text with findings from `arlint`, a zero-dependency Node.js linter for Arabic in locale files and Markdown. It reports problems with exact positions and applies only fixes that can't change meaning. Everything that needs judgment is left to you and the user.

## 1. Pick the command once

This skill is written for arlint **0.6 or later, below 2**. The npm package is `@mohammad-abou-ali/arlint`; the command it installs is `arlint`. Run these checks in order and use the first one that prints such a version:

```bash
npx --no-install arlint --version                          # installed in the project
npx --yes "@mohammad-abou-ali/arlint@>=0.6 <2" --version    # no install needed
```

Keep the quotes around the version range. The examples below write `arlint` for whichever command worked. Inside the arlint source repository you can also use `node dist/cli.js` after `pnpm build`.

If Node.js is missing or older than 22.12, stop and tell the user. Don't replace arlint with your own checks without saying so: findings from your own script are not results from arlint.

## 2. Ground rules

- **Use `--format json` for facts and the pretty report for people.** JSON goes to stdout alone; messages go to stderr. See [references/json-output.md](references/json-output.md) for the fields.
- **Read the exit code.** `0` no errors (warnings allowed), `1` errors found or a file couldn't be parsed, `2` arlint itself failed (bad option, missing file, invalid config).
- **Know what is checked.** In a folder, arlint only checks Arabic content: `ar.json`, `ar-SA.json`, `messages.ar.json`, everything in `locales/ar/` (or another real locale such as `ar-SA/`, not `ar-vr/`), and `README.ar.md`. Name files or quoted globs to check anything else: `arlint "src/**/*.json"`. Only text containing Arabic script is checked, so English strings are never touched.
- **`i18n/` rules need the source file.** arlint compares `locales/ar/x.json` with `locales/en/x.json`, `ar.json` with `en.json`, `messages.ar.json` with `messages.en.json`. Another source language goes in `arlint.config.json` as `"sourceLocale"`. Without a source file these rules are silently skipped; say so when you report.
- **Change files only when asked.** `arlint --fix` rewrites files. Run it only when the user wants the files changed, then show what changed (`git diff`) and what is left.
- **Never make judgment calls silently.** Rules without a fix need a decision. Propose the edit, explain it, and apply it only with the user's approval, one finding at a time or as a reviewed batch.
- **Write invisible characters as escapes** (`\u2066`, `\u200F`) when you show or write them, so the user can see them.

## 3. Review Arabic text

1. Lint and read the JSON:

   ```bash
   arlint locales/ar --format json
   ```

2. Group the findings by `ruleId` and report: how many errors and warnings, how many are fixable (`summary.fixableErrors`, `summary.fixableWarnings`), and the findings that need a person, with their file, line and key (`path`).
3. If the user wants the files fixed, run `arlint locales/ar --fix`, then lint again and handle what is left with section 4.

## 4. What to do with each rule

| Rule                       | Fix | When arlint can't fix it                                                                                                                                                                                                                             |
| -------------------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `punct/latin-in-arabic`    | yes | —                                                                                                                                                                                                                                                    |
| `punct/spacing`            | yes | —                                                                                                                                                                                                                                                    |
| `chars/repeated-spaces`    | yes | —                                                                                                                                                                                                                                                    |
| `chars/stray-tatweel`      | yes | —                                                                                                                                                                                                                                                    |
| `chars/lookalikes`         | yes | A word-final Persian `ی` could be `ي` or `ى`; pick by the word (`على` vs `علي`), or ask. Without a fix and with no word-final `ی`, nothing shows the text is Arabic: leave native names of other languages and places (`فارسی`, `کوردی`) as they are |
| `chars/presentation-forms` | yes | An isolated diacritic form with no letter before it: put the diacritic on the letter it belongs to                                                                                                                                                   |
| `digits/mixed`             | yes | A tie between digit systems: ask which one the product uses, then convert every number                                                                                                                                                               |
| `bidi/stray-controls`      | yes | Overrides and unbalanced controls: remove them, or close the isolate, after checking what the text should look like. A zero-width space at the start of a line may be escaping Markdown syntax (`#`, `-`, `1.`): keep it then                        |
| `bidi/unisolated-ltr`      | no  | Wrap the reported text in `\u2066` ... `\u2069` only if the UI doesn't isolate it already; ask first, since it adds invisible characters                                                                                                             |
| `i18n/missing-keys`        | no  | Add the key with an Arabic translation of the source text; for a missing plural, write all six forms. Don't copy the English text in as a placeholder                                                                                                |
| `i18n/extra-keys`          | no  | Check whether the key was renamed in the source (then move the translation) or removed (then delete it); ask before deleting translations                                                                                                            |
| `i18n/placeholders`        | no  | Restore the exact placeholder of the source text (`{{name}}`, `{count}`, `%s`); never translate or rename it. The `_zero`, `_one` and `_two` plural keys may leave out the count (`عنصر واحد`, `عنصران`), so don't add it back there                 |
| `i18n/plural-forms`        | no  | Write all six forms (zero, one, two, few, many, other) with correct Arabic grammar: `لا ملفات`, `ملف واحد`, `ملفان`, `3 ملفات`, `11 ملفًا`, `100 ملف`                                                                                                 |
| `i18n/untranslated`        | no  | Translate it, or confirm with the user that it stays as is (a brand name, for example)                                                                                                                                                               |

For Arabic wording, follow the style of the rest of the file. When a translation needs a native speaker's judgment, say so instead of guessing.

## 5. Set it up for a project

Add it as a dev dependency and a script:

```bash
npm install --save-dev @mohammad-abou-ali/arlint
npm pkg set scripts.lint:arabic="arlint"
```

`arlint.config.json` in the project root sets rules, files and the source locale:

```json
{
  "rules": { "bidi/unisolated-ltr": "off", "digits/mixed": "error" },
  "files": ["locales/ar/**/*.json", "docs/**/*.ar.md"],
  "ignore": ["**/generated/**"],
  "sourceLocale": "en"
}
```

A rule is `"error"`, `"warning"` or `"off"`. Unknown keys and rule ids are errors.

### Silencing a false positive

Silence the one place, never the rule for the whole project. Prefer, in this order:

1. A scoped override in `arlint.config.json`, matched by file globs and JSON key paths (`*` is one segment, `**` any depth); later entries win:

   ```json
   {
     "overrides": [
       {
         "files": ["**/languages.ar.json"],
         "keys": ["lang.*"],
         "rules": { "chars/lookalikes": "off" }
       }
     ]
   }
   ```

2. In Markdown, a comment right above the line: `<!-- arlint-disable-next-line chars/lookalikes -->`, or `<!-- arlint-disable punct/spacing -->` ... `<!-- arlint-enable punct/spacing -->` around a quotation. Always name the rules.

Turn a rule `"off"` at the top level only when the user doesn't want that check at all. Suppressed problems are counted in the summary, and `--fix` never changes them. Remove a comment arlint reports as `unused-disable`. In GitHub Actions, upload SARIF to show findings in pull requests:

```yaml
- run: npx arlint --format sarif > arlint.sarif
  continue-on-error: true
- uses: github/codeql-action/upload-sarif@v3
  with:
    sarif_file: arlint.sarif
```

## 6. Troubleshooting

- `No Arabic locale files or Markdown found`: the folder has no Arabic paths; name the files or a quoted glob.
- `Invalid JSON at line L, column C`: the file is reported as an error and never written by `--fix`; fix the syntax first.
- `Invalid JSON ... The i18n/ rules were skipped for "..."` on a source-language file (such as `locales/en/x.json`): fix its syntax; until then the Arabic file is checked without the `i18n/` rules.
- `arlint --help` lists every option, rule and config key.
