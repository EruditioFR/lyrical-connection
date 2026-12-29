import { describe, it, expect } from 'vitest';
import {
  applicationOutcome, splitTimeline, roleDebuts, needsFollowUp, yearSummary, careerYears, nextEngagement,
  formatDateRange, placeLine, type EngagementLike,
} from './career';

const e = (id: string, start: string, over: Partial<EngagementLike> = {}): EngagementLike => ({
  id, kind: 'opera', title: 'La Traviata', work_id: 'w1', role_name: 'Violetta', city: 'Lyon', country: 'France',
  start_date: start, end_date: start, status: 'confirmed', ...over,
});

describe('candidatures Lyrisphere dans le journal', () => {
  it('cache le résultat tant qu’il n’est pas publié', () => {
    expect(applicationOutcome('accepted', false)).toBe('pending');
    expect(applicationOutcome('accepted', true)).toBe('accepted');
    expect(applicationOutcome('rejected', true)).toBe('declined');
    expect(applicationOutcome('shortlisted', true)).toBe('callback');
    expect(applicationOutcome('withdrawn', false)).toBe('withdrawn');
  });
});

describe('frise', () => {
  it('sépare l’à-venir (du plus proche) et le passé par année (le plus récent d’abord)', () => {
    const list = [
      e('a', '2027-03-01'), e('b', '2026-12-31', { end_date: '2027-01-05' }), e('c', '2025-05-01'),
      e('d', '2026-02-01'), e('x', '2027-06-01', { status: 'cancelled' }),
    ];
    const { upcoming, past } = splitTimeline(list, '2027-01-01');
    expect(upcoming.map(i => i.id)).toEqual(['b', 'a']);
    expect(past.map(p => [p.year, p.items.map(i => i.id)])).toEqual([[2027, ['x']], [2026, ['d']], [2025, ['c']]]);
  });

  it('prochain engagement : options comprises, annulations exclues', () => {
    expect(nextEngagement([e('a', '2027-05-01'), e('b', '2027-02-01', { status: 'option' }), e('c', '2027-01-15', { status: 'cancelled' })], '2027-01-01')?.id).toBe('b');
    expect(nextEngagement([e('a', '2026-05-01')], '2027-01-01')).toBeNull();
  });
});

describe('prises de rôle', () => {
  it('ne compte qu’une fois chaque rôle, à sa première date confirmée', () => {
    const list = [
      e('reprise', '2026-04-01'), e('premiere', '2024-02-01'),
      e('option', '2023-01-01', { status: 'option' }),
      e('autre', '2026-06-01', { work_id: null, title: 'Carmen', role_name: 'Micaëla' }),
      e('sans-role', '2026-07-01', { role_name: null }),
      e('casse', '2026-08-01', { work_id: null, title: ' carmen ', role_name: 'micaëla' }),
    ];
    expect(roleDebuts(list).map(i => i.id)).toEqual(['premiere', 'autre']);
  });
});

describe('relances', () => {
  it('signale les auditions en attente depuis 30 jours ou dont la relance est due', () => {
    const today = '2027-03-31';
    expect(needsFollowUp({ id: '1', audition_date: '2027-03-01', outcome: 'pending', follow_up_on: null }, today)).toBe(true);
    expect(needsFollowUp({ id: '2', audition_date: '2027-03-02', outcome: 'pending', follow_up_on: null }, today)).toBe(false);
    expect(needsFollowUp({ id: '3', audition_date: '2027-03-20', outcome: 'callback', follow_up_on: '2027-03-31' }, today)).toBe(true);
    expect(needsFollowUp({ id: '4', audition_date: '2026-01-01', outcome: 'pending', follow_up_on: '2027-04-10' }, today)).toBe(false);
    expect(needsFollowUp({ id: '5', audition_date: '2026-01-01', outcome: 'declined', follow_up_on: null }, today)).toBe(false);
  });
});

describe('bilan annuel', () => {
  const engagements = [
    e('1', '2025-03-01'),
    e('2', '2026-01-10'),
    e('3', '2026-05-01', { kind: 'recital', title: 'Récital', work_id: null, role_name: null, city: 'Paris' }),
    e('4', '2026-09-01', { title: 'Carmen', work_id: 'w2', role_name: 'Micaëla', city: 'Genève', country: 'Suisse' }),
    e('5', '2026-10-01', { status: 'option', city: 'Berlin' }),
  ];
  const auditions = [
    { id: 'a', audition_date: '2026-02-01', outcome: 'accepted', follow_up_on: null },
    { id: 'b', audition_date: '2026-03-01', outcome: 'declined', follow_up_on: null },
    { id: 'c', audition_date: '2026-04-01', outcome: 'declined', follow_up_on: null },
    { id: 'd', audition_date: '2026-06-01', outcome: 'pending', follow_up_on: null },
    { id: 'z', audition_date: '2025-06-01', outcome: 'accepted', follow_up_on: null },
  ];

  it('compte les engagements confirmés, les rôles, les prises de rôle et les lieux', () => {
    const s = yearSummary(engagements, auditions, 2026);
    expect(s.engagements).toBe(3);
    expect(s.byKind).toEqual({ opera: 2, recital: 1 });
    expect(s.roles).toBe(2);
    expect(s.debuts.map(d => d.id)).toEqual(['4']);
    expect(s.cities).toEqual(['Genève', 'Lyon', 'Paris']);
    expect(s.countries).toBe(2);
  });

  it('calcule le taux de réussite sur les seules auditions avec une réponse', () => {
    const s = yearSummary(engagements, auditions, 2026);
    expect(s.auditions).toBe(4);
    expect([s.accepted, s.decided]).toEqual([1, 3]);
    expect(s.successRate).toBeCloseTo(1 / 3);
    expect(yearSummary([], [{ id: 'p', audition_date: '2026-01-01', outcome: 'pending', follow_up_on: null }], 2026).successRate).toBeNull();
  });

  it('liste les années, la plus récente d’abord', () => {
    expect(careerYears(engagements, auditions)).toEqual([2026, 2025]);
  });
});

describe('affichage', () => {
  it('écrit les périodes en français sans répéter le mois ni l’année', () => {
    expect(formatDateRange('2027-03-04', '2027-03-04')).toBe('4 mars 2027');
    expect(formatDateRange('2027-03-04', '2027-03-12')).toBe('4 – 12 mars 2027');
    expect(formatDateRange('2027-03-28', '2027-04-02')).toBe('28 mars – 2 avril 2027');
    expect(formatDateRange('2026-12-30', '2027-01-02')).toBe('30 décembre 2026 – 2 janvier 2027');
  });

  it('compose le lieu sans répétition', () => {
    expect(placeLine({ company: 'Opéra de Lyon', venue: 'Opéra de Lyon', city: 'Lyon', country: 'France' })).toBe('Opéra de Lyon · Lyon, France');
    expect(placeLine({ company: null, venue: 'Salle Gaveau', city: 'Paris', country: null })).toBe('Salle Gaveau · Paris');
  });
});
