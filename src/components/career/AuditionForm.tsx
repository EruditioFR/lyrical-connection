// Ajout ou modification d'une audition dans le journal privé.
import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Audition, AuditionInput } from '@/hooks/useCareer';
import { AUDITION_KINDS, AUDITION_OUTCOMES, todayISO } from '@/utils/career';

const selectClass = 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm';

type FormState = {
  kind: string; organisation: string; contact_name: string; city: string; audition_date: string;
  pieces: string; outcome: string; feedback: string; follow_up_on: string; application_id: string | null;
};

/** Préremplissage, par exemple depuis une candidature Lyrisphere */
export type AuditionDraft = Partial<Pick<FormState, 'kind' | 'organisation' | 'city' | 'audition_date' | 'outcome' | 'application_id'>>;

const blank = (): FormState => ({
  kind: 'audition', organisation: '', contact_name: '', city: '', audition_date: todayISO(),
  pieces: '', outcome: 'pending', feedback: '', follow_up_on: '', application_id: null,
});

const fromAudition = (a: Audition): FormState => ({
  kind: a.kind, organisation: a.organisation, contact_name: a.contact_name ?? '', city: a.city ?? '',
  audition_date: a.audition_date, pieces: a.pieces ?? '', outcome: a.outcome, feedback: a.feedback ?? '',
  follow_up_on: a.follow_up_on ?? '', application_id: a.application_id,
});

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  audition?: Audition | null;
  draft?: AuditionDraft | null;
  saving: boolean;
  onSave: (values: AuditionInput & { id?: string }) => Promise<unknown>;
}

export const AuditionForm = ({ open, onOpenChange, audition, draft, saving, onSave }: Props) => {
  const [f, setF] = useState<FormState>(blank);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }));

  useEffect(() => {
    if (open) setF(audition ? fromAudition(audition) : { ...blank(), ...draft });
  }, [open, audition, draft]);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const t = (s: string) => s.trim() || null;
    await onSave({
      ...(audition ? { id: audition.id } : {}),
      kind: f.kind, organisation: f.organisation.trim(), contact_name: t(f.contact_name), city: t(f.city),
      audition_date: f.audition_date, pieces: t(f.pieces), outcome: f.outcome, feedback: t(f.feedback),
      follow_up_on: f.follow_up_on || null, application_id: f.application_id,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl">{audition ? "Modifier l'audition" : 'Noter une audition'}</DialogTitle>
          <DialogDescription>Ce journal est privé : ni les autres membres ni les administrateurs du site ne peuvent le lire.</DialogDescription>
        </DialogHeader>

        <form id="audition-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="aud-kind">Type</Label>
            <select id="aud-kind" className={selectClass} value={f.kind} onChange={e => set('kind', e.target.value)}>
              {Object.entries(AUDITION_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="aud-date">Date</Label>
            <Input id="aud-date" type="date" required value={f.audition_date} onChange={e => set('audition_date', e.target.value)} />
          </div>
          <div>
            <Label htmlFor="aud-org">Maison, agence ou concours</Label>
            <Input id="aud-org" required maxLength={200} value={f.organisation} onChange={e => set('organisation', e.target.value)} placeholder="Opéra national du Rhin" />
          </div>
          <div>
            <Label htmlFor="aud-city">Ville</Label>
            <Input id="aud-city" maxLength={120} value={f.city} onChange={e => set('city', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="aud-contact">Interlocuteur (facultatif)</Label>
            <Input id="aud-contact" maxLength={120} value={f.contact_name} onChange={e => set('contact_name', e.target.value)} placeholder="Directeur de casting, agent, jury…" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="aud-pieces">Programme chanté</Label>
            <Textarea id="aud-pieces" rows={2} maxLength={1000} value={f.pieces} onChange={e => set('pieces', e.target.value)} placeholder="« Ah, fors è lui » (La Traviata), « Porgi, amor » (Le Nozze di Figaro)" />
          </div>
          <div>
            <Label htmlFor="aud-outcome">Résultat</Label>
            <select id="aud-outcome" className={selectClass} value={f.outcome} onChange={e => set('outcome', e.target.value)}>
              {Object.entries(AUDITION_OUTCOMES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
          <div>
            <Label htmlFor="aud-follow">Relancer le (facultatif)</Label>
            <Input id="aud-follow" type="date" value={f.follow_up_on} onChange={e => set('follow_up_on', e.target.value)} />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="aud-feedback">Retours et notes</Label>
            <Textarea id="aud-feedback" rows={4} maxLength={4000} value={f.feedback} onChange={e => set('feedback', e.target.value)} placeholder="Ce que le jury a dit, ce qui a marché, ce que vous changerez." />
          </div>
        </form>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button type="submit" form="audition-form" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
