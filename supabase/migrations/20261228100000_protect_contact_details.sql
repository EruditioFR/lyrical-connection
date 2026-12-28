-- Coordonnées personnelles : l'e-mail et le téléphone ne sont plus lisibles par tous.
-- Avant : artist_profiles et professional_profiles étaient lisibles en entier, même sans compte
-- (e-mail, téléphone, date de naissance de chaque chanteur).
--
-- Règle :
--  * chanteur  — e-mail, téléphone : lui-même, les administrateurs, et les professionnels à qui il a
--                envoyé une candidature (casting ou événement) ; date de naissance : membres connectés.
--  * professionnel — e-mail, téléphone : lui-même, les administrateurs et les membres abonnés.
-- Lecture des coordonnées par get_artist_contacts() et get_professional_contacts().
--
-- ATTENTION pour les migrations suivantes : la lecture de ces deux tables est accordée colonne par
-- colonne. Une colonne ajoutée plus tard n'est lisible qu'après
--   GRANT SELECT (nouvelle_colonne) ON public.<table> TO anon, authenticated;

DO $$
DECLARE
  art_member TEXT; art_anon TEXT; pro_all TEXT;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO art_member
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'artist_profiles'
    AND column_name NOT IN ('contact_email', 'phone');

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO art_anon
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'artist_profiles'
    AND column_name NOT IN ('contact_email', 'phone', 'birth_date');

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position) INTO pro_all
  FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'professional_profiles'
    AND column_name NOT IN ('contact_email', 'phone');

  REVOKE SELECT ON public.artist_profiles FROM PUBLIC, anon, authenticated;
  REVOKE SELECT ON public.professional_profiles FROM PUBLIC, anon, authenticated;
  EXECUTE format('GRANT SELECT (%s) ON public.artist_profiles TO authenticated', art_member);
  EXECUTE format('GRANT SELECT (%s) ON public.artist_profiles TO anon', art_anon);
  EXECUTE format('GRANT SELECT (%s) ON public.professional_profiles TO anon, authenticated', pro_all);
END $$;

-- Coordonnées des chanteurs, pour les seules personnes autorisées (les autres lignes sont omises)
CREATE OR REPLACE FUNCTION public.get_artist_contacts(p_artist_ids UUID[])
RETURNS TABLE (artist_profile_id UUID, contact_email TEXT, phone TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.id, a.contact_email, a.phone
  FROM artist_profiles a
  WHERE a.id = ANY (p_artist_ids)
    AND auth.uid() IS NOT NULL
    AND (
      a.user_id = auth.uid()
      OR public.has_role(auth.uid(), 'admin')
      OR EXISTS (
        SELECT 1 FROM applications ap
        JOIN castings c ON c.id = ap.casting_id
        JOIN professional_profiles pp ON pp.id = c.professional_profile_id
        WHERE ap.artist_profile_id = a.id AND pp.user_id = auth.uid()
      )
      OR EXISTS (
        SELECT 1 FROM event_applications ea
        JOIN professional_events pe ON pe.id = ea.event_id
        JOIN professional_profiles pp ON pp.id = pe.professional_profile_id
        WHERE ea.artist_profile_id = a.id AND pp.user_id = auth.uid()
      )
    );
$$;

REVOKE ALL ON FUNCTION public.get_artist_contacts(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_artist_contacts(UUID[]) TO authenticated;

-- Coordonnées des professionnels : abonnés (has_active_access couvre aussi les administrateurs)
CREATE OR REPLACE FUNCTION public.get_professional_contacts(p_professional_ids UUID[])
RETURNS TABLE (professional_profile_id UUID, contact_email TEXT, phone TEXT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.contact_email, p.phone
  FROM professional_profiles p
  WHERE p.id = ANY (p_professional_ids)
    AND auth.uid() IS NOT NULL
    AND (p.user_id = auth.uid() OR public.has_active_access(auth.uid()));
$$;

REVOKE ALL ON FUNCTION public.get_professional_contacts(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_professional_contacts(UUID[]) TO authenticated;
