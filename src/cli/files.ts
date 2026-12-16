import { readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { CliError } from './io.ts';

/** A file format arlint can read. */
export type FileFormat = 'json' | 'markdown';

const FORMATS: Readonly<Record<string, FileFormat>> = {
    '.json': 'json',
    '.md': 'markdown',
    '.markdown': 'markdown',
};

const SKIPPED_DIRECTORIES = new Set(['node_modules']);
const GLOB_CHARS = /[*?[\]{}]/;
const BACKSLASH = String.fromCharCode(92);
const REGEX_SPECIALS = new Set(['.', '+', '^', '$', '(', ')', '|', '[', ']', BACKSLASH]);

// `ar`, `ar-SA`, `ar_EG`, `ar-Arab-EG`: a locale name for Arabic.
export const ARABIC_LOCALE: RegExp = /^ar(?:[-_][a-z\d]+)*$/i;
// `messages.ar`, `README.ar-SA`: an Arabic variant of another file.
export const ARABIC_SUFFIX: RegExp = /\.ar(?:[-_][a-z\d]+)*$/i;

export interface DiscoveredFile {
    /** Path relative to the working directory, with `/` separators. */
    readonly path: string;
    readonly absolutePath: string;
    readonly format: FileFormat;
}

/** The format of a path from its extension, if arlint can read it. */
export function formatOf(path: string): FileFormat | undefined {
    const dot = path.lastIndexOf('.');
    return dot < 0 ? undefined : FORMATS[path.slice(dot).toLowerCase()];
}

/**
 * Whether a path (relative, `/` separators) looks like Arabic content: a locale file such as
 * `ar.json`, `ar-SA.json` or `messages.ar.json`, a file inside a locale folder such as
 * `locales/ar/common.json`, or an Arabic Markdown variant such as `README.ar.md`.
 */
export function isArabicPath(path: string): boolean {
    const parts = path.split('/').slice(0, -1);
    const name = path.slice(path.lastIndexOf('/') + 1);
    const dot = name.lastIndexOf('.');
    const base = dot < 0 ? name : name.slice(0, dot);
    if (parts.some((part) => ARABIC_LOCALE.test(part)) || ARABIC_SUFFIX.test(base)) return true;
    return formatOf(name) === 'json' && ARABIC_LOCALE.test(base);
}

/** Converts a glob (`*`, `**`, `?`, `{a,b}`) for `/`-separated paths to an anchored RegExp. */
export function globToRegExp(glob: string): RegExp {
    let pattern = '';
    let braces = 0;
    for (let i = 0; i < glob.length; i++) {
        const ch = glob.charAt(i);
        if (ch === '*' && glob.charAt(i + 1) === '*') {
            const slash = glob.charAt(i + 2) === '/';
            pattern += slash ? '(?:.*/)?' : '.*';
            i += slash ? 2 : 1;
        } else if (ch === '*') {
            pattern += '[^/]*';
        } else if (ch === '?') {
            pattern += '[^/]';
        } else if (ch === '{') {
            braces++;
            pattern += '(?:';
        } else if (ch === '}' && braces > 0) {
            braces--;
            pattern += ')';
        } else if (ch === ',' && braces > 0) {
            pattern += '|';
        } else {
            pattern += REGEX_SPECIALS.has(ch) ? BACKSLASH + ch : ch;
        }
    }
    return new RegExp(`^${pattern}$`);
}

function toDisplay(cwd: string, absolute: string): string {
    return relative(cwd, absolute).split(sep).join('/');
}

// Every file under `directory`, skipping `node_modules` and hidden folders, sorted.
function walk(directory: string): string[] {
    const files: string[] = [];
    const entries = readdirSync(directory, { withFileTypes: true }).sort((a, b) =>
        a.name < b.name ? -1 : +(a.name > b.name)
    );
    for (const entry of entries) {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            if (!entry.name.startsWith('.') && !SKIPPED_DIRECTORIES.has(entry.name)) {
                files.push(...walk(path));
            }
        } else {
            files.push(path);
        }
    }
    return files;
}

/**
 * Finds the files to lint. A file is always checked when its format is supported; a directory
 * contributes its Arabic locale files and Arabic Markdown (see `isArabicPath`); a glob
 * contributes every supported file it matches. No patterns means the working directory.
 * Paths matching an `ignore` glob are left out. Throws `CliError` for a path that doesn't
 * exist or a glob that matches nothing.
 */
export function discoverFiles(
    patterns: readonly string[],
    cwd: string,
    ignore: readonly RegExp[] = []
): DiscoveredFile[] {
    const found = new Map<string, DiscoveredFile>();
    const add = (absolutePath: string, format: FileFormat): void => {
        const path = toDisplay(cwd, absolutePath);
        found.set(path, { path, absolutePath, format });
    };

    for (const pattern of patterns.length > 0 ? patterns : ['.']) {
        const normalized = pattern.split(BACKSLASH).join('/');
        if (GLOB_CHARS.test(normalized)) {
            const parts = normalized.split('/');
            const firstGlob = parts.findIndex((part) => GLOB_CHARS.test(part));
            const base = resolve(cwd, parts.slice(0, firstGlob).join('/') || '.');
            const matcher = globToRegExp(toDisplay(cwd, resolve(cwd, normalized)));
            let matched = 0;
            for (const file of safeWalk(base)) {
                const format = formatOf(file);
                if (format && matcher.test(toDisplay(cwd, file))) {
                    add(file, format);
                    matched++;
                }
            }
            if (matched === 0) throw new CliError(`No files match "${pattern}".`);
            continue;
        }

        const absolute = resolve(cwd, normalized);
        const stats = statSync(absolute, { throwIfNoEntry: false });
        if (!stats) throw new CliError(`No such file or directory: "${pattern}".`);
        if (stats.isDirectory()) {
            for (const file of walk(absolute)) {
                const format = formatOf(file);
                // Relative to the parent, so the folder itself counts: `arlint locales/ar`.
                if (format && isArabicPath(toDisplay(dirname(absolute), file))) add(file, format);
            }
        } else {
            const format = formatOf(absolute);
            if (!format) {
                throw new CliError(
                    `Unsupported file type: "${pattern}" (use .json, .md or .markdown).`
                );
            }
            add(absolute, format);
        }
    }

    return [...found.values()]
        .filter((file) => !ignore.some((glob) => glob.test(file.path)))
        .sort((a, b) => (a.path < b.path ? -1 : +(a.path > b.path)));
}

function safeWalk(directory: string): string[] {
    const stats = statSync(directory, { throwIfNoEntry: false });
    return stats?.isDirectory() ? walk(directory) : [];
}
