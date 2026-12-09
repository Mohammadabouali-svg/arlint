import { describe, expect, it } from 'vitest';
import pkg from '../../package.json' with { type: 'json' };
import { VERSION } from '../../src/index.ts';

describe('VERSION', () => {
    it('matches package.json', () => {
        expect(VERSION).toBe(pkg.version);
    });
});
