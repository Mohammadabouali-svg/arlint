import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, punctuationSpacing } from '../../../src/index.ts';

const rules = [punctuationSpacing];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('punct/spacing', () => {
    it('is registered', () => {
        expect(getRule('punct/spacing')).toBe(punctuationSpacing);
        expect(allRules.map((rule) => rule.id)).toEqual([
            'bidi/stray-controls',
            'bidi/unisolated-ltr',
            'chars/lookalikes',
            'chars/presentation-forms',
            'chars/repeated-spaces',
            'chars/stray-tatweel',
            'digits/mixed',
            'i18n/extra-keys',
            'i18n/missing-keys',
            'i18n/placeholders',
            'i18n/plural-forms',
            'i18n/untranslated',
            'punct/latin-in-arabic',
            'punct/spacing',
        ]);
    });

    it('passes well-spaced Arabic text', () => {
        expect(check('مرحبا، كيف حالك؟ أنا بخير؛ شكرا! ملاحظة: تم.')).toEqual([]);
    });

    it('reports a space before punctuation', () => {
        expect(check('مرحبا ، كيف')).toMatchObject([
            {
                ruleId: 'punct/spacing',
                severity: 'warning',
                start: 5,
                end: 6,
                column: 6,
                message: 'Remove the space before "،".',
            },
        ]);
    });

    it('reports a missing space after punctuation', () => {
        expect(check('مرحبا،كيف')).toMatchObject([
            { start: 5, end: 6, message: 'Add a space after "،".' },
        ]);
    });

    it('fixes spacing around Arabic and Latin marks', () => {
        expect(fix('مرحبا  ،كيف حالك ؟أنا بخير ؛شكرا')).toBe('مرحبا، كيف حالك؟ أنا بخير؛ شكرا');
        expect(fix('رائع !ملاحظة :تم .')).toBe('رائع! ملاحظة: تم.');
        expect(fix('مرحبا ,كيف\tحالك ?')).toBe('مرحبا, كيف\tحالك?');
    });

    it('works with punct/latin-in-arabic in one fix run', () => {
        const output = fixText('مرحبا ,كيف حالك ?', {
            rules: [...allRules],
        }).output;
        expect(output).toBe('مرحبا، كيف حالك؟');
    });

    it('leaves Latin punctuation after Latin words alone', () => {
        expect(check('استخدم React , ثم Vue ?')).toEqual([]);
        expect(check('استخدم React ، ثم')).toHaveLength(1);
    });

    it('leaves indentation and line starts alone', () => {
        expect(check('مرحبا\n  ، كيف')).toEqual([]);
        expect(check(' ، كيف')).toEqual([]);
    });

    it('leaves ellipses, decimals, emoticons and shortcodes alone', () => {
        expect(check('انتظر ... ثم تابع')).toEqual([]);
        expect(check('انتظر …. ثم')).toEqual([]);
        expect(check('النسبة .5 فقط')).toEqual([]);
        expect(check('شكرا :) و :smile: و !important')).toEqual([]);
    });

    it('does not add a space before Latin text, digits or abbreviations', () => {
        expect(check('مرحبا،React')).toEqual([]);
        expect(check('العدد:5')).toEqual([]);
        expect(check('أ.د محمد')).toEqual([]);
    });

    it('leaves protected spans alone', () => {
        expect(check('افتح https://example.com/a?b=1 الآن')).toEqual([]);
        expect(check('مرحبا {name} و`a ; b`')).toEqual([]);
        expect(check('مرحبا {name}،كيف')).toHaveLength(1);
        expect(check('مرحبا،{name}')).toEqual([]);
    });
});
