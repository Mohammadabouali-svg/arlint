import type { FileReport, Rule } from '../core/types.ts';
import { pluralBase } from './i18n-plural-forms.ts';

/** The key path one level up: `a.b` for `a.b.c` and `a` for `a[2]`; `''` at the top. */
function parentPath(path: string): string {
    const cut = Math.max(path.lastIndexOf('.'), path.lastIndexOf('['));
    return cut < 0 ? '' : path.slice(0, cut);
}

/**
 * Keys of the source-language file that the Arabic file lacks. Plural keys count by their
 * base, so `items_one` in the source is there when the Arabic file has any form of `items`,
 * such as `items_few`. A missing key is reported at the nearest object above it that the
 * file has (`settings` for `settings.theme`), or else at the start of the file. Only keys
 * with string values count, and an empty string counts as there: some setups use `""` on
 * purpose to fall back to the source text.
 */
export const missingKeys: Rule = {
    id: 'i18n/missing-keys',
    description: 'Add the keys that the source-language file has and this file lacks.',
    severity: 'error',
    fixable: false,
    scope: 'translation',
    check: () => [],
    checkFile({ keys, sourceKeys, values }) {
        const present = new Set([...keys].map(pluralBase));
        const missing = new Map<string, string[]>();
        for (const key of [...sourceKeys].toSorted()) {
            const base = pluralBase(key);
            if (!present.has(base)) missing.set(base, [...(missing.get(base) ?? []), key]);
        }

        const reports: FileReport[] = [];
        for (const [base, sourceKeysOfBase] of missing) {
            let parent = parentPath(base);
            while (parent !== '' && !values.has(parent)) parent = parentPath(parent);
            const start = values.get(parent)?.start ?? 0;
            const plural = sourceKeysOfBase.join(', ');
            reports.push({
                start,
                end: start,
                path: base,
                message:
                    plural === base
                        ? `Missing key "${base}": the source file has it and this file doesn't.`
                        : `Missing plural "${base}": the source file has ${plural} and this file has none of its forms.`,
            });
        }
        return reports;
    },
};
