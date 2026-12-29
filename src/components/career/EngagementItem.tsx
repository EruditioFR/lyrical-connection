// Ligne de la frise : dates, titre, rôle, lieu, équipe artistique. Utilisée par le chanteur et en public.
import React from 'react';
import { Badge } from '@/components/ui/badge';
import { CalendarCheck, ExternalLink, EyeOff } from 'lucide-react';
import { ENGAGEMENT_KINDS, formatDateRange, label, placeLine } from '@/utils/career';
import type { Engagement } from '@/hooks/useCareer';

interface Props {
  engagement: Engagement;
  /** Vue du chanteur : statut, visibilité et blocage d'agenda */
  ownerView?: boolean;
  actions?: React.ReactNode;
}

export const EngagementItem = ({ engagement: e, ownerView = false, actions }: Props) => {
  const work = e.lyrical_works;
  const showWork = work && work.title.trim().toLowerCase() !== e.title.trim().toLowerCase();
  const team = [e.conductor && `Direction musicale : ${e.conductor}`, e.director && `Mise en scène : ${e.director}`].filter(Boolean);
  const cancelled = e.status === 'cancelled';

  return (
    <li className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[11rem_minmax(0,1fr)_auto]">
      <p className="text-sm tabular-nums text-muted-foreground pt-0.5">{formatDateRange(e.start_date, e.end_date)}</p>
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-wider text-muted-foreground">{label(ENGAGEMENT_KINDS, e.kind)}</p>
        <h3 className={`font-serif text-lg leading-snug ${cancelled ? 'line-through text-muted-foreground' : ''}`}>
          {e.title}
          {e.role_name && <span className="italic font-normal"> — {e.role_name}</span>}
        </h3>
        {showWork && <p className="text-sm text-muted-foreground">{work.composer}, {work.title}</p>}
        {placeLine(e) && <p className="text-sm">{placeLine(e)}</p>}
        {team.length > 0 && <p className="text-sm text-muted-foreground">{team.join(' · ')}</p>}
        {(ownerView || e.link_url) && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {ownerView && e.status === 'option' && <Badge variant="outline" className="border-warning text-warning">Option</Badge>}
            {ownerView && cancelled && <Badge variant="outline">Annulé</Badge>}
            {ownerView && !e.is_public && e.status === 'confirmed' && (
              <Badge variant="outline" className="gap-1"><EyeOff className="h-3 w-3" aria-hidden="true" />Privé</Badge>
            )}
            {ownerView && e.unavailability_id && (
              <Badge variant="outline" className="gap-1"><CalendarCheck className="h-3 w-3" aria-hidden="true" />Dates bloquées</Badge>
            )}
            {e.link_url && (
              <a href={e.link_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm underline underline-offset-4">
                Informations et billetterie<ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
      {actions && <div className="flex items-start gap-1 sm:justify-end">{actions}</div>}
    </li>
  );
};
