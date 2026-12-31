// Modifier une publication, dans une fenêtre.
import React from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { Post } from '@/hooks/useFeed';
import { PostComposer } from './PostComposer';

export const EditPostDialog = ({ post, onOpenChange }: { post: Post | null; onOpenChange: (open: boolean) => void }) => (
  <Dialog open={!!post} onOpenChange={onOpenChange}>
    <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Modifier la publication</DialogTitle>
        <DialogDescription>Les modifications apparaissent aussitôt, avec la mention « Modifiée ».</DialogDescription>
      </DialogHeader>
      {post && (
        <PostComposer
          key={post.id}
          post={post}
          author={post.artist_profile_id ? { artistProfileId: post.artist_profile_id } : { professionalProfileId: post.professional_profile_id as string }}
          onDone={() => onOpenChange(false)}
          onCancel={() => onOpenChange(false)}
        />
      )}
    </DialogContent>
  </Dialog>
);
