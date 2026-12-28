import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// L'accès sans abonnement repose sur le rôle « admin » enregistré en base, jamais sur l'adresse du site
// ni sur une adresse e-mail écrite dans le code (elle serait visible de tous dans le JavaScript servi).
describe('accès administrateur', () => {
  const walk = (dir: string): string[] => readdirSync(dir).flatMap(n => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) && !p.endsWith('.test.ts') ? [p] : [];
  });

  it("ne dépend pas de l'adresse du site", () => {
    for (const file of ['src/hooks/useAuth.tsx', 'src/components/auth/SubscriptionGuard.tsx']) {
      expect(readFileSync(file, 'utf8')).not.toMatch(/location\.hostname/);
    }
  });

  it("aucune adresse e-mail réelle n'est écrite dans le code de l'application", () => {
    const emails = walk('src').flatMap(file =>
      [...readFileSync(file, 'utf8').matchAll(/[\w.+-]+@(?:gmail|hotmail|yahoo|outlook|orange|free|icloud)\.[a-z]+/gi)].map(m => `${file}: ${m[0]}`));
    expect(emails).toEqual([]);
  });
});
