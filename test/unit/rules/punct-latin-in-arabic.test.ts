import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, latinPunctuationInArabic, lint } from '../../../src/index.ts';

const rules = [latinPunctuationInArabic];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('punct/latin-in-arabic', () => {
    it('is registered', () => {
        expect(getRule('punct/latin-in-arabic')).toBe(latinPunctuationInArabic);
        expect(allRules).toContain(latinPunctuationInArabic);
        expect(getRule('nope/missing')).toBeUndefined();
    });

    it('passes Arabic text that already uses Arabic punctuation', () => {
        expect(check('مرحبا، كيف حالك؟ أنا بخير؛ شكرا.')).toEqual([]);
    });

    it('reports Latin punctuation in Arabic text', () => {
        const findings = check('مرحبا, كيف حالك?');
        expect(findings).toMatchObject([
            {
                ruleId: 'punct/latin-in-arabic',
                severity: 'error',
                start: 5,
                end: 6,
                line: 1,
                column: 6,
                message: 'Use the Arabic comma "،" instead of ",".',
            },
            { start: 15, message: 'Use the Arabic question mark "؟" instead of "?".' },
        ]);
    });

    it('fixes comma, semicolon and question mark', () => {
        expect(fix('مرحبا, كيف حالك? أنا بخير; شكرا')).toBe('مرحبا، كيف حالك؟ أنا بخير؛ شكرا');
    });

    it('fixes punctuation between a Latin word and an Arabic word', () => {
        expect(fix('استخدم React, ثم تابع')).toBe('استخدم React، ثم تابع');
        expect(fix('{name}, مرحبا')).toBe('{name}، مرحبا');
    });

    it('looks past digits, symbols and placeholders to find the neighbouring word', () => {
        expect(fix('عندك 5, ثم')).toBe('عندك 5، ثم');
        expect(fix('هل أنت {name}?')).toBe('هل أنت {name}؟');
        expect(fix('هل قرأت **الدليل**?')).toBe('هل قرأت **الدليل**؟');
        expect(fix('زر https://example.com, ثم سجل')).toBe('زر https://example.com، ثم سجل');
    });

    it('leaves punctuation between two Latin runs alone', () => {
        expect(check('استخدم React, Vue أو Angular')).toEqual([]);
        expect(check('العنوان: Hello, world?')).toEqual([]);
        // Only a Latin word on one side and nothing on the other: too ambiguous to rewrite.
        expect(check('هل جربت Vue?')).toEqual([]);
    });

    it('leaves number separators alone', () => {
        expect(check('السعر 1,000 دولار')).toEqual([]);
        expect(check('النسبة ٣,٥ بالمئة')).toEqual([]);
        expect(check('الإصدار 3.5 جاهز')).toEqual([]);
    });

    it('leaves URLs and emails alone', () => {
        expect(check('افتح https://example.com/search?q=1;page=2 الآن')).toEqual([]);
        expect(check('افتح www.example.com/?a=b الآن')).toEqual([]);
        expect(check('راسلنا على a.b+c@example.com شكرا')).toEqual([]);
    });

    it('leaves placeholders alone', () => {
        expect(check('السعر {{price, currency}} فقط')).toEqual([]);
        expect(check('مرحبا %1$s و %,d و %(name)s')).toEqual([]);
        expect(check('لديك {count, plural, one {ملف} other {# ملفات}}')).toEqual([]);
    });

    it('lints the message text inside ICU branches', () => {
        expect(fix('{count, plural, one {ملف واحد, جديد} other {ملفات}}')).toBe(
            '{count, plural, one {ملف واحد، جديد} other {ملفات}}'
        );
    });

    it('leaves code spans, HTML tags and entities alone', () => {
        expect(check('شغّل `a, b; c?` الآن')).toEqual([]);
        expect(check('اضغط <a href="/x?y=1;z=2">هنا</a> الآن')).toEqual([]);
        expect(check('مسافة&nbsp;هنا &#160;و&#xA0;هناك')).toEqual([]);
    });

    it('treats unclosed braces as syntax', () => {
        expect(check('نص {مكسور, هنا')).toEqual([]);
        expect(fix('نص } مكسور, هنا')).toBe('نص } مكسور، هنا');
    });

    it('ignores segments without Arabic script', () => {
        expect(check('Hello, world? Yes; sure.')).toEqual([]);
    });
});
