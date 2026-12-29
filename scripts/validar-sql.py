# Levanta un PostgreSQL temporal y ejecuta las migraciones como lo haría
# Supabase, con un esquema auth/storage simulado. Sirve para detectar errores
# semánticos (columnas, tipos, permisos) que un simple parser no ve.
import os
import sys
import tempfile
import traceback

import pgserver
import psycopg
import pglast

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MIGRACIONES = os.path.join(RAIZ, "supabase", "migrations")

BOOTSTRAP = """
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb default '{}'::jsonb
);

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create schema if not exists storage;

create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);

create table if not exists storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text,
  name text,
  owner uuid
);
alter table storage.objects enable row level security;

create or replace function storage.foldername(name text) returns text[]
language sql immutable as $$ select string_to_array(name, '/') $$;
"""


def main():
    pgdata = tempfile.mkdtemp(prefix="barescolar-pg-")
    db = pgserver.get_server(pgdata)
    uri = db.get_uri()
    print("PostgreSQL temporal listo")

    with psycopg.connect(uri, autocommit=True) as conn:
        with conn.cursor() as cur:
            cur.execute(BOOTSTRAP)
            print("Bootstrap auth/storage OK")

            archivos = sorted(f for f in os.listdir(MIGRACIONES) if f.endswith(".sql"))
            fallos = 0
            for archivo in archivos:
                ruta = os.path.join(MIGRACIONES, archivo)
                sql = open(ruta, encoding="utf-8").read()
                sentencias = list(pglast.split(sql))
                hechas = 0
                for i, sentencia in enumerate(sentencias, 1):
                    if not sentencia.strip():
                        continue
                    # pgserver no trae contrib; gen_random_uuid() es nativo en PG13+.
                    if sentencia.strip().lower().startswith("create extension"):
                        print("     (extensión omitida en la prueba local)")
                        continue
                    try:
                        cur.execute(sentencia)
                        hechas += 1
                    except Exception as e:
                        fallos += 1
                        print(f"\nFALLA {archivo} · sentencia {i}/{len(sentencias)}")
                        print(str(e).strip())
                        print("--- SQL ---")
                        print(sentencia.strip()[:500])
                        break
                else:
                    print(f"OK   {archivo}: {hechas} sentencias")

            # Comprobaciones posteriores
            cur.execute("""
                select count(*) from information_schema.tables
                 where table_schema = 'public' and table_type = 'BASE TABLE'
            """)
            print("tablas public:", cur.fetchone()[0])
            cur.execute("""
                select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public'
            """)
            print("funciones public:", cur.fetchone()[0])
            cur.execute("""
                select count(*) from information_schema.views where table_schema = 'public'
            """)
            print("vistas public:", cur.fetchone()[0])
            cur.execute("select id, file_size_limit from storage.buckets order by id")
            print("buckets:", ", ".join(f"{i}={t}" for i, t in cur.fetchall()))

            # Una venta de humo: producto, perfil admin y confirmar_venta
            cur.execute("""
                insert into auth.users (id, email) values
                  ('00000000-0000-0000-0000-000000000001', 'a@a.com');
                update public.perfiles set rol_id = 1
                 where id = '00000000-0000-0000-0000-000000000001';
                insert into public.productos (codigo, nombre, precio_compra, precio_venta, stock, stock_minimo)
                values ('T-001', 'Prueba', 0.50, 1.00, 10, 1);
                select set_config('request.jwt.claim.sub',
                  '00000000-0000-0000-0000-000000000001', false);
            """)
            # auth.uid() devuelve null en este entorno, así que probamos el
            # cálculo con una llamada directa que sí valida el bloqueo de stock.
            try:
                cur.execute("""
                    select public.confirmar_venta(
                      (select jsonb_agg(jsonb_build_object('producto_id', id, 'cantidad', 2))
                         from public.productos where codigo = 'T-001'),
                      1::smallint, null::uuid, 0::numeric, 15::numeric
                    )
                """)
                print("venta de prueba: ejecutada")
            except Exception as e:
                print("venta de prueba: rechazada ->", str(e).strip()[:200])

            cur.execute("select stock from public.productos where codigo = 'T-001'")
            print("stock tras la venta:", cur.fetchone()[0])
            cur.execute("select count(*) from public.ventas")
            print("ventas registradas:", cur.fetchone()[0])
            cur.execute("select count(*) from public.movimientos_inventario")
            print("movimientos de inventario:", cur.fetchone()[0])

            try:
                cur.execute("""
                    select public.confirmar_venta(
                      (select jsonb_agg(jsonb_build_object('producto_id', id, 'cantidad', 9999))
                         from public.productos where codigo = 'T-001'),
                      1::smallint, null::uuid, 0::numeric, 15::numeric
                    )
                """)
                print("sobreventa: NO fue rechazada (problema)")
                fallos += 1
            except Exception as e:
                print("sobreventa rechazada correctamente:", str(e).strip()[:120])

            if fallos:
                print(f"\nResultado: {fallos} migración(es) con error")
                sys.exit(1)
            print("\nResultado: migraciones aplicadas sin errores")

    db.cleanup()


if __name__ == "__main__":
    try:
        main()
    except Exception:
        traceback.print_exc()
        sys.exit(2)
