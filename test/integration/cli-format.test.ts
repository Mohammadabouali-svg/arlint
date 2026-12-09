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
            summary: { files: 3, errors: 2, warnings: 0, fixableErrors: 1, fixableWarnings: 0 },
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
        expect(result.stderr).toContain(`error Unknown format "${format}" (use pretty, json).`);
    });
});
