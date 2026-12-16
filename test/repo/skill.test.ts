import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { helpText } from '../../src/cli/help.ts';
import { allRules } from '../../src/index.ts';
import { cli, fixture } from '../helpers/cli.ts';

const root = join(import.meta.dirname, '..', '..');
const skillFile = join(root, 'skills', 'arlint', 'SKILL.md');
const skill = readFileSync(skillFile, 'utf8');
const reference = readFileSync(
    join(root, 'skills', 'arlint', 'references', 'json-output.md'),
    'utf8'
);
const evalsDir = join(root, 'skills', 'evals', 'arlint');

interface Expected {
    readonly file: string;
    readonly ruleId: string;
    readonly key?: string;
}
interface Eval {
    readonly name: string;
    readonly arlint_args?: readonly string[];
    readonly expected_after?: Record<string, string>;
    readonly expected_findings?: readonly Expected[];
}
const evals = (JSON.parse(readFileSync(join(evalsDir, 'evals.json'), 'utf8')) as { evals: Eval[] })
    .evals;
const fixtures = JSON.parse(readFileSync(join(evalsDir, 'fixtures.json'), 'utf8')) as Record<
    string,
    string
>;

const ruleIds = new Set(allRules.map((rule) => rule.id));
const RULE_ID = /\b(?:bidi|chars|digits|i18n|punct)\/[a-z-]+/g;
// Options of npm, npx and git that the skill uses; every other option must be arlint's.
const OTHER_OPTIONS = new Set(['--no-install', '--yes', '--save-dev', '--depth']);

describe('agent skill', () => {
    it('has valid frontmatter', () => {
        const frontmatter = /^---\n([\s\S]*?)\n---\n/.exec(skill)?.[1] ?? '';
        expect(frontmatter).toMatch(/^name: arlint$/m);
        expect(frontmatter).toMatch(/^license: MIT$/m);
        expect(frontmatter).toMatch(/^compatibility: .+$/m);
        const description = /^description: (.+)$/m.exec(frontmatter)?.[1] ?? '';
        expect(description.length).toBeGreaterThan(100);
        expect(description.length).toBeLessThanOrEqual(1024);
    });

    it('links only to files that exist', () => {
        const links = [...skill.matchAll(/\]\(([^)#:]+)\)/g)].map((match) => match[1] ?? '');
        expect(links.length).toBeGreaterThan(0);
        expect(links.filter((link) => !existsSync(join(dirname(skillFile), link)))).toEqual([]);
    });

    it('names only rules that exist, and every rule', () => {
        const named = new Set([...`${skill}${reference}`.matchAll(RULE_ID)].map((m) => m[0]));
        expect([...named].filter((id) => !ruleIds.has(id))).toEqual([]);
        expect([...ruleIds].filter((id) => !named.has(id))).toEqual([]);
    });

    it('uses only options that arlint documents', () => {
        const help = helpText();
        const options = new Set(
            [...`${skill}${reference}`.matchAll(/--[a-z][a-z-]+/g)].map((m) => m[0])
        );
        const unknown = [...options].filter(
            (option) => !OTHER_OPTIONS.has(option) && !help.includes(option)
        );
        expect(unknown).toEqual([]);
    });
});

describe('skill evals', () => {
    const { dir, cleanup } = fixture(fixtures);
    afterAll(cleanup);

    for (const item of evals.filter((entry) => entry.arlint_args)) {
        it(`matches the CLI for "${item.name}"`, async () => {
            const result = await cli([...(item.arlint_args ?? []), '--format', 'json'], {
                cwd: dir,
            });
            const report = JSON.parse(result.stdout) as {
                files: { path: string; findings: { ruleId: string; path?: string }[] }[];
            };
            const found = report.files.flatMap((file) =>
                file.findings.map((finding) => ({
                    file: file.path,
                    ruleId: finding.ruleId,
                    ...(finding.path === undefined ? {} : { key: finding.path }),
                }))
            );
            expect(found).toEqual(item.expected_findings ?? []);
            for (const [path, content] of Object.entries(item.expected_after ?? {})) {
                expect(readFileSync(join(dir, path), 'utf8')).toBe(content);
            }
        });
    }

    it('rejects a rule id in an eval that arlint does not have', () => {
        const ids = evals.flatMap((item) => (item.expected_findings ?? []).map((f) => f.ruleId));
        expect(ids.filter((id) => !ruleIds.has(id))).toEqual([]);
    });
});
