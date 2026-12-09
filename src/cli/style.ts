/** Minimal ANSI styling. */
export interface Style {
    readonly bold: (text: string) => string;
    readonly dim: (text: string) => string;
    readonly underline: (text: string) => string;
    readonly red: (text: string) => string;
    readonly yellow: (text: string) => string;
    readonly green: (text: string) => string;
}

type Env = Readonly<Record<string, string | undefined>>;

/**
 * Color detection, in order: `FORCE_COLOR` (0 or false disables, anything else enables), then
 * `NO_COLOR` (any non-empty value disables), then `TERM=dumb`, then whether the stream is a TTY.
 */
export function supportsColor(stream: { isTTY?: boolean | undefined }, env: Env): boolean {
    const force = env['FORCE_COLOR'];
    if (force !== undefined) return force !== '0' && force !== 'false';
    if (env['NO_COLOR']) return false;
    if (env['TERM'] === 'dumb') return false;
    return stream.isTTY === true;
}

const ESC = String.fromCharCode(27);

function wrap(enabled: boolean, open: number, close: number): (text: string) => string {
    return enabled ? (text) => `${ESC}[${open}m${text}${ESC}[${close}m` : (text) => text;
}

export function createStyle(enabled: boolean): Style {
    return {
        bold: wrap(enabled, 1, 22),
        dim: wrap(enabled, 2, 22),
        underline: wrap(enabled, 4, 24),
        red: wrap(enabled, 31, 39),
        yellow: wrap(enabled, 33, 39),
        green: wrap(enabled, 32, 39),
    };
}
