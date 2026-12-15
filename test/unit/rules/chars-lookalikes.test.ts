import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, lookalikeLetters } from '../../../src/index.ts';

// Look-alike letters are written as escapes so a reviewer can tell them apart.
const PERSIAN_KAF = '\u06A9';
const SWASH_KAF = '\u06AA';
const PERSIAN_YEH = '\u06CC';
const HEH_GOAL = '\u06C1';
const HEH_DOACHASHMEE = '\u06BE';
const TEH_MARBUTA_GOAL = '\u06C3';

const rules = [lookalikeLetters];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('chars/lookalikes', () => {
    it('is registered', () => {
        expect(getRule('chars/lookalikes')).toBe(lookalikeLetters);
        expect(allRules).toContain(lookalikeLetters);
    });

    it('passes text written with Arabic letters', () => {
        expect(check('كتاب في مكتبة على الرف')).toEqual([]);
    });

    it('reports a Persian kaf', () => {
        expect(check(`${PERSIAN_KAF}تاب`)).toEqual([
            {
                ruleId: 'chars/lookalikes',
                severity: 'error',
                start: 0,
                end: 1,
                line: 1,
                column: 1,
                endLine: 1,
                endColumn: 2,
                message: 'Persian kaf "\u06A9" (U+06A9): use the Arabic kaf "\u0643" (U+0643).',
                fix: { start: 0, end: 1, text: '\u0643' },
            },
        ]);
    });

    it('fixes kaf, heh and teh marbuta forms', () => {
        expect(fix(`م${PERSIAN_KAF}تبة و${SWASH_KAF}تاب`)).toBe('مكتبة وكتاب');
        expect(fix(`${HEH_GOAL}ذا ${HEH_DOACHASHMEE}و مدرس${TEH_MARBUTA_GOAL}`)).toBe(
            'هذا هو مدرسة'
        );
    });

    it('fixes a Persian yeh inside a word, past diacritics', () => {
        expect(fix(`ب${PERSIAN_YEH}ت`)).toBe('بيت');
        expect(fix(`ب${PERSIAN_YEH}\u064Eت`)).toBe('بي\u064Eت');
    });

    it('reports a word-final Persian yeh without a fix', () => {
        const findings = check(`ف${PERSIAN_YEH} البيت`);
        expect(findings).toMatchObject([
            {
                start: 1,
                message:
                    'Persian yeh "\u06CC" (U+06CC) at the end of a word: use the Arabic yeh "\u064A" (U+064A) or alef maksura "\u0649" (U+0649).',
            },
        ]);
        expect(findings[0]?.fix).toBeUndefined();
        expect(fix(`عل${PERSIAN_YEH}`)).toBe(`عل${PERSIAN_YEH}`);
    });

    it('leaves Persian and Urdu text alone', () => {
        expect(check(`${PERSIAN_KAF}تاب \u067Eدر`)).toEqual([]);
        expect(check(`${PERSIAN_KAF}\u06AFا\u0647`)).toEqual([]);
        expect(check(`${HEH_GOAL}\u06D2`)).toEqual([]);
    });

    it('leaves protected spans alone', () => {
        expect(check(`افتح \`${PERSIAN_KAF}\` الآن`)).toEqual([]);
    });
});
