# arlint

A linter for Arabic text in locale files and Markdown.

arlint catches the small, repeated mistakes in Arabic UI text and docs, whether a person, a translation tool or an AI agent wrote them: Latin punctuation in Arabic sentences, mixed digit systems, unisolated left-to-right runs, look-alike Persian letters, missing Arabic plural forms and placeholders that drifted from the source language.

> **Status:** early development. Not published yet.

## Rules

| Rule                    | Severity | Fixable | What it catches                                                                           |
| ----------------------- | -------- | ------- | ----------------------------------------------------------------------------------------- |
| `digits/mixed`          | warning  | yes     | Western (`0-9`) and Arabic-Indic (`٠-٩`) or Persian (`۰-۹`) digits mixed in one string    |
| `punct/latin-in-arabic` | error    | yes     | Latin `,` `;` `?` next to Arabic words; the fix uses `،` `؛` `؟` instead                  |
| `punct/spacing`         | warning  | yes     | A space before `،` `؛` `؟` `!` `:` `.`, or no space between them and the next Arabic word |

Rules only look at text that contains Arabic script, and never touch number separators (`1,000`), URLs, email addresses, placeholders (`{name}`, `{{name}}`, `%s`, ICU argument syntax), HTML tags and entities, or code spans. `punct/latin-in-arabic` also leaves punctuation between two Latin words alone. `punct/spacing` leaves indentation, ellipses (`...`), decimals (`.5`), emoticons (`:)`) and abbreviations (`أ.د`) alone. `digits/mixed` converts numbers to the digit system most of the string uses (Persian digits become Arabic-Indic), reports a tie without a fix, and skips digits inside Latin words such as `MP3` or `v2.0`.

## License

[MIT](https://github.com/Mohammadabouali-svg/arlint/blob/main/LICENSE)
