import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { isTestModeAccount } from './testMode';

describe('mode test', () => {
  it("ne s'active que pour le compte administrateur désigné", () => {
    expect(isTestModeAccount({ email: 'jbbejot@gmail.com' })).toBe(true);
    expect(isTestModeAccount({ email: ' JBBejot@Gmail.com ' })).toBe(true);
    expect(isTestModeAccount({ email: 'autre@exemple.test' })).toBe(false);
    expect(isTestModeAccount({ email: null })).toBe(false);
    expect(isTestModeAccount(null)).toBe(false);
  });

  it("ne dépend plus de l'adresse du site", () => {
    for (const file of ['src/hooks/useAuth.tsx', 'src/components/auth/SubscriptionGuard.tsx']) {
      expect(readFileSync(file, 'utf8')).not.toMatch(/location\.hostname/);
    }
  });
});
