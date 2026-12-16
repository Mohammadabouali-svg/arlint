import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { jsonSegments } from '../formats/json.ts';
import { ARABIC_LOCALE, ARABIC_SUFFIX, type DiscoveredFile } from './files.ts';
import { CliError, errorMessage } from './io.ts';

/**
 * The path of the source-language file for an Arabic locale file, with the Arabic locale
 * swapped for `locale`: `locales/ar/common.json` -> `locales/en/common.json`, `ar-SA.json` ->
 * `en.json`, `messages.ar.json` -> `messages.en.json`. Undefined when the path names no
 * Arabic locale.
 */
export function sourcePathFor(path: string, locale: string): string | undefined {
    const parts = path.split('/');
    const name = parts.pop() ?? '';
    const folder = parts.findLastIndex((part) => ARABIC_LOCALE.test(part));
    if (folder !== -1) {
        parts[folder] = locale;
        return [...parts, name].join('/');
    }
    const dot = name.lastIndexOf('.');
    const base = dot < 0 ? name : name.slice(0, dot);
    const extension = dot < 0 ? '' : name.slice(dot);
    if (ARABIC_LOCALE.test(base)) return [...parts, locale + extension].join('/');
    const suffix = ARABIC_SUFFIX.exec(base);
    if (suffix) return [...parts, base.slice(0, suffix.index) + '.' + locale + extension].join('/');
    return undefined;
}

/**
 * Reads the source-language texts for a JSON locale file, by key path. Undefined for other
 * formats, or when there is no source file next to it.
 */
export function loadSources(
    file: DiscoveredFile,
    cwd: string,
    locale: string
): ReadonlyMap<string, string> | undefined {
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
        return new Map(
            jsonSegments(text).map((segment) => [
                segment.path,
                segment.decoded?.text ?? text.slice(segment.start, segment.end),
            ])
        );
    } catch (error) {
        throw new CliError(`Can't read source file "${path}": ${errorMessage(error)}`);
    }
}
