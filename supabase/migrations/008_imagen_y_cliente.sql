-- ============================================================
-- 008. IMAGEN DE PRODUCTO Y NOMBRE DEL CLIENTE EN LA VENTA
-- - productos.imagen_url: URL p?blica de la foto (bucket "productos").
-- - ventas.cliente_nombre: nombre libre opcional al vender, sin
--   necesidad de registrar al cliente.
-- - confirmar_venta recibe p_cliente_nombre (opcional). Se elimina la
--   firma anterior y se vuelve a crear; las llamadas con los 5 par?metros
--   antiguos siguen funcionando porque el nuevo es opcional.
-- Migraci?n no destructiva: no borra ni modifica datos existentes.
-- ============================================================

alter table public.productos add column if not exists imagen_url text;
alter table public.productos drop constraint if exists productos_imagen_url_len;
alter table public.productos add constraint productos_imagen_url_len
  check (imagen_url is null or length(imagen_url) <= 500);

alter table public.ventas add column if not exists cliente_nombre text;
alter table public.ventas drop constraint if exists ventas_cliente_nombre_len;
alter table public.ventas add constraint ventas_cliente_nombre_len
  check (cliente_nombre is null or length(cliente_nombre) <= 120);

-- ---------- bucket de im?genes de productos ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152,
        array['image/png','image/jpeg','image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists productos_img_lectura on storage.objects;
create policy productos_img_lectura on storage.objects for select to public
using (bucket_id = 'productos');

drop policy if exists productos_img_admin on storage.objects;
create policy productos_img_admin on storage.objects for all to authenticated
using (bucket_id = 'productos' and public.es_admin())
with check (bucket_id = 'productos' and public.es_admin());

-- ---------- vista de ventas: usa el nombre libre si no hay cliente registrado ----------
create or replace view public.v_ventas_detalle
with (security_invoker = true) as
select v.id, v.numero, v.fecha, v.subtotal, v.descuento, v.impuesto, v.total,
       v.estado, v.usuario_id, v.caja_id,
       coalesce(nullif(trim(coalesce(cl.nombres,'') || ' ' || coalesce(cl.apellidos,'')), ''), cl.razon_social, v.cliente_nombre, 'Consumidor final') as cliente,
       mp.nombre as medio_pago,
       pf.nombre_completo as usuario
from public.ventas v
left join public.clientes cl on cl.id = v.cliente_id
join public.metodos_pago mp on mp.id = v.medio_pago_id
left join public.perfiles pf on pf.id = v.usuario_id;

-- ---------- confirmar_venta con nombre de cliente ----------
drop function if exists public.confirmar_venta(jsonb, smallint, uuid, numeric, numeric);

create or replace function public.confirmar_venta(
  p_items jsonb,
  p_metodo smallint default 1,
  p_cliente uuid default null,
  p_descuento numeric default 0,
  p_impuesto_pct numeric default null,
  p_cliente_nombre text default null
) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid       uuid := auth.uid();
  v_perfil    public.perfiles;
  v_item      record;
  v_prod      public.productos;
  v_subtotal  numeric(12,2) := 0;
  v_descuento numeric(12,2);
  v_pct       numeric;
  v_impuesto  numeric(12,2);
  v_total     numeric(12,2);
  v_venta     uuid;
  v_numero    text;
  v_caja      uuid;
  v_efectivo  boolean;
  v_stock_nuevo numeric(12,3);
  v_nombre_cliente text;
begin
  if v_uid is null then raise exception 'Sesión no válida'; end if;

  select * into v_perfil from public.perfiles where id = v_uid and activo;
  if not found then raise exception 'Usuario inactivo o sin perfil'; end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos';
  end if;

  select coalesce(p_impuesto_pct, (select valor::numeric from public.configuracion_sistema where clave = 'iva_porcentaje'), 0)
    into v_pct;
  if v_pct is null or v_pct < 0 or v_pct > 50 then raise exception 'Porcentaje de impuesto inválido'; end if;

  if not exists (select 1 from public.metodos_pago where id = p_metodo and activo) then
    raise exception 'Método de pago inválido';
  end if;

  select es_efectivo into v_efectivo from public.metodos_pago where id = p_metodo;

  -- Bloqueo de filas: evita sobreventa con ventas simultáneas.
  for v_item in
    select * from jsonb_to_recordset(p_items) as x(producto_id uuid, cantidad numeric)
  loop
    if v_item.cantidad is null or v_item.cantidad <= 0 then raise exception 'Cantidad inválida'; end if;

    select * into v_prod from public.productos where id = v_item.producto_id for update;
    if not found then raise exception 'Producto no encontrado'; end if;
    if not v_prod.activo then raise exception 'El producto % está inactivo', v_prod.nombre; end if;
    if v_prod.stock < v_item.cantidad then
      raise exception 'Stock insuficiente de % (disponible: %, solicitado: %)',
        v_prod.nombre, v_prod.stock, v_item.cantidad;
    end if;

    v_subtotal := v_subtotal + round(v_item.cantidad * v_prod.precio_venta, 2);
  end loop;

  v_descuento := coalesce(p_descuento, 0);
  if v_descuento < 0 then raise exception 'Descuento inválido'; end if;
  if v_descuento > v_subtotal then raise exception 'El descuento supera el subtotal'; end if;

  v_impuesto := round((v_subtotal - v_descuento) * v_pct / 100.0, 2);
  v_total := v_subtotal - v_descuento + v_impuesto;
  v_numero := 'V-' || lpad(nextval('public.seq_ventas')::text, 6, '0');

  select id into v_caja from public.caja where usuario_id = v_uid and estado = 'abierta' limit 1;
  if v_efectivo is not true then
    v_caja := null;
  end if;

  v_nombre_cliente := nullif(left(btrim(coalesce(p_cliente_nombre, '')), 120), '');

  insert into public.ventas
    (numero, cliente_id, cliente_nombre, fecha, subtotal, descuento, impuesto, total, medio_pago_id, usuario_id, caja_id)
  values
    (v_numero, p_cliente, v_nombre_cliente, now(), v_subtotal, v_descuento, v_impuesto, v_total, p_metodo, v_uid, v_caja)
  returning id into v_venta;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(producto_id uuid, cantidad numeric)
  loop
    select * into v_prod from public.productos where id = v_item.producto_id for update;

    insert into public.detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal)
    values (v_venta, v_item.producto_id, v_item.cantidad, v_prod.precio_venta,
            round(v_item.cantidad * v_prod.precio_venta, 2));

    v_stock_nuevo := v_prod.stock - v_item.cantidad;

    update public.productos set stock = v_stock_nuevo where id = v_item.producto_id;

    insert into public.movimientos_inventario
      (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, referencia_tipo, referencia_id, usuario_id)
    values
      (v_item.producto_id, 'salida', v_item.cantidad, v_prod.stock, v_stock_nuevo,
       'Venta ' || v_numero, 'venta', v_venta, v_uid);
  end loop;

  insert into public.pagos (venta_id, metodo_pago_id, monto)
  values (v_venta, p_metodo, v_total);

  if v_caja is not null then
    insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, referencia_id, usuario_id)
    values (v_caja, 'venta', v_total, 'Venta ' || v_numero, v_venta, v_uid);
  end if;

  return jsonb_build_object('venta_id', v_venta, 'numero', v_numero, 'total', v_total);
end $$;

revoke all on function public.confirmar_venta(jsonb,smallint,uuid,numeric,numeric,text) from anon;
grant execute on function public.confirmar_venta(jsonb,smallint,uuid,numeric,numeric,text) to authenticated;
