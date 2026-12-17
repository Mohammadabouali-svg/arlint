import { chmodSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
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

describe('arlint --fix', () => {
    it('fixes JSON files in place and keeps them valid', async () => {
        const dir = files({
            'ar.json':
                '{\n  "a": "مرحبا ,كيف  حالك ?",\n  "b": "Hi, you?",\n  "c": "قال \\"نعم\\"?"\n}\n',
        });
        const result = await cli(['--fix'], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toBe('No problems found in 1 file.\n');
        expect(result.stderr).toBe('Fixed 7 problems in 1 file.\n');
        expect(JSON.parse(read(dir, 'ar.json'))).toEqual({
            a: 'مرحبا، كيف حالك؟',
            b: 'Hi, you?',
            c: 'قال "نعم"؟',
        });
    });

    it('fixes Markdown prose, keeps code blocks and line endings', async () => {
        const dir = files({ 'README.ar.md': 'مرحبا ,بك\r\n\r\n```\r\nمرحبا ,بك\r\n```\r\n' });
        await cli(['--fix'], { cwd: dir });
        expect(read(dir, 'README.ar.md')).toBe('مرحبا، بك\r\n\r\n```\r\nمرحبا ,بك\r\n```\r\n');
    });

    it('fixes without changing the text in the cases of issue #4', async () => {
        const dir = files({
            'ar.json': '{"a": "كتاب\uFE70"}',
            'bom.ar.md': '\uFEFF# مرحبا بكم\n',
            'zwsp.ar.md': '\u200B# ليس عنوانا\n',
        });
        const result = await cli(['--fix'], { cwd: dir });
        expect(read(dir, 'ar.json')).toBe('{"a": "كتاب\u064B"}');
        expect(read(dir, 'bom.ar.md')).toBe('\uFEFF# مرحبا بكم\n');
        expect(read(dir, 'zwsp.ar.md')).toBe('\u200B# ليس عنوانا\n');
        expect(result.stdout).not.toContain('byte order mark');
        expect(result.stdout).toContain('zwsp.ar.md');
    });

    it('leaves Kurdish and Persian language names as they are (issue #5)', async () => {
        const content =
            '{"lang": {"fa": "فارس\u06CC", "ku": "\u06A9ورد\u06CC", "ckb": "\u06A9ورد\u06CC\u06CC ناو\u06D5ند\u06CC", "ur": "اردو", "ar": "العربية"}, "city": "\u06BE\u06D5ول\u06CEر"}';
        const dir = files({ 'languages.ar.json': content });
        const result = await cli(['--fix'], { cwd: dir });
        expect(read(dir, 'languages.ar.json')).toBe(content);
        expect(result.stderr).toBe('Nothing to fix.\n');
        expect(result.stdout).toContain('(lang.fa)');
        expect(result.stdout).toContain('(lang.ku)');
        expect(result.stdout).not.toContain('lang.ckb');
        expect(result.stdout).not.toContain('city');
    });

    it('reports what is left and exits by the remaining problems', async () => {
        const dir = files({ 'ar.json': '{"a": "من 1 إلى ٢, ثم"}', 'ar-EG.json': '{"a": "تم"}' });
        const result = await cli(['--fix'], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('digits/mixed');
        expect(result.stdout).not.toContain('can be fixed with --fix');
        expect(result.stderr).toBe('Fixed 1 problem in 1 file.\n');
        expect(JSON.parse(read(dir, 'ar.json'))).toEqual({ a: 'من 1 إلى ٢، ثم' });
    });

    it('leaves clean and invalid files untouched', async () => {
        const dir = files({ 'ar.json': '{"a": "تم"}', 'ar-EG.json': '{"a": "مرحبا, بك",}' });
        const result = await cli(['--fix'], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toContain('Invalid JSON');
        expect(result.stderr).toBe('Nothing to fix.\n');
        expect(read(dir, 'ar-EG.json')).toBe('{"a": "مرحبا, بك",}');
    });

    it.skipIf(process.getuid?.() === 0)('exits 2 when a file cannot be written', async () => {
        const dir = files({ 'ar.json': '{"a": "مرحبا, بك"}' });
        chmodSync(join(dir, 'ar.json'), 0o444);
        try {
            const result = await cli(['--fix'], { cwd: dir });
            expect(result.code).toBe(2);
            expect(result.stderr).toContain('error Can\'t write "ar.json"');
        } finally {
            chmodSync(join(dir, 'ar.json'), 0o644);
        }
    });
});
