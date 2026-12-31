// Adresse personnelle lyrisphere.com/<nom> d'un chanteur abonné.
// Mêmes règles que la base (migration 20261227100000) : 3 à 40 caractères, minuscules, chiffres et
// tirets simples, ni au début ni à la fin, et aucun nom réservé.

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;

// Doit rester identique à public.is_reserved_slug (test : src/utils/publicSlug.test.ts)
export const RESERVED_SLUGS = [
  'about', 'actualites', 'admin', 'admin-profile', 'api', 'app', 'artistes', 'artiste', 'artists', 'auth', 'billing', 'blog',
  'candidatures', 'candidatures-recues', 'carriere', 'casting-dashboard', 'castings', 'cgu', 'change-password',
  'comparer', 'concours', 'contact', 'cookies', 'dashboard', 'evenements', 'events', 'facturation', 'faq',
  'features', 'fonctionnalites', 'help', 'installer', 'invitation', 'liste', 'login', 'logout',
  'mentions-legales', 'mes-candidatures', 'mes-evenements', 'messages', 'notifications', 'politique-confidentialite',
  'pricing', 'professional', 'professional-profile', 'professionnel', 'professionnels', 'profil',
  'profil-professionnel', 'qui-sommes-nous', 'recherche-artistes', 'reset-password', 'settings',
  'signup', 'static', 'subscription', 'sumi-jo', 'support', 'tarifs', 'lyrisphere', 'www',
];

/** « Marie-Hélène  Dupont » → « marie-helene-dupont » */
export const normalizeSlug = (input: string) =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)
    .replace(/-$/, '');

/** Pendant la saisie : comme normalizeSlug, mais garde un tiret final pour pouvoir écrire « marie-l… » */
export const normalizeSlugInput = (input: string) => {
  const keepDash = /[\s\-_'’.]$/.test(input);
  const base = normalizeSlug(input);
  return keepDash && base && base.length < 40 ? `${base}-` : base;
};

export type SlugProblem = 'too_short' | 'format' | 'reserved';

export const slugProblem = (slug: string): SlugProblem | null => {
  if (slug.length < 3) return 'too_short';
  if (!SLUG_PATTERN.test(slug) || slug.includes('--')) return 'format';
  if (RESERVED_SLUGS.includes(slug)) return 'reserved';
  return null;
};

export const SLUG_PROBLEM_LABELS: Record<SlugProblem, string> = {
  too_short: 'Au moins 3 caractères.',
  format: 'Lettres minuscules, chiffres et tirets seulement.',
  reserved: 'Ce nom est réservé par le site.',
};

/** Propositions à partir du nom de scène, de la plus simple à la plus précise */
export const suggestSlugs = (stageName: string, voiceType?: string | null) => {
  const base = normalizeSlug(stageName);
  const parts = base.split('-').filter(Boolean);
  const voice = voiceType ? normalizeSlug(voiceType).split('-')[0] : '';
  const candidates = [
    base,
    parts.length > 1 ? parts.join('') : '',
    voice ? `${base}-${voice}` : '',
    parts.length > 1 ? `${parts[0][0]}-${parts.slice(1).join('-')}` : '',
  ];
  return [...new Set(candidates)].filter(c => c && !slugProblem(c));
};
