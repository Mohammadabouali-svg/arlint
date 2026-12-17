import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, strayControls } from '../../../src/index.ts';

const rules = [strayControls];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;
const reported = (text: string) =>
    check(text).map((finding) => ({
        start: finding.start,
        message: finding.message,
        fixed: finding.fix !== undefined,
    }));

describe('bidi/stray-controls', () => {
    it('is registered', () => {
        expect(getRule('bidi/stray-controls')).toBe(strayControls);
        expect(allRules).toContain(strayControls);
    });

    it('passes balanced isolates and embeddings', () => {
        expect(check('رقم الطلب \u2066AB-123\u2069 جاهز')).toEqual([]);
        expect(check('رقم \u2068ABC\u2069 و \u202Aمثال\u202C')).toEqual([]);
        expect(check('نص \u2067أ \u202Aب\u202C\u2069')).toEqual([]);
    });

    it('passes marks that change how the text is displayed', () => {
        expect(check('عدد ب\u200F123')).toEqual([]);
        expect(check('استخدم C++\u200E، ثم')).toEqual([]);
        expect(check('مرحبا\u200E')).toEqual([]);
        expect(check('افتح GitHub\u200F الآن')).toEqual([]);
    });

    it('reports a mark the next letter makes redundant', () => {
        expect(check('مرحبا \u200Fبك')).toEqual([
            {
                ruleId: 'bidi/stray-controls',
                severity: 'error',
                start: 6,
                end: 7,
                line: 1,
                column: 7,
                endLine: 1,
                endColumn: 8,
                message:
                    'Remove the right-to-left mark (U+200F): the next character already sets the direction.',
                fix: { start: 6, end: 7, text: '' },
            },
        ]);
    });

    it('removes redundant marks', () => {
        expect(fix('مرحبا \u200Fبك')).toBe('مرحبا بك');
        expect(fix('افتح \u200EGitHub الآن')).toBe('افتح GitHub الآن');
        expect(fix('نص\u061Cعربي')).toBe('نصعربي');
        expect(fix('نص\u200F\u200F.')).toBe('نص\u200F.');
        expect(fix('حرف \u200F\u{1EE00}')).toBe('حرف \u{1EE00}');
    });

    it('removes zero-width spaces and byte order marks', () => {
        expect(reported('مر\u200Bحبا\uFEFF بك')).toEqual([
            { start: 2, message: 'Remove the zero-width space (U+200B).', fixed: true },
            { start: 6, message: 'Remove the byte order mark (U+FEFF).', fixed: true },
        ]);
        expect(fix('مر\u200Bحبا\uFEFF بك')).toBe('مرحبا بك');
    });

    it('reports a zero-width space at the start of a line without a fix', () => {
        const message =
            'Remove the zero-width space (U+200B) unless it is there on purpose: at the start of a line it can keep Markdown from reading the line as a heading or a list.';
        expect(reported('\u200B# ليس عنوانا')).toEqual([{ start: 0, message, fixed: false }]);
        expect(reported('نص\n  \u200B- ليس قائمة')).toEqual([{ start: 5, message, fixed: false }]);
        expect(fix('\u200B# ليس عنوانا')).toBe('\u200B# ليس عنوانا');
        expect(check('`\u200B` نص')).toEqual([]);
    });

    it('keeps joiners and non-joiners', () => {
        expect(check('ه\u200Dـ و می\u200Cخواهم')).toEqual([]);
    });

    it('reports overrides without a fix', () => {
        expect(reported('ملف \u202Etxt.exe\u202C')).toEqual([
            {
                start: 4,
                message:
                    'Avoid the right-to-left override (U+202E): readers see the text in a different order than it is stored.',
                fixed: false,
            },
        ]);
    });

    it('reports openers that are never closed', () => {
        expect(reported('اسم \u2067علي')).toEqual([
            {
                start: 4,
                message: 'This right-to-left isolate (U+2067) is never closed.',
                fixed: false,
            },
        ]);
        expect(reported('اسم \u202Dعلي')).toEqual([
            {
                start: 4,
                message:
                    'Avoid the left-to-right override (U+202D): readers see the text in a different order than it is stored.',
                fixed: false,
            },
            {
                start: 4,
                message: 'This left-to-right override (U+202D) is never closed.',
                fixed: false,
            },
        ]);
    });

    it('reports closers with nothing to close', () => {
        expect(reported('نص\u202C و\u2069')).toEqual([
            {
                start: 2,
                message:
                    'This pop directional formatting (U+202C) has no embedding or override to close.',
                fixed: false,
            },
            {
                start: 5,
                message: 'This pop directional isolate (U+2069) has no isolate to close.',
                fixed: false,
            },
        ]);
    });

    it('does not let a pop directional formatting close an isolate', () => {
        expect(reported('نص \u2067أ\u202C').map(({ start }) => start)).toEqual([3, 5]);
    });

    it('reports embeddings that an isolate closes', () => {
        expect(reported('نص \u2066\u202Bأ\u2069')).toEqual([
            {
                start: 4,
                message: 'This right-to-left embedding (U+202B) is never closed.',
                fixed: false,
            },
        ]);
    });

    it('closes everything at the end of a paragraph', () => {
        expect(reported('نص \u2067أ\nب\u2069').map(({ start }) => start)).toEqual([3, 7]);
    });

    it('reports controls in protected spans but never removes characters there', () => {
        expect(check('شغّل `a\u200Bb` و `\u200Fب`')).toEqual([]);
        expect(reported('شغّل `\u202Eabc\u202C`').map(({ start }) => start)).toEqual([6]);
    });

    it('ignores text without Arabic', () => {
        expect(check('Hello\u200Bworld \u202Eabc')).toEqual([]);
    });
});
