import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { isMissingTable } from '@/lib/supabaseErrors';

/**
 * Réseau entre chanteurs : suivre un autre chanteur (gratuit pour tous les chanteurs inscrits).
 * `myArtistId` est le profil artiste de l'utilisateur connecté (absent pour un professionnel).
 */
export const useArtistFollow = (artistId: string | undefined, myArtistId: string | undefined) => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const key = ['artist-follow', artistId, myArtistId];

  const { data } = useQuery({
    queryKey: key,
    enabled: !!artistId,
    queryFn: async () => {
      const [followers, mine] = await Promise.all([
        supabase.from('artist_follows').select('follower_artist_id', { count: 'exact', head: true }).eq('followed_artist_id', artistId!),
        myArtistId
          ? supabase.from('artist_follows').select('follower_artist_id').eq('followed_artist_id', artistId!).eq('follower_artist_id', myArtistId).maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      // Table pas encore créée : la fonction reste masquée
      if (isMissingTable(followers.error)) return { available: false, followers: 0, following: false };
      return { available: true, followers: followers.count ?? 0, following: !!mine.data };
    },
  });

  const toggle = useMutation({
    mutationFn: async () => {
      if (!artistId || !myArtistId) throw new Error('Profil artiste requis');
      const query = data?.following
        ? supabase.from('artist_follows').delete().eq('follower_artist_id', myArtistId).eq('followed_artist_id', artistId)
        : supabase.from('artist_follows').insert({ follower_artist_id: myArtistId, followed_artist_id: artistId });
      const { error } = await query;
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['artist-follow', artistId] }),
    onError: (error: Error) => toast({ title: "L'action n'a pas abouti", description: error.message, variant: 'destructive' }),
  });

  return {
    available: data?.available ?? false,
    followers: data?.followers ?? 0,
    following: data?.following ?? false,
    canFollow: !!myArtistId && myArtistId !== artistId,
    toggle: () => toggle.mutate(),
    isToggling: toggle.isPending,
  };
};
