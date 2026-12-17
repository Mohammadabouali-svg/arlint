import { describe, expect, it } from 'vitest';
import { allRules, getRule, lint, unisolatedLtr } from '../../../src/index.ts';

const rules = [unisolatedLtr];
const check = (text: string) => lint(text, { rules });
const flagged = (text: string) =>
    check(text).map((finding) => text.slice(finding.start, finding.end));

describe('bidi/unisolated-ltr', () => {
    it('is registered', () => {
        expect(getRule('bidi/unisolated-ltr')).toBe(unisolatedLtr);
        expect(allRules).toContain(unisolatedLtr);
    });

    it('passes left-to-right text that displays in order', () => {
        expect(check('نسخة Windows 11 جديدة')).toEqual([]);
        expect(check('استخدم React.')).toEqual([]);
        expect(check('اسم (beta) و "alpha" جديد')).toEqual([]);
        expect(check('مرحبا/Hello')).toEqual([]);
        expect(check('من 10 إلى 20 في 2024-01-15')).toEqual([]);
        expect(check('Call 050 123 4567 الآن')).toEqual([]);
        expect(check('عدد 17+ فقط')).toEqual([]);
        expect(check('React & Vue و C++ or Java')).toEqual([]);
    });

    it('reports a word with symbols on both sides once (issue #6)', () => {
        expect(flagged('استخدم **Docker** للنشر.')).toEqual(['**Docker**']);
        expect(flagged('افتح #C++ الآن')).toEqual(['#C++']);
    });

    it('reports a symbol before a Latin word', () => {
        expect(check('تابعنا على @arlint')).toEqual([
            {
                ruleId: 'bidi/unisolated-ltr',
                severity: 'warning',
                start: 11,
                end: 18,
                line: 1,
                column: 12,
                endLine: 1,
                endColumn: 19,
                message:
                    '"@arlint" can display out of order in right-to-left text. Wrap it in a left-to-right isolate (U+2066 ... U+2069).',
            },
        ]);
        expect(flagged('نستخدم .NET و #hashtag')).toEqual(['.NET', '#hashtag']);
    });

    it('reports a symbol after a Latin word', () => {
        expect(flagged('تعلم C++ اليوم')).toEqual(['C++']);
        expect(flagged('تعلم C++ و Java')).toEqual(['C++']);
        expect(flagged('منتج Windows® جديد')).toEqual(['Windows®']);
        expect(flagged('يعمل على iOS 17+')).toEqual(['17+']);
        expect(flagged('تعلم C++ 😀')).toEqual(['C++']);
    });

    it('reports digit groups and numbers with a leading plus', () => {
        expect(flagged('اتصل على 050 123 4567')).toEqual(['050 123 4567']);
        expect(flagged('اتصل على +966 50 123-4567')).toEqual(['+966 50 123-4567']);
        expect(flagged('رقم +966')).toEqual(['+966']);
        expect(flagged('سعر 1 000 دولار')).toEqual(['1 000']);
        expect(flagged('اتصل على ٠٥٠ ١٢٣ ٤٥٦٧')).toEqual(['٠٥٠ ١٢٣ ٤٥٦٧']);
        expect(flagged('Call ٠٥٠ ١٢٣ الآن')).toEqual(['٠٥٠ ١٢٣']);
        expect(flagged('اتصل على ۰۵۰ ۱۲۳')).toEqual(['۰۵۰ ۱۲۳']);
    });

    it('follows marks and paragraph ends', () => {
        expect(check('تعلم C++\u200E اليوم')).toEqual([]);
        expect(flagged('Hello\u200F @user نص')).toEqual(['@user']);
        expect(check('Hello @user نص')).toEqual([]);
        expect(flagged('Hello\n@user نص')).toEqual(['@user']);
    });

    it('skips text that is already isolated or next to bidi controls', () => {
        expect(check('تابع \u2066@arlint\u2069 و \u2066050 123\u2069')).toEqual([]);
        expect(check('تابع \u2069 @arlint')).toEqual([]);
        expect(flagged('نص \u2067أ\u2069 و\n@user نص')).toEqual(['@user']);
    });

    it('skips code spans, URLs, email addresses and placeholders', () => {
        expect(check('شغّل `C++` الآن')).toEqual([]);
        expect(check('زر https://example.com/ الآن')).toEqual([]);
        expect(check('راسل a@b.co أو {{user}}+ الآن')).toEqual([]);
        expect(check('مرحبا {name}!')).toEqual([]);
    });
});
