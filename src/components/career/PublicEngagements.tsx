// Agenda et parcours publics d'un chanteur (engagements confirmés et publics), pour la fiche et la page personnelle.
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Eyebrow } from '@/components/editorial/Editorial';
import { usePublicEngagements } from '@/hooks/useCareer';
import { splitTimeline } from '@/utils/career';
import { EngagementItem } from './EngagementItem';

const PAST_PREVIEW = 8;

/** Rien n'est affiché si le chanteur n'a déclaré aucun engagement public */
export const PublicEngagements = ({ artistProfileId, variant = 'page' }: { artistProfileId: string; variant?: 'page' | 'profile' }) => {
  const { data: engagements = [] } = usePublicEngagements(artistProfileId);
  const [showAll, setShowAll] = useState(false);
  if (engagements.length === 0) return null;

  const { upcoming, past } = splitTimeline(engagements);
  const pastItems = past.flatMap(p => p.items.map(item => ({ item, year: p.year })));
  const visiblePast = showAll ? pastItems : pastItems.slice(0, PAST_PREVIEW);
  const heading = variant === 'page' ? 'text-3xl' : 'text-2xl';

  return (
    <div className="space-y-12">
      {upcoming.length > 0 && (
        <div>
          <Eyebrow className="mb-3">Prochainement</Eyebrow>
          <h2 className={`${heading} font-serif mb-4`}>Agenda</h2>
          <ul className="divide-y divide-border border-t border-border">
            {upcoming.map(e => <EngagementItem key={e.id} engagement={e} />)}
          </ul>
        </div>
      )}
      {pastItems.length > 0 && (
        <div>
          <Eyebrow className="mb-3">Sur scène</Eyebrow>
          <h2 className={`${heading} font-serif mb-4`}>Parcours</h2>
          <ul className="divide-y divide-border border-t border-border">
            {visiblePast.map(({ item }) => <EngagementItem key={item.id} engagement={item} />)}
          </ul>
          {pastItems.length > PAST_PREVIEW && (
            <Button variant="outline" className="mt-4" onClick={() => setShowAll(v => !v)}>
              {showAll ? 'Réduire' : `Voir les ${pastItems.length} engagements`}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
