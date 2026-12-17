import { describe, expect, it } from 'vitest';
import { createStyle, supportsColor } from '../../src/cli/style.ts';
import { summarize } from '../../src/cli/summary.ts';
import type { Finding } from '../../src/index.ts';

describe('supportsColor', () => {
    const tty = { isTTY: true };
    it.each([
        [tty, {}, true],
        [{ isTTY: false }, {}, false],
        [{}, {}, false],
        [tty, { NO_COLOR: '1' }, false],
        [tty, { TERM: 'dumb' }, false],
        [{ isTTY: false }, { FORCE_COLOR: '1' }, true],
        [tty, { FORCE_COLOR: '0' }, false],
        [tty, { FORCE_COLOR: 'false', NO_COLOR: '' }, false],
    ])('%j with %j: %s', (stream, env, expected) => {
        expect(supportsColor(stream, env)).toBe(expected);
    });
});

describe('createStyle', () => {
    it('wraps text only when enabled', () => {
        expect(createStyle(false).red('x')).toBe('x');
        expect(createStyle(true).bold('x')).toBe(
            `${String.fromCharCode(27)}[1mx${String.fromCharCode(27)}[22m`
        );
    });
});

describe('summarize', () => {
    const finding = (severity: Finding['severity'], fixable: boolean): Finding => ({
        ruleId: 'r',
        severity,
        message: 'm',
        start: 0,
        end: 1,
        line: 1,
        column: 1,
        endLine: 1,
        endColumn: 2,
        ...(fixable ? { fix: { start: 0, end: 1, text: '' } } : {}),
    });

    it('counts errors, warnings, fixable ones and unparsable files', () => {
        expect(
            summarize([
                {
                    path: 'a',
                    findings: [
                        finding('error', true),
                        finding('error', false),
                        finding('warning', true),
                        finding('warning', false),
                    ],
                },
                { path: 'b', findings: [], error: { message: 'bad', line: 1, column: 1 } },
            ])
        ).toEqual({
            files: 2,
            errors: 3,
            warnings: 2,
            fixableErrors: 1,
            fixableWarnings: 1,
            suppressed: 0,
        });
    });
});

describe('processIO', () => {
    it('wires the real process', async () => {
        const { processIO } = await import('../../src/cli/io.ts');
        expect(processIO()).toEqual({
            stdout: process.stdout,
            stderr: process.stderr,
            env: process.env,
            cwd: process.cwd(),
        });
    });
});
