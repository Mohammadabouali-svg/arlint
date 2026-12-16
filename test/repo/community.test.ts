import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allRules } from '../../src/index.ts';

const forms = join(import.meta.dirname, '..', '..', '.github', 'ISSUE_TEMPLATE');
const read = (name: string): string => readFileSync(join(forms, name), 'utf8');

describe('issue forms', () => {
    it('lists every built-in rule in the wrong result form, in order', () => {
        const form = read('wrong_result.yml');
        const block = form.slice(form.indexOf('id: rule'), form.indexOf('id: kind'));
        const options = [...block.matchAll(/^ {8}- (\S+)$/gm)].map((match) => match[1]);
        expect(options).toEqual(allRules.map((rule) => rule.id));
    });

    it('sends every issue through a form with a name, description and body', () => {
        expect(read('config.yml')).toContain('blank_issues_enabled: false');
        const names = readdirSync(forms).filter((name) => name !== 'config.yml');
        expect(names.length).toBeGreaterThan(0);
        const incomplete = names.filter((name) => {
            const form = read(name);
            return ![/^name: .+$/m, /^description: .+$/m, /^body:$/m].every((key) =>
                key.test(form)
            );
        });
        expect(incomplete).toEqual([]);
    });
});
