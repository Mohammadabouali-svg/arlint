import { describe, expect, it } from 'vitest';
import { allRules, findPlaceholders, getRule, lint, placeholderDrift } from '../../../src/index.ts';

const rules = [placeholderDrift];
/** Lints `text` as the JSON-less segment of key `k`, with `source` as its source text. */
const check = (text: string, source: string) =>
    lint(text, {
        rules,
        segments: [{ start: 0, end: text.length, path: 'k' }],
        sources: new Map([['k', source]]),
    });
const messages = (text: string, source: string) => check(text, source).map((f) => f.message);
/** The messages for `text` as the segment of key `key`, with `source` as its source text. */
const atKey = (key: string, text: string, source: string) =>
    lint(text, {
        rules,
        segments: [{ start: 0, end: text.length, path: key }],
        sources: new Map([[key, source]]),
    }).map((f) => f.message);

describe('findPlaceholders', () => {
    it('finds i18next, nesting, printf and ICU placeholders', () => {
        const text =
            'a {{ name }} {{- html}} {{value, number}} $t(other) %s %1$d %(n)s %.2f {x} {c, plural, one {# {y}} other {z}}';
        expect(findPlaceholders(text).map((p) => [p.name, p.positional])).toEqual([
            ['{{name}}', false],
            ['{{html}}', false],
            ['{{value}}', false],
            ['$t(other)', false],
            ['%s', true],
            ['%1$d', false],
            ['%(n)s', false],
            ['%.2f', true],
            ['{x}', false],
            ['{c}', false],
            ['{y}', false],
        ]);
    });

    it('ignores percent signs that are not placeholders', () => {
        expect(findPlaceholders('50% off, 100%% sure, خصم 50%')).toEqual([]);
        expect(findPlaceholders('{{%s}}').map((p) => p.name)).toEqual(['{{%s}}']);
    });

    it('returns offsets of each placeholder', () => {
        expect(findPlaceholders('مرحبا {{name}}')).toEqual([
            { name: '{{name}}', start: 6, end: 14, positional: false },
        ]);
    });
});

describe('i18n/placeholders', () => {
    it('is registered', () => {
        expect(getRule('i18n/placeholders')).toBe(placeholderDrift);
        expect(allRules).toContain(placeholderDrift);
    });

    it('passes translations that keep the placeholders', () => {
        expect(check('مرحبا {{name}}', 'Hello {{name}}')).toEqual([]);
        expect(check('%2$s من %1$s', '%1$s of %2$s')).toEqual([]);
        expect(check('{{a}} و {{a}} و {{b}}', '{{b}} and {{a}}')).toEqual([]);
        expect(
            check(
                '{count, plural, zero {لا ملفات} one {ملف واحد} two {ملفان} few {# ملفات} many {# ملفًا} other {# ملف}}',
                '{count, plural, one {# file} other {# files}}'
            )
        ).toEqual([]);
    });

    it('reports a missing placeholder over the whole text', () => {
        expect(check('مرحبا', 'Hello {{name}}')).toEqual([
            {
                ruleId: 'i18n/placeholders',
                severity: 'error',
                start: 0,
                end: 5,
                line: 1,
                column: 1,
                endLine: 1,
                endColumn: 6,
                path: 'k',
                message: 'The placeholder "{{name}}" from the source text is missing.',
            },
        ]);
    });

    it('reports a renamed or translated placeholder where it is', () => {
        expect(check('مرحبا {{الاسم}}', 'Hello {{name}}').map((f) => [f.start, f.message])).toEqual(
            [
                [0, 'The placeholder "{{name}}" from the source text is missing.'],
                [6, 'The placeholder "{{الاسم}}" isn\'t in the source text.'],
            ]
        );
        expect(messages('مرحبا {name}', 'Hello {{name}}')).toEqual([
            'The placeholder "{{name}}" from the source text is missing.',
            'The placeholder "{name}" isn\'t in the source text.',
        ]);
    });

    it('counts positional printf placeholders', () => {
        expect(messages('%s من', '%s of %s')).toEqual([
            'The source text has "%s" 2 times; this text has it 1.',
        ]);
        expect(check('%s من %s %s', '%s of %s').map((f) => [f.start, f.message])).toEqual([
            [9, 'The placeholder "%s" appears more often than in the source text.'],
        ]);
    });

    it('lets the Arabic zero, one and two plural keys drop the count', () => {
        expect(atKey('items_one', 'عنصر واحد', '{{count}} item')).toEqual([]);
        expect(atKey('items_two', 'عنصران', '{{count}} items')).toEqual([]);
        expect(atKey('items_zero', 'لا عناصر', '{{count}} items')).toEqual([]);
        expect(atKey('cart.items_one', 'عنصر واحد', '{count} item')).toEqual([]);
        expect(atKey('items_one', 'عنصر واحد في {{place}}', '{{count}} item in {{place}}')).toEqual(
            []
        );
    });

    it('still requires the count in other plural forms, and other placeholders in every form', () => {
        expect(atKey('items_few', 'عناصر', '{{count}} items')).toEqual([
            'The placeholder "{{count}}" from the source text is missing.',
        ]);
        expect(atKey('items_other', 'عنصر', '{{count}} items')).toEqual([
            'The placeholder "{{count}}" from the source text is missing.',
        ]);
        expect(atKey('items', 'عنصر', '{{count}} item')).toEqual([
            'The placeholder "{{count}}" from the source text is missing.',
        ]);
        expect(atKey('items_one', 'عنصر واحد', '{{count}} item in {{place}}')).toEqual([
            'The placeholder "{{place}}" from the source text is missing.',
        ]);
        expect(atKey('items_one', 'عنصر {{n}}', '{{count}} item')).toEqual([
            'The placeholder "{{n}}" isn\'t in the source text.',
        ]);
    });

    it('lets the Arabic zero, one and two ICU branches drop the number', () => {
        expect(
            check(
                '{count, plural, =0 {لا ملفات} =1 {ملف واحد} =2 {ملفان} few {{count} ملفات} many {{count} ملفًا} other {{count} ملف}}',
                '{count, plural, one {{count} file} other {{count} files}}'
            )
        ).toEqual([]);
        expect(
            check(
                '{count, plural, zero {لا ملفات} one {ملف واحد} two {ملفان} few {# ملفات} many {# ملفًا} other {# ملف}}',
                '{count, plural, one {# file in {folder}} other {# files in {folder}}}'
            ).map((f) => f.message)
        ).toEqual(['The placeholder "{folder}" from the source text is missing.']);
    });

    it('does nothing without a source text', () => {
        expect(lint('مرحبا {{x}}', { rules })).toEqual([]);
    });
});
