import { describe, expect, it } from 'vitest';
import { allRules, fixText, getRule, lint, repeatedSpaces } from '../../../src/index.ts';

const rules = [repeatedSpaces];
const check = (text: string) => lint(text, { rules });
const fix = (text: string) => fixText(text, { rules }).output;

describe('chars/repeated-spaces', () => {
    it('is registered', () => {
        expect(getRule('chars/repeated-spaces')).toBe(repeatedSpaces);
        expect(allRules).toContain(repeatedSpaces);
    });

    it('passes single spaces', () => {
        expect(check('مرحبا بك في الموقع')).toEqual([]);
    });

    it('reports repeated spaces between words', () => {
        expect(check('مرحبا   بك')).toEqual([
            {
                ruleId: 'chars/repeated-spaces',
                severity: 'warning',
                start: 5,
                end: 8,
                line: 1,
                column: 6,
                endLine: 1,
                endColumn: 9,
                message: 'Use a single space instead of 3 spaces.',
                fix: { start: 5, end: 8, text: ' ' },
            },
        ]);
    });

    it('fixes every run in the text', () => {
        expect(fix('مرحبا  بك  في   الموقع')).toBe('مرحبا بك في الموقع');
    });

    it('leaves leading, trailing and line-edge spaces alone', () => {
        expect(check('  مرحبا')).toEqual([]);
        expect(check('مرحبا  ')).toEqual([]);
        expect(check('سطر أول  \nسطر ثان')).toEqual([]);
        expect(check('قائمة:\n    عنصر')).toEqual([]);
    });

    it('leaves tabs and protected spans alone', () => {
        expect(check('مرحبا\t\tبك')).toEqual([]);
        expect(check('شغّل `a  b` الآن')).toEqual([]);
    });
});
