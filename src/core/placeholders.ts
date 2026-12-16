/** A placeholder in a message, such as `{{name}}`, `{count}`, `%s` or `$t(key)`. */
export interface Placeholder {
    /** The placeholder in a canonical form: `{{name}}`, `{name}`, `%1$s`, `$t(key)`. */
    readonly name: string;
    readonly start: number;
    readonly end: number;
    /** Whether it is filled by position (`%s`, `%d`), so how many there are matters. */
    readonly positional: boolean;
}

// i18next interpolation, with an optional format and the unescaped prefix: {{- name, format}}.
const I18NEXT = /\{\{\s*-?\s*([^{},\s]+)[^{}]*\}\}/g;
// i18next nesting: $t(key).
const NESTING = /\$t\([^()]*\)/g;
// printf: %s, %1$d, %(name)s, %.2f, %@. No space flag, so "50% off" isn't one.
const PRINTF = /%(?:\(\w+\)|\d+\$)?[-+#0,]*\d*(?:\.\d+)?[sdifuxXeEgGcpo@]/g;
// The argument name at the start of an ICU argument: {name}, {count, plural, ...}.
const ICU_ARGUMENT = /^\{\s*([\p{L}\p{N}_]+)\s*[,}]/u;

/**
 * Finds the placeholders of a message: i18next interpolation (`{{name}}`) and nesting
 * (`$t(key)`), printf (`%s`, `%1$d`, `%(name)s`) and ICU arguments (`{name}`,
 * `{count, plural, ...}`). Text inside the branches of an ICU plural or select is message
 * text, so only its own arguments count. `%%` is a literal percent sign.
 */
export function findPlaceholders(text: string): Placeholder[] {
    const found: Placeholder[] = [];
    const taken = Array.from<boolean>({ length: text.length }).fill(false);
    const add = (name: string, start: number, end: number, positional = false): void => {
        found.push({ name, start, end, positional });
        for (let i = start; i < end; i++) taken[i] = true;
    };

    for (const m of text.matchAll(I18NEXT)) {
        add(`{{${String(m[1])}}}`, m.index, m.index + m[0].length);
    }
    for (const m of text.matchAll(NESTING)) add(m[0], m.index, m.index + m[0].length);
    for (const m of text.replaceAll('%%', '\u0000\u0000').matchAll(PRINTF)) {
        if (taken[m.index]) continue;
        add(m[0], m.index, m.index + m[0].length, !/^%(?:\(|\d+\$)/.test(m[0]));
    }

    let depth = 0;
    for (let i = 0; i < text.length; i++) {
        if (taken[i]) continue;
        const char = text.charAt(i);
        if (char === '{') {
            const argument = depth % 2 === 0 ? ICU_ARGUMENT.exec(text.slice(i)) : null;
            if (argument) {
                found.push({
                    name: `{${String(argument[1])}}`,
                    start: i,
                    end: i + argument[0].length,
                    positional: false,
                });
            }
            depth++;
        } else if (char === '}' && depth > 0) {
            depth--;
        }
    }

    return found.sort((a, b) => a.start - b.start);
}
