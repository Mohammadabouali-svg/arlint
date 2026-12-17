import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Rule } from '../core/types.ts';
import { allRules } from '../rules/index.ts';
import { globToRegExp } from './files.ts';
import { CliError, errorMessage } from './io.ts';
import { keyPatternToRegExp, type Override, type Setting } from './suppress.ts';

/** The config file arlint looks for in the working directory. */
export const CONFIG_FILE = 'arlint.config.json';

const KEYS = new Set(['$schema', 'rules', 'files', 'ignore', 'sourceLocale', 'overrides']);
const OVERRIDE_KEYS = new Set(['files', 'keys', 'rules']);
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
    /** The top-level rule settings, by rule id. */
    readonly settings: ReadonlyMap<string, Setting>;
    /** Rule settings for some files and keys; later entries win. */
    readonly overrides: readonly Override[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function stringList(value: unknown, key: string, file: string): string[] {
    if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
        throw new CliError(`Invalid config "${file}": "${key}" must be a list of strings.`);
    }
    return value;
}

/** Checks a `rules` object: known rule ids mapped to "error", "warning" or "off". */
function ruleSettings(value: unknown, where: string, file: string): Record<string, Setting> {
    if (!isRecord(value)) {
        throw new CliError(`Invalid config "${file}": "${where}" must map rule ids to a setting.`);
    }
    const settings: Record<string, Setting> = {};
    for (const [id, setting] of Object.entries(value)) {
        if (!allRules.some((rule) => rule.id === id)) {
            throw new CliError(`Invalid config "${file}": unknown rule "${id}".`);
        }
        if (setting !== 'error' && setting !== 'warning' && setting !== 'off') {
            throw new CliError(
                `Invalid config "${file}": rule "${id}" must be "error", "warning" or "off".`
            );
        }
        settings[id] = setting;
    }
    return settings;
}

/** Checks `overrides`: a list of `{ files?, keys?, rules }`, each with `files` or `keys`. */
function parseOverrides(value: unknown, file: string): Override[] {
    if (!Array.isArray(value)) {
        throw new CliError(`Invalid config "${file}": "overrides" must be a list of objects.`);
    }
    return value.map((entry: unknown, index): Override => {
        const where = `overrides[${index}]`;
        if (!isRecord(entry)) {
            throw new CliError(`Invalid config "${file}": "${where}" must be an object.`);
        }
        for (const key of Object.keys(entry)) {
            if (!OVERRIDE_KEYS.has(key)) {
                throw new CliError(`Invalid config "${file}": unknown key "${where}.${key}".`);
            }
        }
        if (entry['files'] === undefined && entry['keys'] === undefined) {
            throw new CliError(`Invalid config "${file}": "${where}" needs "files" or "keys".`);
        }
        if (entry['rules'] === undefined) {
            throw new CliError(`Invalid config "${file}": "${where}" needs "rules".`);
        }
        const files = entry['files'];
        const keys = entry['keys'];
        return {
            rules: ruleSettings(entry['rules'], `${where}.rules`, file),
            ...(files === undefined
                ? {}
                : { files: stringList(files, `${where}.files`, file).map(globToRegExp) }),
            ...(keys === undefined
                ? {}
                : { keys: stringList(keys, `${where}.keys`, file).map(keyPatternToRegExp) }),
        };
    });
}

/** Checks a parsed config and applies it to the built-in rules. */
export function parseConfig(value: unknown, file: string): Config {
    if (!isRecord(value)) throw new CliError(`Invalid config "${file}": expected an object.`);
    for (const key of Object.keys(value)) {
        if (!KEYS.has(key)) throw new CliError(`Invalid config "${file}": unknown key "${key}".`);
    }

    const settings = ruleSettings(value['rules'] ?? {}, 'rules', file);
    const overrides = parseOverrides(value['overrides'] ?? [], file);
    // A rule that is off at the top still runs when an override turns it on somewhere.
    const onSomewhere = (id: string): boolean =>
        overrides.some((override) => {
            const setting = override.rules[id];
            return setting !== undefined && setting !== 'off';
        });

    const rules = allRules.flatMap((rule): Rule[] => {
        const setting = settings[rule.id];
        if (setting === 'off') return onSomewhere(rule.id) ? [rule] : [];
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
    return {
        rules,
        ignore,
        sourceLocale,
        settings: new Map(Object.entries(settings)),
        overrides,
        ...(files ? { files } : {}),
    };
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
            return {
                rules: allRules,
                ignore: [],
                sourceLocale: DEFAULT_SOURCE_LOCALE,
                settings: new Map(),
                overrides: [],
            };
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
