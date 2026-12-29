// Ajout ou modification d'un engagement, dans une fenêtre.
import React, { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { X } from 'lucide-react';
import { useLyricalWorks, useWorkRoles } from '@/hooks/useLyricalWorks';
import type { Engagement, EngagementInput } from '@/hooks/useCareer';
import { ENGAGEMENT_KINDS, ENGAGEMENT_STATUSES, todayISO } from '@/utils/career';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';

type FormState = {
  kind: string; status: string; title: string; work_id: string | null; workLabel: string; role_name: string;
  company: string; venue: string; city: string; country: string; start_date: string; end_date: string;
  conductor: string; director: string; link_url: string; is_public: boolean; blocks_calendar: boolean;
};

const empty: FormState = {
  kind: 'opera', status: 'confirmed', title: '', work_id: null, workLabel: '', role_name: '',
  company: '', venue: '', city: '', country: '', start_date: '', end_date: '',
  conductor: '', director: '', link_url: '', is_public: true, blocks_calendar: true,
};

const fromEngagement = (e: Engagement): FormState => ({
  kind: e.kind, status: e.status, title: e.title, work_id: e.work_id,
  workLabel: e.lyrical_works ? `${e.lyrical_works.composer}, ${e.lyrical_works.title}` : '',
  role_name: e.role_name ?? '', company: e.company ?? '', venue: e.venue ?? '', city: e.city ?? '', country: e.country ?? '',
  start_date: e.start_date, end_date: e.end_date, conductor: e.conductor ?? '', director: e.director ?? '',
  link_url: e.link_url ?? '', is_public: e.is_public, blocks_calendar: e.blocks_calendar,
});

/** Les caractères qui structurent un filtre PostgREST sont retirés de la recherche */
const safeSearch = (s: string) => s.replace(/[,()*%\\]/g, ' ').trim();

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  engagement?: Engagement | null;
  saving: boolean;
  onSave: (values: EngagementInput & { id?: string }) => Promise<unknown>;
}

export const EngagementForm = ({ open, onOpenChange, engagement, saving, onSave }: Props) => {
  const [f, setF] = useState<FormState>(empty);
  const [workSearch, setWorkSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }));

  useEffect(() => {
    if (open) {
      setF(engagement ? fromEngagement(engagement) : empty);
      setWorkSearch('');
      setError(null);
    }
  }, [open, engagement]);

  const term = safeSearch(workSearch);
  // useLyricalWorks ne lance aucune requête pour un terme d'un seul caractère : rien n'est chargé avant la saisie
  const { works } = useLyricalWorks(term.length > 1 ? term : '-');
  const { roles } = useWorkRoles(f.work_id ?? undefined);
  const roleNames = useMemo(() => [...new Set(roles.map(r => r.role_name))].sort((a, b) => a.localeCompare(b, 'fr')), [roles]);
  const isFuture = !!f.end_date && f.end_date >= todayISO();

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const end = f.end_date || f.start_date;
    if (end < f.start_date) return setError('La date de fin précède la date de début.');
    if (f.link_url && !/^https?:\/\//i.test(f.link_url.trim())) return setError('Le lien doit commencer par https://');
    setError(null);
    const t = (s: string) => s.trim() || null;
    await onSave({
      ...(engagement ? { id: engagement.id } : {}),
      kind: f.kind, status: f.status, title: f.title.trim(), work_id: f.work_id, role_name: t(f.role_name),
      company: t(f.company), venue: t(f.venue), city: t(f.city), country: t(f.country),
      start_date: f.start_date, end_date: end, conductor: t(f.conductor), director: t(f.director),
      link_url: t(f.link_url), is_public: f.is_public, blocks_calendar: f.blocks_calendar,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{engagement ? "Modifier l'engagement" : 'Ajouter un engagement'}</DialogTitle>
          <DialogDescription>Production, concert, récital, enregistrement : tout ce qui construit votre parcours.</DialogDescription>
        </DialogHeader>

        <form id="engagement-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="eng-kind">Type</Label>
            <select id="eng-kind" className={selectClass} value={f.kind} onChange={e => set('kind', e.target.value)}>
              {Object.entries(ENGAGEMENT_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="eng-status">Statut</Label>
            <select id="eng-status" className={selectClass} value={f.status} onChange={e => set('status', e.target.value)}>
              {Object.entries(ENGAGEMENT_STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>

          <div className="sm:col-span-2">
            <Label htmlFor="eng-work">Œuvre du catalogue (facultatif)</Label>
            {f.work_id ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-input px-3 py-2 text-sm">
                <span>{f.workLabel}</span>
                <Button type="button" variant="ghost" size="sm" aria-label="Retirer l'œuvre" onClick={() => setF(p => ({ ...p, work_id: null, workLabel: '' }))}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Input id="eng-work" value={workSearch} onChange={e => setWorkSearch(e.target.value)} placeholder="Titre ou compositeur : Traviata, Mozart…" autoComplete="off" />
                {term.length > 1 && works.length > 0 && (
                  <ul className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-popover shadow-md" role="listbox" aria-label="Œuvres trouvées">
                    {works.slice(0, 20).map(w => (
                      <li key={w.id}>
                        <button
                          type="button"
                          className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
                          onClick={() => {
                            setF(p => ({ ...p, work_id: w.id, workLabel: `${w.composer}, ${w.title}`, title: p.title || w.title }));
                            setWorkSearch('');
                          }}
                        >
                          <span className="font-medium">{w.title}</span> <span className="text-muted-foreground">· {w.composer}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <p className="mt-1 text-xs text-muted-foreground">Relier l'œuvre permet de compter vos prises de rôle dans le bilan.</p>
          </div>

          <div>
            <Label htmlFor="eng-title">Titre</Label>
            <Input id="eng-title" required maxLength={200} value={f.title} onChange={e => set('title', e.target.value)} placeholder="La Traviata, Récital Schubert…" />
          </div>
          <div>
            <Label htmlFor="eng-role">Rôle (facultatif)</Label>
            <Input id="eng-role" list="eng-role-names" maxLength={120} value={f.role_name} onChange={e => set('role_name', e.target.value)} placeholder="Violetta, soprano solo…" />
            <datalist id="eng-role-names">{roleNames.map(r => <option key={r} value={r} />)}</datalist>
          </div>

          <div>
            <Label htmlFor="eng-start">Du</Label>
            <Input id="eng-start" type="date" required value={f.start_date} onChange={e => set('start_date', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="eng-end">Au (facultatif)</Label>
            <Input id="eng-end" type="date" min={f.start_date || undefined} value={f.end_date} onChange={e => set('end_date', e.target.value)} />
          </div>

          <div>
            <Label htmlFor="eng-company">Maison, festival ou organisateur</Label>
            <Input id="eng-company" maxLength={200} value={f.company} onChange={e => set('company', e.target.value)} placeholder="Opéra de Lyon" />
          </div>
          <div>
            <Label htmlFor="eng-venue">Salle (facultatif)</Label>
            <Input id="eng-venue" maxLength={200} value={f.venue} onChange={e => set('venue', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="eng-city">Ville</Label>
            <Input id="eng-city" maxLength={120} value={f.city} onChange={e => set('city', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="eng-country">Pays</Label>
            <Input id="eng-country" maxLength={120} value={f.country} onChange={e => set('country', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="eng-conductor">Direction musicale</Label>
            <Input id="eng-conductor" maxLength={120} value={f.conductor} onChange={e => set('conductor', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="eng-director">Mise en scène</Label>
            <Input id="eng-director" maxLength={120} value={f.director} onChange={e => set('director', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="eng-link">Lien (billetterie, programme)</Label>
            <Input id="eng-link" type="url" maxLength={500} value={f.link_url} onChange={e => set('link_url', e.target.value)} placeholder="https://" />
          </div>

          <div className="sm:col-span-2 space-y-3 border-t border-border pt-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label htmlFor="eng-public">Afficher sur ma fiche et ma page</Label>
                <p className="text-xs text-muted-foreground">Seuls les engagements confirmés sont montrés ; les options restent privées.</p>
              </div>
              <Switch id="eng-public" checked={f.is_public} onCheckedChange={v => set('is_public', v)} />
            </div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label htmlFor="eng-calendar">Bloquer ces dates dans mon agenda</Label>
                <p className="text-xs text-muted-foreground">
                  {isFuture || !f.end_date
                    ? 'Les professionnels qui cherchent un artiste à ces dates ne vous proposeront pas.'
                    : 'Sans effet pour un engagement passé.'}
                </p>
              </div>
              <Switch id="eng-calendar" checked={f.blocks_calendar} onCheckedChange={v => set('blocks_calendar', v)} />
            </div>
          </div>

          {error && <p role="alert" className="sm:col-span-2 text-sm text-destructive">{error}</p>}
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button type="submit" form="engagement-form" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
