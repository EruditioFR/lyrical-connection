# Règles techniques du projet

## Base de données

- `artist_profiles` et `professional_profiles` : la lecture est accordée colonne par colonne (migration `20261228100000_protect_contact_details.sql`). Toute colonne ajoutée à ces tables doit être suivie, dans la même migration, de `GRANT SELECT (colonne) ON public.<table> TO anon, authenticated;` — sinon elle est illisible par l'application.
- `contact_email` et `phone` de ces deux tables ne sont jamais lus directement (ni `select('*')`) : passer par `get_artist_contacts` / `get_professional_contacts` — ces colonnes ne sont pas accordées aux clients.
