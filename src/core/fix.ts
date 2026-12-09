import type { TextEdit } from './types.ts';

export interface FixResult {
    readonly output: string;
    /** Edits that were applied, in source order. */
    readonly applied: readonly TextEdit[];
    /** Edits left out because they overlap an earlier edit; a second pass can apply them. */
    readonly skipped: readonly TextEdit[];
}

/** Applies non-overlapping edits to `source`. The first edit (by position) wins an overlap. */
export function applyEdits(source: string, edits: readonly TextEdit[]): FixResult {
    const sorted = [...edits].sort((a, b) => a.start - b.start || a.end - b.end);
    const applied: TextEdit[] = [];
    const skipped: TextEdit[] = [];
    let cursor = 0;
    let output = '';

    for (const edit of sorted) {
        if (edit.start < cursor) {
            skipped.push(edit);
            continue;
        }
        output += source.slice(cursor, edit.start) + edit.text;
        cursor = edit.end;
        applied.push(edit);
    }

    return { output: output + source.slice(cursor), applied, skipped };
}
