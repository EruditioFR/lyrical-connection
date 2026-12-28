\set ON_ERROR_STOP 0
-- A1 chanteur (candidat au casting de P2), A2 chanteur, P1 pro gratuit, P2 pro abonné, ADM administrateur
INSERT INTO artist_profiles (id,user_id,stage_name,contact_email,phone,birth_date) VALUES
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','A1','a1@exemple.test','0600000001','1995-01-01'),
 ('a0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','A2','a2@exemple.test','0600000002','1990-01-01');
INSERT INTO professional_profiles (id,user_id,company_name,contact_email,phone) VALUES
 ('b0000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','P1','p1@exemple.test','0100000001'),
 ('b0000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','P2','p2@exemple.test','0100000002');
INSERT INTO subscriptions (user_id,status) VALUES ('20000000-0000-0000-0000-000000000002','active');
INSERT INTO user_roles VALUES ('30000000-0000-0000-0000-000000000001','admin');
INSERT INTO castings (id,professional_profile_id,title) VALUES ('c0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002','Carmen');
INSERT INTO applications (casting_id,artist_profile_id) VALUES ('c0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001');
-- A2 s'inscrit à un événement organisé par P1 (lien organisateur : professional_events)
INSERT INTO professional_events (id,professional_profile_id,title) VALUES ('e0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000001','Masterclass');
INSERT INTO event_applications (event_id,artist_profile_id) VALUES ('e0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000002');
CREATE FUNCTION t_q(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN PERFORM set_config('test.uid', coalesce(u,''), true);
  EXECUTE q INTO r; RETURN coalesce(r,'(vide)');
EXCEPTION WHEN others THEN RETURN 'REFUSÉ: '||SQLERRM; END $$;
GRANT EXECUTE ON FUNCTION t_q(text,text) TO anon, authenticated;
SET ROLE anon;
SELECT 'anon lit le nom (attendu A1,A2)' t, t_q(NULL, 'SELECT string_agg(stage_name, '','' ORDER BY stage_name) FROM artist_profiles');
SELECT 'anon lit l''e-mail d''un chanteur (attendu refusé)' t, t_q(NULL, 'SELECT string_agg(contact_email, '','') FROM artist_profiles');
SELECT 'anon lit la date de naissance (attendu refusé)' t, t_q(NULL, 'SELECT max(birth_date)::text FROM artist_profiles');
SELECT 'anon lit le téléphone d''un pro (attendu refusé)' t, t_q(NULL, 'SELECT string_agg(phone, '','') FROM professional_profiles');
SELECT 'anon select * (attendu refusé)' t, t_q(NULL, 'SELECT count(*)::text FROM (SELECT * FROM artist_profiles) x');
SELECT 'anon appelle get_artist_contacts (attendu refusé)' t; SELECT * FROM get_artist_contacts(ARRAY['a0000000-0000-0000-0000-000000000001']::uuid[]);
RESET ROLE; SET ROLE authenticated;
SELECT 'membre lit la date de naissance (attendu 1995-01-01)' t, t_q('10000000-0000-0000-0000-000000000002', 'SELECT max(birth_date)::text FROM artist_profiles');
SELECT 'membre lit l''e-mail directement (attendu refusé)' t, t_q('10000000-0000-0000-0000-000000000002', 'SELECT string_agg(contact_email, '','') FROM artist_profiles');
SELECT 'chanteur A2 : coordonnées de A1 (attendu vide)' t, t_q('10000000-0000-0000-0000-000000000002', 'SELECT string_agg(contact_email, '','') FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'']::uuid[])');
SELECT 'chanteur A1 : ses propres coordonnées (attendu a1)' t, t_q('10000000-0000-0000-0000-000000000001', 'SELECT string_agg(contact_email, '','') FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'']::uuid[])');
SELECT 'pro P2 (candidature reçue de A1) : A1 et A2 (attendu a1 seul)' t, t_q('20000000-0000-0000-0000-000000000002', 'SELECT string_agg(contact_email, '','') FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'']::uuid[])');
SELECT 'pro P1 organisateur : inscrit A2, pas A1 (attendu a2 seul)' t, t_q('20000000-0000-0000-0000-000000000001', 'SELECT string_agg(contact_email, '','') FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'']::uuid[])');
SELECT 'pro P1 sans candidature : A1 (attendu vide)' t, t_q('20000000-0000-0000-0000-000000000001', 'SELECT string_agg(contact_email, '','') FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'']::uuid[])');
SELECT 'admin : A1 et A2 (attendu les deux)' t, t_q('30000000-0000-0000-0000-000000000001', 'SELECT string_agg(contact_email, '','' ORDER BY contact_email) FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'',''a0000000-0000-0000-0000-000000000002'']::uuid[])');
SELECT 'chanteur gratuit : contact du pro P2 (attendu vide)' t, t_q('10000000-0000-0000-0000-000000000002', 'SELECT string_agg(contact_email, '','') FROM get_professional_contacts(ARRAY[''b0000000-0000-0000-0000-000000000002'']::uuid[])');
SELECT 'pro abonné P2 : contact de P1 (attendu p1)' t, t_q('20000000-0000-0000-0000-000000000002', 'SELECT string_agg(contact_email, '','') FROM get_professional_contacts(ARRAY[''b0000000-0000-0000-0000-000000000001'']::uuid[])');
SELECT 'pro gratuit P1 : ses propres coordonnées (attendu p1)' t, t_q('20000000-0000-0000-0000-000000000001', 'SELECT string_agg(contact_email, '','') FROM get_professional_contacts(ARRAY[''b0000000-0000-0000-0000-000000000001'']::uuid[])');
SELECT 'A1 modifie son e-mail et relit les colonnes autorisées (attendu A1)' t, t_q('10000000-0000-0000-0000-000000000001', 'UPDATE artist_profiles SET contact_email = ''nouveau@exemple.test'' WHERE id = ''a0000000-0000-0000-0000-000000000001'' RETURNING stage_name');
SELECT 'e-mail bien modifié (attendu nouveau@)' t, t_q('10000000-0000-0000-0000-000000000001', 'SELECT contact_email FROM get_artist_contacts(ARRAY[''a0000000-0000-0000-0000-000000000001'']::uuid[])');
RESET ROLE;
