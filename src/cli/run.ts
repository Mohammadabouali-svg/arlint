import { parseArgs } from 'node:util';
import { VERSION } from '../version.ts';
import { allRules } from '../rules/index.ts';
import { loadConfig, type Config } from './config.ts';
import { discoverFiles, type DiscoveredFile } from './files.ts';
import { helpText } from './help.ts';
import { CliError, ExitCode, errorMessage, processIO, type CliIO } from './io.ts';
import { lintFile, type FileResult } from './lint-files.ts';
import { REPORTERS, type Reporter } from './reporters/index.ts';
import { loadSources } from './sources.ts';
import { createSuppressor } from './suppress.ts';
import { createStyle, supportsColor } from './style.ts';
import { plural, summarize } from './summary.ts';

interface Options {
    readonly help: boolean;
    readonly version: boolean;
    readonly fix: boolean;
    readonly reporter: Reporter;
    readonly config?: string;
    readonly patterns: readonly string[];
}

function parseOptions(argv: readonly string[]): Options {
    try {
        const { values, positionals } = parseArgs({
            args: [...argv],
            allowPositionals: true,
            strict: true,
            options: {
                help: { type: 'boolean', short: 'h' },
                version: { type: 'boolean', short: 'v' },
                fix: { type: 'boolean' },
                format: { type: 'string', short: 'f', default: 'pretty' },
                config: { type: 'string', short: 'c' },
            },
        });
        const reporter = Object.hasOwn(REPORTERS, values.format)
            ? REPORTERS[values.format]
            : undefined;
        if (!reporter) {
            const names = Object.keys(REPORTERS).join(', ');
            throw new CliError(`Unknown format "${values.format}" (use ${names}).`);
        }
        return {
            help: values.help ?? false,
            version: values.version ?? false,
            fix: values.fix ?? false,
            reporter,
            ...(values.config === undefined ? {} : { config: values.config }),
            patterns: positionals,
        };
    } catch (error) {
        if (error instanceof CliError) throw error;
        throw new CliError(errorMessage(error));
    }
}

/**
 * Lints every file with its source texts. A source file that can't be parsed is reported once,
 * as a result of its own, unless it is linted itself; its translations are linted without
 * the `i18n/` rules. Results are sorted by path.
 */
function lintAll(
    files: readonly DiscoveredFile[],
    config: Config,
    fix: boolean,
    cwd: string
): FileResult[] {
    const ruleIds = new Set(allRules.map((rule) => rule.id));
    const linted = new Set(files.map((file) => file.path));
    const sourceErrors = new Map<string, FileResult>();
    const results = files.map((file) => {
        const sources = loadSources(file, cwd, config.sourceLocale);
        const suppressor = createSuppressor({
            path: file.path,
            format: file.format,
            settings: config.settings,
            overrides: config.overrides,
            ruleIds,
        });
        if (sources && 'error' in sources) {
            if (!linted.has(sources.path) && !sourceErrors.has(sources.path)) {
                sourceErrors.set(sources.path, {
                    path: sources.path,
                    findings: [],
                    error: sources.error,
                });
            }
            return lintFile(file, config.rules, fix, undefined, suppressor);
        }
        return lintFile(file, config.rules, fix, sources?.texts, suppressor);
    });
    return [...results, ...sourceErrors.values()].sort((a, b) =>
        a.path < b.path ? -1 : +(a.path > b.path)
    );
}

/**
 * Runs the CLI and resolves with the exit code. Never calls `process.exit`, so output is
 * always flushed. The report goes to stdout; messages and errors go to stderr.
 */
export async function run(argv: readonly string[], io: CliIO = processIO()): Promise<number> {
    const errStyle = createStyle(supportsColor(io.stderr, io.env));
    try {
        const options = parseOptions(argv);
        if (options.help) {
            io.stdout.write(helpText());
            return ExitCode.Ok;
        }
        if (options.version) {
            io.stdout.write(`${VERSION}\n`);
            return ExitCode.Ok;
        }

        const config = loadConfig(io.cwd, options.config);
        const patterns = options.patterns.length > 0 ? options.patterns : (config.files ?? []);
        const files = discoverFiles(patterns, io.cwd, config.ignore);
        const context = {
            style: createStyle(supportsColor(io.stdout, io.env)),
            fixing: options.fix,
        };
        if (files.length === 0) {
            io.stderr.write(
                `${errStyle.yellow('warning')} No Arabic locale files or Markdown found. Pass files or globs to check others.\n`
            );
            // Machine-readable formats still get an empty report to parse.
            if (options.reporter !== REPORTERS['pretty']) {
                io.stdout.write(options.reporter([], context));
            }
            return ExitCode.Ok;
        }

        const results = lintAll(files, config, options.fix, io.cwd);
        io.stdout.write(options.reporter(results, context));
        if (options.fix) {
            const fixed = results.reduce((sum, result) => sum + (result.fixed ?? 0), 0);
            const changed = results.filter((result) => (result.fixed ?? 0) > 0).length;
            io.stderr.write(
                fixed === 0
                    ? 'Nothing to fix.\n'
                    : `Fixed ${plural(fixed, 'problem')} in ${plural(changed, 'file')}.\n`
            );
        }
        return summarize(results).errors > 0 ? ExitCode.Problems : ExitCode.Ok;
    } catch (error) {
        if (error instanceof CliError) {
            io.stderr.write(
                `${errStyle.red('error')} ${error.message}\nRun "arlint --help" for usage.\n`
            );
            return ExitCode.Failure;
        }
        const message = errorMessage(error);
        io.stderr.write(
            `${errStyle.red('error')} ${message}\nPlease report this: https://github.com/Mohammadabouali-svg/arlint/issues\n`
        );
        return ExitCode.Failure;
    }
}
