-- ============================================================
-- DIAGNÓSTICO DE LA BASE DE DATOS
-- Pega esto en el SQL Editor de Supabase y pulsa Run.
-- No modifica nada: solo informa.
-- ============================================================

-- 1. Versión y usuario que ejecuta
select version() as version_postgres;
select current_user as usuario_actual, current_database() as base;

-- 2. ¿Existen las tablas del sistema?
select table_name
  from information_schema.tables
 where table_schema = 'public'
 order by table_name;

-- 3. ¿Tienen RLS activo?
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;

-- 4. ¿Existen las funciones de negocio?
select p.proname as funcion
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in (
     'confirmar_venta','anular_venta','confirmar_compra','anular_compra',
     'abrir_caja','cerrar_caja','registrar_movimiento_caja','registrar_gasto',
     'ajustar_inventario','resumen_dashboard','es_admin','puede_compras'
   )
 order by p.proname;

-- 5. ¿Existen las vistas?
select table_name as vista
  from information_schema.views
 where table_schema = 'public'
 order by table_name;

-- 6. Permisos del rol que ejecuta el script (para saber por qué falló)
select
  has_schema_privilege(current_user, 'public', 'CREATE')   as puede_crear_en_public,
  has_schema_privilege(current_user, 'auth', 'CREATE')     as puede_crear_en_auth,
  has_table_privilege(current_user, 'auth.users', 'TRIGGER') as trigger_auth_users,
  has_table_privilege(current_user, 'auth.users', 'SELECT')  as select_auth_users;

-- 7. Buckets de Storage
select id, name, public from storage.buckets order by id;

-- 8. Datos iniciales
select * from public.roles order by id;
select * from public.metodos_pago order by id;
select clave, valor from public.configuracion_sistema order by clave;
