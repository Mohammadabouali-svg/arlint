import { afterEach, describe, expect, it } from 'vitest';
import { sourcePathFor } from '../../src/cli/sources.ts';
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

describe('sourcePathFor', () => {
    it('swaps the Arabic locale for the source locale', () => {
        expect(sourcePathFor('locales/ar/common.json', 'en')).toBe('locales/en/common.json');
        expect(sourcePathFor('i18n/ar-SA/app/x.json', 'en-US')).toBe('i18n/en-US/app/x.json');
        expect(sourcePathFor('ar.json', 'en')).toBe('en.json');
        expect(sourcePathFor('lang/ar_EG.json', 'fr')).toBe('lang/fr.json');
        expect(sourcePathFor('src/messages.ar.json', 'en')).toBe('src/messages.en.json');
        expect(sourcePathFor('ar', 'en')).toBe('en');
    });

    it('returns undefined when the path names no Arabic locale', () => {
        expect(sourcePathFor('src/strings.json', 'en')).toBeUndefined();
        expect(sourcePathFor('arabic.json', 'en')).toBeUndefined();
    });
});

describe('source files', () => {
    it('compares each Arabic file with the source file next to it', async () => {
        const dir = files({
            'locales/en/common.json': '{"hi": "Hello {{name}}", "only": "Only in en"}',
            'locales/ar/common.json': '{"hi": "مرحبا", "extra": "نص {{x}}"}',
            'messages.en.json': '{"m": "%s items"}',
            'messages.ar.json': '{"m": "عناصر"}',
            'README.ar.md': 'نص {{x}}',
        });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toContain(
            'The placeholder "{{name}}" from the source text is missing. (hi)'
        );
        expect(result.stdout).toContain(
            'The placeholder "%s" from the source text is missing. (m)'
        );
        expect(result.stdout).not.toContain('(extra)');
        expect(result.stdout).not.toContain('README.ar.md');
    });

    it('reports strings left in the source language', async () => {
        const dir = files({
            'locales/en/a.json': '{"save": "Save", "ok": "OK", "hi": "Hello"}',
            'locales/ar/a.json': '{"save": "Save", "ok": "OK", "hi": "مرحبا", "new": "New"}',
        });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toContain(
            '1:11  warning  This text is the same as the source text; translate it. (save)'
        );
        expect(result.stdout).not.toContain('(ok)');
        expect(result.stdout).not.toContain('(new)');
    });

    it('uses "sourceLocale" from the config', async () => {
        const dir = files({
            'ar.json': '{"hi": "مرحبا"}',
            'en.json': '{"hi": "Hello"}',
            'fr.json': '{"hi": "Bonjour {{name}}"}',
            'arlint.config.json': '{"sourceLocale": "fr"}',
        });
        const result = await cli(['ar.json'], { cwd: dir });
        expect(result.stdout).toContain('"{{name}}"');
    });

    it('reads escaped source texts and keeps comparing after --fix', async () => {
        const dir = files({
            'ar.json': '{"hi": "مرحبا, بك"}',
            'en.json': '{"hi": "Hello, \\u007b{name}}"}',
        });
        const result = await cli(['--fix'], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toContain('"{{name}}" from the source text is missing');
        expect(result.stderr).toContain('Fixed 1 problem in 1 file.');
    });

    it('lints without a source file', async () => {
        const dir = files({ 'ar.json': '{"hi": "مرحبا {{name}}"}' });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
    });

    it('fails on a source file that is not valid JSON', async () => {
        const dir = files({ 'ar.json': '{"hi": "مرحبا"}', 'en.json': '{"hi": ' });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stderr).toContain(
            'Can\'t read source file "en.json": Invalid JSON at line 1'
        );
    });

    it('rejects an invalid "sourceLocale"', async () => {
        const dir = files({
            'ar.json': '{}',
            'arlint.config.json': '{"sourceLocale": "english!"}',
        });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('"sourceLocale" must be a locale such as "en" or "en-US".');
    });
});
