-- Lot 1 « réseau » (dépend de 20261029100000_secure_messaging.sql) :
--  1. métiers manquants des professionnels
--  2. règle d'abonnement de la messagerie, appliquée en base
--  3. abonnements entre chanteurs (« suivre »)
--  4. adresse personnelle lyrisphere.com/<nom> des chanteurs abonnés

------------------------------------------------------------------------------
-- 1. Métiers
------------------------------------------------------------------------------
ALTER TYPE public.professional_role ADD VALUE IF NOT EXISTS 'stage_director';
ALTER TYPE public.professional_role ADD VALUE IF NOT EXISTS 'author';
ALTER TYPE public.professional_role ADD VALUE IF NOT EXISTS 'composer';

------------------------------------------------------------------------------
-- 2. Abonnement : même règle que l'application (useAuth) — abonnement actif,
--    compte gratuit créé par un administrateur, visibilité premium en cours, ou administrateur
------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_active_access(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p_user_id IS NOT NULL AND (
    EXISTS (SELECT 1 FROM subscriptions s WHERE s.user_id = p_user_id AND s.status = 'active')
    OR EXISTS (
      SELECT 1 FROM artist_profiles a
      WHERE a.user_id = p_user_id AND a.is_active IS DISTINCT FROM false AND (
        (a.is_free_account AND a.created_by_admin IS NOT NULL)
        OR (a.public_visibility_premium AND a.premium_subscription_end > now())))
    OR EXISTS (
      SELECT 1 FROM professional_profiles p
      WHERE p.user_id = p_user_id AND p.is_active IS DISTINCT FROM false AND (
        (p.is_free_account AND p.created_by_admin IS NOT NULL)
        OR (p.public_visibility_premium AND p.premium_subscription_end > now())))
    OR public.has_role(p_user_id, 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_professional_user(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM professional_profiles WHERE user_id = p_user_id);
$$;

-- Fonctions internes : appelées par les règles ci-dessous, pas par les clients
REVOKE ALL ON FUNCTION public.has_active_access(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_professional_user(UUID) FROM PUBLIC, anon, authenticated;

-- Entre chanteurs : libre. Dès qu'un professionnel est concerné : celui qui écrit le premier
-- doit être abonné ; l'autre peut toujours répondre dans une conversation déjà ouverte.
CREATE OR REPLACE FUNCTION public.can_send_mail(p_sender UUID, p_recipient UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    NOT (public.is_professional_user(p_sender) OR public.is_professional_user(p_recipient))
    OR public.has_active_access(p_sender)
    OR EXISTS (SELECT 1 FROM mail_messages m WHERE m.sender_id = p_recipient AND m.recipient_id = p_sender);
$$;

-- Interne : elle révélerait l'abonnement de n'importe quel membre. Les clients passent par
-- can_i_message, qui ne répond que pour l'utilisateur connecté.
REVOKE ALL ON FUNCTION public.can_send_mail(UUID, UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_i_message(p_recipient UUID)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND public.can_send_mail(auth.uid(), p_recipient);
$$;

REVOKE ALL ON FUNCTION public.can_i_message(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_i_message(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_mail_access_rule()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NOT public.can_send_mail(NEW.sender_id, NEW.recipient_id) THEN
    RAISE EXCEPTION 'Un abonnement est nécessaire pour contacter ce membre en premier'
      USING ERRCODE = '42501', HINT = 'subscription_required';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.enforce_mail_access_rule() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_mail_access_rule ON public.mail_messages;
CREATE TRIGGER enforce_mail_access_rule
BEFORE INSERT ON public.mail_messages
FOR EACH ROW EXECUTE FUNCTION public.enforce_mail_access_rule();

------------------------------------------------------------------------------
-- 3. Suivre un chanteur
------------------------------------------------------------------------------
CREATE TABLE public.artist_follows (
  follower_artist_id UUID NOT NULL REFERENCES public.artist_profiles(id) ON DELETE CASCADE,
  followed_artist_id UUID NOT NULL REFERENCES public.artist_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_artist_id, followed_artist_id),
  CHECK (follower_artist_id <> followed_artist_id)
);

CREATE INDEX idx_artist_follows_followed ON public.artist_follows(followed_artist_id);

ALTER TABLE public.artist_follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can see who follows whom"
ON public.artist_follows FOR SELECT
USING (auth.uid() IS NOT NULL);

CREATE POLICY "Artists follow from their own profile"
ON public.artist_follows FOR INSERT
WITH CHECK (EXISTS (
  SELECT 1 FROM artist_profiles a WHERE a.id = follower_artist_id AND a.user_id = auth.uid()
));

CREATE POLICY "Artists unfollow from their own profile"
ON public.artist_follows FOR DELETE
USING (EXISTS (
  SELECT 1 FROM artist_profiles a WHERE a.id = follower_artist_id AND a.user_id = auth.uid()
));

------------------------------------------------------------------------------
-- 4. Adresse personnelle
------------------------------------------------------------------------------
-- Segments réservés : routes de l'application et mots sensibles
CREATE OR REPLACE FUNCTION public.is_reserved_slug(p_slug TEXT)
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_slug = ANY (ARRAY[
    'about','admin','admin-profile','api','app','artistes','artiste','artists','auth','billing','blog',
    'candidatures','candidatures-recues','casting-dashboard','castings','cgu','change-password',
    'comparer','concours','contact','cookies','dashboard','evenements','events','facturation','faq',
    'features','fonctionnalites','help','installer','invitation','liste','login','logout',
    'mentions-legales','mes-candidatures','mes-evenements','messages','notifications','politique-confidentialite',
    'pricing','professional','professional-profile','professionnel','professionnels','profil',
    'profil-professionnel','qui-sommes-nous','recherche-artistes','reset-password','settings',
    'signup','static','subscription','sumi-jo','support','tarifs','lyrisphere','www'
  ]);
$$;

ALTER TABLE public.artist_profiles ADD COLUMN public_slug TEXT;

ALTER TABLE public.artist_profiles
  ADD CONSTRAINT artist_profiles_public_slug_format
  CHECK (public_slug IS NULL OR (public_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'
    AND public_slug !~ '--' AND NOT public.is_reserved_slug(public_slug)));

CREATE UNIQUE INDEX artist_profiles_public_slug_key ON public.artist_profiles(public_slug);

-- Choisir ou changer son adresse : réservé aux chanteurs abonnés
CREATE OR REPLACE FUNCTION public.guard_artist_public_slug()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN NEW; END IF;
  IF NEW.public_slug IS DISTINCT FROM OLD.public_slug AND NEW.public_slug IS NOT NULL
     AND NOT public.has_active_access(NEW.user_id) THEN
    RAISE EXCEPTION 'Un abonnement Artistes est nécessaire pour choisir une adresse personnelle'
      USING ERRCODE = '42501', HINT = 'subscription_required';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.guard_artist_public_slug() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_artist_public_slug ON public.artist_profiles;
CREATE TRIGGER guard_artist_public_slug
BEFORE UPDATE OF public_slug ON public.artist_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_artist_public_slug();

-- Disponibilité d'un nom (vérification en direct pendant la saisie)
CREATE OR REPLACE FUNCTION public.is_public_slug_available(p_slug TEXT)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p_slug ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' AND p_slug !~ '--'
    AND NOT public.is_reserved_slug(p_slug)
    AND NOT EXISTS (
      SELECT 1 FROM artist_profiles
      WHERE public_slug = p_slug AND user_id IS DISTINCT FROM auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_public_slug_available(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_public_slug_available(TEXT) TO authenticated;

-- Page publique : l'identifiant du profil, seulement tant que le chanteur est abonné.
-- Le contenu se lit ensuite avec les politiques existantes (profil, photos, répertoire…).
CREATE OR REPLACE FUNCTION public.resolve_public_artist_page(p_slug TEXT)
RETURNS UUID
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT a.id FROM artist_profiles a
  WHERE a.public_slug = lower(p_slug) AND a.is_active IS DISTINCT FROM false
    AND public.has_active_access(a.user_id);
$$;

REVOKE ALL ON FUNCTION public.resolve_public_artist_page(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_public_artist_page(TEXT) TO anon, authenticated;
