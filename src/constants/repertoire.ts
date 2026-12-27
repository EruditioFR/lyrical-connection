// Libellés du répertoire (les valeurs en base restent en anglais)
export const WORK_CATEGORY_LABELS: Record<string, string> = {
  opera: 'Opéra',
  operetta: 'Opérette',
  oratorio: 'Oratorio',
  song: 'Mélodie et lied',
};

export const MASTERY_LABELS: Record<string, string> = {
  beginner: 'découverte',
  intermediate: 'en travail',
  advanced: 'maîtrisé',
  expert: 'chanté en scène',
};

export const workCategoryLabel = (value?: string | null) => (value && WORK_CATEGORY_LABELS[value]) || value || '';
export const masteryLabel = (value?: string | null) => (value && MASTERY_LABELS[value]) || value || '';
