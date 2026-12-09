import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, presentationForms } from '../../../src/index.ts';

// Presentation forms look like regular letters, so tests write them as escapes.
// "مرحبا" reshaped: meem initial, reh final, hah initial, beh medial, alef final.
const MARHABA_RESHAPED = '\uFEE3\uFEAE\uFEA3\uFE92\uFE8E';
const LAM_ALEF = '\uFEFB';

const rules = [presentationForms];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('chars/presentation-forms', () => {
    it('is registered', () => {
        expect(getRule('chars/presentation-forms')).toBe(presentationForms);
        expect(allRules).toContain(presentationForms);
    });

    it('passes text written with regular letters', () => {
        expect(check('مرحبا لا بأس')).toEqual([]);
    });

    it('reports each run of presentation forms once', () => {
        expect(check(`قال ${MARHABA_RESHAPED} لهم`)).toEqual([
            {
                ruleId: 'chars/presentation-forms',
                severity: 'error',
                start: 4,
                end: 9,
                line: 1,
                column: 5,
                endLine: 1,
                endColumn: 10,
                message: `Arabic presentation forms in "${MARHABA_RESHAPED}" (usually left by reshaping): use the regular letters "مرحبا".`,
                fix: { start: 4, end: 9, text: 'مرحبا' },
            },
        ]);
    });

    it('fixes runs to their NFKC letters, including ligatures', () => {
        expect(fix(`${MARHABA_RESHAPED} ${LAM_ALEF} بأس`)).toBe('مرحبا لا بأس');
        expect(fix(`س${MARHABA_RESHAPED}ع`)).toBe('سمرحباع');
    });

    it('leaves ornate parentheses, honorifics and word ligatures alone', () => {
        expect(check('\uFD3Eقال\uFD3F')).toEqual([]);
        expect(check('محمد \uFDFA')).toEqual([]);
        expect(check('\uFDFD السعر 5 \uFDFC')).toEqual([]);
    });

    it('leaves noncharacters in the block alone', () => {
        expect(check('مرحبا \uFDD0')).toEqual([]);
    });

    it('leaves the byte order mark to the bidi rules', () => {
        expect(check('\uFEFFمرحبا')).toEqual([]);
    });

    it('leaves protected spans alone', () => {
        expect(check(`شغّل \`${MARHABA_RESHAPED}\` الآن`)).toEqual([]);
    });
});
