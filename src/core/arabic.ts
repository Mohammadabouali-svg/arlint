// Letters and marks of the Arabic script, including presentation forms. Punctuation such
// as the Arabic comma (U+060C) belongs to the Common script, so it doesn't count.
const ARABIC_SCRIPT = /\p{Script=Arabic}/u;

/** Whether the text contains at least one character of the Arabic script. */
export function hasArabic(text: string): boolean {
    return ARABIC_SCRIPT.test(text);
}
