import { defineConfig, type ViteUserConfig } from 'vitest/config';

const config: ViteUserConfig = defineConfig({
    test: {
        include: ['test/**/*.test.ts'],
        environment: 'node',
        testTimeout: 20_000,
        coverage: {
            provider: 'v8',
            include: ['src/**/*.ts'],
            // Only wires the real process into run(); the CLI tests cover run() itself.
            exclude: ['src/cli/main.ts'],
            reporter: ['text', 'lcov'],
            // A ratchet: raise it as coverage grows, never lower it.
            thresholds: { statements: 98, branches: 93, functions: 98, lines: 98 },
        },
    },
});

export default config;
