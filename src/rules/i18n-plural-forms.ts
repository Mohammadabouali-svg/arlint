import type { Rule, RuleReport } from '../core/types.ts';

/** The CLDR plural categories of Arabic, in order. */
const ARABIC_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
type Form = (typeof ARABIC_FORMS)[number];
/** In Arabic, the exact values 0, 1 and 2 are the zero, one and two forms. */
const EXACT: Readonly<Record<string, Form>> = { '=0': 'zero', '=1': 'one', '=2': 'two' };

const PLURAL_START = /^\{\s*([\p{L}\p{N}_]+)\s*,\s*plural\s*,/u;
const OFFSET = /^\s*offset:\s*\d+/u;
const SELECTOR = /^\s*(=\d+|[\p{L}_]+)\s*\{/u;
const CLOSE = /^\s*\}/u;
const SUFFIX = /^(.*)_(zero|one|two|few|many|other)$/;

/**
 * The base of an i18next plural key, such as `items` for `items_one` or `items_few`, or the
 * key itself when it has no plural suffix. Keys that share a base are one plural.
 */
export function pluralBase(key: string): string {
    return SUFFIX.exec(key)?.[1] ?? key;
}

interface Plural {
    readonly start: number;
    readonly end: number;
    readonly forms: ReadonlySet<string>;
}

/** The index just after the `}` that closes the `{` at `open`, or -1. */
function closingBrace(text: string, open: number): number {
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text.charAt(i) === '{') depth++;
        else if (text.charAt(i) === '}' && --depth === 0) return i + 1;
    }
    return -1;
}

/** Parses the ICU plural that starts at `start`, or returns undefined if there is none. */
function parsePlural(text: string, start: number): Plural | undefined {
    const head = PLURAL_START.exec(text.slice(start));
    if (!head) return undefined;
    let i = start + head[0].length;
    i += OFFSET.exec(text.slice(i))?.[0].length ?? 0;
    const forms = new Set<string>();
    for (;;) {
        const close = CLOSE.exec(text.slice(i));
        if (close) return { start, end: i + close[0].length, forms };
        const selector = SELECTOR.exec(text.slice(i));
        if (!selector) return undefined;
        const name = String(selector[1]);
        forms.add(EXACT[name] ?? name);
        const end = closingBrace(text, i + selector[0].length - 1);
        if (end === -1) return undefined;
        i = end;
    }
}

/** Every ICU plural in a message, nested ones included. */
function findPlurals(text: string): Plural[] {
    const plurals: Plural[] = [];
    for (let i = text.indexOf('{'); i !== -1; i = text.indexOf('{', i + 1)) {
        const plural = parsePlural(text, i);
        if (plural) plurals.push(plural);
    }
    return plurals;
}

const missingForms = (has: (form: Form) => boolean): Form[] =>
    ARABIC_FORMS.filter((form) => !has(form));

/**
 * Plurals without the six forms Arabic uses: zero, one, two, few, many and other. Checks ICU
 * plurals (`{count, plural, ...}`, where `=0`, `=1` and `=2` count as zero, one and two),
 * i18next plural keys (`items_one`, `items_other`, ...), and translations that drop the
 * plural the source text uses. Writing the missing forms needs a translator, so there is no
 * fix.
 */
export const pluralForms: Rule = {
    id: 'i18n/plural-forms',
    description: 'Give plurals the six Arabic forms: zero, one, two, few, many and other.',
    severity: 'warning',
    fixable: false,
    check({ text, path, source, keys, sourceKeys }) {
        const reports: RuleReport[] = [];
        const plurals = findPlurals(text);

        for (const plural of plurals) {
            const missing = missingForms((form) => plural.forms.has(form));
            if (missing.length === 0) continue;
            reports.push({
                start: plural.start,
                end: plural.end,
                message: `This plural is missing the Arabic forms ${missing.join(', ')}.`,
            });
        }
        if (plurals.length === 0 && source !== undefined && findPlurals(source).length > 0) {
            reports.push({
                start: 0,
                end: text.length,
                message: 'The source text uses a plural; give this text the six Arabic forms too.',
            });
        }

        if (path === undefined) return reports;
        const suffix = SUFFIX.exec(path);
        if (suffix) {
            // i18next plural keys: report once per plural, on the first key it has.
            const base = String(suffix[1]);
            const has = (form: Form): boolean => keys.has(`${base}_${form}`);
            const first = ARABIC_FORMS.find(has);
            const missing = missingForms(has);
            if (first === suffix[2] && missing.length > 0 && !base.endsWith('_ordinal')) {
                reports.push({
                    start: 0,
                    end: text.length,
                    message: `The plural "${base}" is missing the Arabic forms ${missing.join(', ')}.`,
                });
            }
        } else if (ARABIC_FORMS.some((form) => sourceKeys.has(`${path}_${form}`))) {
            reports.push({
                start: 0,
                end: text.length,
                message: `The source file has plural keys for "${path}"; give it the six Arabic forms (${path}_zero ... ${path}_other).`,
            });
        }

        return reports;
    },
};
