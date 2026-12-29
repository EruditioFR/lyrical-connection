// Tableau de bord du chanteur : prochain engagement, relances et saison en cours.
import React from 'react';
import { Panel, PanelEmpty, PanelLink, PanelList, PanelSkeleton } from '@/components/dashboard/Panel';
import { useAuditions, useEngagements } from '@/hooks/useCareer';
import { formatDateRange, needsFollowUp, nextEngagement, placeLine, yearSummary } from '@/utils/career';

export const CareerPanel = ({ artistProfileId }: { artistProfileId: string }) => {
  const { engagements, unavailable, isLoading } = useEngagements(artistProfileId);
  const { auditions } = useAuditions(artistProfileId);
  if (unavailable) return null;

  const next = nextEngagement(engagements);
  const followUps = auditions.filter(a => needsFollowUp(a)).length;
  const year = new Date().getFullYear();
  const s = yearSummary(engagements, auditions, year);

  return (
    <Panel title="Ma carrière" action={{ to: '/carriere', label: 'Ouvrir' }}>
      {isLoading ? <PanelSkeleton rows={2} /> : engagements.length === 0 && auditions.length === 0 ? (
        <PanelEmpty>Ajoutez vos engagements et vos auditions : ils alimentent votre fiche, votre agenda et votre bilan.</PanelEmpty>
      ) : (
        <PanelList>
          {next && (
            <PanelLink to="/carriere">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Prochain engagement{next.status === 'option' ? ' (option)' : ''}</p>
                <p className="font-serif text-lg">{next.title}{next.role_name ? ` — ${next.role_name}` : ''}</p>
                <p className="text-sm text-muted-foreground">{formatDateRange(next.start_date, next.end_date)}{placeLine(next) ? ` · ${placeLine(next)}` : ''}</p>
              </div>
            </PanelLink>
          )}
          {followUps > 0 && (
            <PanelLink to="/carriere?onglet=auditions">
              <p>{followUps} audition{followUps > 1 ? 's' : ''} à relancer</p>
            </PanelLink>
          )}
          <PanelLink to="/carriere?onglet=bilan">
            <p className="text-sm">
              <span className="tabular-nums">{year}</span> : {s.engagements} engagement{s.engagements > 1 ? 's' : ''}
              {s.debuts.length > 0 && `, ${s.debuts.length} prise${s.debuts.length > 1 ? 's' : ''} de rôle`}
              {`, ${s.auditions} audition${s.auditions > 1 ? 's' : ''}`}
            </p>
          </PanelLink>
        </PanelList>
      )}
    </Panel>
  );
};
