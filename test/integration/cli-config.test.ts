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

// One error (punct/latin-in-arabic) and one warning (chars/repeated-spaces).
const AR = '{"a": "مرحبا, بك", "b": "مرحبا  بك"}';
const config = (value: unknown): string => JSON.stringify(value);

describe('arlint.config.json', () => {
    it('turns rules off and changes their severity', async () => {
        const dir = files({
            'ar.json': AR,
            'arlint.config.json': config({
                $schema: 'https://example.com/schema.json',
                rules: {
                    'punct/latin-in-arabic': 'warning',
                    'punct/spacing': 'off',
                    'chars/repeated-spaces': 'off',
                },
            }),
        });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(0);
        expect(result.stdout).toContain('✖ 1 problem (0 errors, 1 warning)');
        expect(result.stdout).toContain('warning  Use the Arabic comma');
    });

    it('can raise a warning to an error', async () => {
        const dir = files({
            'ar.json': '{"b": "مرحبا  بك"}',
            'arlint.config.json': config({ rules: { 'chars/repeated-spaces': 'error' } }),
        });
        expect((await cli([], { cwd: dir })).code).toBe(1);
    });

    it('uses "files" when no files are named, and named files win', async () => {
        const dir = files({
            'i18n/main.json': AR,
            'other.json': AR,
            'arlint.config.json': config({ files: ['i18n/*.json'] }),
        });
        const byConfig = await cli([], { cwd: dir });
        expect(byConfig.stdout).toContain('i18n/main.json');
        expect(byConfig.stdout).not.toContain('other.json');
        const named = await cli(['other.json'], { cwd: dir });
        expect(named.stdout).toContain('other.json');
        expect(named.stdout).not.toContain('i18n/main.json');
    });

    it('skips paths that match "ignore"', async () => {
        const dir = files({
            'ar.json': '{}',
            'locales/ar/generated/big.json': AR,
            'arlint.config.json': config({ ignore: ['**/generated/**'] }),
        });
        expect(await cli([], { cwd: dir })).toMatchObject({
            code: 0,
            stdout: 'No problems found in 1 file.\n',
        });
    });

    it('reads another config file with --config', async () => {
        const dir = files({
            'ar.json': AR,
            'configs/strict.json': config({
                rules: { 'punct/latin-in-arabic': 'off', 'chars/repeated-spaces': 'off' },
            }),
        });
        const result = await cli(['--config', 'configs/strict.json'], { cwd: dir });
        expect(result).toMatchObject({ code: 0, stdout: 'No problems found in 1 file.\n' });
    });

    it('fails when a named config file is missing', async () => {
        const dir = files({ 'ar.json': AR });
        const result = await cli(['-c', 'nope.json'], { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('error Can\'t read config "nope.json"');
    });

    it.each([
        ['{', 'Invalid config "arlint.config.json": '],
        ['[]', 'Invalid config "arlint.config.json": expected an object.'],
        [config({ rule: {} }), 'unknown key "rule".'],
        [config({ rules: [] }), '"rules" must map rule ids to a setting.'],
        [config({ rules: { 'punct/nope': 'off' } }), 'unknown rule "punct/nope".'],
        [
            config({ rules: { 'punct/spacing': 'on' } }),
            'rule "punct/spacing" must be "error", "warning" or "off".',
        ],
        [config({ files: 'ar.json' }), '"files" must be a list of strings.'],
        [config({ ignore: [1] }), '"ignore" must be a list of strings.'],
    ])('rejects the config %s', async (content, message) => {
        const dir = files({ 'ar.json': AR, 'arlint.config.json': content });
        const result = await cli([], { cwd: dir });
        expect(result.code).toBe(2);
        expect(result.stdout).toBe('');
        expect(result.stderr).toContain(message);
    });
});
