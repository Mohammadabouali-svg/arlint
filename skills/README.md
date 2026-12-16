# Agent skill

[`arlint/`](arlint/SKILL.md) is the official [Agent Skill](https://agentskills.io) for arlint. It teaches coding agents to check Arabic text with findings instead of guesses:

- **Review translations:** Latin punctuation, mixed digits, look-alike Persian letters, broken presentation forms and bidi problems in `ar.json`, `locales/ar/` and Arabic Markdown.
- **Compare with the source language:** placeholders that drifted, missing Arabic plural forms and strings left untranslated.
- **Fix safely:** run `--fix` for what can't change meaning, and propose the rest to the user instead of rewriting it silently.
- **Set up CI:** a config file, a CI step and SARIF upload for pull requests.

The skill drives the published CLI, version 0.6 or later (`npx "@mohammad-abou-ali/arlint@>=0.6 <1"`), reads its JSON output, and only changes files when the user asks. It is a plain `SKILL.md` with one reference file, so it works in any agent that supports the Agent Skills format.

**Requirements:** Node.js 22.12 or later. If arlint isn't installed in the project, the skill runs it through `npx`, which needs network access once.

## Install

### With the `skills` installer (any supported agent)

```bash
npx skills add Mohammadabouali-svg/arlint --skill arlint
```

It asks which agents to install for. Add `-g` to install for your user instead of the current project.

### Manually

Copy the `skills/arlint` folder into the folder your agent loads skills from:

| Agent                                       | Project           | User                           |
| ------------------------------------------- | ----------------- | ------------------------------ |
| Claude Code                                 | `.claude/skills/` | `~/.claude/skills/`            |
| Codex, Gemini CLI, OpenCode, GitHub Copilot | `.agents/skills/` | see your agent's documentation |

```bash
git clone --depth 1 https://github.com/Mohammadabouali-svg/arlint.git /tmp/arlint
mkdir -p .agents/skills && cp -R /tmp/arlint/skills/arlint .agents/skills/
```

Agents without Agent Skills support can still use it: add `skills/arlint/SKILL.md` to the agent's instructions or context.

## Use

Ask in your own words; the skill is picked by its description. For example:

- "Check the Arabic translations in `locales/ar` for mistakes."
- "Which strings in `ar.json` are still in English?"
- "Fix the punctuation in `README.ar.md`."

## Evals

[`evals/arlint/`](evals/arlint/) holds the evaluation set, outside the skill folder so agents never see the expected answers.

- `fixtures.json` and `make-fixtures.mjs` build two small projects: an app with English and Arabic locale files, and an Arabic Markdown guide. `--verify` checks afterwards that the agent changed nothing it shouldn't have.
- `evals.json` has three prompts with expected answers and checkable expectations.
- `trigger-queries.json` lists requests that should and should not activate the skill.

```bash
node skills/evals/arlint/make-fixtures.mjs /tmp/arlint-evals
# Run each prompt from evals.json in your agent, with {fixtures} replaced by /tmp/arlint-evals
node skills/evals/arlint/make-fixtures.mjs --verify --only app /tmp/arlint-evals
```

`test/repo/skill.test.ts` keeps this honest in CI: it validates the skill's frontmatter and links, fails if the skill names a rule or an option arlint doesn't have, and checks the expected findings and fixes in `evals.json` against the real CLI.
