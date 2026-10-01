// Test-only access to the shared rules-spec folder at the repository root.
import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';

export const RULES_SPEC_DIR = resolve(__dirname, '../../../../rules-spec');

export function readSpecJson<T>(...segments: string[]): T {
  return JSON.parse(
    readFileSync(join(RULES_SPEC_DIR, ...segments), 'utf8'),
  ) as T;
}

export function listSpecFiles(...segments: string[]): string[] {
  return readdirSync(join(RULES_SPEC_DIR, ...segments))
    .filter(name => name.endsWith('.json'))
    .sort();
}
