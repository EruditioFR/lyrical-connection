\set ON_ERROR_STOP 0
-- utilisateurs : A1, A2 chanteurs gratuits ; A3 chanteur abonné ; P1 pro gratuit ; P2 pro abonné
INSERT INTO artist_profiles (id,user_id,stage_name) VALUES
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','A1'),
 ('a0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','A2'),
 ('a0000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-000000000003','A3');
INSERT INTO professional_profiles (user_id,company_name) VALUES ('20000000-0000-0000-0000-000000000001','P1'),('20000000-0000-0000-0000-000000000002','P2');
INSERT INTO subscriptions (user_id,status) VALUES ('10000000-0000-0000-0000-000000000003','active'),('20000000-0000-0000-0000-000000000002','active');
CREATE FUNCTION t_send(s uuid, r uuid) RETURNS text LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('test.uid', s::text, true);
  INSERT INTO mail_messages(sender_id,recipient_id,subject,content) VALUES (s,r,'x','y'); RETURN 'ok';
EXCEPTION WHEN others THEN RETURN 'REFUSÉ: '||SQLERRM; END $$;
CREATE FUNCTION t_slug(u uuid, a uuid, sl text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN PERFORM set_config('test.uid', u::text, true);
  UPDATE artist_profiles SET public_slug = sl WHERE id = a; RETURN 'ok';
EXCEPTION WHEN others THEN RETURN 'REFUSÉ: '||SQLERRM; END $$;
GRANT EXECUTE ON FUNCTION t_send(uuid,uuid), t_slug(uuid,uuid,text) TO authenticated;
SET ROLE authenticated;
SELECT 'chanteur gratuit -> chanteur gratuit (attendu ok)' t, t_send('10000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000002');
SELECT 'chanteur gratuit -> pro (attendu refusé)' t, t_send('10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001');
SELECT 'pro gratuit -> chanteur (attendu refusé)' t, t_send('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001');
SELECT 'chanteur abonné -> pro gratuit (attendu ok)' t, t_send('10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001');
SELECT 'pro gratuit répond au chanteur abonné (attendu ok)' t, t_send('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000003');
SELECT 'pro abonné -> chanteur gratuit (attendu ok)' t, t_send('20000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002');
SELECT 'chanteur gratuit répond au pro abonné (attendu ok)' t, t_send('10000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002');
SELECT 'pro gratuit -> pro abonné (attendu refusé)' t, t_send('20000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000002');
-- adresse personnelle
SELECT 'gratuit choisit une adresse (attendu refusé)' t, t_slug('10000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','anne-dupont');
SELECT 'abonné choisit marie-lombard (attendu ok)' t, t_slug('10000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000003','marie-lombard');
SELECT 'nom réservé castings (attendu refusé)' t, t_slug('10000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000003','castings');
SELECT 'majuscules / accents (attendu refusé)' t, t_slug('10000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000003','Marie-Lombard');
SELECT 'double tiret (attendu refusé)' t, t_slug('10000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000003','marie--l');
SELECT 'modifier le profil d''un autre (attendu 0 ligne, ok sans effet)' t, t_slug('10000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000003','vol');
SELECT 'adresse inchangée après tentative' t, public_slug FROM artist_profiles WHERE id='a0000000-0000-0000-0000-000000000003';
SELECT set_config('test.uid','10000000-0000-0000-0000-000000000001',false) IS NOT NULL;
SELECT 'disponible: marie-lombard (attendu f)' t, is_public_slug_available('marie-lombard');
SELECT 'disponible: jean-martin (attendu t)' t, is_public_slug_available('jean-martin');
SELECT 'disponible: admin (attendu f)' t, is_public_slug_available('admin');
RESET ROLE; SET ROLE anon;
SELECT 'page publique marie-lombard (attendu id A3)' t, resolve_public_artist_page('marie-lombard');
SELECT 'anon appelle has_active_access (attendu refusé)' t; SELECT has_active_access('10000000-0000-0000-0000-000000000003');
RESET ROLE;
UPDATE subscriptions SET status='canceled' WHERE user_id='10000000-0000-0000-0000-000000000003';
SET ROLE anon;
SELECT 'page après fin d''abonnement (attendu vide)' t, resolve_public_artist_page('marie-lombard');
RESET ROLE;
-- suivre
SET ROLE authenticated; SELECT set_config('test.uid','10000000-0000-0000-0000-000000000001',false) IS NOT NULL;
INSERT INTO artist_follows VALUES ('a0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002');
SELECT 'suivre depuis son profil (attendu 1)' t, count(*) FROM artist_follows;
INSERT INTO artist_follows VALUES ('a0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001');
SELECT 'suivre au nom d''un autre (attendu erreur ci-dessus, toujours 1)' t, count(*) FROM artist_follows;
RESET ROLE; SET ROLE authenticated; SELECT set_config('test.uid','10000000-0000-0000-0000-000000000001',false) IS NOT NULL;
SELECT 'can_i_message chanteur gratuit -> pro (attendu f)' t, can_i_message('20000000-0000-0000-0000-000000000001');
SELECT 'can_i_message chanteur gratuit -> chanteur (attendu t)' t, can_i_message('10000000-0000-0000-0000-000000000002');
SELECT 'membre interroge can_send_mail pour un autre (attendu refusé)' t; SELECT can_send_mail('10000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001');
RESET ROLE; SET ROLE anon;
SELECT 'anon can_i_message (attendu refusé)' t; SELECT can_i_message('10000000-0000-0000-0000-000000000002');
SELECT 'anon is_public_slug_available (attendu refusé)' t; SELECT is_public_slug_available('abc');
RESET ROLE;
