import { parseArgs } from 'node:util';
import { allRules } from '../rules/index.ts';
import { VERSION } from '../version.ts';
import { discoverFiles } from './files.ts';
import { helpText } from './help.ts';
import { CliError, ExitCode, errorMessage, processIO, type CliIO } from './io.ts';
import { lintFile } from './lint-files.ts';
import { prettyReport } from './reporters/pretty.ts';
import { createStyle, supportsColor } from './style.ts';
import { plural, summarize } from './summary.ts';

interface Options {
    readonly help: boolean;
    readonly version: boolean;
    readonly fix: boolean;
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
            },
        });
        return {
            help: values.help ?? false,
            version: values.version ?? false,
            fix: values.fix ?? false,
            patterns: positionals,
        };
    } catch (error) {
        throw new CliError(errorMessage(error));
    }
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

        const files = discoverFiles(options.patterns, io.cwd);
        if (files.length === 0) {
            io.stderr.write(
                `${errStyle.yellow('warning')} No Arabic locale files or Markdown found. Pass files or globs to check others.\n`
            );
            return ExitCode.Ok;
        }

        const results = files.map((file) => lintFile(file, allRules, options.fix));
        io.stdout.write(
            prettyReport(results, createStyle(supportsColor(io.stdout, io.env)), options.fix)
        );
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
