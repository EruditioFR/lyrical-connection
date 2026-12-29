\set ON_ERROR_STOP 0
-- A1 et A2 chanteurs, ADM administrateur ; une candidature par chanteur
INSERT INTO artist_profiles (id,user_id,stage_name) VALUES
 ('a0000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','A1'),
 ('a0000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002','A2');
INSERT INTO user_roles VALUES ('30000000-0000-0000-0000-000000000001','admin');
INSERT INTO applications (id,artist_profile_id) VALUES
 ('d0000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001'),
 ('d0000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000002');
CREATE FUNCTION t_q(u text, q text) RETURNS text LANGUAGE plpgsql AS $$
DECLARE r text; BEGIN PERFORM set_config('test.uid', coalesce(u,''), true);
  EXECUTE q INTO r; RETURN coalesce(r,'(vide)');
EXCEPTION WHEN others THEN RETURN 'REFUSÉ: '||SQLERRM; END $$;
GRANT EXECUTE ON FUNCTION t_q(text,text) TO anon, authenticated;
\set A1 '''10000000-0000-0000-0000-000000000001'''
\set A2 '''10000000-0000-0000-0000-000000000002'''
SET ROLE authenticated;
SELECT 'A1 ajoute un engagement public à venir (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,role_name,start_date,end_date) VALUES ('e1000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001','La Traviata','Violetta',current_date+30,current_date+40) RETURNING 'ok'$q$);
SELECT 'A1 ajoute une option à venir (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,status,start_date,end_date) VALUES ('e1000000-0000-0000-0000-000000000002','a0000000-0000-0000-0000-000000000001','Carmen','option',current_date+60,current_date+62) RETURNING 'ok'$q$);
SELECT 'A1 ajoute un engagement passé (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,kind,start_date,end_date) VALUES ('e1000000-0000-0000-0000-000000000003','a0000000-0000-0000-0000-000000000001','Récital Schubert','recital',current_date-400,current_date-400) RETURNING 'ok'$q$);
SELECT 'A1 ajoute un engagement sans blocage d''agenda (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_engagements (id,artist_profile_id,title,blocks_calendar,start_date,end_date) VALUES ('e1000000-0000-0000-0000-000000000004','a0000000-0000-0000-0000-000000000001','Messe','false',current_date+90,current_date+90) RETURNING 'ok'$q$);
SELECT 'A2 ajoute un engagement au nom de A1 (attendu refusé)' t, t_q(:A2, $q$INSERT INTO artist_engagements (artist_profile_id,title,start_date,end_date) VALUES ('a0000000-0000-0000-0000-000000000001','Faux',current_date,current_date) RETURNING 'ok'$q$);
SELECT 'A2 modifie un engagement de A1 (attendu 0)' t, t_q(:A2, $q$WITH u AS (UPDATE artist_engagements SET title='Piraté' RETURNING 1) SELECT count(*)::text FROM u$q$);
SELECT 'lien javascript: (attendu refusé)' t, t_q(:A1, $q$UPDATE artist_engagements SET link_url='javascript:alert(1)' WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 'ok'$q$);
RESET ROLE; SET ROLE anon;
SELECT 'anon voit les engagements publics confirmés (attendu La Traviata,Messe,Récital Schubert)' t, t_q(NULL, 'SELECT string_agg(title, '','' ORDER BY title) FROM artist_engagements');
RESET ROLE; SET ROLE authenticated;
SELECT 'A1 voit aussi son option (attendu 4)' t, t_q(:A1, 'SELECT count(*)::text FROM artist_engagements');
SELECT 'agenda : périodes créées, option sans intitulé (attendu (sans intitulé),La Traviata)' t, t_q(:A1, $q$SELECT string_agg(coalesce(title,'(sans intitulé)'), ',' ORDER BY title NULLS FIRST) FROM artist_unavailabilities WHERE kind='engagement'$q$);
SELECT 'A2 lit l''agenda de A1 : le titre de l''option reste caché (attendu 2 | 0 Carmen)' t, t_q(:A2, $q$SELECT count(*)::text || ' | ' || count(*) FILTER (WHERE title ILIKE '%carmen%')::text || ' Carmen' FROM artist_unavailabilities$q$);
SELECT 'rendre La Traviata privée retire son intitulé (attendu x -> (vide))' t, t_q(:A1, $q$WITH u AS (UPDATE artist_engagements SET is_public=false WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 1) SELECT 'x'$q$) || ' -> ' || t_q(:A1, $q$SELECT title FROM artist_unavailabilities WHERE start_date=current_date+30$q$);
SELECT 'la rendre publique le rétablit (attendu La Traviata)' t, t_q(:A1, $q$WITH u AS (UPDATE artist_engagements SET is_public=true WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 1) SELECT 'x'$q$) || ' -> ' || t_q(:A1, $q$SELECT title FROM artist_unavailabilities WHERE start_date=current_date+30$q$);
SELECT 'agenda : dates de La Traviata (attendu true)' t, t_q(:A1, $q$SELECT (start_date=current_date+30 AND end_date=current_date+40)::text FROM artist_unavailabilities WHERE title='La Traviata'$q$);
SELECT 'déplacer les dates (attendu ok)' t, t_q(:A1, $q$UPDATE artist_engagements SET start_date=current_date+31, end_date=current_date+45 WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 'ok'$q$);
SELECT 'agenda suit le déplacement (attendu true)' t, t_q(:A1, $q$SELECT (start_date=current_date+31 AND end_date=current_date+45)::text FROM artist_unavailabilities WHERE title='La Traviata'$q$);
SELECT 'annuler Carmen (attendu ok)' t, t_q(:A1, $q$UPDATE artist_engagements SET status='cancelled' WHERE id='e1000000-0000-0000-0000-000000000002' RETURNING 'ok'$q$);
SELECT 'agenda : option annulée, période libérée (attendu La Traviata)' t, t_q(:A1, $q$SELECT string_agg(coalesce(title,'(sans intitulé)'), ',') FROM artist_unavailabilities$q$);
SELECT 'supprimer la période depuis l''agenda (attendu ok)' t, t_q(:A1, $q$DELETE FROM artist_unavailabilities WHERE title='La Traviata' RETURNING 'ok'$q$);
SELECT 'période non recréée, blocage désactivé (attendu 0 | f)' t, t_q(:A1, $q$SELECT (SELECT count(*) FROM artist_unavailabilities)::text || ' | ' || blocks_calendar::text FROM artist_engagements WHERE id='e1000000-0000-0000-0000-000000000001'$q$);
SELECT 'réactiver le blocage (attendu 1)' t, t_q(:A1, $q$WITH u AS (UPDATE artist_engagements SET blocks_calendar=true WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 1) SELECT (SELECT count(*) FROM u)::text$q$) || ' / périodes : ' || t_q(:A1, 'SELECT count(*)::text FROM artist_unavailabilities');
SELECT 'supprimer l''engagement libère l''agenda (attendu 0)' t, t_q(:A1, $q$WITH d AS (DELETE FROM artist_engagements WHERE id='e1000000-0000-0000-0000-000000000001' RETURNING 1) SELECT count(*)::text FROM d$q$) || ' supprimé, périodes : ' || t_q(:A1, 'SELECT count(*)::text FROM artist_unavailabilities');
-- Journal des auditions
SELECT 'A1 note une audition (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_auditions (artist_profile_id,organisation,audition_date,outcome) VALUES ('a0000000-0000-0000-0000-000000000001','Opéra de Lyon',current_date-10,'callback') RETURNING 'ok'$q$);
SELECT 'A1 relie sa candidature (attendu ok)' t, t_q(:A1, $q$INSERT INTO artist_auditions (artist_profile_id,organisation,audition_date,application_id) VALUES ('a0000000-0000-0000-0000-000000000001','Casting Carmen',current_date,'d0000000-0000-0000-0000-000000000001') RETURNING 'ok'$q$);
SELECT 'A1 relie la candidature de A2 (attendu refusé)' t, t_q(:A1, $q$INSERT INTO artist_auditions (artist_profile_id,organisation,audition_date,application_id) VALUES ('a0000000-0000-0000-0000-000000000001','Vol',current_date,'d0000000-0000-0000-0000-000000000002') RETURNING 'ok'$q$);
SELECT 'A2 lit le journal de A1 (attendu 0)' t, t_q(:A2, 'SELECT count(*)::text FROM artist_auditions');
SELECT 'administrateur lit le journal (attendu 0)' t, t_q('30000000-0000-0000-0000-000000000001', 'SELECT count(*)::text FROM artist_auditions');
SELECT 'A1 lit son journal (attendu 2)' t, t_q(:A1, 'SELECT count(*)::text FROM artist_auditions');
RESET ROLE; SET ROLE anon;
SELECT 'anon lit le journal (attendu 0)' t, t_q(NULL, 'SELECT count(*)::text FROM artist_auditions');
RESET ROLE;
SELECT 'nom réservé carriere (attendu t)' t, is_reserved_slug('carriere')::text;
