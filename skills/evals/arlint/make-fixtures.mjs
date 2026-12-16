// Writes the eval fixtures from fixtures.json into a folder, or checks that they are unchanged.
//   node skills/evals/arlint/make-fixtures.mjs <dir>
//   node skills/evals/arlint/make-fixtures.mjs --verify <dir> [--only app]
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const fixtures = JSON.parse(readFileSync(new URL('fixtures.json', import.meta.url), 'utf8'));
const args = process.argv.slice(2);
const verify = args.includes('--verify');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;
const dir = args.find((arg, i) => !arg.startsWith('--') && args[i - 1] !== '--only');
if (!dir) {
    process.stderr.write('Usage: make-fixtures.mjs [--verify] [--only <folder>] <dir>\n');
    process.exit(2);
}

let changed = 0;
for (const [path, content] of Object.entries(fixtures)) {
    if (only && !path.startsWith(`${only}/`)) continue;
    const file = join(dir, path);
    if (verify) {
        let actual;
        try {
            actual = readFileSync(file, 'utf8');
        } catch {
            actual = undefined;
        }
        if (actual !== content) {
            process.stderr.write(`changed: ${path}\n`);
            changed++;
        }
    } else {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, content);
    }
}
if (verify) {
    process.stderr.write(
        `${changed === 0 ? 'Every file is unchanged.' : `${changed} file(s) changed.`}\n`
    );
    process.exitCode = changed === 0 ? 0 : 1;
}
