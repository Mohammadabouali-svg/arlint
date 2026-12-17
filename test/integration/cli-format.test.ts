import { afterEach, describe, expect, it } from 'vitest';
import { VERSION } from '../../src/index.ts';
import { cli, fixture } from '../helpers/cli.ts';

const cleanups: (() => void)[] = [];
const files = (content: Record<string, string>): string => {
    const { dir, cleanup } = fixture(content);
    cleanups.push(cleanup);
    return dir;
};
afterEach(() => {
    for (const cleanup of cleanups.splice(0)) cleanup();
});

describe('arlint --format json', () => {
    it('prints every file with findings, parse errors and a summary', async () => {
        const dir = files({
            'ar.json': '{"t": "مرحبا, بك"}',
            'ar-EG.json': '{',
            'ar-SA.json': '{}',
        });
        const result = await cli(['--format', 'json'], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stderr).toBe('');
        expect(JSON.parse(result.stdout)).toEqual({
            version: VERSION,
            summary: {
                files: 3,
                errors: 2,
                warnings: 0,
                fixableErrors: 1,
                fixableWarnings: 0,
                suppressed: 0,
            },
            files: [
                {
                    path: 'ar-EG.json',
                    findings: [],
                    error: {
                        message: 'Invalid JSON at line 1, column 2: expected """',
                        line: 1,
                        column: 2,
                    },
                },
                { path: 'ar-SA.json', findings: [] },
                {
                    path: 'ar.json',
                    findings: [
                        {
                            ruleId: 'punct/latin-in-arabic',
                            severity: 'error',
                            message: 'Use the Arabic comma "،" instead of ",".',
                            start: 12,
                            end: 13,
                            line: 1,
                            column: 13,
                            endLine: 1,
                            endColumn: 14,
                            path: 't',
                            fix: { start: 12, end: 13, text: '،' },
                        },
                    ],
                },
            ],
        });
    });

    it('includes fix counts with --fix', async () => {
        const dir = files({ 'ar.json': '{"t": "مرحبا, بك"}' });
        const report = JSON.parse((await cli(['-f', 'json', '--fix'], { cwd: dir })).stdout);
        expect(report.files).toEqual([{ path: 'ar.json', findings: [], fixed: 1 }]);
    });

    it('prints an empty report when no files are found', async () => {
        const dir = files({ 'en.json': '{}' });
        const result = await cli(['--format=json'], { cwd: dir });
        expect(result.code).toBe(0);
        expect(JSON.parse(result.stdout).summary.files).toBe(0);
        expect(result.stderr).toContain('No Arabic locale files');
    });
});

describe('arlint --format', () => {
    it.each(['xml', 'toString', '__proto__'])('rejects the unknown format %s', async (format) => {
        const result = await cli(['--format', format]);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain(
            `error Unknown format "${format}" (use pretty, json, sarif).`
        );
    });
});

describe('arlint --format sarif', () => {
    it('prints a SARIF 2.1.0 log with rules, results and locations', async () => {
        const dir = files({ 'ar.json': '{"t": "مرحبا, بك"}', 'ar-EG.json': '{' });
        const result = await cli(['-f', 'sarif'], { cwd: dir });
        expect(result.code).toBe(1);
        const log = JSON.parse(result.stdout);
        expect(log).toMatchObject({
            $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
            version: '2.1.0',
        });
        const [run] = log.runs;
        expect(run.tool.driver).toMatchObject({ name: 'arlint', version: VERSION });
        const ids = run.tool.driver.rules.map((rule: { id: string }) => rule.id);
        expect(ids).toContain('punct/latin-in-arabic');
        expect(ids.at(-1)).toBe('parse-error');
        expect(run.tool.driver.rules[0]).toEqual({
            id: 'bidi/stray-controls',
            shortDescription: {
                text: 'Remove broken or redundant bidi controls and zero-width characters.',
            },
            helpUri: 'https://github.com/Mohammadabouali-svg/arlint#rules',
            defaultConfiguration: { level: 'error' },
        });
        expect(run.columnKind).toBe('utf16CodeUnits');
        expect(run.results).toEqual([
            {
                ruleId: 'parse-error',
                ruleIndex: ids.length - 1,
                level: 'error',
                message: { text: 'Invalid JSON at line 1, column 2: expected """' },
                locations: [
                    {
                        physicalLocation: {
                            artifactLocation: { uri: 'ar-EG.json' },
                            region: { startLine: 1, startColumn: 2 },
                        },
                    },
                ],
            },
            {
                ruleId: 'punct/latin-in-arabic',
                ruleIndex: ids.indexOf('punct/latin-in-arabic'),
                level: 'error',
                message: { text: 'Use the Arabic comma "،" instead of ",".' },
                locations: [
                    {
                        physicalLocation: {
                            artifactLocation: { uri: 'ar.json' },
                            region: { startLine: 1, startColumn: 13, endLine: 1, endColumn: 14 },
                        },
                        logicalLocations: [{ fullyQualifiedName: 't' }],
                    },
                ],
            },
        ]);
    });

    it('leaves out the key path for Markdown and the rule index for unknown rules', async () => {
        const { sarifReport } = await import('../../src/cli/reporters/sarif.ts');
        const finding = {
            ruleId: 'x/unknown',
            severity: 'warning' as const,
            message: 'm',
            start: 0,
            end: 1,
            line: 1,
            column: 1,
            endLine: 1,
            endColumn: 2,
        };
        const [run] = JSON.parse(sarifReport([{ path: 'a.md', findings: [finding] }], [])).runs;
        expect(run.results[0]).not.toHaveProperty('ruleIndex');
        expect(run.results[0].locations[0]).not.toHaveProperty('logicalLocations');
        expect(run.tool.driver.rules.map((rule: { id: string }) => rule.id)).toEqual([
            'unused-disable',
            'parse-error',
        ]);
    });
});
