import type { Writable } from 'node:stream';

export type OutputStream = Writable & { isTTY?: boolean | undefined };

/** Everything the CLI touches outside itself, injectable for tests. */
export interface CliIO {
    readonly stdout: OutputStream;
    readonly stderr: OutputStream;
    readonly env: Readonly<Record<string, string | undefined>>;
    readonly cwd: string;
}

export function processIO(): CliIO {
    return { stdout: process.stdout, stderr: process.stderr, env: process.env, cwd: process.cwd() };
}

/** Exit codes, documented in `--help` and the README. */
export const ExitCode: { readonly Ok: 0; readonly Problems: 1; readonly Failure: 2 } = {
    /** No errors (warnings are allowed). */
    Ok: 0,
    /** At least one error, or a file that couldn't be parsed. */
    Problems: 1,
    /** arlint itself failed: bad arguments, missing files, nothing matched. */
    Failure: 2,
};

/** A failure of the run itself, reported on stderr with exit code 2. */
export class CliError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'CliError';
    }
}

/** The message of anything thrown. */
export function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
