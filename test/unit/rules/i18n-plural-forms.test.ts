import { describe, expect, it } from 'vitest';
import { allRules, getRule, lint, pluralForms } from '../../../src/index.ts';
import { jsonSegments } from '../../../src/index.ts';

const rules = [pluralForms];
const check = (text: string, source?: string) =>
    lint(text, {
        rules,
        segments: [{ start: 0, end: text.length, path: 'k' }],
        ...(source === undefined ? {} : { sources: new Map([['k', source]]) }),
    });
const messages = (text: string, source?: string) => check(text, source).map((f) => f.message);
/** Lints a JSON file, with `source` as the source-language JSON file. */
const checkJson = (json: string, source = '{}') =>
    lint(json, {
        rules,
        segments: jsonSegments(json),
        sources: new Map(jsonSegments(source).map((s) => [s.path, source.slice(s.start, s.end)])),
    }).map((f) => `${f.path ?? ''}: ${f.message}`);

const FULL =
    '{count, plural, zero {لا ملفات} one {ملف واحد} two {ملفان} few {# ملفات} many {# ملفًا} other {# ملف}}';

describe('i18n/plural-forms', () => {
    it('is registered', () => {
        expect(getRule('i18n/plural-forms')).toBe(pluralForms);
        expect(allRules).toContain(pluralForms);
    });

    it('passes ICU plurals with the six Arabic forms', () => {
        expect(check(FULL, '{count, plural, one {# file} other {# files}}')).toEqual([]);
        expect(
            check(
                '{n, plural, offset:1 =0 {لا أحد} =1 {واحد} =2 {اثنان} few {#} many {#} other {#}}'
            )
        ).toEqual([]);
        expect(check('لديك {count} ملفات', 'You have {count} files')).toEqual([]);
    });

    it('reports an ICU plural with missing forms', () => {
        const text = 'لديك {count, plural, one {ملف واحد} other {# ملفات}}.';
        expect(check(text)).toEqual([
            {
                ruleId: 'i18n/plural-forms',
                severity: 'warning',
                start: 5,
                end: 52,
                line: 1,
                column: 6,
                endLine: 1,
                endColumn: 53,
                path: 'k',
                message: 'This plural is missing the Arabic forms zero, two, few, many.',
            },
        ]);
    });

    it('checks nested plurals and skips text that is not a plural', () => {
        expect(
            messages('{g, select, male {{n, plural, one {ملف} other {ملفات}}} other {نص}}')
        ).toEqual(['This plural is missing the Arabic forms zero, two, few, many.']);
        expect(check('نص {x, select, a {أ} other {ب}} و {y}')).toEqual([]);
        expect(check('نص {n, plural, one ملف}')).toEqual([]);
        expect(check('نص {n, plural, one {ملف')).toEqual([]);
    });

    it('reports a translation that drops the plural of the source', () => {
        expect(
            messages('لديك {count} ملفات', '{count, plural, one {# file} other {# files}}')
        ).toEqual(['The source text uses a plural; give this text the six Arabic forms too.']);
    });

    it('reports i18next plural keys once per plural', () => {
        expect(
            checkJson('{"items_one": "عنصر", "items_other": "عناصر", "a": {"b_two": "اثنان"}}')
        ).toEqual([
            'items_one: The plural "items" is missing the Arabic forms zero, two, few, many.',
            'a.b_two: The plural "a.b" is missing the Arabic forms zero, one, few, many, other.',
        ]);
        expect(
            checkJson(
                '{"x_zero": "أ", "x_one": "أ", "x_two": "أ", "x_few": "أ", "x_many": "أ", "x_other": "أ", "y_ordinal_one": "أ"}'
            )
        ).toEqual([]);
    });

    it('reports a key the source file splits into plural keys', () => {
        expect(
            checkJson(
                '{"items": "عناصر", "title": "عنوان"}',
                '{"items_one": "item", "items_other": "items"}'
            )
        ).toEqual([
            'items: The source file has plural keys for "items"; give it the six Arabic forms (items_zero ... items_other).',
        ]);
    });
});
