import { allRules } from '../rules/index.ts';

/** The `--help` text. Keep it in sync with the README. */
export function helpText(): string {
    const width = Math.max(...allRules.map((rule) => rule.id.length));
    const rules = allRules
        .map(
            (rule) => `  ${rule.id.padEnd(width)}  ${rule.severity.padEnd(7)}  ${rule.description}`
        )
        .join('\n');

    return `arlint - lint Arabic text in locale files and Markdown

Usage: arlint [options] [files, folders or globs...]

Checks JSON (.json) and Markdown (.md, .markdown). Files and globs you name are always
checked. Folders (the current folder by default) are searched for Arabic content only:
locale files such as ar.json, ar-SA.json or messages.ar.json, everything inside locale
folders such as locales/ar/, and Arabic variants such as README.ar.md. Locale names are
ar with an optional Arab script and a real region (ar-SA, ar_EG, ar-Arab-EG, ar-001), so
ar-vr/ is not one. node_modules and hidden folders are skipped. Quote globs so the shell doesn't expand them: "src/**/*.json".

Options:
  --fix                apply the safe fixes and write the files
  -f, --format <name>  report format: pretty (default), json or sarif
  -c, --config <path>  config file (default: arlint.config.json, if it exists)
  -h, --help           show this help
  -v, --version        print the version

Rules:
${rules}

Config (arlint.config.json):
  {
    "rules": { "punct/spacing": "off", "digits/mixed": "error" },
    "files": ["locales/ar/**/*.json", "docs/**/*.ar.md"],
    "ignore": ["**/generated/**"],
    "sourceLocale": "en",
    "overrides": [
      { "files": ["**/languages.ar.json"], "keys": ["lang.*"],
        "rules": { "chars/lookalikes": "off" } }
    ]
  }
  "rules" sets a rule to "error", "warning" or "off"; "files" replaces the default search
  when no files are named; "ignore" skips matching paths. Globs are relative to the
  current folder. i18n rules compare Arabic JSON files with the "sourceLocale" file
  next to them (default "en"): locales/ar/x.json with locales/en/x.json, ar.json with
  en.json. A source file that isn't valid JSON is reported as an error, and its Arabic
  file is checked without the i18n rules. "overrides" change rule settings for matching
  files and JSON key paths (* one segment, ** any depth); later entries win.

Markdown comments: <!-- arlint-disable-next-line [rules] -->, <!-- arlint-disable [rules] -->
and <!-- arlint-enable [rules] -->. Suppressed problems are counted and never fixed.

Exit codes: 0 no errors, 1 errors found, 2 arlint failed (bad arguments, missing files).
Docs: https://github.com/Mohammadabouali-svg/arlint#readme
`;
}
