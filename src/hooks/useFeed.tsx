// Fil d'actualité : publications, « Bravo », signalements et modération.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { isMissingTable } from '@/lib/supabaseErrors';
import { postImagePath, type PostVisibility, type ReportReason } from '@/utils/feed';
import type { Tables } from '@/integrations/supabase/types';

export type PostAuthorArtist = { id: string; stage_name: string; voice_type: string | null; profile_image_url: string | null; public_slug: string | null };
export type PostAuthorProfessional = { id: string; company_name: string; professional_role: string | null; logo_url: string | null };
export type PostEngagement = Pick<Tables<'artist_engagements'>, 'id' | 'title' | 'role_name' | 'company' | 'venue' | 'city' | 'country' | 'start_date' | 'end_date' | 'kind'>;

export type Post = Tables<'posts'> & {
  artist_profiles: PostAuthorArtist | null;
  professional_profiles: PostAuthorProfessional | null;
  artist_engagements: PostEngagement | null;
  /** Absent pour les visiteurs non connectés */
  post_applause?: { user_id: string }[];
};

const BASE_SELECT =
  'id, author_user_id, artist_profile_id, professional_profile_id, body, visibility, image_path, link_url, engagement_id, hidden_at, hidden_reason, created_at, updated_at, ' +
  'artist_profiles (id, stage_name, voice_type, profile_image_url, public_slug), ' +
  'professional_profiles (id, company_name, professional_role, logo_url), ' +
  'artist_engagements (id, title, role_name, company, venue, city, country, start_date, end_date, kind)';
// Les « Bravo » ne sont lisibles que des membres connectés
const postSelect = (signedIn: boolean) => (signedIn ? `${BASE_SELECT}, post_applause (user_id)` : BASE_SELECT);

export const PAGE_SIZE = 20;
const POSTS_KEY = ['posts'];

export const postImageUrl = (path: string | null | undefined) =>
  path ? supabase.storage.from('post-images').getPublicUrl(path).data.publicUrl : null;

const onError = (error: Error) =>
  toast({ title: "L'action n'a pas abouti", description: error.message, variant: 'destructive' });

export type FeedScope = 'network' | 'all';

/** Fil : « Mon réseau » (moi et les chanteurs que je suis) ou toute la communauté */
export const useFeed = (scope: FeedScope, myArtistId?: string | null) => {
  const { user } = useAuth();
  return useInfiniteQuery({
    queryKey: [...POSTS_KEY, 'feed', scope, myArtistId ?? null, !!user],
    initialPageParam: 0,
    enabled: scope === 'all' || !!myArtistId,
    queryFn: async ({ pageParam }): Promise<{ posts: Post[]; unavailable: boolean; page: number }> => {
      let query = supabase
        .from('posts')
        .select(postSelect(!!user))
        .is('hidden_at', null)
        .order('created_at', { ascending: false })
        .range(pageParam * PAGE_SIZE, pageParam * PAGE_SIZE + PAGE_SIZE - 1);
      if (scope === 'network' && myArtistId) {
        const { data: follows, error: followError } = await supabase
          .from('artist_follows')
          .select('followed_artist_id')
          .eq('follower_artist_id', myArtistId);
        if (followError && !isMissingTable(followError)) throw followError;
        query = query.in('artist_profile_id', [myArtistId, ...(follows ?? []).map(f => f.followed_artist_id)]);
      }
      const { data, error } = await query;
      if (isMissingTable(error)) return { posts: [], unavailable: true, page: pageParam };
      if (error) throw error;
      return { posts: (data ?? []) as unknown as Post[], unavailable: false, page: pageParam };
    },
    getNextPageParam: last => (last.posts.length === PAGE_SIZE ? last.page + 1 : undefined),
  });
};

/** Dernières publications d'un auteur (fiche, page personnelle, page d'un professionnel) */
export const useAuthorPosts = (author: { artistProfileId?: string; professionalProfileId?: string }, limit = 3) => {
  const { user } = useAuth();
  const id = author.artistProfileId ?? author.professionalProfileId;
  return useQuery({
    queryKey: [...POSTS_KEY, 'author', id, limit, !!user],
    enabled: !!id,
    queryFn: async (): Promise<Post[]> => {
      const column = author.artistProfileId ? 'artist_profile_id' : 'professional_profile_id';
      const { data, error } = await supabase
        .from('posts')
        .select(postSelect(!!user))
        .eq(column, id as string)
        .is('hidden_at', null)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (isMissingTable(error)) return [];
      if (error) throw error;
      return (data ?? []) as unknown as Post[];
    },
  });
};

/** Une publication, pour sa page de partage (null si introuvable ou réservée aux membres) */
export const usePost = (postId?: string) => {
  const { user, loading } = useAuth();
  return useQuery({
    queryKey: [...POSTS_KEY, 'one', postId, !!user],
    enabled: !!postId && !loading,
    queryFn: async (): Promise<Post | null> => {
      const { data, error } = await supabase.from('posts').select(postSelect(!!user)).eq('id', postId as string).maybeSingle();
      if (isMissingTable(error) || error?.code === '22P02') return null; // table absente ou identifiant mal formé
      if (error) throw error;
      return data as unknown as Post | null;
    },
  });
};

export interface PostDraft {
  body: string;
  visibility: PostVisibility;
  link_url: string | null;
  engagement_id: string | null;
  image?: File | null;
  /** Modification : retirer la photo existante */
  removeImage?: boolean;
}

export type PostAuthor = { artistProfileId: string } | { professionalProfileId: string };

const uploadImage = async (userId: string, file: File) => {
  const path = postImagePath(userId, file.name);
  const { error } = await supabase.storage.from('post-images').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
  if (error) throw error;
  return path;
};

const deleteImage = async (path: string | null | undefined) => {
  if (path) await supabase.storage.from('post-images').remove([path]);
};

export const usePostMutations = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: POSTS_KEY });

  const create = useMutation({
    mutationFn: async ({ author, draft }: { author: PostAuthor; draft: PostDraft }) => {
      if (!user) throw new Error('Connexion requise');
      const image_path = draft.image ? await uploadImage(user.id, draft.image) : null;
      const { error } = await supabase.from('posts').insert({
        ...('artistProfileId' in author ? { artist_profile_id: author.artistProfileId } : { professional_profile_id: author.professionalProfileId }),
        body: draft.body.trim(),
        visibility: draft.visibility,
        link_url: draft.link_url,
        engagement_id: 'artistProfileId' in author ? draft.engagement_id : null,
        image_path,
      });
      if (error) {
        await deleteImage(image_path);
        throw error;
      }
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Publication partagée' });
    },
    onError,
  });

  const update = useMutation({
    mutationFn: async ({ post, draft }: { post: Post; draft: PostDraft }) => {
      if (!user) throw new Error('Connexion requise');
      const replacing = !!draft.image || !!draft.removeImage;
      const image_path = draft.image ? await uploadImage(user.id, draft.image) : draft.removeImage ? null : post.image_path;
      const { error } = await supabase
        .from('posts')
        .update({ body: draft.body.trim(), visibility: draft.visibility, link_url: draft.link_url, engagement_id: post.artist_profile_id ? draft.engagement_id : null, image_path })
        .eq('id', post.id);
      if (error) {
        if (draft.image) await deleteImage(image_path);
        throw error;
      }
      if (replacing) await deleteImage(post.image_path);
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Publication modifiée' });
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (post: Post) => {
      const { error } = await supabase.from('posts').delete().eq('id', post.id);
      if (error) throw error;
      await deleteImage(post.image_path);
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Publication supprimée' });
    },
    onError,
  });

  const applaud = useMutation({
    mutationFn: async ({ post, applauded }: { post: Post; applauded: boolean }) => {
      if (!user) throw new Error('Connexion requise');
      const { error } = applauded
        ? await supabase.from('post_applause').delete().eq('post_id', post.id).eq('user_id', user.id)
        : await supabase.from('post_applause').insert({ post_id: post.id });
      if (error && error.code !== '23505') throw error; // déjà applaudi : rien à faire
    },
    onSuccess: refresh,
    onError,
  });

  const report = useMutation({
    mutationFn: async ({ postId, reason, details }: { postId: string; reason: ReportReason; details: string | null }) => {
      const { error } = await supabase.from('post_reports').insert({ post_id: postId, reason, details });
      if (error?.code === '23505') return 'already';
      if (error) throw error;
      return 'sent';
    },
    onSuccess: result =>
      toast({
        title: result === 'already' ? 'Vous avez déjà signalé cette publication' : 'Signalement envoyé',
        description: result === 'already' ? undefined : "Merci. L'équipe de modération va l'examiner.",
      }),
    onError,
  });

  return { create, update, remove, applaud, report };
};

// ---------------------------------------------------------------------------------------------
// Modération (administrateurs)
// ---------------------------------------------------------------------------------------------
export type ReportWithPost = Tables<'post_reports'> & { posts: Post | null };

export const useModerationQueue = (status: 'open' | 'closed') =>
  useQuery({
    queryKey: [...POSTS_KEY, 'moderation', status],
    queryFn: async (): Promise<{ reports: ReportWithPost[]; unavailable: boolean }> => {
      let query = supabase
        .from('post_reports')
        .select(`*, posts (${BASE_SELECT})`)
        .order('created_at', { ascending: false })
        .limit(200);
      query = status === 'open' ? query.eq('status', 'open') : query.neq('status', 'open');
      const { data, error } = await query;
      if (isMissingTable(error)) return { reports: [], unavailable: true };
      if (error) throw error;
      return { reports: (data ?? []) as unknown as ReportWithPost[], unavailable: false };
    },
  });

export const useModerationActions = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: POSTS_KEY });

  const closeReports = async (postId: string, status: 'dismissed' | 'actioned') => {
    const { error } = await supabase
      .from('post_reports')
      .update({ status, handled_at: new Date().toISOString(), handled_by: user?.id ?? null })
      .eq('post_id', postId)
      .eq('status', 'open');
    if (error) throw error;
  };

  /** Masquer la publication et clore ses signalements */
  const hide = useMutation({
    mutationFn: async ({ postId, reason }: { postId: string; reason: string }) => {
      const { error } = await supabase.from('posts').update({ hidden_at: new Date().toISOString(), hidden_reason: reason }).eq('id', postId);
      if (error) throw error;
      await closeReports(postId, 'actioned');
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Publication masquée' });
    },
    onError,
  });

  /** Rétablir la publication et classer ses signalements sans suite */
  const restore = useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase.from('posts').update({ hidden_at: null, hidden_reason: null }).eq('id', postId);
      if (error) throw error;
      await closeReports(postId, 'dismissed');
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Publication rétablie' });
    },
    onError,
  });

  return { hide, restore };
};
