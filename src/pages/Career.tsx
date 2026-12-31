// « Ma carrière » : frise des engagements, journal des auditions et bilan annuel d'un chanteur.
import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Megaphone, Pencil, Plus, Trash2 } from 'lucide-react';
import Layout from '@/components/layout/Layout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Eyebrow } from '@/components/editorial/Editorial';
import { PanelEmpty, PanelSkeleton, Stat, StatRow } from '@/components/dashboard/Panel';
import { EngagementItem } from '@/components/career/EngagementItem';
import { EngagementForm } from '@/components/career/EngagementForm';
import { AuditionForm, type AuditionDraft } from '@/components/career/AuditionForm';
import { useUserType } from '@/hooks/useUserType';
import { useEngagements, useAuditions, type Engagement, type Audition } from '@/hooks/useCareer';
import { useMyApplications } from '@/hooks/useApplications';
import {
  AUDITION_KINDS, AUDITION_OUTCOMES, ENGAGEMENT_KINDS, applicationOutcome, careerYears, formatDateRange,
  label, needsFollowUp, splitTimeline, yearSummary,
} from '@/utils/career';

const OUTCOME_STYLE: Record<string, string> = {
  accepted: 'border-success text-success',
  callback: 'border-info text-info',
  declined: 'text-muted-foreground',
  pending: 'border-warning text-warning',
};

const OutcomeBadge = ({ outcome }: { outcome: string }) => (
  <Badge variant="outline" className={OUTCOME_STYLE[outcome] ?? 'text-muted-foreground'}>{label(AUDITION_OUTCOMES, outcome)}</Badge>
);

const ConfirmDelete = ({ open, onOpenChange, title, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; onConfirm: () => void }) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription>Cette suppression est définitive.</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Annuler</AlertDialogCancel>
        <AlertDialogAction onClick={onConfirm} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Supprimer</AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

const Unavailable = () => (
  <p className="py-6 text-sm text-muted-foreground">Cette fonction sera disponible dans quelques instants, le temps de la mise à jour du site.</p>
);

// ---------------------------------------------------------------------------------------------
// Engagements
// ---------------------------------------------------------------------------------------------
const EngagementsSection = ({ artistProfileId }: { artistProfileId: string }) => {
  const { engagements, unavailable, isLoading, save, remove } = useEngagements(artistProfileId);
  const [editing, setEditing] = useState<Engagement | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Engagement | null>(null);
  const { upcoming, past } = useMemo(() => splitTimeline(engagements), [engagements]);

  const open = (e: Engagement | null) => { setEditing(e); setFormOpen(true); };
  const actions = (e: Engagement) => (
    <>
      {e.status === 'confirmed' && e.is_public && (
        <Button variant="ghost" size="sm" asChild>
          <Link to={`/actualites?annoncer=${e.id}`} aria-label={`Annoncer ${e.title} dans le fil d'actualité`}>
            <Megaphone className="h-4 w-4 sm:mr-1.5" aria-hidden="true" /><span className="hidden sm:inline">Annoncer</span>
          </Link>
        </Button>
      )}
      <Button variant="ghost" size="sm" aria-label={`Modifier ${e.title}`} onClick={() => open(e)}><Pencil className="h-4 w-4" /></Button>
      <Button variant="ghost" size="sm" aria-label={`Supprimer ${e.title}`} onClick={() => setDeleting(e)}><Trash2 className="h-4 w-4" /></Button>
    </>
  );

  if (unavailable) return <Unavailable />;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          Les engagements confirmés et publics apparaissent sur votre fiche et votre page personnelle.
          Ceux à venir peuvent bloquer leurs dates dans votre agenda.
        </p>
        <Button onClick={() => open(null)}><Plus className="h-4 w-4 mr-2" />Ajouter un engagement</Button>
      </div>

      {isLoading ? <PanelSkeleton /> : engagements.length === 0 ? (
        <PanelEmpty>Aucun engagement pour l'instant. Commencez par le prochain, ou par la production qui vous tient le plus à cœur.</PanelEmpty>
      ) : (
        <>
          <section>
            <h2 className="font-serif text-2xl border-t border-foreground pt-4">À venir</h2>
            {upcoming.length === 0 ? <PanelEmpty>Aucun engagement à venir.</PanelEmpty> : (
              <ul className="divide-y divide-border">{upcoming.map(e => <EngagementItem key={e.id} engagement={e} ownerView actions={actions(e)} />)}</ul>
            )}
          </section>
          {past.map(group => (
            <section key={group.year}>
              <h2 className="font-serif text-2xl border-t border-foreground pt-4 tabular-nums">{group.year}</h2>
              <ul className="divide-y divide-border">{group.items.map(e => <EngagementItem key={e.id} engagement={e} ownerView actions={actions(e)} />)}</ul>
            </section>
          ))}
        </>
      )}

      <EngagementForm open={formOpen} onOpenChange={setFormOpen} engagement={editing} saving={save.isPending} onSave={v => save.mutateAsync(v)} />
      <ConfirmDelete
        open={!!deleting}
        onOpenChange={o => !o && setDeleting(null)}
        title={`Supprimer « ${deleting?.title ?? ''} » ?`}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Journal des auditions (entrées personnelles et candidatures Lyrisphere)
// ---------------------------------------------------------------------------------------------
type JournalRow =
  | { type: 'entry'; date: string; audition: Audition }
  | { type: 'application'; date: string; id: string; title: string; city: string | null; outcome: string };

const AuditionsSection = ({ artistProfileId }: { artistProfileId: string }) => {
  const { auditions, unavailable, isLoading, save, remove } = useAuditions(artistProfileId);
  const { applications } = useMyApplications();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Audition | null>(null);
  const [draft, setDraft] = useState<AuditionDraft | null>(null);
  const [deleting, setDeleting] = useState<Audition | null>(null);

  const rows = useMemo<JournalRow[]>(() => {
    const linked = new Set(auditions.map(a => a.application_id).filter(Boolean));
    const fromPlatform = applications
      .filter(app => app.artist_profile_id === artistProfileId && !linked.has(app.id))
      .map(app => ({
        type: 'application' as const,
        id: app.id,
        date: (app.audition_scheduled_at ?? app.created_at).slice(0, 10),
        title: app.castings?.title ?? 'Casting',
        city: app.castings?.location ?? null,
        outcome: applicationOutcome(app.status, !!app.castings?.results_published),
      }));
    return [...auditions.map(a => ({ type: 'entry' as const, date: a.audition_date, audition: a })), ...fromPlatform]
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [auditions, applications, artistProfileId]);

  const toFollowUp = auditions.filter(a => needsFollowUp(a));
  const openNew = (d: AuditionDraft | null = null) => { setEditing(null); setDraft(d); setFormOpen(true); };
  const openEdit = (a: Audition) => { setEditing(a); setDraft(null); setFormOpen(true); };

  if (unavailable) return <Unavailable />;

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="max-w-2xl text-muted-foreground">
          Notez chaque audition, ce que vous avez chanté et ce qu'on vous a dit. Ce journal est privé.
          Vos candidatures sur Lyrisphere y figurent déjà.
        </p>
        <Button onClick={() => openNew()}><Plus className="h-4 w-4 mr-2" />Noter une audition</Button>
      </div>

      {toFollowUp.length > 0 && (
        <section aria-labelledby="relances" className="border-l-2 border-warning pl-4">
          <h2 id="relances" className="font-serif text-xl">À relancer</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {toFollowUp.map(a => (
              <li key={a.id}>
                <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => openEdit(a)}>{a.organisation}</button>
                <span className="text-muted-foreground"> · audition du {formatDateRange(a.audition_date, a.audition_date)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {isLoading ? <PanelSkeleton /> : rows.length === 0 ? (
        <PanelEmpty>Votre journal est vide. Notez votre dernière audition pour commencer.</PanelEmpty>
      ) : (
        <ul className="divide-y divide-border border-t border-foreground">
          {rows.map(row => row.type === 'entry' ? (
            <li key={row.audition.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
              <p className="text-sm tabular-nums text-muted-foreground pt-0.5">{formatDateRange(row.date, row.date)}</p>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">{label(AUDITION_KINDS, row.audition.kind)}</p>
                <h3 className="font-serif text-lg leading-snug">{row.audition.organisation}</h3>
                {(row.audition.city || row.audition.contact_name) && (
                  <p className="text-sm">{[row.audition.city, row.audition.contact_name].filter(Boolean).join(' · ')}</p>
                )}
                {row.audition.pieces && <p className="text-sm text-muted-foreground italic">{row.audition.pieces}</p>}
                {row.audition.feedback && <p className="mt-1 text-sm whitespace-pre-line">{row.audition.feedback}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <OutcomeBadge outcome={row.audition.outcome} />
                  {row.audition.follow_up_on && ['pending', 'callback'].includes(row.audition.outcome) && (
                    <span className="text-xs text-muted-foreground">Relance prévue le {formatDateRange(row.audition.follow_up_on, row.audition.follow_up_on)}</span>
                  )}
                  {row.audition.application_id && <Badge variant="outline">Candidature Lyrisphere</Badge>}
                </div>
              </div>
              <div className="flex items-start gap-1 sm:justify-end">
                <Button variant="ghost" size="sm" aria-label={`Modifier ${row.audition.organisation}`} onClick={() => openEdit(row.audition)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" aria-label={`Supprimer ${row.audition.organisation}`} onClick={() => setDeleting(row.audition)}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </li>
          ) : (
            <li key={row.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
              <p className="text-sm tabular-nums text-muted-foreground pt-0.5">{formatDateRange(row.date, row.date)}</p>
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Candidature Lyrisphere</p>
                <h3 className="font-serif text-lg leading-snug">
                  <Link to="/mes-candidatures" className="hover:underline underline-offset-4">{row.title}</Link>
                </h3>
                {row.city && <p className="text-sm">{row.city}</p>}
                <div className="mt-2"><OutcomeBadge outcome={row.outcome} /></div>
              </div>
              <div className="flex items-start sm:justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openNew({ kind: 'casting', organisation: row.title, city: row.city ?? '', audition_date: row.date, outcome: row.outcome, application_id: row.id })}
                >
                  Ajouter mes notes
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <AuditionForm open={formOpen} onOpenChange={setFormOpen} audition={editing} draft={draft} saving={save.isPending} onSave={v => save.mutateAsync(v)} />
      <ConfirmDelete
        open={!!deleting}
        onOpenChange={o => !o && setDeleting(null)}
        title={`Supprimer l'audition « ${deleting?.organisation ?? ''} » ?`}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Bilan
// ---------------------------------------------------------------------------------------------
const SummarySection = ({ artistProfileId }: { artistProfileId: string }) => {
  const { engagements, unavailable, isLoading } = useEngagements(artistProfileId);
  const { auditions } = useAuditions(artistProfileId);
  const currentYear = new Date().getFullYear();
  const years = useMemo(() => {
    const ys = careerYears(engagements, auditions);
    return ys.includes(currentYear) ? ys : [currentYear, ...ys].sort((a, b) => b - a);
  }, [engagements, auditions, currentYear]);
  const [selected, setSelected] = useState(currentYear);
  const s = useMemo(() => yearSummary(engagements, auditions, selected), [engagements, auditions, selected]);

  if (unavailable) return <Unavailable />;
  if (isLoading) return <PanelSkeleton />;

  const kinds = Object.entries(s.byKind).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
  const outcomes = (['accepted', 'callback', 'declined', 'no_response', 'pending', 'withdrawn'] as const).filter(o => s.outcomes[o]);

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Année du bilan">
        {years.map(y => (
          <Button key={y} size="sm" variant={y === selected ? 'default' : 'outline'} aria-pressed={y === selected} onClick={() => setSelected(y)} className="tabular-nums">{y}</Button>
        ))}
      </div>

      <StatRow>
        <Stat label="Engagements" value={s.engagements} note="confirmés" />
        <Stat label="Prises de rôle" value={s.debuts.length} note={s.roles ? `${s.roles} rôle${s.roles > 1 ? 's' : ''} chanté${s.roles > 1 ? 's' : ''}` : undefined} />
        <Stat label="Villes" value={s.cities.length} note={s.countries > 1 ? `dans ${s.countries} pays` : undefined} />
        <Stat
          label="Auditions"
          value={s.auditions}
          note={s.successRate !== null ? `${s.accepted} retenue${s.accepted > 1 ? 's' : ''} sur ${s.decided} avec réponse` : 'résultats du journal'}
        />
      </StatRow>

      <div className="grid gap-10 md:grid-cols-2">
        <section>
          <h2 className="font-serif text-xl border-t border-foreground pt-4">Prises de rôle</h2>
          {s.debuts.length === 0 ? <PanelEmpty>Aucune prise de rôle cette année. Indiquez le rôle chanté dans vos engagements pour les voir ici.</PanelEmpty> : (
            <ul className="divide-y divide-border">
              {s.debuts.map(e => (
                <li key={e.id} className="py-3">
                  <p className="font-serif text-lg">{e.role_name}</p>
                  <p className="text-sm text-muted-foreground">{e.title}{e.company ? ` · ${e.company}` : ''} · {formatDateRange(e.start_date, e.end_date)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2 className="font-serif text-xl border-t border-foreground pt-4">Sur scène</h2>
          {kinds.length === 0 ? <PanelEmpty>Aucun engagement confirmé cette année.</PanelEmpty> : (
            <dl className="divide-y divide-border">
              {kinds.map(([kind, n]) => (
                <div key={kind} className="flex justify-between py-3"><dt>{label(ENGAGEMENT_KINDS, kind)}</dt><dd className="tabular-nums">{n}</dd></div>
              ))}
            </dl>
          )}
          {s.cities.length > 0 && <p className="mt-3 text-sm text-muted-foreground">{s.cities.join(', ')}</p>}
        </section>
        <section className="md:col-span-2">
          <h2 className="font-serif text-xl border-t border-foreground pt-4">Auditions</h2>
          {outcomes.length === 0 ? <PanelEmpty>Aucune audition notée cette année.</PanelEmpty> : (
            <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 py-3">
              {outcomes.map(o => (
                <div key={o}><dt className="text-sm text-muted-foreground">{AUDITION_OUTCOMES[o]}</dt><dd className="font-serif text-2xl tabular-nums">{s.outcomes[o]}</dd></div>
              ))}
            </dl>
          )}
          <p className="text-xs text-muted-foreground">Le bilan compte les auditions de votre journal ; vos candidatures Lyrisphere y entrent quand vous y ajoutez vos notes.</p>
        </section>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
const TABS = ['engagements', 'auditions', 'bilan'] as const;

const Career = () => {
  const { artistProfile, isArtist, isLoading } = useUserType();
  const [params, setParams] = useSearchParams();
  const tab = TABS.includes(params.get('onglet') as (typeof TABS)[number]) ? (params.get('onglet') as string) : 'engagements';

  return (
    <Layout>
      <div className="container mx-auto px-4 md:px-6 py-12 max-w-5xl">
        <header className="mb-8">
          <Eyebrow className="mb-3">Ma carrière</Eyebrow>
          <h1 className="text-3xl md:text-4xl font-serif">Engagements, auditions et bilan</h1>
          <p className="mt-2 text-muted-foreground max-w-2xl">Gardez la trace de votre parcours, préparez vos relances, et voyez votre saison en un coup d'œil.</p>
        </header>

        {isLoading ? <PanelSkeleton /> : !isArtist || !artistProfile ? (
          <div className="py-8">
            <p className="text-muted-foreground mb-4">Le suivi de carrière est réservé aux chanteurs. Complétez d'abord votre profil d'artiste.</p>
            <Button asChild><Link to="/profil">Compléter mon profil</Link></Button>
          </div>
        ) : (
          <Tabs value={tab} onValueChange={v => setParams(v === 'engagements' ? {} : { onglet: v }, { replace: true })}>
            <TabsList>
              <TabsTrigger value="engagements">Engagements</TabsTrigger>
              <TabsTrigger value="auditions">Auditions</TabsTrigger>
              <TabsTrigger value="bilan">Bilan</TabsTrigger>
            </TabsList>
            <TabsContent value="engagements" className="mt-8"><EngagementsSection artistProfileId={artistProfile.id} /></TabsContent>
            <TabsContent value="auditions" className="mt-8"><AuditionsSection artistProfileId={artistProfile.id} /></TabsContent>
            <TabsContent value="bilan" className="mt-8"><SummarySection artistProfileId={artistProfile.id} /></TabsContent>
          </Tabs>
        )}
      </div>
    </Layout>
  );
};

export default Career;
