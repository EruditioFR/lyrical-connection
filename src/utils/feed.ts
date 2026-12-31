// Fil d'actualité : libellés, annonces d'engagement, dates relatives, photos et liens de partage.
import { formatDateRange, placeLine } from '@/utils/career';

export const POST_MAX_LENGTH = 3000;
export const POST_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const POST_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const POST_VISIBILITIES = {
  public: 'Public',
  members: 'Membres',
} as const;
export type PostVisibility = keyof typeof POST_VISIBILITIES;

export const POST_VISIBILITY_HINTS: Record<PostVisibility, string> = {
  public: 'Visible de tous : fil, fiche, page personnelle et lien partagé.',
  members: 'Lue seulement par les membres connectés de Lyrisphere.',
};

export const REPORT_REASONS = {
  spam: 'Publicité ou contenu répétitif',
  inappropriate: 'Contenu inapproprié',
  harassment: 'Harcèlement ou propos haineux',
  false_information: 'Information fausse ou trompeuse',
  other: 'Autre raison',
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;

interface AnnouncedEngagement {
  title: string;
  role_name?: string | null;
  company?: string | null;
  venue?: string | null;
  city?: string | null;
  country?: string | null;
  start_date: string;
  end_date: string;
}

/** Texte proposé pour annoncer un engagement (le chanteur le modifie avant de publier) */
export const engagementAnnouncement = (e: AnnouncedEngagement, today = new Date().toISOString().slice(0, 10)) => {
  const past = e.end_date < today;
  const verb = past ? "J'ai chanté" : 'Je chanterai';
  const what = e.role_name ? `${e.role_name} dans ${e.title}` : e.title;
  const where = placeLine(e);
  const when = formatDateRange(e.start_date, e.end_date);
  return `${verb} ${what}${where ? ` — ${where}` : ''}, ${when}.`;
};

/** « à l'instant », « il y a 5 min », « il y a 3 h », « hier », puis la date */
export const relativeDate = (iso: string, now = new Date()) => {
  const date = new Date(iso);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} jours`;
  return date.toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}),
  });
};

/** Erreur à afficher si la photo ne convient pas, sinon null */
export const imageFileError = (file: { type: string; size: number }) => {
  if (!(POST_IMAGE_TYPES as readonly string[]).includes(file.type)) return 'Formats acceptés : JPEG, PNG ou WebP.';
  if (file.size > POST_IMAGE_MAX_BYTES) return 'La photo dépasse 5 Mo.';
  return null;
};

/** Chemin de stockage : dossier de l'auteur, nom aléatoire (exigé par la règle d'accès) */
export const postImagePath = (userId: string, fileName: string, random: string = crypto.randomUUID()) => {
  const dot = fileName.lastIndexOf('.');
  const ext = (dot > 0 ? fileName.slice(dot + 1) : '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
  return `${userId}/${random}.${ext}`;
};

export const postUrl = (postId: string, origin = window.location.origin) => `${origin}/actualites/${postId}`;

/** Extrait d'une ligne pour les titres de partage et la modération */
export const excerpt = (text: string, max = 120) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};

/** Une URL http(s) valide, sinon null */
export const normalizeLink = (value: string) => {
  const v = value.trim();
  if (!v) return null;
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes('.') ? url.toString() : null;
  } catch {
    return null;
  }
};

export const linkHost = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};
