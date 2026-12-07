-- ============================================================
-- 007. PERMISOS DE TABLA
-- RLS decide QUÉ filas puede ver cada rol; estos GRANT permiten
-- que el rol authenticated llegue a la tabla. Sin ellos PostgREST
-- responde 42501 (permission denied) aunque el login sea correcto.
-- ============================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- El rol anónimo no necesita acceso directo a las tablas del negocio.
-- La publishable key solo sirve para autenticarse.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- Objetos que se creen en migraciones futuras heredan los mismos permisos.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Las funciones de negocio ya tienen GRANT explícito en 002 y 006.
grant execute on all functions in schema public to authenticated, service_role;
