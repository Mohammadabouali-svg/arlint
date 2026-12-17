import type { Rule } from '../core/types.ts';
import { pluralBase } from './i18n-plural-forms.ts';

/**
 * Keys of the Arabic file that the source-language file no longer has, usually left behind
 * when a key was renamed or removed. Plural keys count by their base, so the Arabic forms
 * `items_zero`, `items_two`, `items_few` and `items_many` aren't extra when the source has
 * `items_one` and `items_other`. Only keys with string values count. Reported at the string.
 */
export const extraKeys: Rule = {
    id: 'i18n/extra-keys',
    description: 'Remove keys that the source-language file no longer has.',
    severity: 'warning',
    fixable: false,
    scope: 'translation',
    check: () => [],
    checkFile({ keys, sourceKeys, values }) {
        const known = new Set([...sourceKeys].map(pluralBase));
        return [...keys]
            .filter((path) => !known.has(pluralBase(path)))
            .map((path) => ({
                ...(values.get(path) ?? { start: 0, end: 0 }),
                path,
                message: `Extra key "${path}": the source file doesn't have it, so the app never shows it.`,
            }));
    },
};
