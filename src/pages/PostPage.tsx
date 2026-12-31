// Page d'une publication, ouverte depuis un lien partagé (publique si la publication l'est).
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/editorial/Editorial';
import { PanelSkeleton } from '@/components/dashboard/Panel';
import { PostCard } from '@/components/feed/PostCard';
import { authorOf } from '@/components/feed/postAuthor';
import { EditPostDialog } from '@/components/feed/EditPostDialog';
import { useAuth } from '@/hooks/useAuth';
import { usePost, type Post } from '@/hooks/useFeed';
import { excerpt } from '@/utils/feed';

const PostPage = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { data: post, isLoading } = usePost(id);
  const [editing, setEditing] = useState<Post | null>(null);

  useEffect(() => {
    if (!post) return;
    const previous = document.title;
    document.title = `${authorOf(post).name} : ${excerpt(post.body, 60)} | Lyrisphere`;
    return () => { document.title = previous; };
  }, [post]);

  return (
    <Layout>
      <div className="container mx-auto px-4 md:px-6 py-12 max-w-3xl">
        <Eyebrow className="mb-6"><Link to="/actualites" className="hover:underline underline-offset-4">Actualités</Link></Eyebrow>
        {isLoading ? <PanelSkeleton /> : post ? (
          <>
            <div className="border-b border-border"><PostCard post={post} onEdit={setEditing} linkDate={false} /></div>
            {!user && (
              <div className="mt-10 rounded-md border border-border p-5">
                <p className="font-serif text-xl mb-1">Rejoignez Lyrisphere</p>
                <p className="text-muted-foreground mb-4">Le réseau des chanteurs lyriques et des professionnels de l’opéra.</p>
                <Button asChild><Link to="/auth">Créer un compte</Link></Button>
              </div>
            )}
          </>
        ) : (
          <div className="py-8">
            <h1 className="font-serif text-2xl mb-2">Publication introuvable</h1>
            <p className="text-muted-foreground mb-4">
              {user
                ? 'Elle a peut-être été supprimée par son auteur.'
                : 'Elle a peut-être été supprimée, ou elle est réservée aux membres connectés.'}
            </p>
            <Button asChild variant="outline"><Link to={user ? '/actualites' : '/auth'}>{user ? 'Retour au fil' : 'Se connecter'}</Link></Button>
          </div>
        )}
      </div>
      <EditPostDialog post={editing} onOpenChange={open => !open && setEditing(null)} />
    </Layout>
  );
};

export default PostPage;
