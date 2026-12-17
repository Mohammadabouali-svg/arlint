import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { JsonSyntaxError, jsonSegments } from '../formats/json.ts';
import { arabicSuffixIndex, isArabicLocale, type DiscoveredFile } from './files.ts';
import type { FileError } from './lint-files.ts';

/**
 * The path of the source-language file for an Arabic locale file, with the Arabic locale
 * swapped for `locale`: `locales/ar/common.json` -> `locales/en/common.json`, `ar-SA.json` ->
 * `en.json`, `messages.ar.json` -> `messages.en.json`. Undefined when the path names no
 * Arabic locale.
 */
export function sourcePathFor(path: string, locale: string): string | undefined {
    const parts = path.split('/');
    const name = parts.pop() ?? '';
    const folder = parts.findLastIndex(isArabicLocale);
    if (folder !== -1) {
        parts[folder] = locale;
        return [...parts, name].join('/');
    }
    const dot = name.lastIndexOf('.');
    const base = dot < 0 ? name : name.slice(0, dot);
    const extension = dot < 0 ? '' : name.slice(dot);
    if (isArabicLocale(base)) return [...parts, locale + extension].join('/');
    const suffix = arabicSuffixIndex(base);
    if (suffix >= 0) return [...parts, base.slice(0, suffix) + '.' + locale + extension].join('/');
    return undefined;
}

/** The source-language texts of a file by key path, or why its source file couldn't be read. */
export type LoadedSources =
    | { readonly texts: ReadonlyMap<string, string> }
    | { readonly path: string; readonly error: FileError };

/**
 * Reads the source-language texts for a JSON locale file, by key path. Undefined for other
 * formats, or when there is no source file next to it. A source file that isn't valid JSON
 * comes back as an error, so only its own translation loses the `i18n/` rules.
 */
export function loadSources(
    file: DiscoveredFile,
    cwd: string,
    locale: string
): LoadedSources | undefined {
    if (file.format !== 'json') return undefined;
    const path = sourcePathFor(file.path, locale);
    if (path === undefined || path === file.path) return undefined;
    let text: string;
    try {
        text = readFileSync(resolve(cwd, path), 'utf8');
    } catch {
        return undefined;
    }
    try {
        return {
            texts: new Map(
                jsonSegments(text).map((segment) => [
                    segment.path,
                    segment.decoded?.text ?? text.slice(segment.start, segment.end),
                ])
            ),
        };
    } catch (error) {
        if (!(error instanceof JsonSyntaxError)) throw error;
        return {
            path,
            error: {
                message: `${error.message}. The i18n/ rules were skipped for "${file.path}".`,
                line: error.line,
                column: error.column,
            },
        };
    }
}
