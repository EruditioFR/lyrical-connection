// Suivi de carrière : engagements (frise) et journal des auditions d'un chanteur.
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { isMissingTable } from '@/lib/supabaseErrors';
import type { Tables, TablesInsert, TablesUpdate } from '@/integrations/supabase/types';

export type Engagement = Tables<'artist_engagements'> & {
  lyrical_works?: { id: string; title: string; composer: string } | null;
};
export type EngagementInput = Omit<TablesInsert<'artist_engagements'>, 'artist_profile_id'>;
export type Audition = Tables<'artist_auditions'>;
export type AuditionInput = Omit<TablesInsert<'artist_auditions'>, 'artist_profile_id'>;

const ENGAGEMENT_SELECT = '*, lyrical_works (id, title, composer)';

const onError = (error: Error) =>
  toast({ title: "L'enregistrement a échoué", description: error.message, variant: 'destructive' });

/** Tous les engagements du chanteur connecté (options et annulations comprises) */
export const useEngagements = (artistProfileId?: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['artist-engagements', artistProfileId];
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey: ['public-engagements', artistProfileId] });
    // les engagements à venir bloquent l'agenda
    queryClient.invalidateQueries({ queryKey: ['artist-unavailabilities', artistProfileId] });
  };

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async (): Promise<{ engagements: Engagement[]; unavailable: boolean }> => {
      const { data, error } = await supabase
        .from('artist_engagements')
        .select(ENGAGEMENT_SELECT)
        .eq('artist_profile_id', artistProfileId as string)
        .order('start_date', { ascending: false });
      if (isMissingTable(error)) return { engagements: [], unavailable: true };
      if (error) throw error;
      return { engagements: (data || []) as Engagement[], unavailable: false };
    },
    enabled: !!artistProfileId,
  });

  const save = useMutation({
    mutationFn: async ({ id, ...values }: EngagementInput & { id?: string }) => {
      const { error } = id
        ? await supabase.from('artist_engagements').update(values as TablesUpdate<'artist_engagements'>).eq('id', id)
        : await supabase.from('artist_engagements').insert({ ...values, artist_profile_id: artistProfileId as string });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      refresh();
      toast({ title: v.id ? 'Engagement modifié' : 'Engagement ajouté' });
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('artist_engagements').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      refresh();
      toast({ title: 'Engagement supprimé' });
    },
    onError,
  });

  return { engagements: data?.engagements || [], unavailable: data?.unavailable || false, isLoading, save, remove };
};

/** Engagements publics et confirmés d'un chanteur (fiche, page personnelle) */
export const usePublicEngagements = (artistProfileId?: string) =>
  useQuery({
    queryKey: ['public-engagements', artistProfileId],
    queryFn: async (): Promise<Engagement[]> => {
      const { data, error } = await supabase
        .from('artist_engagements')
        .select(ENGAGEMENT_SELECT)
        .eq('artist_profile_id', artistProfileId as string)
        .eq('is_public', true)
        .eq('status', 'confirmed')
        .order('start_date', { ascending: false });
      if (isMissingTable(error)) return [];
      if (error) throw error;
      return (data || []) as Engagement[];
    },
    enabled: !!artistProfileId,
  });

/** Journal des auditions (privé) */
export const useAuditions = (artistProfileId?: string) => {
  const queryClient = useQueryClient();
  const queryKey = ['artist-auditions', artistProfileId];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async (): Promise<{ auditions: Audition[]; unavailable: boolean }> => {
      const { data, error } = await supabase
        .from('artist_auditions')
        .select('*')
        .eq('artist_profile_id', artistProfileId as string)
        .order('audition_date', { ascending: false });
      if (isMissingTable(error)) return { auditions: [], unavailable: true };
      if (error) throw error;
      return { auditions: data || [], unavailable: false };
    },
    enabled: !!artistProfileId,
  });

  const save = useMutation({
    mutationFn: async ({ id, ...values }: AuditionInput & { id?: string }) => {
      const { error } = id
        ? await supabase.from('artist_auditions').update(values as TablesUpdate<'artist_auditions'>).eq('id', id)
        : await supabase.from('artist_auditions').insert({ ...values, artist_profile_id: artistProfileId as string });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      queryClient.invalidateQueries({ queryKey });
      toast({ title: v.id ? 'Audition modifiée' : 'Audition ajoutée au journal' });
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('artist_auditions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast({ title: 'Audition supprimée du journal' });
    },
    onError,
  });

  return { auditions: data?.auditions || [], unavailable: data?.unavailable || false, isLoading, save, remove };
};
