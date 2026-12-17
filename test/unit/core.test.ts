import { describe, expect, it } from 'vitest';
import {
    applyEdits,
    createLocator,
    fixText,
    hasArabic,
    lint,
    protectedMask,
} from '../../src/index.ts';
import type { Rule } from '../../src/index.ts';

// A test rule: reports every Latin comma and fixes it to the Arabic comma.
const commaRule: Rule = {
    id: 'test/comma',
    description: 'Latin comma',
    severity: 'error',
    fixable: true,
    check: ({ text }) =>
        [...text.matchAll(/,/g)].map((m) => ({
            start: m.index,
            end: m.index + 1,
            message: 'Use the Arabic comma',
            fix: { start: m.index, end: m.index + 1, text: '،' },
        })),
};

// A test rule without fixes that reports the first character of every segment.
const firstCharRule: Rule = {
    id: 'test/first',
    description: 'First character',
    severity: 'warning',
    fixable: false,
    check: () => [{ start: 0, end: 1, message: 'first' }],
};

describe('hasArabic', () => {
    it('detects Arabic letters', () => {
        expect(hasArabic('مرحبا')).toBe(true);
        expect(hasArabic('hello مرحبا')).toBe(true);
    });

    it('detects presentation forms', () => {
        expect(hasArabic('ﻻ')).toBe(true);
    });

    it('ignores Latin text and Arabic punctuation alone', () => {
        expect(hasArabic('hello, world')).toBe(false);
        expect(hasArabic('،؟')).toBe(false);
        expect(hasArabic('')).toBe(false);
    });
});

describe('createLocator', () => {
    it('maps offsets to 1-based lines and columns', () => {
        const locate = createLocator('ab\ncd\r\nef\rgh');
        expect(locate(0)).toEqual({ line: 1, column: 1 });
        expect(locate(1)).toEqual({ line: 1, column: 2 });
        expect(locate(3)).toEqual({ line: 2, column: 1 });
        expect(locate(7)).toEqual({ line: 3, column: 1 });
        expect(locate(10)).toEqual({ line: 4, column: 1 });
    });

    it('handles an empty source', () => {
        expect(createLocator('')(0)).toEqual({ line: 1, column: 1 });
    });
});

describe('applyEdits', () => {
    it('applies edits in source order regardless of input order', () => {
        const result = applyEdits('abcdef', [
            { start: 4, end: 5, text: 'E' },
            { start: 0, end: 1, text: 'A' },
        ]);
        expect(result.output).toBe('AbcdEf');
        expect(result.applied).toHaveLength(2);
        expect(result.skipped).toHaveLength(0);
    });

    it('skips an edit that overlaps an earlier one', () => {
        const result = applyEdits('abcdef', [
            { start: 1, end: 4, text: 'X' },
            { start: 2, end: 3, text: 'Y' },
        ]);
        expect(result.output).toBe('aXef');
        expect(result.skipped).toEqual([{ start: 2, end: 3, text: 'Y' }]);
    });

    it('allows insertions and adjacent edits', () => {
        const result = applyEdits('ab', [
            { start: 1, end: 1, text: '-' },
            { start: 1, end: 2, text: 'B' },
        ]);
        expect(result.output).toBe('a-B');
    });
});

describe('lint', () => {
    it('reports findings with positions and fixes', () => {
        const findings = lint('نعم,\nلا,', { rules: [commaRule] });
        expect(findings).toEqual([
            {
                ruleId: 'test/comma',
                severity: 'error',
                message: 'Use the Arabic comma',
                start: 3,
                end: 4,
                line: 1,
                column: 4,
                endLine: 1,
                endColumn: 5,
                fix: { start: 3, end: 4, text: '،' },
            },
            expect.objectContaining({ start: 7, line: 2, column: 3 }),
        ]);
    });

    it('reports where a finding ends, across lines', () => {
        const spanning: Rule = {
            ...firstCharRule,
            check: ({ text }) => [{ start: 0, end: text.length, message: 'all' }],
        };
        expect(lint('أ\nبج', { rules: [spanning] })[0]).toMatchObject({
            line: 1,
            column: 1,
            endLine: 2,
            endColumn: 3,
        });
    });

    it('never runs rules on text without Arabic script', () => {
        expect(lint('yes, no', { rules: [commaRule] })).toEqual([]);
    });

    it('checks each segment on its own and maps offsets back to the source', () => {
        const source = '{"en": "a, b", "ar": "أ, ب"}';
        const en = source.indexOf('a, b');
        const ar = source.indexOf('أ, ب');
        const findings = lint(source, {
            rules: [commaRule],
            segments: [
                { start: en, end: en + 4 },
                { start: ar, end: ar + 4 },
            ],
        });
        expect(findings).toHaveLength(1);
        expect(findings[0]).toMatchObject({ start: ar + 1, column: ar + 2 });
        expect(findings[0]?.fix).toEqual({ start: ar + 1, end: ar + 2, text: '،' });
    });

    it('maps decoded segments back through their offsets and encodes fixes', () => {
        // The JSON string "\u0646عم," decodes to "نعم,": the first letter is a 6-character escape.
        const BS = String.fromCharCode(92);
        const source = `"${BS}u0646عم,"`;
        const findings = lint(source, {
            rules: [commaRule],
            segments: [
                {
                    start: 1,
                    end: 10,
                    path: 'home.title',
                    decoded: {
                        text: 'نعم,',
                        offsets: [1, 7, 8, 9, 10],
                        encode: (text) => `<${text}>`,
                    },
                },
            ],
        });
        expect(findings).toEqual([
            expect.objectContaining({
                start: 9,
                end: 10,
                column: 10,
                path: 'home.title',
                fix: { start: 9, end: 10, text: '<،>' },
            }),
        ]);
    });

    it('sorts by position, then rule id', () => {
        const findings = lint(',مرحبا', { rules: [firstCharRule, commaRule] });
        expect(findings.map((f) => f.ruleId)).toEqual(['test/comma', 'test/first']);
        expect(findings[1]).not.toHaveProperty('fix');
    });
});

describe('fixText', () => {
    it('applies all fixes and reports what is left', () => {
        const result = fixText('نعم, لا, ربما', { rules: [commaRule, firstCharRule] });
        expect(result.output).toBe('نعم، لا، ربما');
        expect(result.passes).toBe(1);
        expect(result.findings.map((f) => f.ruleId)).toEqual(['test/first']);
    });

    it('leaves clean text alone', () => {
        expect(fixText('نعم', { rules: [commaRule] })).toEqual({
            output: 'نعم',
            findings: [],
            passes: 0,
        });
    });

    it('finds the segments again after every pass', () => {
        // Each pass shifts the second value, so stale offsets would corrupt it.
        const segmentsOf = (text: string) =>
            [...text.matchAll(/[^|]+/g)].map((m) => ({
                start: m.index,
                end: m.index + m[0].length,
            }));
        const result = fixText('نعم,,|لا,', { rules: [commaRule], segments: segmentsOf });
        expect(result.output).toBe('نعم،،|لا،');
        expect(result.findings).toEqual([]);
    });

    it('stops at maxPasses', () => {
        // Every pass inserts another character, so it never settles.
        const growing: Rule = {
            id: 'test/grow',
            description: 'grows',
            severity: 'error',
            fixable: true,
            check: () => [
                { start: 0, end: 0, message: 'grow', fix: { start: 0, end: 0, text: 'ـ' } },
            ],
        };
        expect(fixText('م', { rules: [growing], maxPasses: 3 }).passes).toBe(3);
    });
});

describe('lint with source texts', () => {
    const seen: string[] = [];
    const translationRule: Rule = {
        id: 'test/translation',
        description: 'Records what it sees',
        severity: 'warning',
        fixable: false,
        scope: 'translation',
        check: ({ text, path, source, keys, sourceKeys }) => {
            seen.push(
                `${path ?? ''}|${text}|${source ?? ''}|${[...keys].join()}|${[...sourceKeys].join()}`
            );
            return [];
        },
    };
    const source = 'Save مرحبا Other';
    const segments = [
        { start: 0, end: 4, path: 'a' },
        { start: 5, end: 10, path: 'b' },
        { start: 11, end: 16, path: 'c' },
    ];

    it('runs translation rules on every segment with a source text, Arabic or not', () => {
        seen.length = 0;
        lint(source, {
            rules: [translationRule],
            segments,
            sources: new Map([
                ['a', 'Save'],
                ['b', 'Hello'],
            ]),
        });
        expect(seen).toEqual(['a|Save|Save|a,b,c|a,b', 'b|مرحبا|Hello|a,b,c|a,b']);
    });

    it('passes source texts through fixText', () => {
        seen.length = 0;
        fixText(source, {
            rules: [translationRule],
            segments: () => segments,
            sources: new Map([['a', 'Save']]),
        });
        // One lint for the fix pass, one for the findings left.
        expect(seen).toEqual(['a|Save|Save|a,b,c|a', 'a|Save|Save|a,b,c|a']);
    });

    it('runs Arabic rules without a source text and translation rules only with one', () => {
        seen.length = 0;
        expect(lint(source, { rules: [translationRule, commaRule], segments })).toEqual([]);
        expect(seen).toEqual([]);
    });
});

describe('segment syntax', () => {
    it('passes syntax ranges to rules, and protectedMask marks them', () => {
        const seen: unknown[] = [];
        const spy: Rule = {
            ...commaRule,
            check: (context) => {
                seen.push(context.syntax);
                return [];
            },
        };
        const syntax = [{ start: 0, end: 2 }];
        lint('1. نص', { rules: [spy], segments: [{ start: 0, end: 5, syntax }] });
        expect(seen).toEqual([syntax]);
        expect(protectedMask('1. نص', syntax)).toEqual([true, true, false, false, false]);
    });
});
