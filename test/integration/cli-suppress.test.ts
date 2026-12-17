import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { keyPatternToRegExp } from '../../src/cli/suppress.ts';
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
const read = (dir: string, path: string): string => readFileSync(join(dir, path), 'utf8');
const config = (value: unknown): string => JSON.stringify(value);
const md = (...lines: string[]): string => `${lines.join('\n')}\n`;

interface Report {
    summary: { errors: number; warnings: number; suppressed: number };
    files: { path: string; suppressed?: number; findings: Finding[] }[];
}
interface Finding {
    ruleId: string;
    severity: string;
    line: number;
    path?: string;
    message: string;
}
const json = async (dir: string, args: string[] = []): Promise<Report> =>
    JSON.parse((await cli([...args, '--format', 'json'], { cwd: dir })).stdout) as Report;
const found = (report: Report) =>
    report.files.flatMap((file) =>
        file.findings.map(
            (f) => `${file.path}:${f.line} ${f.ruleId} ${f.severity}${f.path ? ` (${f.path})` : ''}`
        )
    );

describe('keyPatternToRegExp', () => {
    it.each([
        ['lang.*', 'lang.fa', true],
        ['lang.*', 'lang.fa.x', false],
        ['lang.*', 'lang', false],
        ['lang.**', 'lang', true],
        ['lang.**', 'lang.a.b', true],
        ['lang.**', 'language.a', false],
        ['**.title', 'title', true],
        ['**.title', 'a.b.title', true],
        ['**.title', 'subtitle', false],
        ['a.**.c', 'a.c', true],
        ['a.**.c', 'a.b.b.c', true],
        ['a.**.c', 'ac', false],
        ['**', 'any.thing', true],
        ['btn_*', 'btn_save', true],
        ['items.*', 'items[2]', true],
        ['items[1]', 'items[1]', true],
        ['a+b', 'a+b', true],
        ['a+b', 'aab', false],
    ])('%s matches %s: %s', (pattern, path, expected) => {
        expect(keyPatternToRegExp(pattern).test(path.replace(/\[(\d+)\]/g, '.$1'))).toBe(expected);
    });
});

describe('config overrides', () => {
    // The example from issue #9, with a fixable string to show that fixes are suppressed too.
    const LANGUAGES =
        '{"lang": {"fa": "فارسی", "ku": "کوردی", "x": "نص , نص"}, "title": "کتاب", "y": "نص , نص"}';

    it('suppresses rules for matching files and keys, findings and fixes', async () => {
        const dir = files({
            'languages.ar.json': LANGUAGES,
            'arlint.config.json': config({
                rules: { 'chars/lookalikes': 'error' },
                overrides: [
                    {
                        files: ['**/languages.ar.json'],
                        keys: ['lang.*'],
                        rules: {
                            'chars/lookalikes': 'off',
                            'punct/latin-in-arabic': 'off',
                            'punct/spacing': 'off',
                        },
                    },
                ],
            }),
        });
        const report = await json(dir);
        expect(found(report)).toEqual([
            'languages.ar.json:1 chars/lookalikes error (title)',
            'languages.ar.json:1 punct/spacing warning (y)',
            'languages.ar.json:1 punct/latin-in-arabic error (y)',
        ]);
        expect(report.summary.suppressed).toBe(5);
        expect(report.files[0]?.suppressed).toBe(5);

        const fixed = await cli(['--fix'], { cwd: dir });
        expect(JSON.parse(read(dir, 'languages.ar.json'))).toEqual({
            lang: { fa: 'فارسی', ku: 'کوردی', x: 'نص , نص' },
            title: 'کتاب',
            y: 'نص، نص',
        });
        expect(fixed.stdout).toContain('✖ 1 problem (1 error, 0 warnings) (5 problems suppressed)');
    });

    it('applies later overrides over earlier ones, and only to matching files', async () => {
        const dir = files({
            'ar.json': '{"a": "مرحبا, بك", "b": {"c": "مرحبا, بك"}}',
            'docs/legal/ar.json': '{"a": "مرحبا, بك"}',
            'arlint.config.json': config({
                files: ['ar.json', 'docs/legal/ar.json'],
                rules: { 'punct/latin-in-arabic': 'off' },
                overrides: [
                    { keys: ['**'], rules: { 'punct/latin-in-arabic': 'error' } },
                    {
                        files: ['ar.json'],
                        keys: ['b.**'],
                        rules: { 'punct/latin-in-arabic': 'warning' },
                    },
                    { files: ['docs/legal/**'], rules: { 'punct/latin-in-arabic': 'off' } },
                    { files: ['ar.json'], rules: { 'chars/repeated-spaces': 'off' } },
                ],
            }),
        });
        const report = await json(dir);
        expect(found(report)).toEqual([
            'ar.json:1 punct/latin-in-arabic error (a)',
            'ar.json:1 punct/latin-in-arabic warning (b.c)',
        ]);
        expect(report.summary.suppressed).toBe(1);
    });

    it('does not count rules that are off for the whole project as suppressed', async () => {
        const dir = files({
            'ar.json': '{"a": "مرحبا, بك"}',
            'README.ar.md': 'مرحبا, بك\n',
            'arlint.config.json': config({
                rules: { 'punct/latin-in-arabic': 'off' },
                overrides: [
                    { files: ['README.ar.md'], rules: { 'punct/latin-in-arabic': 'error' } },
                ],
            }),
        });
        const report = await json(dir);
        expect(found(report)).toEqual(['README.ar.md:1 punct/latin-in-arabic error']);
        expect(report.summary.suppressed).toBe(0);
    });

    it('does not apply key patterns to findings without a key', async () => {
        const dir = files({
            'README.ar.md': 'مرحبا, بك\n',
            'arlint.config.json': config({
                overrides: [{ keys: ['**'], rules: { 'punct/latin-in-arabic': 'off' } }],
            }),
        });
        expect(found(await json(dir))).toEqual(['README.ar.md:1 punct/latin-in-arabic error']);
    });

    it.each([
        [{ overrides: {} }, '"overrides" must be a list of objects.'],
        [{ overrides: ['x'] }, '"overrides[0]" must be an object.'],
        [
            { overrides: [{ files: ['a'], rules: {}, extra: 1 }] },
            'unknown key "overrides[0].extra".',
        ],
        [{ overrides: [{ rules: {} }] }, '"overrides[0]" needs "files" or "keys".'],
        [{ overrides: [{ files: ['a'] }] }, '"overrides[0]" needs "rules".'],
        [
            { overrides: [{ files: ['a'], rules: [] }] },
            '"overrides[0].rules" must map rule ids to a setting.',
        ],
        [{ overrides: [{ files: ['a'], rules: { 'x/y': 'off' } }] }, 'unknown rule "x/y".'],
        [
            { overrides: [{ files: ['a'], rules: { 'punct/spacing': 'on' } }] },
            'rule "punct/spacing" must be "error", "warning" or "off".',
        ],
        [
            { overrides: [{ keys: [1], rules: {} }] },
            '"overrides[0].keys" must be a list of strings.',
        ],
        [
            { overrides: [{ files: 'a', rules: {} }] },
            '"overrides[0].files" must be a list of strings.',
        ],
    ])('rejects an invalid override: %j', async (value, message) => {
        const dir = files({ 'ar.json': '{}', 'arlint.config.json': config(value) });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stderr).toContain(`Invalid config "arlint.config.json": ${message}`);
    });
});

describe('arlint-disable comments in Markdown', () => {
    it('disables the next line, for some rules or all of them', async () => {
        const dir = files({
            'README.ar.md': md(
                '<!-- arlint-disable-next-line punct/latin-in-arabic -->',
                'نعم, لا ,هنا',
                'نعم, لا',
                '<!-- arlint-disable-next-line -->',
                'نعم, لا ,هنا'
            ),
        });
        const report = await json(dir);
        // Line 2 keeps its punct/spacing warnings: a space before "," and none after it.
        expect(found(report)).toEqual([
            'README.ar.md:2 punct/spacing warning',
            'README.ar.md:2 punct/spacing warning',
            'README.ar.md:3 punct/latin-in-arabic error',
        ]);
        expect(report.summary.suppressed).toBe(6);
    });

    it('disables blocks until arlint-enable, and never fixes inside them', async () => {
        const source = md(
            'نعم, لا',
            '<!-- arlint-disable punct/latin-in-arabic, punct/spacing -->',
            'اقتباس, حرفي',
            '<!-- arlint-enable punct/spacing -->',
            'نعم ,لا',
            '<!-- arlint-enable -->',
            'نعم, لا',
            '<!-- arlint-disable -->',
            'حتى النهاية, هنا'
        );
        const dir = files({ 'README.ar.md': source });
        const report = await json(dir);
        expect(found(report)).toEqual([
            'README.ar.md:1 punct/latin-in-arabic error',
            'README.ar.md:5 punct/spacing warning',
            'README.ar.md:5 punct/spacing warning',
            'README.ar.md:7 punct/latin-in-arabic error',
        ]);
        await cli(['--fix'], { cwd: dir });
        expect(read(dir, 'README.ar.md')).toBe(
            source
                .replace('نعم, لا\n<!-- arlint-disable punct', 'نعم، لا\n<!-- arlint-disable punct')
                .replace('نعم ,لا', 'نعم, لا')
                .replace('<!-- arlint-enable -->\nنعم, لا', '<!-- arlint-enable -->\nنعم، لا')
        );
    });

    it('reports comments that suppress nothing or name unknown rules', async () => {
        const dir = files({
            'README.ar.md': md(
                '<!-- arlint-disable-next-line digits/mixed -->',
                'نعم, لا',
                '<!-- arlint-disable punct/nope -->',
                'نص'
            ),
        });
        const result = await cli([], { cwd: dir });
        expect(result.stdout).toBe(
            [
                'README.ar.md',
                '  1:1  warning  This arlint-disable-next-line comment suppresses nothing; remove it.  unused-disable',
                '  2:4  error    Use the Arabic comma "،" instead of ",".  punct/latin-in-arabic',
                '  3:1  warning  Unknown rule "punct/nope" in this arlint-disable comment.  unused-disable',
                '',
                '✖ 3 problems (1 error, 2 warnings)',
                '  1 problem can be fixed with --fix.',
                '',
            ].join('\n')
        );
    });

    it('ignores enabling a rule that is not disabled and disabling one twice', async () => {
        const dir = files({
            'README.ar.md': md(
                '<!-- arlint-enable punct/spacing -->',
                '<!-- arlint-disable punct/latin-in-arabic -->',
                '<!-- arlint-disable punct/latin-in-arabic -->',
                'نعم, لا'
            ),
        });
        expect(found(await json(dir))).toEqual(['README.ar.md:3 unused-disable warning']);
    });

    it('ignores comments inside code blocks', async () => {
        const dir = files({
            'README.ar.md': md('```md', '<!-- arlint-disable -->', '```', 'نعم, لا'),
        });
        expect(found(await json(dir))).toEqual(['README.ar.md:4 punct/latin-in-arabic error']);
    });

    it('shows the suppressed count when nothing is left', async () => {
        const dir = files({ 'README.ar.md': md('<!-- arlint-disable -->', 'نعم, لا') });
        const result = await cli([], { cwd: dir });
        expect(result.stdout).toBe('No problems found in 1 file. (1 problem suppressed)\n');
    });
});
