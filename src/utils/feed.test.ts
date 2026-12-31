import { describe, expect, it } from 'vitest';
import { engagementAnnouncement, excerpt, imageFileError, linkHost, normalizeLink, postImagePath, relativeDate } from './feed';

describe('engagementAnnouncement', () => {
  const e = { title: 'La Traviata', role_name: 'Violetta', company: 'Opéra de Lyon', city: 'Lyon', start_date: '2027-02-07', end_date: '2027-02-19' };
  it('annonce un engagement à venir', () => {
    const text = engagementAnnouncement(e, '2026-12-31');
    expect(text.startsWith('Je chanterai Violetta dans La Traviata — Opéra de Lyon')).toBe(true);
    expect(text).toContain('Lyon');
    expect(text.endsWith('.')).toBe(true);
  });
  it('raconte un engagement passé, sans rôle', () => {
    expect(engagementAnnouncement({ ...e, role_name: null }, '2027-03-01').startsWith("J'ai chanté La Traviata")).toBe(true);
  });
});

describe('relativeDate', () => {
  const now = new Date('2026-12-31T12:00:00Z');
  it('gradue les durées', () => {
    expect(relativeDate('2026-12-31T11:59:40Z', now)).toBe("à l'instant");
    expect(relativeDate('2026-12-31T11:55:00Z', now)).toBe('il y a 5 min');
    expect(relativeDate('2026-12-31T09:00:00Z', now)).toBe('il y a 3 h');
    expect(relativeDate('2026-12-30T10:00:00Z', now)).toBe('hier');
    expect(relativeDate('2026-12-27T10:00:00Z', now)).toBe('il y a 4 jours');
  });
  it('donne la date au-delà d’une semaine, avec l’année si elle diffère', () => {
    expect(relativeDate('2026-11-02T10:00:00Z', now)).toBe('2 novembre');
    expect(relativeDate('2025-11-02T10:00:00Z', now)).toBe('2 novembre 2025');
  });
});

describe('photos', () => {
  it('refuse les formats et tailles hors limites', () => {
    expect(imageFileError({ type: 'image/gif', size: 10 })).toMatch(/JPEG/);
    expect(imageFileError({ type: 'image/png', size: 6 * 1024 * 1024 })).toMatch(/5 Mo/);
    expect(imageFileError({ type: 'image/webp', size: 1000 })).toBeNull();
  });
  it('range la photo dans le dossier de l’auteur, sous un nom sûr', () => {
    const uid = '10000000-0000-0000-0000-000000000001';
    const path = postImagePath(uid, 'Mon portrait (1).JPEG', '00000000-0000-0000-0000-00000000000a');
    expect(path).toBe(`${uid}/00000000-0000-0000-0000-00000000000a.jpeg`);
    // même forme que la contrainte SQL posts.image_path
    expect(/^[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/.test(path)).toBe(true);
    expect(postImagePath(uid, 'sansextension', 'r')).toBe(`${uid}/r.jpg`);
  });
});

describe('liens', () => {
  it('normalise et valide', () => {
    expect(normalizeLink('opera-lyon.com/saison')).toBe('https://opera-lyon.com/saison');
    expect(normalizeLink('javascript:alert(1)')).toBeNull();
    expect(normalizeLink('   ')).toBeNull();
    expect(normalizeLink('localhost')).toBeNull();
    expect(linkHost('https://www.opera-lyon.com/saison')).toBe('opera-lyon.com');
  });
  it('coupe les extraits proprement', () => {
    expect(excerpt('Un  texte\n\nsur deux lignes')).toBe('Un texte sur deux lignes');
    expect(excerpt('a'.repeat(200), 10)).toBe(`${'a'.repeat(9)}…`);
  });
});
