import { supabase } from '@/integrations/supabase/client';
import { isMissingFunction } from '@/lib/supabaseErrors';

// Les e-mails et téléphones des profils ne sont plus lisibles directement (migration
// 20261228100000_protect_contact_details.sql) : `select('*')` sur ces tables échoue désormais.
// On demande donc des colonnes explicites, et les coordonnées passent par get_*_contacts,
// qui ne les renvoie qu'aux personnes autorisées.

/** Colonnes de artist_profiles lisibles par un membre connecté (sans e-mail ni téléphone) */
export const ARTIST_PROFILE_COLUMNS =
  'id, user_id, stage_name, voice_type, bio, birth_date, nationality, gender, location, website, social_links, spoken_languages, experience_years, repertoire, project_description, profile_image_url, cover_image_url, is_active, is_free_account, created_by_admin, public_visibility_premium, premium_subscription_end, public_slug, tenant_id, created_at, updated_at';

/** Colonnes de professional_profiles lisibles par tous (sans e-mail ni téléphone) */
export const PROFESSIONAL_PROFILE_COLUMNS =
  'id, user_id, company_name, professional_role, bio, location, website, social_links, logo_url, team_description, intervention_radius, is_active, is_verified, is_free_account, created_by_admin, public_visibility_premium, premium_subscription_end, tenant_id, created_at, updated_at';

export type ContactDetails = { contact_email: string | null; phone: string | null };

/** Coordonnées des chanteurs que l'utilisateur a le droit de voir (lui-même, admin, pro destinataire d'une candidature) */
export const fetchArtistContacts = async (artistIds: (string | null | undefined)[]) => {
  const ids = [...new Set(artistIds.filter((id): id is string => !!id))];
  const map = new Map<string, ContactDetails>();
  if (ids.length === 0) return map;
  const { data, error } = await supabase.rpc('get_artist_contacts', { p_artist_ids: ids });
  if (isMissingFunction(error)) {
    // Avant la migration 20261228100000, la fonction n'existe pas mais les colonnes sont encore
    // lisibles : on les lit directement, sinon un formulaire enregistré effacerait les coordonnées.
    const { data: legacy } = await supabase.from('artist_profiles').select('id, contact_email, phone').in('id', ids);
    for (const row of legacy ?? []) map.set(row.id, { contact_email: row.contact_email, phone: row.phone });
    return map;
  }
  if (error) {
    console.warn('Coordonnées des artistes indisponibles :', error.message);
    return map;
  }
  for (const row of data ?? []) map.set(row.artist_profile_id, { contact_email: row.contact_email, phone: row.phone });
  return map;
};

/** Coordonnées des professionnels que l'utilisateur a le droit de voir (lui-même, abonnés, admin) */
export const fetchProfessionalContacts = async (professionalIds: (string | null | undefined)[]) => {
  const ids = [...new Set(professionalIds.filter((id): id is string => !!id))];
  const map = new Map<string, ContactDetails>();
  if (ids.length === 0) return map;
  const { data, error } = await supabase.rpc('get_professional_contacts', { p_professional_ids: ids });
  if (isMissingFunction(error)) {
    // Avant la migration 20261228100000, la fonction n'existe pas mais les colonnes sont encore
    // lisibles : on les lit directement, sinon un formulaire enregistré effacerait les coordonnées.
    const { data: legacy } = await supabase.from('professional_profiles').select('id, contact_email, phone').in('id', ids);
    for (const row of legacy ?? []) map.set(row.id, { contact_email: row.contact_email, phone: row.phone });
    return map;
  }
  if (error) {
    console.warn('Coordonnées des professionnels indisponibles :', error.message);
    return map;
  }
  for (const row of data ?? []) map.set(row.professional_profile_id, { contact_email: row.contact_email, phone: row.phone });
  return map;
};

const EMPTY: ContactDetails = { contact_email: null, phone: null };

/** Ajoute contact_email et phone (ou null) à chaque profil */
export const withContacts = <T extends { id: string }>(rows: T[], contacts: Map<string, ContactDetails>) =>
  rows.map(row => ({ ...row, ...(contacts.get(row.id) ?? EMPTY) }));
