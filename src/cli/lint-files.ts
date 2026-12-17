import { readFileSync, writeFileSync } from 'node:fs';
import { fixText, lint } from '../core/engine.ts';
import type { Finding, Rule, Segment } from '../core/types.ts';
import { JsonSyntaxError, jsonSegments, jsonValues } from '../formats/json.ts';
import { markdownSegments } from '../formats/markdown.ts';
import type { DiscoveredFile, FileFormat } from './files.ts';
import { CliError, errorMessage } from './io.ts';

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
}

/** How each format splits a file into segments. */
export const SEGMENTERS: Readonly<Record<FileFormat, (source: string) => Segment[]>> = {
    json: jsonSegments,
    markdown: markdownSegments,
};

/**
 * Reads and lints one file; with `fix`, applies the safe fixes and writes the file when it
 * changed. Parse errors become a `FileError` instead of throwing.
 */
export function lintFile(
    file: DiscoveredFile,
    rules: readonly Rule[],
    fix = false,
    sources?: ReadonlyMap<string, string>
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
        const findings = lint(source, {
            ...options,
            segments: segments(source),
            ...(values ? { values: values(source) } : {}),
        });
        if (!fix || !findings.some((finding) => finding.fix)) return { path: file.path, findings };

        const result = fixText(source, { ...options, segments, ...(values ? { values } : {}) });
        if (result.output !== source) writeFile(file, result.output);
        return {
            path: file.path,
            findings: result.findings,
            fixed: findings.length - result.findings.length,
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

function writeFile(file: DiscoveredFile, content: string): void {
    try {
        writeFileSync(file.absolutePath, content, 'utf8');
    } catch (error) {
        const reason = errorMessage(error);
        throw new CliError(`Can't write "${file.path}": ${reason}`);
    }
}
