-- Lot 3 : communication.
--
--  * posts : les publications du fil d'actualité, écrites par un chanteur ou un professionnel.
--    Chaque publication est « public » (visible de tous, sur la fiche, la page personnelle et par
--    son lien) ou « members » (lue seulement par les membres connectés). Un chanteur peut y
--    joindre un de ses engagements. Les professionnels doivent être abonnés pour publier.
--  * post_applause : les « Bravo » des membres connectés.
--  * post_reports : les signalements, lus par les seuls administrateurs ; trois signalements
--    de personnes différentes masquent la publication en attendant leur examen.
--  * post-images : les photos des publications (dossier de l'auteur, 5 Mo, JPEG/PNG/WebP).
--  * « actualites » devient un nom d'adresse réservé (nouvelle page /actualites).

-- ---------------------------------------------------------------------------------------------
-- Publications
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.posts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  author_user_id UUID NOT NULL DEFAULT auth.uid(),
  artist_profile_id UUID REFERENCES public.artist_profiles(id) ON DELETE CASCADE,
  professional_profile_id UUID REFERENCES public.professional_profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 3000),
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'members')),
  image_path TEXT CHECK (image_path IS NULL OR image_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9._-]{1,120}$'),
  link_url TEXT CHECK (link_url IS NULL OR (link_url ~* '^https?://' AND char_length(link_url) <= 500)),
  engagement_id UUID REFERENCES public.artist_engagements(id) ON DELETE SET NULL,
  hidden_at TIMESTAMP WITH TIME ZONE,
  hidden_reason TEXT CHECK (hidden_reason IS NULL OR char_length(hidden_reason) <= 300),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  -- une publication a un seul auteur : un profil chanteur ou un profil professionnel
  CHECK (num_nonnulls(artist_profile_id, professional_profile_id) = 1),
  CHECK (engagement_id IS NULL OR artist_profile_id IS NOT NULL)
);

CREATE INDEX idx_posts_created ON public.posts(created_at DESC);
CREATE INDEX idx_posts_artist ON public.posts(artist_profile_id, created_at DESC);
CREATE INDEX idx_posts_professional ON public.posts(professional_profile_id, created_at DESC);
CREATE INDEX idx_posts_author ON public.posts(author_user_id, created_at DESC);
CREATE INDEX idx_posts_engagement ON public.posts(engagement_id);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view public posts"
ON public.posts FOR SELECT
USING (visibility = 'public' AND hidden_at IS NULL);

CREATE POLICY "Members can view members-only posts"
ON public.posts FOR SELECT
USING (auth.uid() IS NOT NULL AND hidden_at IS NULL);

CREATE POLICY "Authors can view their own posts"
ON public.posts FOR SELECT
USING (author_user_id = auth.uid());

CREATE POLICY "Admins can view all posts"
ON public.posts FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

-- Publier depuis son propre profil ; photo rangée dans son dossier ; engagement du même chanteur
CREATE POLICY "Members publish from their own profile"
ON public.posts FOR INSERT
WITH CHECK (
  author_user_id = auth.uid()
  AND (
    (artist_profile_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM artist_profiles a WHERE a.id = posts.artist_profile_id AND a.user_id = auth.uid()))
    OR (professional_profile_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM professional_profiles p WHERE p.id = posts.professional_profile_id AND p.user_id = auth.uid()))
  )
  AND (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text)
  AND (engagement_id IS NULL OR EXISTS (
    SELECT 1 FROM artist_engagements e WHERE e.id = posts.engagement_id AND e.artist_profile_id = posts.artist_profile_id))
);

CREATE POLICY "Authors edit their own posts"
ON public.posts FOR UPDATE
USING (author_user_id = auth.uid())
WITH CHECK (
  author_user_id = auth.uid()
  AND (image_path IS NULL OR split_part(image_path, '/', 1) = auth.uid()::text)
  AND (engagement_id IS NULL OR EXISTS (
    SELECT 1 FROM artist_engagements e WHERE e.id = posts.engagement_id AND e.artist_profile_id = posts.artist_profile_id))
);

CREATE POLICY "Authors delete their own posts"
ON public.posts FOR DELETE
USING (author_user_id = auth.uid());

CREATE POLICY "Admins moderate posts"
ON public.posts FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins delete posts"
ON public.posts FOR DELETE
USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_posts_updated_at
BEFORE UPDATE ON public.posts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Garde-fous à l'écriture :
--  * l'auteur, le profil et la date de création ne changent pas ;
--  * seul un administrateur (ou le masquage automatique après signalements) masque ou rétablit ;
--  * un professionnel doit être abonné pour publier ;
--  * au plus 20 publications par auteur sur 24 heures.
CREATE OR REPLACE FUNCTION public.guard_post_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_moderator BOOLEAN;
BEGIN
  IF v_uid IS NULL THEN RETURN NEW; END IF;  -- tâches internes (service)
  -- appel depuis un autre déclencheur (masquage automatique) ou par un administrateur
  v_moderator := pg_trigger_depth() > 1 OR public.has_role(v_uid, 'admin');

  IF TG_OP = 'INSERT' THEN
    NEW.author_user_id := v_uid;
    NEW.created_at := now();
    IF NOT v_moderator THEN
      NEW.hidden_at := NULL;
      NEW.hidden_reason := NULL;
    END IF;
    IF NEW.professional_profile_id IS NOT NULL AND NOT public.has_active_access(v_uid) THEN
      RAISE EXCEPTION 'Un abonnement est nécessaire pour publier en tant que professionnel'
        USING ERRCODE = '42501', HINT = 'subscription_required';
    END IF;
    IF (SELECT count(*) FROM posts WHERE author_user_id = v_uid AND created_at > now() - interval '24 hours') >= 20 THEN
      RAISE EXCEPTION 'Limite de 20 publications par jour atteinte'
        USING ERRCODE = '54000', HINT = 'rate_limited';
    END IF;
  ELSE
    NEW.author_user_id := OLD.author_user_id;
    NEW.artist_profile_id := OLD.artist_profile_id;
    NEW.professional_profile_id := OLD.professional_profile_id;
    NEW.created_at := OLD.created_at;
    IF NOT v_moderator THEN
      NEW.hidden_at := OLD.hidden_at;
      NEW.hidden_reason := OLD.hidden_reason;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_post_write() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER guard_post_write
BEFORE INSERT OR UPDATE ON public.posts
FOR EACH ROW EXECUTE FUNCTION public.guard_post_write();

-- ---------------------------------------------------------------------------------------------
-- « Bravo »
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.post_applause (
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL DEFAULT auth.uid(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE INDEX idx_post_applause_user ON public.post_applause(user_id);

ALTER TABLE public.post_applause ENABLE ROW LEVEL SECURITY;

-- Les membres connectés voient les « Bravo » des publications qu'ils peuvent lire
CREATE POLICY "Members see applause on posts they can read"
ON public.post_applause FOR SELECT
USING (auth.uid() IS NOT NULL AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_applause.post_id));

CREATE POLICY "Members applaud posts they can read"
ON public.post_applause FOR INSERT
WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_applause.post_id));

CREATE POLICY "Members withdraw their applause"
ON public.post_applause FOR DELETE
USING (user_id = auth.uid());

REVOKE ALL ON public.post_applause FROM anon;

-- ---------------------------------------------------------------------------------------------
-- Signalements
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.post_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL DEFAULT auth.uid(),
  reason TEXT NOT NULL CHECK (reason IN ('spam', 'inappropriate', 'harassment', 'false_information', 'other')),
  details TEXT CHECK (details IS NULL OR char_length(details) <= 1000),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'dismissed', 'actioned')),
  handled_at TIMESTAMP WITH TIME ZONE,
  handled_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (post_id, reporter_id)
);

CREATE INDEX idx_post_reports_open ON public.post_reports(status, created_at DESC);

ALTER TABLE public.post_reports ENABLE ROW LEVEL SECURITY;

-- Signaler une publication lisible, qui n'est pas la sienne
CREATE POLICY "Members report posts they can read"
ON public.post_reports FOR INSERT
WITH CHECK (
  reporter_id = auth.uid() AND status = 'open' AND handled_at IS NULL AND handled_by IS NULL
  AND EXISTS (SELECT 1 FROM posts p WHERE p.id = post_reports.post_id AND p.author_user_id <> auth.uid())
);

CREATE POLICY "Members see their own reports"
ON public.post_reports FOR SELECT
USING (reporter_id = auth.uid());

CREATE POLICY "Admins see all reports"
ON public.post_reports FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins handle reports"
ON public.post_reports FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.post_reports FROM anon;

-- Après un signalement : les administrateurs sont prévenus ; à trois signalements ouverts de
-- personnes différentes, la publication est masquée en attendant leur décision.
CREATE OR REPLACE FUNCTION public.handle_post_report()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_excerpt TEXT;
BEGIN
  SELECT left(body, 140) INTO v_excerpt FROM posts WHERE id = NEW.post_id;

  INSERT INTO notifications (user_id, type, title, content, data)
  SELECT r.user_id, 'system', 'Publication signalée', v_excerpt,
         jsonb_build_object('post_id', NEW.post_id, 'report_id', NEW.id, 'reason', NEW.reason)
  FROM (SELECT DISTINCT user_id FROM user_roles WHERE role = 'admin') r;

  IF (SELECT count(DISTINCT reporter_id) FROM post_reports WHERE post_id = NEW.post_id AND status = 'open') >= 3 THEN
    UPDATE posts SET hidden_at = now(), hidden_reason = 'Masquée automatiquement après trois signalements'
    WHERE id = NEW.post_id AND hidden_at IS NULL;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_post_report() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER handle_post_report
AFTER INSERT ON public.post_reports
FOR EACH ROW EXECUTE FUNCTION public.handle_post_report();

-- Le journal des auditions (lot 2) n'a pas à être visible des visiteurs non connectés,
-- même vide : la règle d'accès protégeait déjà les lignes, on retire aussi le droit de table.
REVOKE ALL ON public.artist_auditions FROM anon;

-- ---------------------------------------------------------------------------------------------
-- Photos des publications
-- ---------------------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('post-images', 'post-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Members upload post images to their own folder"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'post-images' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Members delete their own post images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'post-images' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------------------------------
-- Adresses réservées : ajout de « actualites » (doit rester identique à src/utils/publicSlug.ts)
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_reserved_slug(p_slug TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_slug = ANY (ARRAY[
    'about','actualites','admin','admin-profile','api','app','artistes','artiste','artists','auth','billing','blog',
    'candidatures','candidatures-recues','carriere','casting-dashboard','castings','cgu','change-password',
    'comparer','concours','contact','cookies','dashboard','evenements','events','facturation','faq',
    'features','fonctionnalites','help','installer','invitation','liste','login','logout',
    'mentions-legales','mes-candidatures','mes-evenements','messages','notifications','politique-confidentialite',
    'pricing','professional','professional-profile','professionnel','professionnels','profil',
    'profil-professionnel','qui-sommes-nous','recherche-artistes','reset-password','settings',
    'signup','static','subscription','sumi-jo','support','tarifs','lyrisphere','www'
  ]);
$$;
