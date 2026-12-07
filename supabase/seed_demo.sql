-- ============================================================
-- DATOS DE DEMOSTRACIÓN (OPCIONAL)
-- Todo lo creado aquí lleva es_demo = true y puede eliminarse
-- con supabase/limpiar_demo.sql sin tocar registros reales.
-- Requiere que ya exista un perfil administrador.
-- ============================================================

do $$
declare
  v_admin uuid;
  v_cat_bebidas uuid;
  v_cat_snacks  uuid;
  v_cat_platos  uuid;
  v_prov uuid;
  v_prod uuid;
begin
  select id into v_admin from public.perfiles where rol_id = 1 and activo limit 1;
  if v_admin is null then
    raise exception 'Primero crea un usuario y hazlo administrador (update perfiles set rol_id = 1 ...)';
  end if;

  insert into public.categorias (nombre, descripcion, es_demo)
  values ('Bebidas', 'Jugos, gaseosas y agua', true)
  on conflict (nombre) do nothing;
  select id into v_cat_bebidas from public.categorias where nombre = 'Bebidas';

  insert into public.categorias (nombre, descripcion, es_demo)
  values ('Snacks', 'Papas, galletas y dulces', true)
  on conflict (nombre) do nothing;
  select id into v_cat_snacks from public.categorias where nombre = 'Snacks';

  insert into public.categorias (nombre, descripcion, es_demo)
  values ('Platos', 'Comida preparada del bar', true)
  on conflict (nombre) do nothing;
  select id into v_cat_platos from public.categorias where nombre = 'Platos';

  insert into public.proveedores (identificacion, razon_social, nombre_comercial, telefono, correo, es_demo)
  values ('1799999999001', 'Distribuidora Escolar Demo S.A.', 'DistriEscolar', '0999999999', 'demo@example.com', true)
  on conflict do nothing;

  insert into public.productos (codigo, nombre, descripcion, categoria_id, precio_compra, precio_venta, stock, stock_minimo, es_demo)
  values
    ('DEMO-001', 'Agua sin gas 500 ml', 'Botella de agua', v_cat_bebidas, 0.35, 0.60, 40, 10, true),
    ('DEMO-002', 'Jugo de naranja', 'Jugo natural 300 ml', v_cat_bebidas, 0.60, 1.00, 25, 8, true),
    ('DEMO-003', 'Gaseosa 350 ml', 'Lata', v_cat_bebidas, 0.55, 0.90, 30, 10, true),
    ('DEMO-004', 'Papas fritas', 'Fundita 45 g', v_cat_snacks, 0.50, 0.85, 20, 6, true),
    ('DEMO-005', 'Galleta de chocolate', 'Unidad', v_cat_snacks, 0.30, 0.55, 35, 10, true),
    ('DEMO-006', 'Sandwich de pollo', 'Preparado del día', v_cat_platos, 1.10, 1.80, 12, 5, true),
    ('DEMO-007', 'Empanada de queso', 'Unidad', v_cat_platos, 0.55, 1.00, 8, 10, true)
  on conflict (codigo) do nothing;
end $$;

select count(*) as productos_demo from public.productos where es_demo;
