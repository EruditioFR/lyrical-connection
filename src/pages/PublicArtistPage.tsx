import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink, MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useArtistPhotos } from '@/hooks/useArtistPhotos';
import { useArtistAirs } from '@/hooks/useArtistAirs';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Eyebrow } from '@/components/editorial/Editorial';
import AirPlayer from '@/components/profile/AirPlayer';
import { RepertoireManager } from '@/components/profile/RepertoireManager';
import { PublicEngagements } from '@/components/career/PublicEngagements';
import { usePublicEngagements } from '@/hooks/useCareer';
import { AuthorPosts } from '@/components/feed/AuthorPosts';
import { useAuthorPosts } from '@/hooks/useFeed';
import { ComposeMessage } from '@/components/messaging/ComposeMessage';
import NotFound from '@/pages/NotFound';

// Champs affichés publiquement : jamais l'e-mail ni le téléphone
const PUBLIC_FIELDS = 'id, user_id, stage_name, voice_type, location, nationality, bio, project_description, spoken_languages, website, social_links, cover_image_url, profile_image_url, public_slug';

const socialLinks = (value: unknown): { label: string; url: string }[] => {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, unknown>)
    .filter(([, url]) => typeof url === 'string' && /^https?:\/\//.test(url))
    .map(([label, url]) => ({ label: label.charAt(0).toUpperCase() + label.slice(1), url: url as string }));
};

/** Page personnelle lyrisphere.com/<nom> d'un chanteur abonné. */
const PublicArtistPage = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { user } = useAuth();
  const [composing, setComposing] = useState(false);

  const { data: profile, isLoading } = useQuery({
    queryKey: ['public-artist-page', slug],
    queryFn: async () => {
      const { data: id, error } = await supabase.rpc('resolve_public_artist_page', { p_slug: slug.toLowerCase() });
      if (error || !id) return null;
      const { data } = await supabase.from('artist_profiles').select(PUBLIC_FIELDS).eq('id', id).maybeSingle();
      return data;
    },
  });

  const { photos, getPhotoUrl } = useArtistPhotos(profile?.id);
  const portrait = photos?.find(p => p.is_profile_photo);
  const portraitUrl = portrait ? getPhotoUrl(portrait.file_path) : profile?.profile_image_url;
  const gallery = (photos ?? []).filter(p => p.id !== portrait?.id).slice(0, 9);
  const { airs = [] } = useArtistAirs(profile?.id ?? '');
  const hasRecordings = airs.length > 0;
  const { data: engagements = [] } = usePublicEngagements(profile?.id);
  const { data: posts = [] } = useAuthorPosts({ artistProfileId: profile?.id }, 3);

  useEffect(() => {
    if (!profile) return;
    const previous = document.title;
    document.title = `${profile.stage_name}${profile.voice_type ? ` · ${profile.voice_type}` : ''}`;
    return () => { document.title = previous; };
  }, [profile]);

  if (isLoading) {
    return <div className="min-h-screen bg-background" aria-busy="true" />;
  }
  if (!profile) return <NotFound />;

  const links = [
    ...(profile.website ? [{ label: 'Site web', url: profile.website }] : []),
    ...socialLinks(profile.social_links),
  ];
  const facts = [profile.voice_type, profile.location, profile.nationality].filter(Boolean);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="container mx-auto px-4 md:px-6 h-14 flex items-center justify-between">
          <span className="font-serif text-lg">{profile.stage_name}</span>
          <nav aria-label="Sections" className="hidden sm:flex gap-6 text-sm text-muted-foreground">
            {hasRecordings && <a href="#ecouter" className="hover:text-foreground">Écouter</a>}
            {profile.bio && <a href="#biographie" className="hover:text-foreground">Biographie</a>}
            {engagements.length > 0 && <a href="#agenda" className="hover:text-foreground">Agenda</a>}
            {posts.length > 0 && <a href="#actualites" className="hover:text-foreground">Actualités</a>}
            <a href="#repertoire" className="hover:text-foreground">Répertoire</a>
            {gallery.length > 0 && <a href="#photos" className="hover:text-foreground">Photos</a>}
            <a href="#contact" className="hover:text-foreground">Contact</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="container mx-auto px-4 md:px-6 py-12 md:py-20 grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center">
          <div className="aspect-[4/5] bg-muted overflow-hidden">
            {portraitUrl ? (
              <img src={portraitUrl} alt={`Portrait de ${profile.stage_name}`} className="w-full h-full object-cover" />
            ) : null}
          </div>
          <div>
            {facts.length > 0 && <Eyebrow className="mb-4">{facts.join(' · ')}</Eyebrow>}
            <h1 className="text-5xl md:text-7xl font-serif leading-none">{profile.stage_name}</h1>
            {profile.project_description && (
              <p className="mt-6 text-xl text-muted-foreground max-w-xl">{profile.project_description}</p>
            )}
            <div className="mt-8 flex flex-wrap gap-3">
              {hasRecordings && <Button asChild size="lg"><a href="#ecouter">Écouter</a></Button>}
              <Button asChild size="lg" variant={hasRecordings ? 'outline' : 'default'}><a href="#contact">Contact</a></Button>
            </div>
          </div>
        </section>

        {hasRecordings && <section id="ecouter" className="border-t border-border">
          <div className="container mx-auto px-4 md:px-6 py-16">
            <Eyebrow className="mb-3">Écouter</Eyebrow>
            <h2 className="text-3xl font-serif mb-8">Enregistrements</h2>
            <AirPlayer artistProfileId={profile.id} />
          </div>
        </section>}

        {profile.bio && (
          <section id="biographie" className="border-t border-border">
            <div className="container mx-auto px-4 md:px-6 py-16 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div>
                <Eyebrow className="mb-3">Parcours</Eyebrow>
                <h2 className="text-3xl font-serif">Biographie</h2>
              </div>
              <div className="max-w-2xl text-lg leading-relaxed whitespace-pre-line">{profile.bio}</div>
            </div>
          </section>
        )}

        {engagements.length > 0 && (
          <section id="agenda" className="border-t border-border">
            <div className="container mx-auto px-4 md:px-6 py-16">
              <PublicEngagements artistProfileId={profile.id} />
            </div>
          </section>
        )}

        {posts.length > 0 && (
          <section id="actualites" className="border-t border-border">
            <div className="container mx-auto px-4 md:px-6 py-16 max-w-4xl">
              <AuthorPosts artistProfileId={profile.id} variant="page" />
            </div>
          </section>
        )}

        <section id="repertoire" className="border-t border-border">
          <div className="container mx-auto px-4 md:px-6 py-16">
            <Eyebrow className="mb-3">Rôles et œuvres</Eyebrow>
            <h2 className="text-3xl font-serif mb-8">Répertoire</h2>
            <RepertoireManager artistProfileId={profile.id} readOnly />
          </div>
        </section>

        {gallery.length > 0 && (
          <section id="photos" className="border-t border-border">
            <div className="container mx-auto px-4 md:px-6 py-16">
              <Eyebrow className="mb-3">Galerie</Eyebrow>
              <h2 className="text-3xl font-serif mb-8">Photos</h2>
              <ul className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {gallery.map(photo => (
                  <li key={photo.id} className="aspect-square bg-muted overflow-hidden">
                    <img src={getPhotoUrl(photo.file_path)} alt={`Photo de ${profile.stage_name}`} loading="lazy" className="w-full h-full object-cover" />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <section id="contact" className="border-t border-border">
          <div className="container mx-auto px-4 md:px-6 py-16 grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <div>
              <Eyebrow className="mb-3">Contact</Eyebrow>
              <h2 className="text-3xl font-serif">Écrire à {profile.stage_name}</h2>
            </div>
            <div className="space-y-6">
              <p className="text-muted-foreground max-w-xl">
                Les messages passent par la messagerie de Lyrisphere : votre adresse et la sienne restent privées.
              </p>
              {user ? (
                user.id !== profile.user_id && (
                  <Button onClick={() => setComposing(true)}>
                    <MessageCircle className="h-4 w-4 mr-2" aria-hidden="true" /> Envoyer un message
                  </Button>
                )
              ) : (
                <Button asChild><Link to="/auth">Se connecter pour écrire</Link></Button>
              )}
              {links.length > 0 && (
                <ul className="divide-y divide-border border-y border-border max-w-xl">
                  {links.map(link => (
                    <li key={link.url}>
                      <a href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between py-3 hover:underline underline-offset-4">
                        {link.label} <ExternalLink className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="container mx-auto px-4 md:px-6 py-8 text-sm text-muted-foreground flex flex-wrap justify-between gap-4">
          <span>© {new Date().getFullYear()} {profile.stage_name}</span>
          <Link to="/" className="hover:text-foreground">Page publiée sur Lyrisphere</Link>
        </div>
      </footer>

      {composing && (
        <Dialog open={composing} onOpenChange={setComposing}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <ComposeMessage recipientId={profile.user_id} recipientName={profile.stage_name} onClose={() => setComposing(false)} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default PublicArtistPage;
