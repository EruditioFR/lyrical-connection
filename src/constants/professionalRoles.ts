import type { Database } from '@/integrations/supabase/types';

export type ProfessionalRole = Database['public']['Enums']['professional_role'];

export const PROFESSIONAL_ROLE_LABELS: Record<ProfessionalRole, string> = {
  casting_director: 'Directeur de casting',
  vocal_coach: 'Coach vocal',
  conductor: "Chef d'orchestre",
  opera_house_manager: "Directeur d'opéra",
  voice_teacher: 'Professeur de chant',
  artistic_agent: 'Agent artistique',
  producer: 'Producteur',
  competition_director: 'Directeur de concours',
  stage_director: 'Metteur en scène',
  author: 'Auteur / librettiste',
  composer: 'Compositeur',
};

/** Ordre et regroupement des métiers dans les formulaires (inscription, profil, administration). */
export const PROFESSIONAL_ROLE_GROUPS: { label: string; roles: ProfessionalRole[] }[] = [
  { label: 'Direction artistique', roles: ['casting_director', 'opera_house_manager', 'producer', 'competition_director'] },
  { label: 'Création', roles: ['stage_director', 'author', 'composer'] },
  { label: 'Formation et coaching', roles: ['vocal_coach', 'voice_teacher'] },
  { label: 'Accompagnement', roles: ['conductor', 'artistic_agent'] },
];

export const getProfessionalRoleLabel = (role: string | null | undefined) =>
  (role && PROFESSIONAL_ROLE_LABELS[role as ProfessionalRole]) || role || '';
