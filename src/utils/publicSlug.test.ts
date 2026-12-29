import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { normalizeSlug, normalizeSlugInput, slugProblem, suggestSlugs, RESERVED_SLUGS } from './publicSlug';

describe('adresse personnelle', () => {
  it('normalise accents, espaces, apostrophes et majuscules', () => {
    expect(normalizeSlug('  Marie-Hélène   Dupont ')).toBe('marie-helene-dupont');
    expect(normalizeSlug("Anne d'Ormesson")).toBe('anne-dormesson');
    expect(normalizeSlug('Ève — Soprano !')).toBe('eve-soprano');
  });

  it('laisse taper un tiret pendant la saisie', () => {
    expect(normalizeSlugInput('Marie ')).toBe('marie-');
    expect(normalizeSlugInput('marie-')).toBe('marie-');
    expect(normalizeSlugInput('marie-l')).toBe('marie-l');
    expect(normalizeSlugInput('')).toBe('');
  });

  it('refuse les noms trop courts, mal formés ou réservés', () => {
    expect(slugProblem('ab')).toBe('too_short');
    expect(slugProblem('-marie')).toBe('format');
    expect(slugProblem('marie--l')).toBe('format');
    expect(slugProblem('castings')).toBe('reserved');
    expect(slugProblem('marie-lombard')).toBeNull();
  });

  it('propose des variantes valides à partir du nom de scène', () => {
    expect(suggestSlugs('Marie Lombard', 'Soprano lyrique')).toEqual(['marie-lombard', 'marielombard', 'marie-lombard-soprano', 'm-lombard']);
  });

  it('réserve chaque premier segment de route du site (sinon une page serait masquée)', () => {
    const router = readFileSync('src/components/routing/AppRouter.tsx', 'utf8');
    const segments = [...router.matchAll(/path="\/([^/"*:]+)/g)].map(m => normalizeSlug(m[1]));
    const missing = [...new Set(segments)].filter(s => !RESERVED_SLUGS.includes(s));
    expect(missing).toEqual([]);
  });

  it('garde la même liste que la base de données', () => {
    // la définition la plus récente de public.is_reserved_slug fait foi
    const latest = readdirSync('supabase/migrations')
      .filter(f => f.endsWith('.sql'))
      .sort()
      .map(f => readFileSync(`supabase/migrations/${f}`, 'utf8'))
      .filter(sql => sql.includes('FUNCTION public.is_reserved_slug(p_slug TEXT)'))
      .pop() as string;
    const from = latest.indexOf('is_reserved_slug(p_slug TEXT)');
    const block = latest.slice(from, latest.indexOf(']);', from));
    const inSql = [...block.matchAll(/'([a-z0-9-]+)'/g)].map(m => m[1]);
    expect([...inSql].sort()).toEqual([...RESERVED_SLUGS].sort());
  });
});
