import { describe, expect, it, vi } from 'vitest';
import { discoverFiles } from '../../src/cli/files.ts';
import { cli } from '../helpers/cli.ts';

vi.mock('../../src/cli/files.ts', () => ({ discoverFiles: vi.fn() }));

describe('arlint unexpected errors', () => {
    it('reports them on stderr with a link to the issue tracker and exits 2', async () => {
        vi.mocked(discoverFiles).mockImplementationOnce(() => {
            throw new Error('disk on fire');
        });
        const result = await cli([]);
        expect(result.code).toBe(2);
        expect(result.stdout).toBe('');
        expect(result.stderr).toBe(
            'error disk on fire\nPlease report this: https://github.com/Mohammadabouali-svg/arlint/issues\n'
        );
    });

    it('handles values thrown that are not errors', async () => {
        vi.mocked(discoverFiles).mockImplementationOnce(() => {
            // oxlint-disable-next-line no-throw-literal
            throw 'plain string';
        });
        const result = await cli([]);
        expect(result.code).toBe(2);
        expect(result.stderr).toContain('error plain string\n');
    });
});
