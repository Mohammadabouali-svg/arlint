import { findPlaceholders, type Placeholder } from '../core/placeholders.ts';
import type { Rule, RuleReport } from '../core/types.ts';

function byName(placeholders: readonly Placeholder[]): Map<string, Placeholder[]> {
    const groups = new Map<string, Placeholder[]>();
    for (const placeholder of placeholders) {
        const group = groups.get(placeholder.name);
        if (group) group.push(placeholder);
        else groups.set(placeholder.name, [placeholder]);
    }
    return groups;
}

/** i18next plural keys for the forms Arabic writes without a number: `_zero`, `_one`, `_two`. */
const NUMBERLESS_FORM = /_(?:zero|one|two)$/;
/** The count placeholder of an i18next plural. */
const COUNT = new Set(['{{count}}', '{count}']);

/**
 * Placeholders that differ from the source-language text of the same key: missing, added,
 * renamed or translated (`{{name}}` becoming `{{الاسم}}`). Positional printf placeholders
 * (`%s`) must also appear as many times as in the source. Arabic writes the zero, one and two
 * forms without a number (`عنصر واحد`, `عنصران`), so the `_zero`, `_one` and `_two` plural
 * keys may drop the count; ICU branches already may, since the plural argument is the count.
 * Needs a source file, such as `en.json` next to `ar.json`; renaming needs judgment, so there
 * is no fix.
 */
export const placeholderDrift: Rule = {
    id: 'i18n/placeholders',
    description: 'Keep the placeholders of the source text, such as {{name}}, {count} and %s.',
    severity: 'error',
    fixable: false,
    check({ text, path, source }) {
        if (source === undefined) return [];
        const expected = byName(findPlaceholders(source));
        const actual = byName(findPlaceholders(text));
        const numberless = path !== undefined && NUMBERLESS_FORM.test(path);
        const reports: RuleReport[] = [];

        for (const [name, wanted] of expected) {
            const have = actual.get(name)?.length ?? 0;
            if (have === 0 && numberless && COUNT.has(name)) continue;
            const needed = wanted[0]?.positional ? wanted.length : 1;
            if (have >= needed) continue;
            reports.push({
                start: 0,
                end: text.length,
                message:
                    have === 0
                        ? `The placeholder "${name}" from the source text is missing.`
                        : `The source text has "${name}" ${needed} times; this text has it ${have}.`,
            });
        }
        for (const [name, found] of actual) {
            const wanted = expected.get(name);
            const allowed =
                wanted === undefined ? 0 : found[0]?.positional ? wanted.length : found.length;
            for (const extra of found.slice(allowed)) {
                reports.push({
                    start: extra.start,
                    end: extra.end,
                    message:
                        wanted === undefined
                            ? `The placeholder "${name}" isn't in the source text.`
                            : `The placeholder "${name}" appears more often than in the source text.`,
                });
            }
        }

        return reports.toSorted((a, b) => a.start - b.start);
    },
};
