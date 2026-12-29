-- Lot 2 : suivi de carrière des chanteurs.
--
--  * artist_engagements : la frise des engagements (production, concert, récital…). Un engagement
--    confirmé et marqué public apparaît sur la fiche du chanteur et sur sa page personnelle ;
--    les options et les annulations restent privées. Un engagement à venir peut bloquer ses dates
--    dans l'agenda (artist_unavailabilities, type « engagement »), tenu à jour automatiquement ;
--    l'intitulé n'y est recopié que pour un engagement confirmé et public.
--  * artist_auditions : le journal des auditions et concours, strictement privé (le chanteur seul).
--  * « carriere » devient un nom d'adresse réservé (nouvelle page /carriere).

-- ---------------------------------------------------------------------------------------------
-- Engagements
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.artist_engagements (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  artist_profile_id UUID NOT NULL REFERENCES public.artist_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'opera'
    CHECK (kind IN ('opera', 'concert', 'recital', 'oratorio', 'recording', 'festival', 'competition', 'masterclass', 'other')),
  title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 200),
  work_id UUID REFERENCES public.lyrical_works(id) ON DELETE SET NULL,
  role_name TEXT CHECK (role_name IS NULL OR char_length(role_name) <= 120),
  company TEXT CHECK (company IS NULL OR char_length(company) <= 200),
  venue TEXT CHECK (venue IS NULL OR char_length(venue) <= 200),
  city TEXT CHECK (city IS NULL OR char_length(city) <= 120),
  country TEXT CHECK (country IS NULL OR char_length(country) <= 120),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  conductor TEXT CHECK (conductor IS NULL OR char_length(conductor) <= 120),
  director TEXT CHECK (director IS NULL OR char_length(director) <= 120),
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'option', 'cancelled')),
  is_public BOOLEAN NOT NULL DEFAULT true,
  link_url TEXT CHECK (link_url IS NULL OR (link_url ~* '^https?://' AND char_length(link_url) <= 500)),
  blocks_calendar BOOLEAN NOT NULL DEFAULT true,
  unavailability_id UUID REFERENCES public.artist_unavailabilities(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);

CREATE INDEX idx_artist_engagements_artist_dates ON public.artist_engagements(artist_profile_id, start_date DESC);

ALTER TABLE public.artist_engagements ENABLE ROW LEVEL SECURITY;

-- Visibles de tous (fiche publique, page personnelle) : seulement confirmés et publics
CREATE POLICY "Anyone can view public confirmed engagements"
ON public.artist_engagements FOR SELECT
USING (is_public AND status = 'confirmed');

CREATE POLICY "Artists manage their own engagements"
ON public.artist_engagements FOR ALL
USING (EXISTS (SELECT 1 FROM artist_profiles a WHERE a.id = artist_engagements.artist_profile_id AND a.user_id = auth.uid()))
WITH CHECK (EXISTS (SELECT 1 FROM artist_profiles a WHERE a.id = artist_engagements.artist_profile_id AND a.user_id = auth.uid()));

CREATE POLICY "Admins can view all engagements"
ON public.artist_engagements FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_artist_engagements_updated_at
BEFORE UPDATE ON public.artist_engagements
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Agenda : un engagement à venir, non annulé, bloque ses dates (période « engagement »).
-- Si le chanteur supprime lui-même la période dans son agenda, l'engagement cesse de bloquer.
-- L'agenda est lu par tous les membres connectés : seul un engagement confirmé et public y donne son titre ;
-- une option ou un engagement privé n'y apparaît que comme « Engagement », sans intitulé.
-- Avant l'écriture : création ou mise à jour de la période, ou détachement (unavailability_id à NULL).
CREATE OR REPLACE FUNCTION public.sync_engagement_calendar()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- Période supprimée depuis l'agenda (la clé étrangère remet unavailability_id à NULL)
  IF TG_OP = 'UPDATE' AND OLD.unavailability_id IS NOT NULL AND NEW.unavailability_id IS NULL
     AND NEW.start_date = OLD.start_date AND NEW.end_date = OLD.end_date
     AND NEW.status = OLD.status AND NEW.title = OLD.title AND NEW.blocks_calendar = OLD.blocks_calendar THEN
    NEW.blocks_calendar := false;
    RETURN NEW;
  END IF;

  IF NEW.blocks_calendar AND NEW.status <> 'cancelled' THEN
    IF NEW.unavailability_id IS NOT NULL THEN
      UPDATE artist_unavailabilities
      SET start_date = NEW.start_date, end_date = NEW.end_date, kind = 'engagement',
          title = CASE WHEN NEW.status = 'confirmed' AND NEW.is_public THEN left(NEW.title, 200) END
      WHERE id = NEW.unavailability_id;
    ELSIF NEW.end_date >= current_date THEN
      INSERT INTO artist_unavailabilities (artist_profile_id, start_date, end_date, kind, title)
      VALUES (NEW.artist_profile_id, NEW.start_date, NEW.end_date, 'engagement',
              CASE WHEN NEW.status = 'confirmed' AND NEW.is_public THEN left(NEW.title, 200) END)
      RETURNING id INTO NEW.unavailability_id;
    END IF;
  ELSE
    -- La période détachée est supprimée après l'écriture (release_engagement_calendar)
    NEW.unavailability_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- Après l'écriture : suppression de la période détachée, ou de celle d'un engagement supprimé
CREATE OR REPLACE FUNCTION public.release_engagement_calendar()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.unavailability_id IS NOT NULL
     AND (TG_OP = 'DELETE' OR NEW.unavailability_id IS DISTINCT FROM OLD.unavailability_id) THEN
    DELETE FROM artist_unavailabilities WHERE id = OLD.unavailability_id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER sync_engagement_calendar_write
BEFORE INSERT OR UPDATE ON public.artist_engagements
FOR EACH ROW EXECUTE FUNCTION public.sync_engagement_calendar();

CREATE TRIGGER release_engagement_calendar_after
AFTER UPDATE OR DELETE ON public.artist_engagements
FOR EACH ROW EXECUTE FUNCTION public.release_engagement_calendar();

-- ---------------------------------------------------------------------------------------------
-- Journal des auditions (privé)
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.artist_auditions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  artist_profile_id UUID NOT NULL REFERENCES public.artist_profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'audition' CHECK (kind IN ('audition', 'competition', 'casting', 'young_artist_program', 'other')),
  organisation TEXT NOT NULL CHECK (char_length(btrim(organisation)) BETWEEN 1 AND 200),
  professional_profile_id UUID REFERENCES public.professional_profiles(id) ON DELETE SET NULL,
  contact_name TEXT CHECK (contact_name IS NULL OR char_length(contact_name) <= 120),
  city TEXT CHECK (city IS NULL OR char_length(city) <= 120),
  audition_date DATE NOT NULL,
  pieces TEXT CHECK (pieces IS NULL OR char_length(pieces) <= 1000),
  outcome TEXT NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'callback', 'accepted', 'declined', 'no_response', 'withdrawn')),
  feedback TEXT CHECK (feedback IS NULL OR char_length(feedback) <= 4000),
  follow_up_on DATE,
  application_id UUID REFERENCES public.applications(id) ON DELETE SET NULL,
  engagement_id UUID REFERENCES public.artist_engagements(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (artist_profile_id, application_id)
);

CREATE INDEX idx_artist_auditions_artist_date ON public.artist_auditions(artist_profile_id, audition_date DESC);

ALTER TABLE public.artist_auditions ENABLE ROW LEVEL SECURITY;

-- Le chanteur seul : ni le public, ni les professionnels, ni les administrateurs
CREATE POLICY "Artists manage their own audition journal"
ON public.artist_auditions FOR ALL
USING (EXISTS (SELECT 1 FROM artist_profiles a WHERE a.id = artist_auditions.artist_profile_id AND a.user_id = auth.uid()))
WITH CHECK (
  EXISTS (SELECT 1 FROM artist_profiles a WHERE a.id = artist_auditions.artist_profile_id AND a.user_id = auth.uid())
  AND (application_id IS NULL OR EXISTS (
    SELECT 1 FROM applications ap WHERE ap.id = artist_auditions.application_id AND ap.artist_profile_id = artist_auditions.artist_profile_id))
  AND (engagement_id IS NULL OR EXISTS (
    SELECT 1 FROM artist_engagements e WHERE e.id = artist_auditions.engagement_id AND e.artist_profile_id = artist_auditions.artist_profile_id))
);

CREATE TRIGGER update_artist_auditions_updated_at
BEFORE UPDATE ON public.artist_auditions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------------------------------
-- Adresses réservées : ajout de « carriere » (doit rester identique à src/utils/publicSlug.ts)
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_reserved_slug(p_slug TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_slug = ANY (ARRAY[
    'about','admin','admin-profile','api','app','artistes','artiste','artists','auth','billing','blog',
    'candidatures','candidatures-recues','carriere','casting-dashboard','castings','cgu','change-password',
    'comparer','concours','contact','cookies','dashboard','evenements','events','facturation','faq',
    'features','fonctionnalites','help','installer','invitation','liste','login','logout',
    'mentions-legales','mes-candidatures','mes-evenements','messages','notifications','politique-confidentialite',
    'pricing','professional','professional-profile','professionnel','professionnels','profil',
    'profil-professionnel','qui-sommes-nous','recherche-artistes','reset-password','settings',
    'signup','static','subscription','sumi-jo','support','tarifs','lyrisphere','www'
  ]);
$$;
