export interface Position {
    /** 1-based line number. */
    readonly line: number;
    /** 1-based column, counted in UTF-16 code units like most editors. */
    readonly column: number;
}

/** Returns a function that turns an offset in `source` into a line and column. */
export function createLocator(source: string): (offset: number) => Position {
    const lineStarts = [0];
    for (let i = 0; i < source.length; i++) {
        const ch = source.charCodeAt(i);
        if (ch === 0x0a) {
            lineStarts.push(i + 1);
        } else if (ch === 0x0d && source.charCodeAt(i + 1) !== 0x0a) {
            lineStarts.push(i + 1);
        }
    }

    return (offset) => {
        let low = 0;
        let high = lineStarts.length - 1;
        while (low < high) {
            const mid = (low + high + 1) >> 1;
            if ((lineStarts[mid] ?? 0) <= offset) {
                low = mid;
            } else {
                high = mid - 1;
            }
        }
        return { line: low + 1, column: offset - (lineStarts[low] ?? 0) + 1 };
    };
}
