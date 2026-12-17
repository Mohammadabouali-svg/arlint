import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Rule } from '../../src/index.ts';
import { formatOf, globToRegExp, isArabicPath } from '../../src/cli/files.ts';
import { lintFile } from '../../src/cli/lint-files.ts';

describe('globToRegExp', () => {
    it.each([
        ['*.json', 'ar.json', true],
        ['*.json', 'a/ar.json', false],
        ['**/*.json', 'ar.json', true],
        ['**/*.json', 'a/b/ar.json', true],
        ['a/**', 'a/b/c.md', true],
        ['?r.json', 'ar.json', true],
        ['*.{json,md}', 'x.md', true],
        ['*.{json,md}', 'x.txt', false],
        ['a,b.json', 'a,b.json', true],
        ['a+b(1).json', 'a+b(1).json', true],
        ['a.json', 'abjson', false],
    ])('%s matches %s: %s', (glob, path, expected) => {
        expect(globToRegExp(glob).test(path)).toBe(expected);
    });
});

describe('isArabicPath', () => {
    it.each([
        ['ar.json', true],
        ['AR-sa.json', true],
        ['ar_EG.json', true],
        ['messages.ar.json', true],
        ['locales/ar/common.json', true],
        ['locales/ar-Arab-EG/x.md', true],
        ['README.ar.md', true],
        ['ar.md', false],
        ['arabic.json', false],
        ['en.json', false],
        ['docs/arch/a.md', false],
        ['locales/ar/Makefile', true],
        ['locales/ar-Arab/x.json', true],
        ['locales/ar_001/x.json', true],
        ['locales/ar-419/x.json', true],
        ['messages.ar-SA.json', true],
        ['ar-arab-eg.json', true],
        // Folders and names that only start like a locale (issue #7).
        ['ar-vr/config.json', false],
        ['ar-app/package.json', false],
        ['ar-tools/x.md', false],
        ['ar-SA-extra/x.json', false],
        ['ar-Latn/x.json', false],
        ['messages.ar-vr.json', false],
        ['ar-xyz.json', false],
    ])('%s: %s', (path, expected) => {
        expect(isArabicPath(path)).toBe(expected);
    });
});

describe('formatOf', () => {
    it('detects formats by extension', () => {
        expect(formatOf('a.JSON')).toBe('json');
        expect(formatOf('a.markdown')).toBe('markdown');
        expect(formatOf('a.txt')).toBeUndefined();
        expect(formatOf('Makefile')).toBeUndefined();
    });
});

describe('lintFile', () => {
    it('turns an unreadable file into a CliError', () => {
        expect(() =>
            lintFile(
                {
                    path: 'gone.json',
                    absolutePath: '/definitely/missing/gone.json',
                    format: 'json',
                },
                []
            )
        ).toThrow('Can\'t read "gone.json"');
    });
});

describe('lintFile errors', () => {
    it('passes on errors other than invalid JSON', () => {
        const dir = mkdtempSync(join(tmpdir(), 'arlint-'));
        writeFileSync(join(dir, 'ar.json'), '"مرحبا"');
        const broken: Rule = {
            id: 'test/broken',
            description: 'throws',
            severity: 'error',
            fixable: false,
            check: () => {
                throw new Error('rule bug');
            },
        };
        try {
            expect(() =>
                lintFile({ path: 'ar.json', absolutePath: join(dir, 'ar.json'), format: 'json' }, [
                    broken,
                ])
            ).toThrow('rule bug');
        } finally {
            rmSync(dir, { recursive: true, force: true });
        }
    });
});
