import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, mixedDigits } from '../../../src/index.ts';

const rules = [mixedDigits];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('digits/mixed', () => {
    it('is registered', () => {
        expect(getRule('digits/mixed')).toBe(mixedDigits);
        expect(allRules).toContain(mixedDigits);
    });

    it('passes text that uses one digit system', () => {
        expect(check('لديك 3 رسائل و 12 تنبيها')).toEqual([]);
        expect(check('لديك ٣ رسائل و ١٢ تنبيها')).toEqual([]);
        expect(check('مرحبا بك')).toEqual([]);
    });

    it('reports the numbers in the minority system', () => {
        expect(check('لديك ٣ رسائل و ١٢ تنبيها منذ 5 أيام')).toMatchObject([
            {
                ruleId: 'digits/mixed',
                severity: 'warning',
                start: 29,
                end: 30,
                message: 'Mixed digit systems: write "5" as "٥" to match the other numbers.',
                fix: { start: 29, end: 30, text: '٥' },
            },
        ]);
    });

    it('fixes toward the system most digits use', () => {
        expect(fix('لديك ٣ رسائل و ١٢ تنبيها منذ 5 أيام')).toBe(
            'لديك ٣ رسائل و ١٢ تنبيها منذ ٥ أيام'
        );
        expect(fix('السعر 1,250 بدلا من ٩٩')).toBe('السعر 1,250 بدلا من 99');
        expect(fix('العدد 1٢34')).toBe('العدد 1234');
    });

    it('counts Persian digits with Arabic-Indic ones and converts them', () => {
        expect(fix('الصفحة ١٢ من ۴')).toBe('الصفحة ١٢ من ٤');
        expect(fix('الصفحة ۱۲ من ٤٥')).toBe('الصفحة ١٢ من ٤٥');
        expect(fix('الصفحة 12 من ۴۵۶')).toBe('الصفحة ١٢ من ٤٥٦');
        expect(fix('الصفحة 123 من ۴')).toBe('الصفحة 123 من 4');
    });

    it('reports a tie without a fix', () => {
        const findings = check('من 1 إلى ٢');
        expect(findings).toMatchObject([
            {
                start: 9,
                end: 10,
                message:
                    'Mixed digit systems: "٢" doesn\'t match the Western digits used before it.',
            },
        ]);
        expect(findings[0]?.fix).toBeUndefined();
        expect(fix('من 1 إلى ٢')).toBe('من 1 إلى ٢');
    });

    it('leaves digits in Latin words alone', () => {
        expect(check('ملف MP3 بحجم ٥ ميغابايت')).toEqual([]);
        expect(check('الإصدار v2.0 يحتاج ٣ دقائق')).toEqual([]);
    });

    it('leaves digits in protected spans alone', () => {
        expect(check('مرحبا %1$s لديك ٣ رسائل')).toEqual([]);
        expect(check('افتح https://example.com/2024 بعد ٣ أيام')).toEqual([]);
        expect(check('شغّل `node 22` خلال ٣ دقائق')).toEqual([]);
    });

    it('reports a tie against Arabic-Indic digits when they come first', () => {
        expect(check('من ١ إلى 2')).toMatchObject([
            {
                start: 9,
                message:
                    'Mixed digit systems: "2" doesn\'t match the Arabic-Indic digits used before it.',
            },
        ]);
    });
});
