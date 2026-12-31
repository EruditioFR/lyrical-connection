// Dernières actualités d'un chanteur ou d'un professionnel (fiche, page personnelle, page professionnelle).
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eyebrow } from '@/components/editorial/Editorial';
import { Button } from '@/components/ui/button';
import { useAuthorPosts, type Post } from '@/hooks/useFeed';
import { PostCard } from './PostCard';
import { EditPostDialog } from './EditPostDialog';

interface Props {
  artistProfileId?: string;
  professionalProfileId?: string;
  variant?: 'page' | 'profile';
  limit?: number;
}

/** Rien n'est affiché sans publication visible */
export const AuthorPosts = ({ artistProfileId, professionalProfileId, variant = 'profile', limit = 3 }: Props) => {
  const { data: posts = [] } = useAuthorPosts({ artistProfileId, professionalProfileId }, limit);
  const [editing, setEditing] = useState<Post | null>(null);
  if (posts.length === 0) return null;

  return (
    <div>
      <Eyebrow className="mb-3">Actualités</Eyebrow>
      <h2 className={`${variant === 'page' ? 'text-3xl' : 'text-2xl'} font-serif mb-4`}>Dernières nouvelles</h2>
      <div className="border-b border-border">
        {posts.map(post => <PostCard key={post.id} post={post} onEdit={setEditing} />)}
      </div>
      {variant === 'profile' && (
        <Button variant="link" asChild className="px-0 mt-2"><Link to="/actualites">Voir le fil d’actualité</Link></Button>
      )}
      <EditPostDialog post={editing} onOpenChange={open => !open && setEditing(null)} />
    </div>
  );
};
