// Nom, image et lien de l'auteur d'une publication (chanteur ou professionnel).
import { getProfessionalRoleLabel } from '@/constants/professionalRoles';
import type { Post } from '@/hooks/useFeed';

export const authorOf = (post: Post) => {
  const a = post.artist_profiles;
  const p = post.professional_profiles;
  if (a) {
    return {
      name: a.stage_name,
      detail: a.voice_type,
      image: a.profile_image_url,
      href: a.public_slug ? `/${a.public_slug}` : `/artistes/${a.id}`,
    };
  }
  return {
    name: p?.company_name ?? 'Professionnel',
    detail: getProfessionalRoleLabel(p?.professional_role),
    image: p?.logo_url ?? null,
    href: p ? `/professionnels/${p.id}` : '#',
  };
};
