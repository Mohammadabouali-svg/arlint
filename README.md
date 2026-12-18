<p align="center">
  <picture>
    <source
      media="(prefers-color-scheme: dark)"
      srcset="
        https://raw.githubusercontent.com/Mohammadabouali-svg/arlint/main/.github/assets/banner/png/arlint-header-dark.png
      "
    />
    <img
      alt="arlint: a linter for Arabic text in locale files and Markdown"
      src="https://raw.githubusercontent.com/Mohammadabouali-svg/arlint/main/.github/assets/banner/png/arlint-header-light.png"
      width="100%"
    />
  </picture>
</p>

# arlint

[![npm version](https://img.shields.io/npm/v/@mohammad-abou-ali/arlint)](https://www.npmjs.com/package/@mohammad-abou-ali/arlint) [![CI](https://img.shields.io/github/actions/workflow/status/Mohammadabouali-svg/arlint/release.yml?branch=main&label=CI)](https://github.com/Mohammadabouali-svg/arlint/actions/workflows/release.yml) [![license](https://img.shields.io/npm/l/@mohammad-abou-ali/arlint)](https://github.com/Mohammadabouali-svg/arlint/blob/main/LICENSE) [![node](https://img.shields.io/node/v/@mohammad-abou-ali/arlint)](https://github.com/Mohammadabouali-svg/arlint/blob/main/package.json)

A linter for Arabic text in locale files and Markdown.

arlint is for apps and docs translated into Arabic, whether a person, a translation tool or an AI agent did the translating. It catches the small, repeated mistakes in Arabic UI text and docs: Latin punctuation in Arabic sentences, mixed digit systems, stray bidi controls, unisolated left-to-right runs, look-alike Persian letters, corrupted presentation forms, missing Arabic plural forms and placeholders that drifted from the source language. The safe ones `--fix` repairs for you:

```text
Before:  مرحبا , كيف حالك?
After:   مرحبا، كيف حالك؟
```

> **Status:** early development (0.x). Rules and options may still change between minor versions.

## Contents

- [Quick start](https://github.com/Mohammadabouali-svg/arlint#quick-start)
- [Usage](https://github.com/Mohammadabouali-svg/arlint#usage)
- [Use in CI](https://github.com/Mohammadabouali-svg/arlint#use-in-ci)
- [Configuration](https://github.com/Mohammadabouali-svg/arlint#configuration)
  - [Suppressing problems](https://github.com/Mohammadabouali-svg/arlint#suppressing-problems)
- [Translations](https://github.com/Mohammadabouali-svg/arlint#translations)
- [Rules](https://github.com/Mohammadabouali-svg/arlint#rules)
- [Library API](https://github.com/Mohammadabouali-svg/arlint#library-api)
- [Agent skill](https://github.com/Mohammadabouali-svg/arlint#agent-skill)
- [Contributing](https://github.com/Mohammadabouali-svg/arlint#contributing)
- [License](https://github.com/Mohammadabouali-svg/arlint#license)

## Quick start

arlint needs [Node.js](https://nodejs.org) 22.12 or later. Run it in your project without installing anything:

```sh
npx @mohammad-abou-ali/arlint        # check the Arabic locale files and Markdown in this folder
npx @mohammad-abou-ali/arlint --fix  # apply the safe fixes
```

Or add it to your dev dependencies, which installs an `arlint` command:

```sh
npm install --save-dev @mohammad-abou-ali/arlint
```

The package is [`@mohammad-abou-ali/arlint` on npm](https://www.npmjs.com/package/@mohammad-abou-ali/arlint).

## Usage

Once installed:

```sh
npx arlint                          # Arabic locale files and Markdown in this folder
npx arlint locales/ar docs          # specific folders
npx arlint "src/**/*.json" ar.json  # globs and files are always checked
npx arlint --fix                    # apply the safe fixes and write the files
npx arlint --format json            # machine-readable report on stdout
npx arlint --format sarif           # SARIF 2.1.0 for GitHub code scanning
```

arlint reads JSON (`.json`) and Markdown (`.md`, `.markdown`). In folders it looks for Arabic content only: locale files such as `ar.json`, `ar-SA.json` or `messages.ar.json`, everything inside locale folders such as `locales/ar/`, and Arabic variants such as `README.ar.md`. A locale name is `ar` with an optional `Arab` script and a real region (`ar-SA`, `ar_EG`, `ar-Arab-EG`, `ar-001`), so folders such as `ar-vr/` or `ar-app/` don't count. `node_modules` and hidden folders are skipped. Files and globs you name are always checked; quote globs so the shell doesn't expand them.

`--fix` only applies fixes that can't change meaning, then reports what is left; files that can't be parsed are never written. In JSON files only string values are checked, and problems show their key path. In Markdown, code blocks (also inside lists and blockquotes), inline code, front matter, HTML comments and link targets are skipped, and Markdown syntax in prose is left as it is: list, quote and heading markers, emphasis delimiters, reference and footnote labels (`[1]`, `[^1]`), backslash escapes and the pipes and padding of table rows.

```text
locales/ar/common.json
  2:18  error    Use the Arabic comma "،" instead of ",". (title)  punct/latin-in-arabic

✖ 1 problem (1 error, 0 warnings)
  1 problem can be fixed with --fix.
```

| Option                | What it does                                              |
| --------------------- | --------------------------------------------------------- |
| `--fix`               | Apply the safe fixes and write the files                  |
| `-f, --format <name>` | Report format: `pretty` (default), `json` or `sarif`      |
| `-c, --config <path>` | Config file (default: `arlint.config.json`, if it exists) |
| `-h, --help`          | Show the help, with the rule list and a config example    |
| `-v, --version`       | Print the version                                         |

| Exit code | Meaning                                                            |
| --------- | ------------------------------------------------------------------ |
| 0         | No errors (warnings are allowed)                                   |
| 1         | At least one error, or a file that couldn't be parsed              |
| 2         | arlint failed: bad arguments, a missing file, a glob with no match |

## Use in CI

arlint exits with code 1 when it finds an error, so running it is enough to fail the build. Warnings are reported but don't fail it. A minimal GitHub Actions workflow:

```yaml
name: arlint
on: [push, pull_request]

jobs:
  arlint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 22
      - run: npx @mohammad-abou-ali/arlint
```

To show problems in pull requests with GitHub code scanning instead, upload the SARIF report. The job needs the `security-events: write` permission:

```yaml
- run: npx @mohammad-abou-ali/arlint --format sarif > arlint.sarif
  continue-on-error: true
- uses: github/codeql-action/upload-sarif@v4
  with:
    sarif_file: arlint.sarif
```

## Configuration

Put an `arlint.config.json` in the folder you run arlint from, or pass another file with `--config <path>`:

```json
{
  "rules": { "punct/spacing": "off", "digits/mixed": "error" },
  "files": ["locales/ar/**/*.json", "docs/**/*.ar.md"],
  "ignore": ["**/generated/**"]
}
```

| Key            | What it does                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `rules`        | Sets a rule to `"error"`, `"warning"` or `"off"`                                                                                     |
| `files`        | Files, folders or globs to check when none are named on the command line                                                             |
| `ignore`       | Globs for paths to skip                                                                                                              |
| `sourceLocale` | The locale of the source texts that translations are compared with (default `"en"`)                                                  |
| `overrides`    | Rule settings for some files or keys; see [Suppressing problems](https://github.com/Mohammadabouali-svg/arlint#suppressing-problems) |

Globs are relative to the folder you run arlint from. Unknown keys and rule ids are errors, so a typo doesn't silently do nothing.

### Suppressing problems

Some text is right as it is: native language names in a language picker, a quotation in its original spelling, a legal text that must stay verbatim. Instead of turning a rule off for the whole project, turn it off where it doesn't apply. `overrides` in `arlint.config.json` change rule settings for matching files (`files`, globs) and JSON strings (`keys`, key paths where `*` matches one segment and `**` any depth, so `lang.*` matches `lang.fa` and `items.*` matches `items[0]`). Each entry needs `files` or `keys`, and later entries win:

```json
{
  "overrides": [
    {
      "files": ["**/languages.ar.json"],
      "keys": ["lang.*"],
      "rules": { "chars/lookalikes": "off" }
    },
    {
      "files": ["docs/legal/**"],
      "rules": { "punct/spacing": "off", "chars/repeated-spaces": "off" }
    }
  ]
}
```

An override can also change a severity, or turn on for some files a rule that is off at the top level. In Markdown, HTML comments work too. Without rule ids they apply to every rule:

```md
<!-- arlint-disable-next-line chars/lookalikes -->

اسم اللغة: فارسی

<!-- arlint-disable punct/latin-in-arabic -->

...a quotation in its original spelling...
<!-- arlint-enable punct/latin-in-arabic -->
```

Suppressed problems are left out of the report, counted in its summary (`summary.suppressed` in JSON), and never changed by `--fix`. A comment that suppresses nothing, or names an unknown rule, is reported as an `unused-disable` warning so stale comments don't pile up. Comments inside code blocks don't count.

## Translations

Rules starting with `i18n/` compare each Arabic JSON file with its source-language file. arlint finds that file by swapping the Arabic locale in the path for `sourceLocale`:

| Arabic file              | Source file              |
| ------------------------ | ------------------------ |
| `locales/ar/common.json` | `locales/en/common.json` |
| `ar.json`, `ar-SA.json`  | `en.json`                |
| `messages.ar.json`       | `messages.en.json`       |

Strings are matched by key path, and only keys with string values count. Without a source file, the `i18n/` rules are skipped. `i18n/missing-keys` treats an empty string (`""`) as translated, since some setups use it on purpose to fall back to the source text. A source file that isn't valid JSON is reported once as an error; its Arabic file is still checked and fixed, without the `i18n/` rules. Placeholders are i18next interpolation and nesting (`{{name}}`, `$t(key)`), ICU arguments (`{count}`, `{count, plural, ...}`) and printf (`%s`, `%1$d`, `%(name)s`). Arabic writes the zero, one and two forms without a number (`لا عناصر`, `عنصر واحد`, `عنصران`), so `i18n/placeholders` lets the `_zero`, `_one` and `_two` plural keys leave out the count (`{{count}}` or `{count}`) and still checks every other placeholder; ICU branches such as `one {ملف واحد}` or `=2 {ملفان}` may leave out the number already, since the plural argument is the count.

## Rules

| Rule                       | Severity | Fixable | What it catches                                                                                                                                                                                                                                                                         |
| -------------------------- | -------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bidi/stray-controls`      | error    | yes     | Broken or redundant invisible characters: bidi overrides, embeddings and isolates that are never closed or close nothing, marks (LRM, RLM, ALM) the next letter already makes redundant, zero-width spaces and byte order marks                                                         |
| `bidi/unisolated-ltr`      | warning  | no      | Left-to-right text that right-to-left display reorders: symbols attached to a Latin word (`@user`, `.NET`, `C++`), and phone numbers or other digit groups separated by spaces (`050 123 4567`, `+966`). Wrap them in a left-to-right isolate (U+2066 ... U+2069)                       |
| `chars/lookalikes`         | error    | yes     | Persian and Urdu look-alike letters: `ک` for `ك`, `ی` for `ي`, `ہ` `ھ` for `ه`, `ۃ` for `ة`                                                                                                                                                                                             |
| `chars/presentation-forms` | error    | yes     | Presentation forms (positional glyphs from U+FB50-U+FDFF and U+FE70-U+FEFC) left by reshaping tools; the fix restores the regular letters                                                                                                                                               |
| `chars/repeated-spaces`    | warning  | yes     | Two or more spaces between words; spaces at the start or end of a line are left alone                                                                                                                                                                                                   |
| `chars/stray-tatweel`      | warning  | yes     | Tatweel (`ـ`) that isn't stretching a letter: at the start of a word, after a space or digit, or after a letter that doesn't join forward                                                                                                                                               |
| `digits/mixed`             | warning  | yes     | Western (`0-9`) and Arabic-Indic (`٠-٩`) or Persian (`۰-۹`) digits mixed in one string                                                                                                                                                                                                  |
| `i18n/extra-keys`          | warning  | no      | Keys in the Arabic file that the source file no longer has, usually left behind by a rename. Plural keys count by their base, so `items_few` isn't extra when the source has `items_one`. Needs a source file                                                                           |
| `i18n/missing-keys`        | error    | no      | Keys in the source file that the Arabic file lacks, reported at the nearest object the Arabic file has, or at the start of the file. Plural keys count by their base. An empty string counts as translated. Needs a source file                                                         |
| `i18n/placeholders`        | error    | no      | Placeholders that differ from the source text of the same key: missing, added, renamed or translated (`{{name}}` becoming `{{الاسم}}`); `%s` must appear as often as in the source. Needs a source file, see [Translations](https://github.com/Mohammadabouali-svg/arlint#translations) |
| `i18n/plural-forms`        | warning  | no      | Plurals without the six Arabic forms (zero, one, two, few, many, other): ICU plurals (`=0` `=1` `=2` count as zero, one, two), i18next plural keys (`items_one`, `items_other`), and translations that drop the plural their source text or source file uses                            |
| `i18n/untranslated`        | warning  | no      | Strings in an Arabic locale file that are still in the source language: the same as the source text, or with Latin letters and no Arabic. A single acronym or brand name (`OK`, `PDF`, `GitHub`) is left alone. Needs a source file                                                     |
| `punct/latin-in-arabic`    | error    | yes     | Latin `,` `;` `?` next to Arabic words; the fix uses `،` `؛` `؟` instead                                                                                                                                                                                                                |
| `punct/spacing`            | warning  | yes     | A space before `،` `؛` `؟` `!` `:` `.`, or no space between them and the next Arabic word                                                                                                                                                                                               |

Rules only look at text that contains Arabic script. The exceptions are the translation rules: `i18n/untranslated` also looks at strings that have a source text, to find the ones left untranslated, and `i18n/missing-keys` and `i18n/extra-keys` compare the keys of the whole file. No rule touches number separators (`1,000`), URLs, email addresses, placeholders (`{name}`, `{{name}}`, `%s`, ICU argument syntax), HTML tags and entities, or code spans.

What each rule leaves alone, and when it reports without a fix:

- **`bidi/stray-controls`** only removes characters that change neither the words nor their order: redundant marks, zero-width spaces and byte order marks (a zero-width space can still change where a long line wraps). Overrides and unbalanced controls are reported for you to fix, and zero-width joiners and non-joiners are left alone. A zero-width space at the start of a line is reported without a fix, since it may be keeping Markdown from reading the line as a heading or a list. The rule never sees the byte order mark at the start of a Markdown file.
- **`bidi/unisolated-ltr`** assumes the text is shown right to left, skips text that is already isolated, ignores brackets, quotes and sentence punctuation after a word, and in Markdown ignores emphasis (`**Docker**`, `_Vue_`).
- **`chars/lookalikes`** only reports a Persian `ی` at the end of a word, since it could stand for `ي` or `ى`. It skips text that uses letters Arabic doesn't have (`پ` `چ` `ژ` `گ`, Urdu letters, and Kurdish `ە` `ێ` `ۆ` `ڕ` `ڵ`), because that text is Persian, Urdu or Kurdish. It only fixes text that something else shows is Arabic (`ك` `ي` `ة` `ى` or the article `ال`); a string such as the language name `کوردی` could be Kurdish or Persian, so it is reported without a fix.
- **`chars/presentation-forms`** keeps isolated diacritic forms on the letter before them (NFKC alone would add a space) and reports one with no letter before it without a fix. It keeps ornate parentheses (`﴾ ﴿`), honorifics such as `ﷺ`, the basmala `﷽` and the rial sign `﷼`, which people use on purpose.
- **`chars/stray-tatweel`** keeps decorative tatweel between joining letters (`كـتاب`), abbreviations such as `هـ`, and tatweel that carries a diacritic.
- **`digits/mixed`** converts numbers to the digit system most of the string uses (Persian digits become Arabic-Indic), reports a tie without a fix, and skips digits inside Latin words such as `MP3` or `v2.0`.
- **`punct/latin-in-arabic`** leaves punctuation between two Latin words alone.
- **`punct/spacing`** leaves indentation, ellipses (`...`), decimals (`.5`), emoticons (`:)`) and abbreviations (`أ.د`) alone.

## Library API

The package is also a typed library, for tools that lint Arabic text themselves. It doesn't read files or `arlint.config.json`; it lints the strings you pass in. Like the CLI it is 0.x, and the API may change between minor versions.

```js
import { allRules, fixText, jsonSegments, lint } from '@mohammad-abou-ali/arlint';

const source = '{ "greeting": "مرحبا , كيف حالك?" }';

for (const f of lint(source, { rules: allRules, segments: jsonSegments(source) })) {
  console.log(`${f.line}:${f.column} ${f.ruleId} ${f.message} (${f.path})`);
}
// 1:21 punct/spacing Remove the space before ",". (greeting)
// 1:22 punct/latin-in-arabic Use the Arabic comma "،" instead of ",". (greeting)
// 1:32 punct/latin-in-arabic Use the Arabic question mark "؟" instead of "?". (greeting)

const { output } = fixText(source, { rules: allRules, segments: jsonSegments });
console.log(output); // the greeting is now "مرحبا، كيف حالك؟"
```

| Export                                                   | What it does                                                                                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lint(source, options)`                                  | Returns the findings, sorted by position: rule id, severity, message, line and column, the key path and the fix, if there is one                                      |
| `fixText(source, options)`                               | Applies the safe fixes until none are left and returns the `output` with the `findings` that remain                                                                   |
| `jsonSegments`, `markdownSegments`                       | Split a JSON or Markdown file into the parts rules check. Without `segments`, the whole source is one segment. `fixText` takes the function, since fixes move offsets |
| `allRules`, `getRule(id)`, and each rule by name         | The rules to run, passed as `options.rules`                                                                                                                           |
| `jsonValues`, `applyEdits`, `hasArabic` and more helpers | See [`src/index.ts`](https://github.com/Mohammadabouali-svg/arlint/blob/main/src/index.ts) and the type declarations                                                  |

The `i18n/` rules also need `options.sources`, a `Map` from key path to source-language text (pass `options.values` from `jsonValues` too, so `i18n/missing-keys` and `i18n/extra-keys` point at the right place). `options.filter` can drop or change findings before they are returned; `fixText` never applies the fixes of dropped findings.

## Agent skill

[`skills/arlint`](https://github.com/Mohammadabouali-svg/arlint/blob/main/skills/arlint/SKILL.md) is an [Agent Skill](https://agentskills.io) that teaches coding agents (Claude Code, Codex, Gemini CLI, OpenCode, GitHub Copilot) to run arlint, apply only the safe fixes and propose the rest instead of rewriting Arabic text silently. Install it with:

```sh
npx skills add Mohammadabouali-svg/arlint --skill arlint
```

See [skills/README.md](https://github.com/Mohammadabouali-svg/arlint/blob/main/skills/README.md) for other agents and the evals.

## Contributing

False positives and wrong fixes are the most useful reports: open a [wrong result](https://github.com/Mohammadabouali-svg/arlint/issues/new?template=wrong_result.yml) issue. [CONTRIBUTING.md](https://github.com/Mohammadabouali-svg/arlint/blob/main/CONTRIBUTING.md) covers the setup, the product rules and how to add a rule. Please report security issues privately as described in [SECURITY.md](https://github.com/Mohammadabouali-svg/arlint/blob/main/SECURITY.md), and follow the [Code of Conduct](https://github.com/Mohammadabouali-svg/arlint/blob/main/CODE_OF_CONDUCT.md).

## License

[MIT](https://github.com/Mohammadabouali-svg/arlint/blob/main/LICENSE)
