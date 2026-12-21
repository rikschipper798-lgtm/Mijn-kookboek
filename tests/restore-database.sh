#!/usr/bin/env bash
# Alleen synthetische gegevens in een tijdelijke cluster op de loopbackinterface.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
tmp=$(mktemp -d /tmp/kookboek-restore.XXXXXXXX)
cleanup(){
  if [[ -f "$tmp/data/postmaster.pid" ]]; then
    pg_ctl -D "$tmp/data" -m fast -w stop >/dev/null
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
unset PGSERVICE PGSERVICEFILE PGHOSTADDR PGOPTIONS PGPASSWORD
export PGHOST=127.0.0.1 PGUSER=restore_test PGDATABASE=postgres
PGPORT=$(node -e "const s=require('node:net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")
export PGPORT
PGPASSWORD=$(openssl rand -hex 32)
export PGPASSWORD
printf '%s\n' "$PGPASSWORD" >"$tmp/password"
initdb -D "$tmp/data" -U "$PGUSER" --auth=scram-sha-256 --pwfile="$tmp/password" --locale=C --encoding=UTF8 >/dev/null
pg_ctl -D "$tmp/data" -l "$tmp/server.log" -o "-c listen_addresses=127.0.0.1 -c unix_socket_directories='' -p $PGPORT" -w start >/dev/null || { cat "$tmp/server.log"; exit 1; }
psql_test(){ psql -X -q -v ON_ERROR_STOP=1 "$@"; }
createdb bron
createdb herstel
# Alleen in de zojuist aangemaakte lege testdatabase. pg_dump maakt public opnieuw.
psql_test -d herstel -c "DROP SCHEMA public"
export PGDATABASE=bron
psql_test <<'SQL'
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE SCHEMA storage;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
$$ SELECT current_setting('request.jwt.claim.sub',true)::uuid $$;
CREATE TABLE storage.objects(id int PRIMARY KEY, owner_id uuid REFERENCES auth.users(id));
\i supabase/schema.sql
\i supabase/schema-evolution.sql
\i supabase/cookbook-personal-data.sql
\i supabase/history.sql
INSERT INTO auth.users VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
INSERT INTO storage.objects SELECT 1,id FROM auth.users ORDER BY id LIMIT 1;
INSERT INTO public.cookbook_personal_data(user_id,data,revision)
 SELECT id,jsonb_build_object('favorites',jsonb_build_array(id)),7 FROM auth.users;
INSERT INTO public.nutrition_diaries(user_id,diary)
 SELECT id,jsonb_build_object('goals','{}'::jsonb,'days','{}'::jsonb,'test',id) FROM auth.users;
UPDATE public.nutrition_diaries SET revision=2,diary=diary||'{"testUpdate":true}'::jsonb;
SQL
snapshot(){
  psql_test -At <<'SQL'
SELECT row_to_json(t) FROM auth.users t ORDER BY id;
SELECT row_to_json(t) FROM storage.objects t ORDER BY id;
SELECT row_to_json(t) FROM public.cookbook_personal_data t ORDER BY user_id;
SELECT row_to_json(t) FROM public.nutrition_diaries t ORDER BY user_id;
SELECT row_to_json(t) FROM public.nutrition_diary_history t ORDER BY user_id,revision;
SQL
}
snapshot >"$tmp/before"
test "$(wc -l <"$tmp/before")" -eq 9
export BACKUP_ENCRYPTION_KEY_BASE64="$(openssl rand -base64 32)"
options="--format=custom --no-owner --no-privileges --schema=public --schema=auth --schema=storage --schema=app_private"
grep -Fq -- "$options" .github/workflows/backup-database.yml
pg_dump $options |
  node scripts/backup-database.cjs encrypt - "$tmp/test.mkbak"
node scripts/backup-database.cjs verify "$tmp/test.mkbak"
node scripts/backup-database.cjs decrypt "$tmp/test.mkbak" "$tmp/test.dump"
pg_restore --list "$tmp/test.dump" >/dev/null
export PGDATABASE=herstel
pg_restore --exit-on-error --single-transaction --no-owner --no-privileges -d herstel "$tmp/test.dump"
pg_ctl -D "$tmp/data" -l "$tmp/server.log" -m fast -w restart >/dev/null
snapshot >"$tmp/after"
diff -u "$tmp/before" "$tmp/after"
# De dump laat rechten weg. Controleer de trigger vóór het opnieuw toekennen van rechten.
psql_test <<'SQL'
DO $$
BEGIN
 IF (SELECT count(*) FROM pg_constraint WHERE contype='f' AND confrelid='auth.users'::regclass) <> 4
 THEN RAISE EXCEPTION 'Verwijzingen naar gebruikers ontbreken'; END IF;
 UPDATE public.nutrition_diaries SET revision=3,diary=diary||'{"restored":true}'::jsonb;
 IF (SELECT count(*) FROM public.nutrition_diary_history WHERE revision=2) <> 2
 THEN RAISE EXCEPTION 'Versiegeschiedenis werkt niet na herstel'; END IF;
END $$;
\i supabase/schema.sql
\i supabase/cookbook-personal-data.sql
\i supabase/history.sql
GRANT USAGE ON SCHEMA auth, public TO authenticated;
SET ROLE authenticated;
SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
DO $$
BEGIN
 IF (SELECT count(*) FROM public.nutrition_diaries) <> 1
 OR (SELECT count(*) FROM public.cookbook_personal_data) <> 1
 OR (SELECT count(*) FROM public.nutrition_diary_history) <> 2
 OR EXISTS (SELECT FROM public.nutrition_diaries WHERE user_id<>auth.uid())
 OR EXISTS (SELECT FROM public.cookbook_personal_data WHERE user_id<>auth.uid())
 OR EXISTS (SELECT FROM public.nutrition_diary_history WHERE user_id<>auth.uid())
 THEN RAISE EXCEPTION 'Onjuiste accountweergave'; END IF;
END $$;
SQL
echo 'Herstel geslaagd. Negen rijen gelijk, vier gebruikersrelaties, versiegeschiedenis en accountweergave gecontroleerd.'
