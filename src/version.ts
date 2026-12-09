import pkg from '../package.json' with { type: 'json' };

/** The installed arlint version, read from package.json at build time. */
export const VERSION: string = pkg.version;
