import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eyebrow } from '@/components/editorial/Editorial';
import { isSubscriptionRequired, isMissingColumn } from '@/lib/supabaseErrors';
import { normalizeSlugInput, slugProblem, SLUG_PROBLEM_LABELS, suggestSlugs } from '@/utils/publicSlug';

const PUBLIC_HOST = 'lyrisphere.com';

type Props = {
  profile: { id: string; stage_name: string; voice_type?: string | null; public_slug?: string | null };
};

/** Onglet « Ma page » : choix de l'adresse lyrisphere.com/<nom> (abonnés Artistes). */
const PublicPageSettings = ({ profile }: Props) => {
  const { hasActiveSubscription } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const current = profile.public_slug ?? '';
  const [value, setValue] = useState(current);
  const [debounced, setDebounced] = useState(current);
  const [copied, setCopied] = useState(false);

  useEffect(() => setValue(current), [current]);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), 350);
    return () => clearTimeout(t);
  }, [value]);

  const problem = value ? slugProblem(value) : null;
  const unchanged = value === current;

  const { data: available, isFetching } = useQuery({
    queryKey: ['public-slug-available', debounced],
    enabled: !!debounced && !slugProblem(debounced) && debounced !== current,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('is_public_slug_available', { p_slug: debounced });
      if (error) throw error;
      return data === true;
    },
  });

  const suggestions = useMemo(
    () => suggestSlugs(profile.stage_name, profile.voice_type).filter(s => s !== current).slice(0, 4),
    [profile.stage_name, profile.voice_type, current],
  );

  const save = useMutation({
    mutationFn: async (slug: string | null) => {
      const { error } = await supabase.from('artist_profiles').update({ public_slug: slug }).eq('id', profile.id);
      if (error) throw error;
    },
    onSuccess: (_, slug) => {
      queryClient.invalidateQueries({ queryKey: ['artist-profile'] });
      toast({ title: slug ? 'Adresse enregistrée' : 'Adresse retirée', description: slug ? `${PUBLIC_HOST}/${slug}` : undefined });
    },
    onError: (error: { code?: string; hint?: string; message: string }) => {
      const description = error.code === '23505'
        ? 'Ce nom vient d’être pris. Choisissez-en un autre.'
        : isSubscriptionRequired(error)
          ? 'Un abonnement Artistes est nécessaire pour choisir une adresse personnelle.'
          : isMissingColumn(error)
            ? 'La page personnelle sera disponible très bientôt.'
            : error.message;
      toast({ title: "L'adresse n'a pas été enregistrée", description, variant: 'destructive' });
    },
  });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`https://${PUBLIC_HOST}/${current}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papiers indisponible : l'adresse reste affichée */
    }
  };

  // Tiret final : saisie en cours, on ne signale pas encore d'erreur
  const status = !value || value.endsWith('-')
    ? null
    : problem
      ? { tone: 'text-destructive', text: SLUG_PROBLEM_LABELS[problem] }
      : unchanged
        ? { tone: 'text-muted-foreground', text: 'Votre adresse actuelle.' }
        : isFetching || debounced !== value
          ? { tone: 'text-muted-foreground', text: 'Vérification…' }
          : available === false
            ? { tone: 'text-destructive', text: 'Ce nom est déjà pris.' }
            : available
              ? { tone: 'text-success', text: 'Disponible.' }
              : null;

  const canSave = hasActiveSubscription && !!value && !problem && !unchanged && available === true && !save.isPending;

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <Eyebrow className="mb-2">Ma page</Eyebrow>
        <h2 className="text-2xl font-serif">Votre page personnelle</h2>
        <p className="mt-2 text-muted-foreground">
          Une page à votre nom, à partager comme un site : biographie, enregistrements, répertoire et
          photos, mis à jour automatiquement depuis votre profil.
        </p>
      </div>

      {current && (
        <div className="border-y border-border py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Votre adresse</p>
            <p className="font-serif text-xl break-all">{PUBLIC_HOST}/{current}</p>
            {!hasActiveSubscription && (
              <p className="text-sm text-destructive mt-1">Page hors ligne : votre abonnement Artistes n'est plus actif.</p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copy} aria-label="Copier l'adresse">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span className="ml-2">{copied ? 'Copiée' : 'Copier'}</span>
            </Button>
            <Button asChild size="sm">
              <Link to={`/${current}`} target="_blank" rel="noopener">
                Voir ma page <ExternalLink className="h-4 w-4 ml-2" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      )}

      {!hasActiveSubscription && (
        <div className="border-l-2 border-gold-600 pl-4">
          <p className="font-semibold">Inclus dans l'abonnement Artistes</p>
          <p className="text-sm text-muted-foreground mt-1">
            Vous pouvez vérifier dès maintenant qu'un nom est libre ; il vous faudra l'abonnement pour le réserver
            et mettre votre page en ligne.
          </p>
          <Button asChild size="sm" className="mt-3"><Link to="/pricing">Voir l'abonnement</Link></Button>
        </div>
      )}

      <form
        className="space-y-3"
        onSubmit={(e) => { e.preventDefault(); if (canSave) save.mutate(value); }}
      >
        <Label htmlFor="public-slug">{current ? 'Changer d’adresse' : 'Choisir mon adresse'}</Label>
        <div className="flex items-stretch border border-input focus-within:ring-2 focus-within:ring-ring">
          <span className="px-3 flex items-center bg-muted text-muted-foreground text-sm whitespace-nowrap">{PUBLIC_HOST}/</span>
          <Input
            id="public-slug"
            value={value}
            onChange={(e) => setValue(normalizeSlugInput(e.target.value))}
            placeholder={suggestions[0] ?? 'votre-nom'}
            className="border-0 focus-visible:ring-0 rounded-none"
            aria-describedby="public-slug-status"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <p id="public-slug-status" className={`text-sm min-h-5 ${status?.tone ?? ''}`} aria-live="polite">{status?.text}</p>

        {suggestions.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Suggestions :</span>
            {suggestions.map(s => (
              <button key={s} type="button" onClick={() => setValue(s)} className="border border-border px-2 py-0.5 hover:bg-muted">
                {s}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="submit" disabled={!canSave}>
            {save.isPending ? 'Enregistrement…' : current ? 'Changer d’adresse' : 'Réserver cette adresse'}
          </Button>
          {current && (
            <Button type="button" variant="outline" onClick={() => save.mutate(null)} disabled={save.isPending}>
              Retirer ma page
            </Button>
          )}
        </div>
        {current && !unchanged && value && !problem && (
          <p className="text-sm text-muted-foreground">
            L'ancienne adresse cessera de fonctionner et pourra être prise par quelqu'un d'autre.
          </p>
        )}
      </form>
    </div>
  );
};

export default PublicPageSettings;
