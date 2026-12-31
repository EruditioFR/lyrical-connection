\set ON_ERROR_STOP 0
-- A1, A2, A3 chanteurs ; P1 professionnel sans abonnement, P2 professionnel abonné ; ADM administrateur
INSERT INTO artist_profiles (id,user_id,stage_name) VALUES
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','A1'),
 ('a0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','A2'),
 ('a0000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003','A3');
INSERT INTO professional_profiles (id,user_id,company_name) VALUES
 ('b0000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','P1'),
 ('b0000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','P2');
INSERT INTO subscriptions (user_id,status) VALUES ('20000000-0000-0000-0000-000000000002','active');
INSERT INTO user_roles VALUES ('30000000-0000-0000-0000-000000000001','admin');
CREATE FUNCTION t_q(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN PERFORM set_config('test.uid', coalesce(u,''), true);
  EXECUTE q INTO r; RETURN coalesce(r,'(vide)');
EXCEPTION WHEN others THEN RETURN 'REFUSÉ: '||SQLERRM; END $$;
GRANT EXECUTE ON FUNCTION t_q(text,text) TO anon, authenticated;
\set A1 '''10000000-0000-0000-0000-000000000001'''
\set A2 '''10000000-0000-0000-0000-000000000002'''
\set A3 '''10000000-0000-0000-0000-000000000003'''
\set P1 '''20000000-0000-0000-0000-000000000001'''
\set P2 '''20000000-0000-0000-0000-000000000002'''
\set ADM '''30000000-0000-0000-0000-000000000001'''
SET ROLE authenticated;
SELECT t_q(:A1, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,start_date,end_date,blocks_calendar) VALUES ('e1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','La Traviata',current_date+30,current_date+40,false) RETURNING 'ok'$q$) IS NOT NULL AS x \gset
SELECT t_q(:A2, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,start_date,end_date,blocks_calendar) VALUES ('e1000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000002','Carmen',current_date+30,current_date+40,false) RETURNING 'ok'$q$) IS NOT NULL AS x \gset
-- Publier
SELECT 'A1 publie (public) (attendu ok)' t, t_q(:A1, $q$INSERT INTO posts (id,artist_profile_id,body) VALUES ('f0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','Première de Traviata ce soir') RETURNING 'ok'$q$);
SELECT 'A1 publie pour les membres (attendu ok)' t, t_q(:A1, $q$INSERT INTO posts (id,artist_profile_id,body,visibility) VALUES ('f0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','Réservé aux membres','members') RETURNING 'ok'$q$);
SELECT 'A1 annonce son engagement (attendu ok)' t, t_q(:A1, $q$INSERT INTO posts (id,artist_profile_id,body,engagement_id) VALUES ('f0000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','Je chanterai Violetta','e1000000-0000-0000-0000-000000000001') RETURNING 'ok'$q$);
SELECT 'A1 publie au nom de A2 (attendu refusé)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body) VALUES ('a0000000-0000-0000-0000-000000000002','Usurpation') RETURNING 'ok'$q$);
SELECT 'A1 joint l''engagement de A2 (attendu refusé)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body,engagement_id) VALUES ('a0000000-0000-0000-0000-000000000001','Faux','e1000000-0000-0000-0000-000000000002') RETURNING 'ok'$q$);
SELECT 'A1 photo rangée dans le dossier de A2 (attendu refusé)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body,image_path) VALUES ('a0000000-0000-0000-0000-000000000001','Photo','10000000-0000-0000-0000-000000000002/x.jpg') RETURNING 'ok'$q$);
SELECT 'A1 photo dans son dossier (attendu ok)' t, t_q(:A1, $q$INSERT INTO posts (id,artist_profile_id,body,image_path) VALUES ('f0000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','Photo','10000000-0000-0000-0000-000000000001/x.jpg') RETURNING 'ok'$q$);
SELECT 'lien javascript: (attendu refusé)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body,link_url) VALUES ('a0000000-0000-0000-0000-000000000001','Lien','javascript:alert(1)') RETURNING 'ok'$q$);
SELECT 'auteur forcé à A2, publication masquée d''office (attendu A1 / non masquée)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body,author_user_id,hidden_at) VALUES ('a0000000-0000-0000-0000-000000000001','Forgé','10000000-0000-0000-0000-000000000002',now()) RETURNING (author_user_id='10000000-0000-0000-0000-000000000001')::text || ' / ' || (hidden_at IS NULL)::text$q$);
SELECT 'publication vide (attendu refusé)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body) VALUES ('a0000000-0000-0000-0000-000000000001','   ') RETURNING 'ok'$q$);
SELECT 'P1 non abonné publie (attendu refusé : abonnement)' t, t_q(:P1, $q$INSERT INTO posts (professional_profile_id,body) VALUES ('b0000000-0000-0000-0000-000000000001','Saison 2027') RETURNING 'ok'$q$);
SELECT 'P2 abonné publie (attendu ok)' t, t_q(:P2, $q$INSERT INTO posts (id,professional_profile_id,body) VALUES ('f0000000-0000-0000-0000-000000000005','b0000000-0000-0000-0000-000000000002','Saison 2027 annoncée') RETURNING 'ok'$q$);
SELECT 'deux auteurs à la fois (attendu refusé)' t, t_q(:P2, $q$INSERT INTO posts (artist_profile_id,professional_profile_id,body) VALUES ('a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002','Double') RETURNING 'ok'$q$);
-- Lire
RESET ROLE; SET ROLE anon;
SELECT 'anon : publications publiques seulement (attendu 5 | 0 membres)' t, t_q(NULL, $q$SELECT count(*)::text || ' | ' || count(*) FILTER (WHERE visibility='members')::text || ' membres' FROM posts$q$);
RESET ROLE; SET ROLE authenticated;
SELECT 'A2 connecté : aussi celles des membres (attendu 6)' t, t_q(:A2, 'SELECT count(*)::text FROM posts');
-- Modifier
SELECT 'A2 modifie une publication de A1 (attendu 0)' t, t_q(:A2, $q$WITH u AS (UPDATE posts SET body='Piraté' RETURNING 1) SELECT count(*)::text FROM u$q$);
SELECT 'A2 supprime une publication de A1 (attendu 0)' t, t_q(:A2, $q$WITH d AS (DELETE FROM posts WHERE id='f0000000-0000-0000-0000-000000000001' RETURNING 1) SELECT count(*)::text FROM d$q$);
SELECT 'A1 modifie son texte (attendu ok)' t, t_q(:A1, $q$UPDATE posts SET body='Première de Traviata ce soir !' WHERE id='f0000000-0000-0000-0000-000000000001' RETURNING 'ok'$q$);
SELECT 'A1 transfère sa publication à A2 (attendu toujours A1)' t, t_q(:A1, $q$UPDATE posts SET artist_profile_id='a0000000-0000-0000-0000-000000000002' WHERE id='f0000000-0000-0000-0000-000000000001' RETURNING artist_profile_id::text$q$);
-- « Bravo »
RESET ROLE; SET ROLE anon;
SELECT 'anon applaudit (attendu refusé)' t, t_q(NULL, $q$INSERT INTO post_applause (post_id,user_id) VALUES ('f0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000009') RETURNING 'ok'$q$);
RESET ROLE; SET ROLE authenticated;
SELECT 'A2 applaudit (attendu ok)' t, t_q(:A2, $q$INSERT INTO post_applause (post_id) VALUES ('f0000000-0000-0000-0000-000000000001') RETURNING 'ok'$q$);
SELECT 'A2 applaudit deux fois (attendu refusé)' t, t_q(:A2, $q$INSERT INTO post_applause (post_id) VALUES ('f0000000-0000-0000-0000-000000000001') RETURNING 'ok'$q$);
SELECT 'A2 applaudit au nom de A3 (attendu refusé)' t, t_q(:A2, $q$INSERT INTO post_applause (post_id,user_id) VALUES ('f0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000003') RETURNING 'ok'$q$);
SELECT 'A3 voit 1 Bravo (attendu 1)' t, t_q(:A3, $q$SELECT count(*)::text FROM post_applause WHERE post_id='f0000000-0000-0000-0000-000000000001'$q$);
-- Signaler
SELECT 'A1 signale sa propre publication (attendu refusé)' t, t_q(:A1, $q$INSERT INTO post_reports (post_id,reason) VALUES ('f0000000-0000-0000-0000-000000000002','spam') RETURNING 'ok'$q$);
SELECT 'A2 signale (attendu ok)' t, t_q(:A2, $q$INSERT INTO post_reports (post_id,reason,details) VALUES ('f0000000-0000-0000-0000-000000000002','inappropriate','Hors sujet') RETURNING 'ok'$q$);
SELECT 'A2 signale déjà traité d''office (attendu refusé)' t, t_q(:A2, $q$INSERT INTO post_reports (post_id,reason,status) VALUES ('f0000000-0000-0000-0000-000000000001','spam','dismissed') RETURNING 'ok'$q$);
SELECT 'l''administrateur est prévenu (attendu 1)' t, t_q(:ADM, $q$SELECT count(*)::text FROM notifications WHERE user_id='30000000-0000-0000-0000-000000000001' AND title='Publication signalée'$q$);
SELECT 'A3 lit les signalements des autres (attendu 0)' t, t_q(:A3, 'SELECT count(*)::text FROM post_reports');
SELECT 'A1 lit qui l''a signalé (attendu 0)' t, t_q(:A1, 'SELECT count(*)::text FROM post_reports');
SELECT 'A3 signale (attendu ok)' t, t_q(:A3, $q$INSERT INTO post_reports (post_id,reason) VALUES ('f0000000-0000-0000-0000-000000000002','spam') RETURNING 'ok'$q$);
SELECT 'encore visible après deux signalements (attendu 1)' t, t_q(:A2, $q$SELECT count(*)::text FROM posts WHERE id='f0000000-0000-0000-0000-000000000002'$q$);
SELECT 'P2 signale : troisième (attendu ok)' t, t_q(:P2, $q$INSERT INTO post_reports (post_id,reason) VALUES ('f0000000-0000-0000-0000-000000000002','harassment') RETURNING 'ok'$q$);
SELECT 'masquée pour les membres (attendu 0)' t, t_q(:A2, $q$SELECT count(*)::text FROM posts WHERE id='f0000000-0000-0000-0000-000000000002'$q$);
SELECT 'l''auteur la voit avec le motif (attendu Masquée automatiquement après trois signalements)' t, t_q(:A1, $q$SELECT hidden_reason FROM posts WHERE id='f0000000-0000-0000-0000-000000000002'$q$);
SELECT 'l''auteur tente de la rétablir (attendu toujours masquée : true)' t, t_q(:A1, $q$UPDATE posts SET hidden_at=NULL, hidden_reason=NULL WHERE id='f0000000-0000-0000-0000-000000000002' RETURNING (hidden_at IS NOT NULL)::text$q$);
SELECT 'l''administrateur voit 3 signalements (attendu 3)' t, t_q(:ADM, 'SELECT count(*)::text FROM post_reports');
SELECT 'l''administrateur rétablit (attendu ok)' t, t_q(:ADM, $q$UPDATE posts SET hidden_at=NULL, hidden_reason=NULL WHERE id='f0000000-0000-0000-0000-000000000002' RETURNING 'ok'$q$);
SELECT 'l''administrateur classe les signalements (attendu 3)' t, t_q(:ADM, $q$WITH u AS (UPDATE post_reports SET status='dismissed', handled_at=now(), handled_by='30000000-0000-0000-0000-000000000001' RETURNING 1) SELECT count(*)::text FROM u$q$);
SELECT 'A2 classe un signalement (attendu 0)' t, t_q(:A2, $q$WITH u AS (UPDATE post_reports SET status='open' RETURNING 1) SELECT count(*)::text FROM u$q$);
SELECT 'A1 masque une publication de P2 (attendu 0)' t, t_q(:A1, $q$WITH u AS (UPDATE posts SET hidden_at=now() WHERE id='f0000000-0000-0000-0000-000000000005' RETURNING 1) SELECT count(*)::text FROM u$q$);
-- Engagement supprimé : la publication reste, sans lien
SELECT 'supprimer l''engagement annoncé (attendu ok)' t, t_q(:A1, $q$DELETE FROM artist_engagements WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 'ok'$q$);
SELECT 'la publication reste, sans engagement (attendu (vide))' t, t_q(:A1, $q$SELECT engagement_id::text FROM posts WHERE id='f0000000-0000-0000-0000-000000000003'$q$);
-- Limite quotidienne : A1 a 5 publications, on en ajoute 15 puis une 21e
DO $$ BEGIN PERFORM set_config('test.uid','10000000-0000-0000-0000-000000000001',true);
  FOR i IN 1..15 LOOP INSERT INTO posts (artist_profile_id,body) VALUES ('a0000000-0000-0000-0000-000000000001','Série '||i); END LOOP; END $$;
SELECT 'A1 : 20 publications aujourd''hui (attendu 20)' t, t_q(:A1, $q$SELECT count(*)::text FROM posts WHERE author_user_id='10000000-0000-0000-0000-000000000001'$q$);
SELECT 'A1 : 21e publication (attendu refusé : limite)' t, t_q(:A1, $q$INSERT INTO posts (artist_profile_id,body) VALUES ('a0000000-0000-0000-0000-000000000001','Encore') RETURNING 'ok'$q$);
-- Photos
SELECT 'A1 dépose une photo dans son dossier (attendu ok)' t, t_q(:A1, $q$INSERT INTO storage.objects (bucket_id,name) VALUES ('post-images','10000000-0000-0000-0000-000000000001/a.jpg') RETURNING 'ok'$q$);
SELECT 'A1 dépose dans le dossier de A2 (attendu refusé)' t, t_q(:A1, $q$INSERT INTO storage.objects (bucket_id,name) VALUES ('post-images','10000000-0000-0000-0000-000000000002/a.jpg') RETURNING 'ok'$q$);
RESET ROLE;
SELECT 'adresse « actualites » réservée (attendu true)' t, public.is_reserved_slug('actualites')::text;
SELECT 'droits anon : signalements, Bravo, journal des auditions (attendu false,false,false)' t,
  has_table_privilege('anon','public.post_reports','SELECT')::text || ',' || has_table_privilege('anon','public.post_applause','SELECT')::text || ',' || has_table_privilege('anon','public.artist_auditions','SELECT')::text;
SELECT 'bucket post-images public, 5 Mo (attendu true | 5242880)' t, public::text || ' | ' || file_size_limit::text FROM storage.buckets WHERE id='post-images';
