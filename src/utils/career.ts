// Suivi de carrière : libellés, frise des engagements, journal des auditions et bilan annuel.
// Calculs purs (sans accès aux données), testés dans career.test.ts.

export const ENGAGEMENT_KINDS = {
  opera: "Production d'opéra",
  concert: 'Concert',
  recital: 'Récital',
  oratorio: 'Oratorio',
  recording: 'Enregistrement',
  festival: 'Festival',
  competition: 'Concours',
  masterclass: 'Masterclass',
  other: 'Autre',
} as const;
export type EngagementKind = keyof typeof ENGAGEMENT_KINDS;

export const ENGAGEMENT_STATUSES = {
  confirmed: 'Confirmé',
  option: 'Option',
  cancelled: 'Annulé',
} as const;
export type EngagementStatus = keyof typeof ENGAGEMENT_STATUSES;

export const AUDITION_KINDS = {
  audition: 'Audition',
  competition: 'Concours',
  casting: 'Casting',
  young_artist_program: 'Académie ou troupe',
  other: 'Autre',
} as const;
export type AuditionKind = keyof typeof AUDITION_KINDS;

export const AUDITION_OUTCOMES = {
  pending: 'En attente',
  callback: 'Rappel',
  accepted: 'Retenu',
  declined: 'Non retenu',
  no_response: 'Sans réponse',
  withdrawn: 'Retiré',
} as const;
export type AuditionOutcome = keyof typeof AUDITION_OUTCOMES;

export const label = <T extends Record<string, string>>(labels: T, key: string | null | undefined) =>
  (key && key in labels ? labels[key as keyof T] : key) ?? '';

export interface EngagementLike {
  id: string;
  kind: string;
  title: string;
  work_id: string | null;
  role_name: string | null;
  city: string | null;
  country: string | null;
  start_date: string;
  end_date: string;
  status: string;
}

export interface AuditionLike {
  id: string;
  audition_date: string;
  outcome: string;
  follow_up_on: string | null;
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
const year = (date: string) => Number(date.slice(0, 4));
const byStartAsc = <T extends { start_date: string }>(a: T, b: T) => a.start_date.localeCompare(b.start_date);

/** Statut d'une candidature Lyrisphere traduit en résultat du journal (résultat masqué tant qu'il n'est pas publié) */
export const applicationOutcome = (status: string, resultsPublished: boolean): AuditionOutcome => {
  if (status === 'withdrawn') return 'withdrawn';
  if (!resultsPublished) return 'pending';
  switch (status) {
    case 'accepted': return 'accepted';
    case 'rejected': return 'declined';
    case 'shortlisted':
    case 'waitlisted': return 'callback';
    default: return 'pending';
  }
};

/** Frise : à venir (du plus proche au plus lointain) et passés regroupés par année (la plus récente d'abord) */
export const splitTimeline = <T extends EngagementLike>(engagements: T[], today = todayISO()) => {
  const upcoming = engagements.filter(e => e.end_date >= today && e.status !== 'cancelled').sort(byStartAsc);
  const pastAll = engagements.filter(e => e.end_date < today || e.status === 'cancelled').sort((a, b) => b.start_date.localeCompare(a.start_date));
  const past = new Map<number, T[]>();
  for (const e of pastAll) past.set(year(e.start_date), [...(past.get(year(e.start_date)) ?? []), e]);
  return { upcoming, past: [...past.entries()].map(([y, items]) => ({ year: y, items })) };
};

/** Clé d'un rôle : même œuvre (ou même titre) et même personnage, sans tenir compte des majuscules */
const roleKey = (e: EngagementLike) =>
  e.role_name ? `${e.work_id ?? e.title.trim().toLowerCase()}|${e.role_name.trim().toLowerCase()}` : null;

/** Prises de rôle : chaque rôle confirmé, à sa première date */
export const roleDebuts = <T extends EngagementLike>(engagements: T[]) => {
  const first = new Map<string, T>();
  for (const e of engagements.filter(e => e.status === 'confirmed').sort(byStartAsc)) {
    const k = roleKey(e);
    if (k && !first.has(k)) first.set(k, e);
  }
  return [...first.values()];
};

/** Auditions qui attendent une relance : date de relance atteinte, ou en attente depuis plus de 30 jours sans relance prévue */
export const needsFollowUp = (a: AuditionLike, today = todayISO()) => {
  if (a.outcome !== 'pending' && a.outcome !== 'callback') return false;
  if (a.follow_up_on) return a.follow_up_on <= today;
  const limit = new Date(today + 'T00:00:00Z');
  limit.setUTCDate(limit.getUTCDate() - 30);
  return a.audition_date <= limit.toISOString().slice(0, 10);
};

export const careerYears = (engagements: EngagementLike[], auditions: AuditionLike[]) =>
  [...new Set([...engagements.map(e => year(e.start_date)), ...auditions.map(a => year(a.audition_date))])].sort((a, b) => b - a);

/** Bilan d'une année : engagements confirmés, prises de rôle, villes, auditions et taux de réussite */
export const yearSummary = <T extends EngagementLike>(engagements: T[], auditions: AuditionLike[], y: number) => {
  const confirmed = engagements.filter(e => e.status === 'confirmed' && year(e.start_date) === y);
  const byKind: Partial<Record<string, number>> = {};
  for (const e of confirmed) byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
  const roles = new Set(confirmed.map(roleKey).filter(Boolean));
  const debuts = roleDebuts(engagements).filter(e => year(e.start_date) === y);
  const cities = [...new Set(confirmed.map(e => e.city?.trim()).filter((c): c is string => !!c))].sort((a, b) => a.localeCompare(b, 'fr'));
  const countries = new Set(confirmed.map(e => e.country?.trim().toLowerCase()).filter(Boolean));

  const yearAuditions = auditions.filter(a => year(a.audition_date) === y);
  const outcomes: Partial<Record<AuditionOutcome, number>> = {};
  for (const a of yearAuditions) outcomes[a.outcome as AuditionOutcome] = (outcomes[a.outcome as AuditionOutcome] ?? 0) + 1;
  const accepted = outcomes.accepted ?? 0;
  const decided = accepted + (outcomes.declined ?? 0);

  return {
    year: y,
    engagements: confirmed.length,
    byKind,
    roles: roles.size,
    debuts,
    cities,
    countries: countries.size,
    auditions: yearAuditions.length,
    outcomes,
    accepted,
    decided,
    successRate: decided > 0 ? accepted / decided : null,
  };
};

/** Prochain engagement non annulé (confirmé ou en option) */
export const nextEngagement = <T extends EngagementLike>(engagements: T[], today = todayISO()) =>
  engagements.filter(e => e.end_date >= today && e.status !== 'cancelled').sort(byStartAsc)[0] ?? null;

export const formatDateRange = (start: string, end: string) => {
  const d = (s: string, opts: Intl.DateTimeFormatOptions) => new Date(s + 'T00:00:00').toLocaleDateString('fr-FR', opts);
  if (start === end) return d(start, { day: 'numeric', month: 'long', year: 'numeric' });
  if (start.slice(0, 7) === end.slice(0, 7)) return `${d(start, { day: 'numeric' })} – ${d(end, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  if (start.slice(0, 4) === end.slice(0, 4)) return `${d(start, { day: 'numeric', month: 'long' })} – ${d(end, { day: 'numeric', month: 'long', year: 'numeric' })}`;
  return `${d(start, { day: 'numeric', month: 'long', year: 'numeric' })} – ${d(end, { day: 'numeric', month: 'long', year: 'numeric' })}`;
};

/** « Opéra de Lyon · Lyon, France » */
export const placeLine = (e: { company?: string | null; venue?: string | null; city?: string | null; country?: string | null }) =>
  [e.company, e.venue && e.venue !== e.company ? e.venue : null, [e.city, e.country].filter(Boolean).join(', ') || null]
    .filter(Boolean)
    .join(' · ');
