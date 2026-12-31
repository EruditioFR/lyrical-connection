// Fil d'actualité : publier, lire son réseau ou toute la communauté.
import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Eyebrow } from '@/components/editorial/Editorial';
import { PanelSkeleton } from '@/components/dashboard/Panel';
import { PostCard } from '@/components/feed/PostCard';
import { PostComposer } from '@/components/feed/PostComposer';
import { EditPostDialog } from '@/components/feed/EditPostDialog';
import { useUserType } from '@/hooks/useUserType';
import { useFeed, type FeedScope, type Post, type PostAuthor } from '@/hooks/useFeed';

const FeedList = ({ scope, myArtistId, onEdit }: { scope: FeedScope; myArtistId?: string | null; onEdit: (p: Post) => void }) => {
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } = useFeed(scope, myArtistId);
  const pages = data?.pages ?? [];
  const posts = pages.flatMap(p => p.posts);

  if (isLoading) return <PanelSkeleton />;
  if (pages[0]?.unavailable) {
    return <p className="py-6 text-sm text-muted-foreground">Le fil d’actualité sera disponible dans quelques instants, le temps de la mise à jour du site.</p>;
  }
  if (posts.length === 0) {
    return scope === 'network' ? (
      <div className="border-t border-border py-10">
        <p className="font-serif text-xl mb-2">Votre réseau est encore silencieux</p>
        <p className="text-muted-foreground mb-4 max-w-xl">Suivez d’autres chanteurs depuis leur fiche pour retrouver ici leurs annonces, ou lisez toute la communauté.</p>
        <Button asChild variant="outline"><Link to="/artistes">Découvrir des chanteurs</Link></Button>
      </div>
    ) : (
      <p className="border-t border-border py-10 text-muted-foreground">Aucune publication pour l’instant. Soyez le premier ou la première à partager une nouvelle.</p>
    );
  }

  return (
    <div>
      <div className="border-b border-border">
        {posts.map(post => <PostCard key={post.id} post={post} onEdit={onEdit} />)}
      </div>
      {hasNextPage && (
        <div className="mt-6 text-center">
          <Button variant="outline" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? 'Chargement…' : 'Publications plus anciennes'}
          </Button>
        </div>
      )}
    </div>
  );
};

const Feed = () => {
  const { artistProfile, professionalProfile, isLoading } = useUserType();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Post | null>(null);
  const announce = params.get('annoncer');

  const author: PostAuthor | null = artistProfile
    ? { artistProfileId: artistProfile.id }
    : professionalProfile
      ? { professionalProfileId: professionalProfile.id }
      : null;
  // « Mon réseau » : les chanteurs suivis (les professionnels lisent toute la communauté)
  const canFollow = !!artistProfile;
  const scope: FeedScope = canFollow && params.get('fil') !== 'tous' ? 'network' : 'all';

  const setScope = (value: string) => {
    const next = new URLSearchParams(params);
    if (value === 'all') next.set('fil', 'tous');
    else next.delete('fil');
    setParams(next, { replace: true });
  };

  const clearAnnounce = () => {
    const next = new URLSearchParams(params);
    next.delete('annoncer');
    setParams(next, { replace: true });
  };

  return (
    <Layout>
      <div className="container mx-auto px-4 md:px-6 py-12 max-w-3xl">
        <header className="mb-8">
          <Eyebrow className="mb-3">Actualités</Eyebrow>
          <h1 className="text-3xl md:text-4xl font-serif">Le fil de la communauté</h1>
          <p className="mt-2 text-muted-foreground max-w-2xl">
            Annoncez vos engagements, vos enregistrements et vos saisons ; suivez ceux des autres.
          </p>
        </header>

        {isLoading ? <PanelSkeleton /> : (
          <>
            {author ? (
              <section aria-label="Publier" className="mb-10 rounded-md border border-border p-4 md:p-5">
                <PostComposer
                  key={announce ?? 'new'}
                  author={author}
                  engagementId={announce}
                  autoFocus={!!announce}
                  onDone={announce ? clearAnnounce : undefined}
                />
              </section>
            ) : (
              <div className="mb-10 rounded-md border border-border p-5">
                <p className="text-muted-foreground mb-3">Complétez votre profil pour publier dans le fil.</p>
                <Button asChild variant="outline"><Link to="/profil">Compléter mon profil</Link></Button>
              </div>
            )}

            {canFollow && (
              <Tabs value={scope} onValueChange={setScope} className="mb-2">
                <TabsList>
                  <TabsTrigger value="network">Mon réseau</TabsTrigger>
                  <TabsTrigger value="all">Toute la communauté</TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            <FeedList scope={scope} myArtistId={artistProfile?.id} onEdit={setEditing} />
          </>
        )}
      </div>
      <EditPostDialog post={editing} onOpenChange={open => !open && setEditing(null)} />
    </Layout>
  );
};

export default Feed;
