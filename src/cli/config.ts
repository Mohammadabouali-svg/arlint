import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Rule, Severity } from '../core/types.ts';
import { allRules } from '../rules/index.ts';
import { globToRegExp } from './files.ts';
import { CliError, errorMessage } from './io.ts';

/** The config file arlint looks for in the working directory. */
export const CONFIG_FILE = 'arlint.config.json';

const SETTINGS: ReadonlySet<unknown> = new Set<Severity | 'off'>(['error', 'warning', 'off']);
const KEYS = new Set(['$schema', 'rules', 'files', 'ignore', 'sourceLocale']);
const LOCALE = /^[a-z]{2,3}(?:[-_][a-z\d]+)*$/i;

/** The locale whose files hold the source texts, unless the config sets `sourceLocale`. */
export const DEFAULT_SOURCE_LOCALE = 'en';

export interface Config {
    /** The rules to run, with their configured severity. */
    readonly rules: readonly Rule[];
    /** Patterns to check when none are given on the command line. */
    readonly files?: readonly string[];
    /** Paths to skip, as globs relative to the working directory. */
    readonly ignore: readonly RegExp[];
    /** The locale of the source texts that translations are compared with, such as `en`. */
    readonly sourceLocale: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function stringList(value: unknown, key: string, file: string): string[] {
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        throw new CliError(`Invalid config "${file}": "${key}" must be a list of strings.`);
    }
    return value;
}

/** Checks a parsed config and applies it to the built-in rules. */
export function parseConfig(value: unknown, file: string): Config {
    if (!isRecord(value)) throw new CliError(`Invalid config "${file}": expected an object.`);
    for (const key of Object.keys(value)) {
        if (!KEYS.has(key)) throw new CliError(`Invalid config "${file}": unknown key "${key}".`);
    }

    const settings = value['rules'] ?? {};
    if (!isRecord(settings)) {
        throw new CliError(`Invalid config "${file}": "rules" must map rule ids to a setting.`);
    }
    for (const [id, setting] of Object.entries(settings)) {
        if (!allRules.some((rule) => rule.id === id)) {
            throw new CliError(`Invalid config "${file}": unknown rule "${id}".`);
        }
        if (!SETTINGS.has(setting)) {
            throw new CliError(
                `Invalid config "${file}": rule "${id}" must be "error", "warning" or "off".`
            );
        }
    }

    const rules = allRules.flatMap((rule): Rule[] => {
        const setting = settings[rule.id];
        if (setting === 'off') return [];
        return setting === 'error' || setting === 'warning'
            ? [{ ...rule, severity: setting }]
            : [rule];
    });
    const files =
        value['files'] === undefined ? undefined : stringList(value['files'], 'files', file);
    const ignore = stringList(value['ignore'] ?? [], 'ignore', file).map(globToRegExp);
    const sourceLocale = value['sourceLocale'] ?? DEFAULT_SOURCE_LOCALE;
    if (typeof sourceLocale !== 'string' || !LOCALE.test(sourceLocale)) {
        throw new CliError(
            `Invalid config "${file}": "sourceLocale" must be a locale such as "en" or "en-US".`
        );
    }
    return { rules, ignore, sourceLocale, ...(files ? { files } : {}) };
}

/**
 * Loads `path`, or `arlint.config.json` in the working directory when it exists. Without a
 * config file, every rule runs with its default severity.
 */
export function loadConfig(cwd: string, path?: string): Config {
    const file = path ?? CONFIG_FILE;
    let text: string;
    try {
        text = readFileSync(resolve(cwd, file), 'utf8');
    } catch (error) {
        if (path === undefined) {
            return { rules: allRules, ignore: [], sourceLocale: DEFAULT_SOURCE_LOCALE };
        }
        throw new CliError(`Can't read config "${file}": ${errorMessage(error)}`);
    }
    try {
        return parseConfig(JSON.parse(text), file);
    } catch (error) {
        if (error instanceof CliError) throw error;
        throw new CliError(`Invalid config "${file}": ${errorMessage(error)}`);
    }
}
