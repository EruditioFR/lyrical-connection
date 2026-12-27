import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ARTIST_PROFILE_COLUMNS, PROFESSIONAL_PROFILE_COLUMNS } from './profileColumns';

const types = readFileSync('src/integrations/supabase/types.ts', 'utf8');
const rowColumns = (table: string) => {
  const start = types.indexOf(`      ${table}: {\n        Row: {`);
  const block = types.slice(start, types.indexOf('Insert: {', start));
  return [...block.matchAll(/^ {10}([a-z_]+):/gm)].map(m => m[1]);
};
const list = (cols: string) => cols.split(',').map(c => c.trim());
const SENSITIVE = ['contact_email', 'phone'];

describe('colonnes lisibles des profils', () => {
  it.each([
    ['artist_profiles', ARTIST_PROFILE_COLUMNS],
    ['professional_profiles', PROFESSIONAL_PROFILE_COLUMNS],
  ])('%s : toutes les colonnes sauf les coordonnées', (table, cols) => {
    expect(list(cols).sort()).toEqual(rowColumns(table).filter(c => !SENSITIVE.includes(c)).sort());
  });

  it("aucune lecture « toutes colonnes » ni des coordonnées sur ces tables (elle échouerait en base)", () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap(n => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(p) && !p.includes('integrations/supabase') && !p.endsWith('.test.ts') ? [p] : [];
    });
    // profileColumns.ts garde une lecture directe, seulement tant que la migration n'est pas appliquée
    const offenders = walk('src').filter(file => !file.endsWith('lib/profileColumns.ts')).flatMap(file => {
      const text = readFileSync(file, 'utf8');
      return [...text.matchAll(/from\('(artist_profiles|professional_profiles)'\)\s*(?:\.\w+\([^)]*\)\s*)*?\.select\(([^)]*)\)/g)]
        .filter(m => m[2].trim() === '' || /['"`]\s*\*\s*['"`]/.test(m[2]) || SENSITIVE.some(c => m[2].includes(c)))
        .map(m => `${file}:${text.slice(0, m.index).split('\n').length}`);
    });
    expect(offenders).toEqual([]);
  });
});
