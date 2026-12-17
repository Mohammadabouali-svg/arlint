import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport, TextRange } from '../core/types.ts';

type DigitSystem = 'western' | 'arabic-indic' | 'persian';

const ZERO: Readonly<Record<DigitSystem, number>> = {
    western: 0x30,
    'arabic-indic': 0x660,
    persian: 0x6f0,
};
const NAME: Readonly<Record<DigitSystem, string>> = {
    western: 'Western',
    'arabic-indic': 'Arabic-Indic',
    persian: 'Persian',
};
const SYSTEMS: readonly DigitSystem[] = ['western', 'arabic-indic', 'persian'];

const LATIN = /\p{Script=Latin}/u;
const SPACE = /\s/;

interface DigitRun {
    readonly start: number;
    readonly end: number;
    /** The system of each digit in the run, in order. */
    readonly digits: readonly DigitSystem[];
}

/**
 * Western (0-9), Arabic-Indic (٠-٩) and Persian (۰-۹) digits mixed in one string. Arabic-Indic
 * and Persian digits count together; numbers that don't match the side most digits use are
 * converted to Western or Arabic-Indic digits (never Persian). A tie is reported without a
 * fix. Digits in words with Latin letters (`MP3`, `v2.0`) and in protected spans
 * (placeholders, URLs, code) are left alone and not counted.
 */
export const mixedDigits: Rule = {
    id: 'digits/mixed',
    description: 'Use one digit system per string: Western 0-9 or Arabic-Indic ٠-٩.',
    severity: 'warning',
    fixable: true,
    check({ text, syntax }) {
        const runs = digitRuns(text, syntax);
        const counts = new Map<DigitSystem, number>();
        for (const system of runs.flatMap((run) => run.digits)) {
            counts.set(system, (counts.get(system) ?? 0) + 1);
        }
        if (counts.size < 2) return [];

        // Persian digits count with Arabic-Indic ones, and Arabic text converts them to Arabic-Indic.
        const western = counts.get('western') ?? 0;
        const eastern = (counts.get('arabic-indic') ?? 0) + (counts.get('persian') ?? 0);
        const target: DigitSystem | undefined =
            western > eastern ? 'western' : eastern > western ? 'arabic-indic' : undefined;
        // A tie is a judgment call: report against the first number's digits, without a fix.
        const reference: DigitSystem =
            target ?? (runs[0]?.digits[0] === 'western' ? 'western' : 'arabic-indic');

        const reports: RuleReport[] = [];
        for (const run of runs) {
            if (run.digits.every((system) => system === reference)) continue;
            const original = text.slice(run.start, run.end);
            const converted = convert(original, run.digits, reference);
            reports.push({
                start: run.start,
                end: run.end,
                message: target
                    ? `Mixed digit systems: write "${original}" as "${converted}" to match the other numbers.`
                    : `Mixed digit systems: "${original}" doesn't match the ${NAME[reference]} digits used before it.`,
                ...(target ? { fix: { start: run.start, end: run.end, text: converted } } : {}),
            });
        }
        return reports;
    },
};

function systemOf(code: number): DigitSystem | undefined {
    return SYSTEMS.find((system) => code >= ZERO[system] && code <= ZERO[system] + 9);
}

function convert(digits: string, systems: readonly DigitSystem[], to: DigitSystem): string {
    return systems
        .map((from, i) => String.fromCharCode(ZERO[to] + digits.charCodeAt(i) - ZERO[from]))
        .join('');
}

// Maximal runs of digits that count: not protected and not part of a word with Latin letters.
function digitRuns(text: string, syntax: readonly TextRange[] = []): DigitRun[] {
    const mask = protectedMask(text, syntax);
    const latinWord = Array.from<boolean>({ length: text.length }).fill(false);
    for (let start = 0; start < text.length;) {
        let end = start;
        while (end < text.length && !SPACE.test(text.charAt(end))) end++;
        if (LATIN.test(text.slice(start, end))) latinWord.fill(true, start, end);
        start = end + 1;
    }

    const runs: DigitRun[] = [];
    let run: { start: number; digits: DigitSystem[] } | undefined;
    for (let i = 0; i <= text.length; i++) {
        const system =
            i < text.length && !mask[i] && !latinWord[i] ? systemOf(text.charCodeAt(i)) : undefined;
        if (system) {
            run ??= { start: i, digits: [] };
            run.digits.push(system);
        } else if (run) {
            runs.push({ start: run.start, end: i, digits: run.digits });
            run = undefined;
        }
    }
    return runs;
}
