import { describe, expect, it } from 'vitest';
import {
    allRules,
    extraKeys,
    getRule,
    jsonSegments,
    jsonValues,
    lint,
    missingKeys,
} from '../../../src/index.ts';

const sourcesOf = (json: string): Map<string, string> =>
    new Map(jsonSegments(json).map((s) => [s.path, json.slice(s.start, s.end)]));
const check = (ar: string, en: string | undefined, rules = [missingKeys, extraKeys]) =>
    lint(ar, {
        rules,
        segments: jsonSegments(ar),
        values: jsonValues(ar),
        ...(en === undefined ? {} : { sources: sourcesOf(en) }),
    });
const brief = (ar: string, en: string | undefined) =>
    check(ar, en).map(({ ruleId, path, line, column }) => ({ ruleId, path, line, column }));

// The example from issue #8.
const EN =
    '{"title": "Welcome", "save": "Save", "items_one": "{{count}} item", "items_other": "{{count}} items", "settings": {"theme": "Theme"}}';
const AR = [
    '{"title": "مرحبا", "old_key": "قديم", "items_zero": "لا عناصر", "items_one": "عنصر واحد", "items_two": "عنصران",',
    ' "items_few": "{{count}} عناصر", "items_many": "{{count}} عنصرا", "items_other": "{{count}} عنصر", "settings": {}}',
].join('\n');

describe('i18n/missing-keys and i18n/extra-keys', () => {
    it('are registered', () => {
        expect(getRule('i18n/missing-keys')).toBe(missingKeys);
        expect(getRule('i18n/extra-keys')).toBe(extraKeys);
        expect(allRules).toContain(missingKeys);
        expect(allRules).toContain(extraKeys);
        expect(missingKeys.check({ text: 'نص', keys: new Set(), sourceKeys: new Set() })).toEqual(
            []
        );
        expect(extraKeys.check({ text: 'نص', keys: new Set(), sourceKeys: new Set() })).toEqual([]);
    });

    it('report the example from the issue and leave the Arabic plural forms alone', () => {
        expect(brief(AR, EN)).toEqual([
            { ruleId: 'i18n/missing-keys', path: 'save', line: 1, column: 1 },
            { ruleId: 'i18n/extra-keys', path: 'old_key', line: 1, column: 31 },
            { ruleId: 'i18n/missing-keys', path: 'settings.theme', line: 2, column: 112 },
        ]);
    });

    it('explain what is missing or extra', () => {
        const findings = check(AR, EN);
        expect(findings.map((f) => [f.severity, f.message])).toEqual([
            ['error', 'Missing key "save": the source file has it and this file doesn\'t.'],
            [
                'warning',
                'Extra key "old_key": the source file doesn\'t have it, so the app never shows it.',
            ],
            [
                'error',
                'Missing key "settings.theme": the source file has it and this file doesn\'t.',
            ],
        ]);
        expect(findings.every((f) => f.fix === undefined)).toBe(true);
        // An extra key is reported at its string, quotes included.
        expect(AR.slice(findings[1]?.start, findings[1]?.end)).toBe('"قديم"');
    });

    it('pass a file with the same keys', () => {
        expect(check('{"a": "أ", "b": {"c": ""}}', '{"a": "A", "b": {"c": "C"}}')).toEqual([]);
    });

    it('report nothing without a source file', () => {
        expect(check('{"a": "أ"}', undefined)).toEqual([]);
    });

    it('report a plural with none of its forms once, by its base', () => {
        expect(
            check('{"a": "أ"}', '{"a": "A", "items_one": "x", "items_other": "y"}')
        ).toMatchObject([
            {
                path: 'items',
                message:
                    'Missing plural "items": the source file has items_one, items_other and this file has none of its forms.',
            },
        ]);
    });

    it('match a plain source key with Arabic plural keys and the other way round', () => {
        expect(check('{"n_one": "أ", "n_other": "ب"}', '{"n": "N"}')).toEqual([]);
        expect(check('{"n": "أ"}', '{"n_one": "N", "n_other": "Ns"}')).toEqual([]);
    });

    it('report a missing key at the nearest object the file has, or at the start', () => {
        const at = (ar: string, en: string) =>
            check(ar, en, [missingKeys]).map(({ path, start, end }) => ({ path, start, end }));
        expect(at('{"a": {"x": "س"}}', '{"a": {"x": "X", "b": {"c": "C"}}, "z": "Z"}')).toEqual([
            { path: 'z', start: 0, end: 0 },
            { path: 'a.b.c', start: 6, end: 6 },
        ]);
        expect(at('{"list": ["أ"]}', '{"list": ["A", "B"]}')).toEqual([
            { path: 'list[1]', start: 9, end: 9 },
        ]);
        // Without value ranges, everything goes to the start of the file.
        expect(
            lint('{"a": "أ"}', {
                rules: [missingKeys, extraKeys],
                segments: jsonSegments('{"a": "أ"}'),
                sources: new Map([['b', 'B']]),
            }).map(({ ruleId, start, end }) => ({ ruleId, start, end }))
        ).toEqual([
            { ruleId: 'i18n/extra-keys', start: 0, end: 0 },
            { ruleId: 'i18n/missing-keys', start: 0, end: 0 },
        ]);
    });

    it('sort reports at the same place by key path', () => {
        expect(check('{}', '{"b": "B", "a": "A"}').map((f) => f.path)).toEqual(['a', 'b']);
    });
});
