# arlint

A linter for Arabic text in locale files and Markdown.

arlint catches the small, repeated mistakes in Arabic UI text and docs, whether a person, a translation tool or an AI agent wrote them: Latin punctuation in Arabic sentences, mixed digit systems, unisolated left-to-right runs, look-alike Persian letters, missing Arabic plural forms and placeholders that drifted from the source language.

> **Status:** early development. Not published yet.

## Rules

| Rule                    | Severity | Fixable | What it catches                                                          |
| ----------------------- | -------- | ------- | ------------------------------------------------------------------------ |
| `punct/latin-in-arabic` | error    | yes     | Latin `,` `;` `?` next to Arabic words; the fix uses `،` `؛` `؟` instead |

Rules only look at text that contains Arabic script. `punct/latin-in-arabic` leaves alone number separators (`1,000`), URLs, email addresses, placeholders (`{name}`, `{{name}}`, `%s`, ICU argument syntax), HTML tags and entities, code spans, and punctuation between two Latin words.

## License

[MIT](https://github.com/Mohammadabouali-svg/arlint/blob/main/LICENSE)
