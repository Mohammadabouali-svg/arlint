# JSON output

`arlint --format json` prints one JSON object to stdout:

```json
{
  "version": "1.0.0",
  "summary": {
    "files": 1,
    "errors": 1,
    "warnings": 1,
    "fixableErrors": 1,
    "fixableWarnings": 0,
    "suppressed": 0
  },
  "files": [
    {
      "path": "locales/ar/common.json",
      "findings": [
        {
          "ruleId": "punct/latin-in-arabic",
          "severity": "error",
          "message": "Use the Arabic comma \"،\" instead of \",\".",
          "start": 17,
          "end": 18,
          "line": 1,
          "column": 18,
          "endLine": 1,
          "endColumn": 19,
          "path": "title",
          "fix": { "start": 17, "end": 18, "text": "،" }
        }
      ]
    }
  ]
}
```

- `summary`: counts across all files. A file that couldn't be parsed counts as one error. `suppressed` counts the problems that config `overrides` or `arlint-disable` comments hid; they aren't in `findings`.
- `files[].path`: relative to the folder arlint ran in, with `/` separators. Files are sorted by path, findings by position.
- `files[].error`: set instead of findings when the file couldn't be parsed: `{ "message", "line", "column" }`. A source-language file that couldn't be parsed shows up as a file of its own with an `error`, even though it wasn't linted.
- `files[].fixed`: with `--fix`, how many problems were fixed and written.
- `files[].suppressed`: how many of the file's problems were suppressed; absent when none were.
- `ruleId` `unused-disable` (warning): an `arlint-disable` comment in Markdown that suppressed nothing or names an unknown rule.
- `findings[].path`: the JSON key path (`home.title`, `items[2]`); absent in Markdown.
- `start` and `end`: UTF-16 offsets into the file. `line` and `column` are 1-based; `endLine` and `endColumn` point just after the problem.
- `fix`: present only when the fix is safe; it replaces `start`..`end` of the file with `text`.

Useful one-liners:

```bash
# Findings per rule
arlint --format json | node -e 'const r=JSON.parse(require("fs").readFileSync(0,"utf8"));const c={};for(const f of r.files)for(const x of f.findings)c[x.ruleId]=(c[x.ruleId]||0)+1;console.log(c)'

# Only what needs a person (no fix)
arlint --format json | node -e 'const r=JSON.parse(require("fs").readFileSync(0,"utf8"));for(const f of r.files)for(const x of f.findings)if(!x.fix)console.log(`${f.path}:${x.line}:${x.column} ${x.ruleId} ${x.path??""} ${x.message}`)'
```
