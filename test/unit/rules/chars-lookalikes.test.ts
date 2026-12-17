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
        expect(check(`${PERSIAN_KAF}تاب جديد`)).toEqual([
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
        expect(fix(`${HEH_GOAL}ذا ${HEH_DOACHASHMEE}و مدرس${TEH_MARBUTA_GOAL} المدينة`)).toBe(
            'هذا هو مدرسة المدينة'
        );
    });

    it('fixes a Persian yeh inside a word, past diacritics', () => {
        expect(fix(`ب${PERSIAN_YEH}ت كبير`)).toBe('بيت كبير');
        expect(fix(`ب${PERSIAN_YEH}\u064Eت كبير`)).toBe('بي\u064Eت كبير');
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

    it('leaves Kurdish text alone', () => {
        // ە ێ ۆ ڕ ڵ: Sorani letters that Arabic doesn't use.
        for (const letter of ['\u06D5', '\u06CE', '\u06C6', '\u0695', '\u06B5']) {
            expect(check(`${PERSIAN_KAF}ورد${PERSIAN_YEH} كبير ${letter}`)).toEqual([]);
        }
        // کوردیی ناوەندی (Central Kurdish) and ھەولێر (Erbil).
        expect(
            check(`${PERSIAN_KAF}ورد${PERSIAN_YEH}${PERSIAN_YEH} ناو\u06D5ند${PERSIAN_YEH}`)
        ).toEqual([]);
        expect(check(`${HEH_DOACHASHMEE}\u06D5ول\u06CEر`)).toEqual([]);
    });

    it('still fixes Arabic text that writes veh in a loanword', () => {
        expect(fix(`\u06A4يتامين ${PERSIAN_KAF}بير`)).toBe('\u06A4يتامين كبير');
    });

    it('reports words with nothing that shows they are Arabic without a fix', () => {
        // فارسی and کوردی, as a language picker shows them.
        const persian = check(`فارس${PERSIAN_YEH}`);
        const kurdish = check(`${PERSIAN_KAF}ورد${PERSIAN_YEH}`);
        expect(kurdish).toMatchObject([
            {
                start: 0,
                message:
                    'Persian kaf "\u06A9" (U+06A9): use the Arabic kaf "\u0643" (U+0643) if this text is Arabic. Nothing else in it shows that it isn\'t Persian or Kurdish, such as a language name.',
            },
            { start: 4 },
        ]);
        expect([...persian, ...kurdish].every((finding) => finding.fix === undefined)).toBe(true);
        expect(fix(`${PERSIAN_KAF}ورد${PERSIAN_YEH}`)).toBe(`${PERSIAN_KAF}ورد${PERSIAN_YEH}`);
        expect(fix(`ب${PERSIAN_YEH}ت`)).toBe(`ب${PERSIAN_YEH}ت`);
    });

    it('takes the definite article or an Arabic-only letter as evidence, outside code', () => {
        expect(fix(`ب${PERSIAN_YEH}ت الكتاب`)).toBe('بيت الكتاب');
        expect(fix(`ب${PERSIAN_YEH}ت العرب`)).toBe('بيت العرب');
        expect(fix(`ب${PERSIAN_YEH}ت \`كي\``)).toBe(`ب${PERSIAN_YEH}ت \`كي\``);
    });

    it('leaves protected spans alone', () => {
        expect(check(`افتح \`${PERSIAN_KAF}\` الآن`)).toEqual([]);
    });
});
