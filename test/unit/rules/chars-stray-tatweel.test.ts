import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, strayTatweel } from '../../../src/index.ts';

// Tatweel and diacritics are written as escapes so a reviewer can see them.
const T = '\u0640';
const FATHA = '\u064E';

const rules = [strayTatweel];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('chars/stray-tatweel', () => {
    it('is registered', () => {
        expect(getRule('chars/stray-tatweel')).toBe(strayTatweel);
        expect(allRules).toContain(strayTatweel);
    });

    it('passes decorative tatweel between joining letters', () => {
        expect(check(`ك${T}تاب جم${T}${T}${T}يل`)).toEqual([]);
    });

    it('passes abbreviations such as the Hijri year', () => {
        expect(check(`سنة 1445 ه${T}`)).toEqual([]);
    });

    it('reports a tatweel at the start of a word', () => {
        expect(check(`${T}مرحبا`)).toEqual([
            {
                ruleId: 'chars/stray-tatweel',
                severity: 'warning',
                start: 0,
                end: 1,
                line: 1,
                column: 1,
                endLine: 1,
                endColumn: 2,
                message: `Remove the stray tatweel "${T}": it is not stretching a letter.`,
                fix: { start: 0, end: 1, text: '' },
            },
        ]);
    });

    it('fixes tatweel after spaces, digits, Latin letters and non-joining letters', () => {
        expect(fix(`مرحبا ${T}${T}بك`)).toBe('مرحبا بك');
        expect(fix(`عدد 5${T} وA${T} فقط`)).toBe('عدد 5 وA فقط');
        expect(fix(`دا${T}ر و${T}رد`)).toBe('دار ورد');
    });

    it('looks past diacritics on the letter before', () => {
        expect(check(`ك${FATHA}${T}تب`)).toEqual([]);
        expect(fix(`ا${FATHA}${T}ب`)).toBe(`ا${FATHA}ب`);
    });

    it('leaves a tatweel that carries a diacritic alone', () => {
        expect(check(`الفتحة ${T}${FATHA} فوق الحرف`)).toEqual([]);
    });

    it('leaves protected spans alone', () => {
        expect(check(`شغّل \`${T}x\` الآن`)).toEqual([]);
    });
});
