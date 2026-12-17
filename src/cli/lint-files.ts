import { readFileSync, writeFileSync } from 'node:fs';
import { fixText, lint } from '../core/engine.ts';
import type { Finding, Rule, Segment } from '../core/types.ts';
import { JsonSyntaxError, jsonSegments, jsonValues } from '../formats/json.ts';
import { markdownSegments } from '../formats/markdown.ts';
import type { DiscoveredFile, FileFormat } from './files.ts';
import { CliError, errorMessage } from './io.ts';
import type { Suppressor } from './suppress.ts';

/** A file that couldn't be read or parsed; it counts as an error. */
export interface FileError {
    readonly message: string;
    readonly line: number;
    readonly column: number;
}

export interface FileResult {
    /** Path relative to the working directory, with `/` separators. */
    readonly path: string;
    readonly findings: readonly Finding[];
    readonly error?: FileError;
    /** With `--fix`: how many problems were fixed and written to the file. */
    readonly fixed?: number;
    /** How many problems config overrides or `arlint-disable` comments suppressed. */
    readonly suppressed?: number;
}

/** How each format splits a file into segments. */
export const SEGMENTERS: Readonly<Record<FileFormat, (source: string) => Segment[]>> = {
    json: jsonSegments,
    markdown: markdownSegments,
};

/**
 * Reads and lints one file; with `fix`, applies the safe fixes and writes the file when it
 * changed. Parse errors become a `FileError` instead of throwing. A `suppressor` drops
 * suppressed findings, and their fixes are never applied.
 */
export function lintFile(
    file: DiscoveredFile,
    rules: readonly Rule[],
    fix = false,
    sources?: ReadonlyMap<string, string>,
    suppressor?: Suppressor
): FileResult {
    let source: string;
    try {
        source = readFileSync(file.absolutePath, 'utf8');
    } catch (error) {
        const reason = errorMessage(error);
        throw new CliError(`Can't read "${file.path}": ${reason}`);
    }
    const segments = SEGMENTERS[file.format];
    try {
        const options = { rules, ...(sources ? { sources } : {}) };
        const values = file.format === 'json' ? jsonValues : undefined;
        const check = (text: string): { findings: Finding[]; suppressed: number } => {
            const all = lint(text, {
                ...options,
                segments: segments(text),
                ...(values ? { values: values(text) } : {}),
            });
            return suppressor ? suppressor.apply(all, text) : { findings: all, suppressed: 0 };
        };
        const result = (findings: Finding[], suppressed: number, fixed?: number): FileResult => ({
            path: file.path,
            findings,
            ...(fixed === undefined ? {} : { fixed }),
            ...(suppressed > 0 ? { suppressed } : {}),
        });

        const before = check(source);
        if (!fix || !before.findings.some((finding) => finding.fix)) {
            return result(before.findings, before.suppressed);
        }
        const { output } = fixText(source, {
            ...options,
            segments,
            ...(values ? { values } : {}),
            ...(suppressor ? { filter: suppressor.filter } : {}),
        });
        if (output !== source) writeFile(file, output);
        const after = check(output);
        return result(
            after.findings,
            after.suppressed,
            before.findings.length - after.findings.length
        );
    } catch (error) {
        if (error instanceof JsonSyntaxError) {
            return {
                path: file.path,
                findings: [],
                error: { message: error.message, line: error.line, column: error.column },
            };
        }
        throw error;
    }
}

function writeFile(file: DiscoveredFile, content: string): void {
    try {
        writeFileSync(file.absolutePath, content, 'utf8');
    } catch (error) {
        const reason = errorMessage(error);
        throw new CliError(`Can't write "${file.path}": ${reason}`);
    }
}
