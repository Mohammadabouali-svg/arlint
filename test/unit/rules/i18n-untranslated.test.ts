import { describe, expect, it } from 'vitest';
import { allRules, getRule, lint, untranslated } from '../../../src/index.ts';

const rules = [untranslated];
const check = (text: string, source?: string) =>
    lint(text, {
        rules,
        segments: [{ start: 0, end: text.length, path: 'k' }],
        ...(source === undefined ? {} : { sources: new Map([['k', source]]) }),
    });
const messages = (text: string, source: string) => check(text, source).map((f) => f.message);

describe('i18n/untranslated', () => {
    it('is registered', () => {
        expect(getRule('i18n/untranslated')).toBe(untranslated);
        expect(allRules).toContain(untranslated);
    });

    it('passes translated text', () => {
        expect(check('حفظ', 'Save')).toEqual([]);
        expect(check('افتح GitHub الآن', 'Open GitHub now')).toEqual([]);
    });

    it('reports text that is the same as the source', () => {
        expect(check('Save', 'Save')).toEqual([
            {
                ruleId: 'i18n/untranslated',
                severity: 'warning',
                start: 0,
                end: 4,
                line: 1,
                column: 1,
                endLine: 1,
                endColumn: 5,
                path: 'k',
                message: 'This text is the same as the source text; translate it.',
            },
        ]);
    });

    it('reports text with Latin letters and no Arabic', () => {
        expect(messages('Save changes', 'Save your changes')).toEqual([
            'This text has no Arabic; translate it.',
        ]);
        expect(messages('Hello {{name}}', 'Hello {{name}}')).toEqual([
            'This text is the same as the source text; translate it.',
        ]);
    });

    it('leaves placeholders, numbers, symbols, code and URLs alone', () => {
        expect(check('{{count}}', '{{count}}')).toEqual([]);
        expect(check('%s / %d', '%s / %d')).toEqual([]);
        expect(check('100%', '100%')).toEqual([]);
        expect(check('`npm install`', '`npm install`')).toEqual([]);
        expect(check('https://example.com', 'https://example.com')).toEqual([]);
        expect(check('', '')).toEqual([]);
    });

    it('leaves a single acronym or brand name alone', () => {
        expect(check('OK', 'OK')).toEqual([]);
        expect(check('PDF', 'PDF')).toEqual([]);
        expect(check('GitHub', 'GitHub')).toEqual([]);
        expect(check('iPhone!', 'iPhone!')).toEqual([]);
        expect(messages('Google Drive', 'Google Drive')).toHaveLength(1);
    });

    it('needs a source text', () => {
        expect(check('Save')).toEqual([]);
    });
});
