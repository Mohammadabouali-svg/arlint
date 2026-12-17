import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

interface Lookalike {
    readonly name: string;
    readonly arabic: string;
    readonly arabicName: string;
}

// Persian and Urdu letters that look like (or stand in for) an Arabic letter.
const LOOKALIKES: ReadonlyMap<string, Lookalike> = new Map([
    ['\u06A9', { name: 'Persian kaf', arabic: '\u0643', arabicName: 'kaf' }],
    ['\u06AA', { name: 'swash kaf', arabic: '\u0643', arabicName: 'kaf' }],
    ['\u06CC', { name: 'Persian yeh', arabic: '\u064A', arabicName: 'yeh' }],
    ['\u06C1', { name: 'Urdu heh goal', arabic: '\u0647', arabicName: 'heh' }],
    ['\u06BE', { name: 'Urdu heh doachashmee', arabic: '\u0647', arabicName: 'heh' }],
    ['\u06C3', { name: 'Urdu teh marbuta goal', arabic: '\u0629', arabicName: 'teh marbuta' }],
]);

const PERSIAN_YEH = '\u06CC';
const ALEF_MAKSURA = '\u0649';

/**
 * Letters Arabic doesn't use: their presence means the text is Persian (پ چ ژ گ), Urdu
 * (ٹ ڈ ڑ ں ے) or Kurdish (ە ێ ۆ ڕ ڵ), not Arabic. Veh (ڤ U+06A4) is left out: Arabic writes
 * it in loanwords such as ڤيتامين.
 */
const NOT_ARABIC =
    /[\u067E\u0686\u0698\u06AF\u0679\u0688\u0691\u06BA\u06D2\u06D5\u06CE\u06C6\u0695\u06B5]/;
/**
 * What only Arabic text has: kaf, yeh, teh marbuta and alef maksura, which Persian, Urdu and
 * Kurdish write with other letters, or a word with the definite article ال.
 */
const ARABIC_EVIDENCE = /[\u0643\u064A\u0629\u0649]|(?<![\p{L}\p{M}])\u0627\u0644\p{L}/u;
const ARABIC = /\p{Script=Arabic}/u;
const LETTER = /\p{L}/u;
const MARK = /\p{M}/u;

const hex = (ch: string): string =>
    `U+${ch.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`;

/**
 * Persian and Urdu letters in Arabic text: `ک` for `ك`, `ی` for `ي`, `ہ` `ھ` for `ه`, `ۃ` for
 * `ة`. They look alike but break search, sorting and spell checking. Persian yeh is only fixed
 * inside a word: at the end of a word it renders without dots, so it could mean `ي` or `ى` and
 * is reported without a fix. Text with letters Arabic doesn't use (`پ` `چ` `ژ` `گ`, Urdu and
 * Kurdish letters) is taken to be Persian, Urdu or Kurdish and left alone. Text with nothing
 * else that only Arabic uses, such as the language names `فارسی` and `کوردی`, could be either,
 * so it is reported without a fix.
 */
export const lookalikeLetters: Rule = {
    id: 'chars/lookalikes',
    description: 'Use Arabic letters instead of look-alike Persian and Urdu letters.',
    severity: 'error',
    fixable: true,
    check({ text, syntax }) {
        const reports: RuleReport[] = [];
        if (NOT_ARABIC.test(text)) return reports;
        let mask: boolean[] | undefined;
        let arabic: boolean | undefined;

        for (let i = 0; i < text.length; i++) {
            const ch = text.charAt(i);
            const lookalike = LOOKALIKES.get(ch);
            if (!lookalike) continue;
            mask ??= protectedMask(text, syntax);
            if (mask[i]) continue;
            arabic ??= ARABIC_EVIDENCE.test(unprotected(text, mask));

            const label = `${lookalike.name} "${ch}" (${hex(ch)})`;
            if (ch === PERSIAN_YEH && !joinsNext(text, i)) {
                reports.push({
                    start: i,
                    end: i + 1,
                    message: `${label} at the end of a word: use the Arabic yeh "${lookalike.arabic}" (${hex(lookalike.arabic)}) or alef maksura "${ALEF_MAKSURA}" (${hex(ALEF_MAKSURA)}).`,
                });
                continue;
            }
            const use = `use the Arabic ${lookalike.arabicName} "${lookalike.arabic}" (${hex(lookalike.arabic)})`;
            if (!arabic) {
                reports.push({
                    start: i,
                    end: i + 1,
                    message: `${label}: ${use} if this text is Arabic. Nothing else in it shows that it isn't Persian or Kurdish, such as a language name.`,
                });
                continue;
            }
            reports.push({
                start: i,
                end: i + 1,
                message: `${label}: ${use}.`,
                fix: { start: i, end: i + 1, text: lookalike.arabic },
            });
        }

        return reports;
    },
};

// The text with protected spans blanked out, so code and URLs don't count as evidence.
function unprotected(text: string, mask: readonly boolean[]): string {
    return text
        .split('')
        .map((ch, i) => (mask[i] ? ' ' : ch))
        .join('');
}

// Whether an Arabic letter follows (skipping diacritics), so the letter at `i` isn't word-final.
function joinsNext(text: string, i: number): boolean {
    let j = i + 1;
    while (j < text.length && MARK.test(text.charAt(j))) j++;
    const next = text.charAt(j);
    return ARABIC.test(next) && LETTER.test(next);
}
