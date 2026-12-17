import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { VERSION, allRules } from '../../src/index.ts';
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

const BAD_AR = '{\n  "title": "مرحبا, بك"\n}\n';
const WARN_AR = '{"a": "مرحبا   بك"}';
const CLEAN_AR = '{"a": "مرحبا، بك"}';

describe('arlint --help and --version', () => {
    it('prints help with every rule and the exit codes', async () => {
        const result = await cli(['--help']);
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('Usage: arlint [options] [files, folders or globs...]');
        for (const rule of allRules) expect(result.stdout).toContain(rule.id);
        expect(result.stdout).toContain('Exit codes: 0 no errors, 1 errors found, 2 arlint failed');
        expect(result.stderr).toBe('');
    });

    it('prints the version', async () => {
        expect(await cli(['-v'])).toEqual({ code: 0, stdout: `${VERSION}\n`, stderr: '' });
        expect((await cli(['--version'])).stdout).toBe(`${VERSION}\n`);
    });
});

describe('arlint discovery', () => {
    it('checks Arabic locale files and Markdown in the current folder by default', async () => {
        const dir = files({
            'ar.json': CLEAN_AR,
            'ar-SA.json': CLEAN_AR,
            'messages.ar.json': CLEAN_AR,
            'locales/ar/common.json': CLEAN_AR,
            'locales/ar_EG/common.json': CLEAN_AR,
            'docs/README.ar.md': 'مرحبا',
            'docs/ar/guide.md': 'مرحبا',
            // Not linted itself; it only has the source text of ar.json.
            'en.json': '{"a": "Hello, you"}',
            'README.md': 'مرحبا, بك',
            'arabic.json': BAD_AR,
            'node_modules/ar/x.json': BAD_AR,
            '.cache/ar.json': BAD_AR,
            'ar/notes.txt': 'مرحبا, بك',
        });
        const result = await cli([], { cwd: dir });
        expect(result).toEqual({ code: 0, stdout: 'No problems found in 7 files.\n', stderr: '' });
    });

    it('checks a folder argument, including the folder name itself', async () => {
        const dir = files({ 'locales/ar/common.json': BAD_AR, 'locales/en/common.json': BAD_AR });
        const result = await cli(['locales/ar'], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toContain('locales/ar/common.json');
        expect(result.stdout).not.toContain('locales/en');
    });

    it('always checks files and globs that are named', async () => {
        const dir = files({
            'i18n/main.json': BAD_AR,
            'i18n/nested/x.json': BAD_AR,
            'i18n/a.txt': 'x',
        });
        expect((await cli(['i18n/main.json'], { cwd: dir })).stdout).toContain('i18n/main.json');
        const globbed = await cli(['i18n/**/*.{json,md}'], { cwd: dir });
        expect(globbed.stdout).toContain('i18n/main.json');
        expect(globbed.stdout).toContain('i18n/nested/x.json');
        expect((await cli(['i18n\\*.json'], { cwd: dir })).stdout).toContain('i18n/main.json');
    });

    it('reports each file once when patterns overlap', async () => {
        const dir = files({ 'ar.json': BAD_AR });
        const result = await cli(['ar.json', '*.json', '.'], { cwd: dir });
        expect(result.stdout.match(/^ar\.json$/gm)).toHaveLength(1);
    });

    it('warns and exits 0 when a folder has no Arabic files', async () => {
        const dir = files({ 'en.json': '{}' });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toBe('');
        expect(result.stderr).toContain('warning No Arabic locale files or Markdown found');
    });

    it('skips folders that only start like an Arabic locale, unless named (issue #7)', async () => {
        const dir = files({
            'ar-vr/config.json': '{"name": "مرحبا , عالم"}',
            'ar-app/package.json': '{"name": "مرحبا , عالم"}',
            'locales/ar-SA/x.json': '{"a": "نص"}',
        });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toBe('No problems found in 1 file.\n');
        const named = await cli(['ar-vr/config.json'], { cwd: dir });
        expect(named.code).toBe(1);
        expect(named.stdout).toContain('ar-vr/config.json');
        // The project folder itself may have such a name too.
        const inside = await cli(['.'], { cwd: join(dir, 'ar-vr') });
        expect(inside.stderr).toContain('No Arabic locale files or Markdown found');
    });
});

describe('arlint report and exit codes', () => {
    it('reports errors with positions, key paths and rule ids, and exits 1', async () => {
        const dir = files({ 'ar.json': BAD_AR });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toBe(
            [
                'ar.json',
                '  2:18  error    Use the Arabic comma "،" instead of ",". (title)  punct/latin-in-arabic',
                '',
                '✖ 1 problem (1 error, 0 warnings)',
                '  1 problem can be fixed with --fix.',
                '',
            ].join('\n')
        );
        expect(result.stderr).toBe('');
    });

    it('exits 0 when there are only warnings', async () => {
        const dir = files({ 'ar.json': WARN_AR, 'README.ar.md': 'أ  ب\n\nج  د' });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('✖ 3 problems (0 errors, 3 warnings)');
        expect(result.stdout).toContain('README.ar.md\n  1:2  warning');
    });

    it('reports invalid JSON as an error and keeps checking other files', async () => {
        const dir = files({ 'ar.json': '{"a": }', 'ar-EG.json': BAD_AR });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(1);
        expect(result.stdout).toContain(
            'ar.json\n  1:7  error    Invalid JSON at line 1, column 7: unexpected character'
        );
        expect(result.stdout).toContain('ar-EG.json');
        expect(result.stdout).toContain('✖ 2 problems (2 errors, 0 warnings)');
    });

    it('colors the report when asked', async () => {
        const dir = files({ 'ar.json': BAD_AR });
        const result = await cli([], { cwd: dir, env: { NO_COLOR: undefined, FORCE_COLOR: '1' } });
        expect(result.stdout).toContain(`${String.fromCharCode(27)}[31merror`);
    });
});

describe('arlint failures', () => {
    it.each([
        [['nope.json'], 'error No such file or directory: "nope.json".'],
        [['notes.txt'], 'error Unsupported file type: "notes.txt" (use .json, .md or .markdown).'],
        [['missing/**/*.json'], 'error No files match "missing/**/*.json".'],
        [['--bogus'], "error Unknown option '--bogus'"],
    ])('exits 2 for %j', async (args, message) => {
        const dir = files({ 'notes.txt': 'x' });
        const result = await cli(args, { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stdout).toBe('');
        expect(result.stderr).toContain(message);
        expect(result.stderr).toContain('Run "arlint --help" for usage.');
    });
});
