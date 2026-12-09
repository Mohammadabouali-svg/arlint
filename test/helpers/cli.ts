import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Writable } from 'node:stream';
import type { CliIO } from '../../src/cli/io.ts';
import { run } from '../../src/cli/run.ts';

export interface CliResult {
    readonly code: number;
    readonly stdout: string;
    readonly stderr: string;
}

class Capture extends Writable {
    text = '';
    readonly isTTY: boolean;

    constructor(isTTY: boolean) {
        super();
        this.isTTY = isTTY;
    }

    override _write(chunk: Buffer, _encoding: string, callback: () => void): void {
        this.text += chunk.toString();
        callback();
    }
}

/** Runs the CLI in-process with captured output and no colors unless `env` asks for them. */
export async function cli(
    args: readonly string[],
    options: { cwd?: string; env?: Record<string, string | undefined> } = {}
): Promise<CliResult> {
    const stdout = new Capture(false);
    const stderr = new Capture(false);
    const io: CliIO = {
        stdout,
        stderr,
        env: { NO_COLOR: '1', ...options.env },
        cwd: options.cwd ?? process.cwd(),
    };
    const code = await run(args, io);
    return { code, stdout: stdout.text, stderr: stderr.text };
}

/** Creates a temporary folder with the given files; returns its path and a cleanup function. */
export function fixture(files: Record<string, string>): { dir: string; cleanup: () => void } {
    const dir = mkdtempSync(join(tmpdir(), 'arlint-'));
    for (const [path, content] of Object.entries(files)) {
        const full = join(dir, path);
        mkdirSync(dirname(full), { recursive: true });
        writeFileSync(full, content);
    }
    return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}
