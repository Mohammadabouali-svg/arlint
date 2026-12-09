import { describe, expect, it, vi } from 'vitest';
import { cli } from '../helpers/cli.ts';

vi.mock('../../src/cli/files.ts', () => ({
    discoverFiles: vi.fn(() => {
        throw new Error('disk on fire');
    }),
}));

describe('arlint unexpected errors', () => {
    it('reports them on stderr with a link to the issue tracker and exits 2', async () => {
        const result = await cli([]);
        expect(result.code).toBe(2);
        expect(result.stdout).toBe('');
        expect(result.stderr).toBe(
            'error disk on fire\nPlease report this: https://github.com/Mohammadabouali-svg/arlint/issues\n'
        );
    });
});
