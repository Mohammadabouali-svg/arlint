import { readFileSync } from 'node:fs';
import { lint } from '../core/engine.ts';
import type { Finding, Rule, Segment } from '../core/types.ts';
import { JsonSyntaxError, jsonSegments } from '../formats/json.ts';
import { markdownSegments } from '../formats/markdown.ts';
import type { DiscoveredFile, FileFormat } from './files.ts';
import { CliError } from './io.ts';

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
}

/** How each format splits a file into segments. */
export const SEGMENTERS: Readonly<Record<FileFormat, (source: string) => Segment[]>> = {
    json: jsonSegments,
    markdown: markdownSegments,
};

/** Reads and lints one file. Parse errors become a `FileError` instead of throwing. */
export function lintFile(file: DiscoveredFile, rules: readonly Rule[]): FileResult {
    let source: string;
    try {
        source = readFileSync(file.absolutePath, 'utf8');
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        throw new CliError(`Can't read "${file.path}": ${reason}`);
    }
    try {
        return {
            path: file.path,
            findings: lint(source, { rules, segments: SEGMENTERS[file.format](source) }),
        };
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
