import { protectedMask } from '../core/protected.ts';
import type { Rule, RuleReport } from '../core/types.ts';

type DigitSystem = 'western' | 'arabic-indic' | 'persian';

const SYSTEMS: readonly {
    readonly system: DigitSystem;
    readonly zero: number;
    readonly name: string;
}[] = [
    { system: 'western', zero: 0x30, name: 'Western' },
    { system: 'arabic-indic', zero: 0x660, name: 'Arabic-Indic' },
    { system: 'persian', zero: 0x6f0, name: 'Persian' },
];

const LATIN = /\p{Script=Latin}/u;
const SPACE = /\s/;

interface DigitRun {
    readonly start: number;
    readonly end: number;
    readonly systems: ReadonlySet<DigitSystem>;
}

/**
 * Western (0-9), Arabic-Indic (٠-٩) and Persian (۰-۹) digits mixed in one string. Arabic-Indic
 * and Persian digits count together; numbers that don't match the side most digits use are
 * converted to Western or Arabic-Indic digits (never Persian). A tie is reported without a fix. Digits in words with Latin letters (`MP3`,
 * `v2.0`) and in protected spans (placeholders, URLs, code) are left alone and not counted.
 */
export const mixedDigits: Rule = {
    id: 'digits/mixed',
    description: 'Use one digit system per string: Western 0-9 or Arabic-Indic ٠-٩.',
    severity: 'warning',
    fixable: true,
    check({ text }) {
        const runs = digitRuns(text);
        const counts = new Map<DigitSystem, number>();
        for (const run of runs) {
            for (let i = run.start; i < run.end; i++) {
                const system = systemOf(text.charCodeAt(i));
                if (system) counts.set(system.system, (counts.get(system.system) ?? 0) + 1);
            }
        }
        if (counts.size < 2) return [];

        // Persian digits count with Arabic-Indic ones, and Arabic text converts them to Arabic-Indic.
        const western = counts.get('western') ?? 0;
        const eastern = (counts.get('arabic-indic') ?? 0) + (counts.get('persian') ?? 0);
        const target: DigitSystem | undefined =
            western > eastern ? 'western' : eastern > western ? 'arabic-indic' : undefined;
        // A tie is a judgment call: report against the first number's digits, without a fix.
        const reference = target ?? (runs[0]?.systems.has('western') ? 'western' : 'arabic-indic');
        const targetInfo = SYSTEMS.find((s) => s.system === reference);
        if (!targetInfo) return [];

        const reports: RuleReport[] = [];
        for (const run of runs) {
            if (run.systems.size === 1 && run.systems.has(targetInfo.system)) continue;
            const original = text.slice(run.start, run.end);
            const converted = convert(original, targetInfo.zero);
            reports.push({
                start: run.start,
                end: run.end,
                message: target
                    ? `Mixed digit systems: write "${original}" as "${converted}" to match the other numbers.`
                    : `Mixed digit systems: "${original}" doesn't match the ${targetInfo.name} digits used before it.`,
                ...(target ? { fix: { start: run.start, end: run.end, text: converted } } : {}),
            });
        }
        return reports;
    },
};

function systemOf(code: number): (typeof SYSTEMS)[number] | undefined {
    return SYSTEMS.find(({ zero }) => code >= zero && code <= zero + 9);
}

function convert(digits: string, zero: number): string {
    let out = '';
    for (let i = 0; i < digits.length; i++) {
        const system = systemOf(digits.charCodeAt(i));
        out += system ? String.fromCharCode(zero + digits.charCodeAt(i) - system.zero) : digits[i];
    }
    return out;
}

// Maximal runs of digits that count: not protected and not part of a word with Latin letters.
function digitRuns(text: string): DigitRun[] {
    const mask = protectedMask(text);
    const latinWord = Array.from<boolean>({ length: text.length }).fill(false);
    for (let start = 0; start < text.length;) {
        let end = start;
        while (end < text.length && !SPACE.test(text.charAt(end))) end++;
        const word = text.slice(start, end);
        if (LATIN.test(word)) latinWord.fill(true, start, end);
        start = end + 1;
    }

    const runs: DigitRun[] = [];
    let run: { start: number; systems: Set<DigitSystem> } | undefined;
    for (let i = 0; i <= text.length; i++) {
        const system =
            i < text.length && !mask[i] && !latinWord[i] ? systemOf(text.charCodeAt(i)) : undefined;
        if (system) {
            run ??= { start: i, systems: new Set() };
            run.systems.add(system.system);
        } else if (run) {
            runs.push({ start: run.start, end: i, systems: run.systems });
            run = undefined;
        }
    }
    return runs;
}
