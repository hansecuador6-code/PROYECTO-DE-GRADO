-- ============================================================
-- 002. FUNCIONES, PERMISOS Y OPERACIONES TRANSACCIONALES
-- ============================================================

-- ---------- identidad y permisos ----------
create or replace function public.mi_perfil()
returns public.perfiles
language sql stable security definer
set search_path = public, pg_temp
as $$
  select * from public.perfiles where id = auth.uid();
$$;

create or replace function public.es_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and activo and rol_id = 1
  );
$$;

create or replace function public.puede_compras()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and activo and (rol_id = 1 or puede_compras)
  );
$$;

revoke all on function public.mi_perfil() from anon;
revoke all on function public.es_admin() from anon;
revoke all on function public.puede_compras() from anon;
grant execute on function public.mi_perfil() to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.puede_compras() to authenticated;

-- ---------- creación automática de perfil ----------
create or replace function public.fn_nuevo_usuario()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.perfiles (id, nombre_completo, email, rol_id)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'nombre_completo', new.email, ''),
    new.email,
    2
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists tr_auth_nuevo_usuario on auth.users;
create trigger tr_auth_nuevo_usuario
after insert on auth.users
for each row execute function public.fn_nuevo_usuario();

-- ---------- auditoría ----------
create or replace function public.fn_auditoria()
returns trigger
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_registro text;
begin
  v_registro := coalesce(
    (case when tg_op <> 'DELETE' then to_jsonb(new)->>'id' else null end),
    (case when tg_op <> 'INSERT' then to_jsonb(old)->>'id' else null end)
  );

  insert into public.auditoria (tabla, operacion, registro_id, datos_anteriores, datos_nuevos, usuario_id)
  values (
    tg_table_name,
    tg_op,
    v_registro,
    case when tg_op <> 'INSERT' then to_jsonb(old) else null end,
    case when tg_op <> 'DELETE' then to_jsonb(new) else null end,
    auth.uid()
  );
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['productos','categorias','proveedores','clientes','ventas','compras','gastos','perfiles','configuracion_sistema']
  loop
    execute format('drop trigger if exists tr_%1$s_audit on public.%1$s', t);
    execute format('create trigger tr_%1$s_audit after insert or update or delete on public.%1$s for each row execute function public.fn_auditoria()', t);
  end loop;
end $$;

-- ---------- compras ----------
create or replace function public.confirmar_compra(
  p_proveedor uuid,
  p_items jsonb,
  p_comprobante text default null,
  p_impuesto_pct numeric default 0
) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_item    record;
  v_prod    public.productos;
  v_subtotal numeric(12,2) := 0;
  v_impuesto numeric(12,2);
  v_total    numeric(12,2);
  v_compra   uuid;
  v_numero   text;
begin
  if v_uid is null then raise exception 'Sesión no válida'; end if;
  if not public.puede_compras() then raise exception 'No tienes permiso para registrar compras'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La compra no tiene productos';
  end if;
  if p_impuesto_pct is null or p_impuesto_pct < 0 or p_impuesto_pct > 50 then
    raise exception 'Porcentaje de impuesto inválido';
  end if;
  if not exists (select 1 from public.proveedores where id = p_proveedor) then
    raise exception 'Proveedor no encontrado';
  end if;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(producto_id uuid, cantidad numeric, costo_unitario numeric)
  loop
    if v_item.cantidad is null or v_item.cantidad <= 0 then raise exception 'Cantidad inválida'; end if;
    if v_item.costo_unitario is null or v_item.costo_unitario < 0 then raise exception 'Costo inválido'; end if;
    perform 1 from public.productos where id = v_item.producto_id for update;
    if not found then raise exception 'Producto no encontrado: %', v_item.producto_id; end if;
    v_subtotal := v_subtotal + round(v_item.cantidad * v_item.costo_unitario, 2);
  end loop;

  v_impuesto := round(v_subtotal * p_impuesto_pct / 100.0, 2);
  v_total := v_subtotal + v_impuesto;
  v_numero := 'C-' || lpad(nextval('public.seq_compras')::text, 6, '0');

  insert into public.compras (numero, proveedor_id, fecha, comprobante, subtotal, impuesto, total, usuario_id)
  values (v_numero, p_proveedor, current_date, p_comprobante, v_subtotal, v_impuesto, v_total, v_uid)
  returning id into v_compra;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(producto_id uuid, cantidad numeric, costo_unitario numeric)
  loop
    insert into public.detalle_compras (compra_id, producto_id, cantidad, costo_unitario, subtotal)
    values (v_compra, v_item.producto_id, v_item.cantidad, v_item.costo_unitario, round(v_item.cantidad * v_item.costo_unitario, 2));

    select * into v_prod from public.productos where id = v_item.producto_id for update;

    update public.productos
      set stock = stock + v_item.cantidad,
          precio_compra = v_item.costo_unitario
      where id = v_item.producto_id;

    insert into public.movimientos_inventario
      (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, referencia_tipo, referencia_id, usuario_id)
    values
      (v_item.producto_id, 'entrada', v_item.cantidad, v_prod.stock, v_prod.stock + v_item.cantidad,
       'Compra ' || v_numero, 'compra', v_compra, v_uid);
  end loop;

  return jsonb_build_object('compra_id', v_compra, 'numero', v_numero, 'total', v_total);
end $$;

create or replace function public.anular_compra(p_compra_id uuid, p_motivo text default null)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_compra public.compras;
  v_det record;
  v_prod public.productos;
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede anular compras'; end if;

  select * into v_compra from public.compras where id = p_compra_id for update;
  if not found then raise exception 'Compra no encontrada'; end if;
  if v_compra.estado = 'anulada' then raise exception 'La compra ya está anulada'; end if;

  for v_det in select * from public.detalle_compras where compra_id = p_compra_id loop
    select * into v_prod from public.productos where id = v_det.producto_id for update;
    if v_prod.stock < v_det.cantidad then
      raise exception 'No se puede anular: stock insuficiente de %', v_prod.nombre;
    end if;

    update public.productos set stock = stock - v_det.cantidad where id = v_det.producto_id;

    insert into public.movimientos_inventario
      (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, referencia_tipo, referencia_id, usuario_id)
    values
      (v_det.producto_id, 'salida', v_det.cantidad, v_prod.stock, v_prod.stock - v_det.cantidad,
       'Anulación de compra ' || v_compra.numero || coalesce(': ' || p_motivo, ''), 'compra', p_compra_id, auth.uid());
  end loop;

  update public.compras set estado = 'anulada' where id = p_compra_id;
end $$;

-- ---------- ventas ----------
create or replace function public.confirmar_venta(
  p_items jsonb,
  p_metodo smallint default 1,
  p_cliente uuid default null,
  p_descuento numeric default 0,
  p_impuesto_pct numeric default null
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

  insert into public.ventas
    (numero, cliente_id, fecha, subtotal, descuento, impuesto, total, medio_pago_id, usuario_id, caja_id)
  values
    (v_numero, p_cliente, now(), v_subtotal, v_descuento, v_impuesto, v_total, p_metodo, v_uid, v_caja)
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

create or replace function public.anular_venta(p_venta_id uuid, p_motivo text)
returns void
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_venta public.ventas;
  v_det record;
  v_prod public.productos;
begin
  if not (public.es_admin() or exists (
    select 1 from public.perfiles where id = auth.uid() and activo and rol_id = 2
  )) then
    raise exception 'Sin permiso para anular ventas';
  end if;

  select * into v_venta from public.ventas where id = p_venta_id for update;
  if not found then raise exception 'Venta no encontrada'; end if;
  if v_venta.estado = 'anulada' then raise exception 'La venta ya está anulada'; end if;
  if v_venta.usuario_id <> auth.uid() and not public.es_admin() then
    raise exception 'Solo puedes anular tus propias ventas';
  end if;

  for v_det in select * from public.detalle_ventas where venta_id = p_venta_id loop
    select * into v_prod from public.productos where id = v_det.producto_id for update;

    update public.productos set stock = stock + v_det.cantidad where id = v_det.producto_id;

    insert into public.movimientos_inventario
      (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, referencia_tipo, referencia_id, usuario_id)
    values
      (v_det.producto_id, 'entrada', v_det.cantidad, v_prod.stock, v_prod.stock + v_det.cantidad,
       'Anulación venta ' || v_venta.numero || ': ' || p_motivo, 'venta', p_venta_id, auth.uid());
  end loop;

  update public.ventas
    set estado = 'anulada', anulada_en = now(), anulada_motivo = p_motivo
    where id = p_venta_id;

  if v_venta.caja_id is not null then
    insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, referencia_id, usuario_id)
    values (v_venta.caja_id, 'egreso', v_venta.total, 'Anulación venta ' || v_venta.numero, p_venta_id, auth.uid());
  end if;
end $$;

-- ---------- caja ----------
create or replace function public.abrir_caja(p_monto_inicial numeric, p_observacion text default null)
returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then raise exception 'Sesión no válida'; end if;
  if not exists (select 1 from public.perfiles where id = v_uid and activo) then
    raise exception 'Usuario inactivo';
  end if;
  if p_monto_inicial is null or p_monto_inicial < 0 then raise exception 'Monto inicial inválido'; end if;
  if exists (select 1 from public.caja where usuario_id = v_uid and estado = 'abierta') then
    raise exception 'Ya tienes una caja abierta';
  end if;

  insert into public.caja (usuario_id, monto_inicial, observacion)
  values (v_uid, p_monto_inicial, p_observacion)
  returning id into v_id;

  insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, usuario_id)
  values (v_id, 'apertura', p_monto_inicial, 'Apertura de caja', v_uid);

  return v_id;
end $$;

create or replace function public.registrar_movimiento_caja(
  p_caja_id uuid,
  p_tipo text,
  p_monto numeric,
  p_descripcion text default null
) returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_caja public.caja;
  v_id uuid;
begin
  if p_tipo not in ('ingreso','egreso') then raise exception 'Tipo de movimiento inválido'; end if;
  if p_monto is null or p_monto <= 0 then raise exception 'Monto inválido'; end if;

  select * into v_caja from public.caja where id = p_caja_id;
  if not found then raise exception 'Caja no encontrada'; end if;
  if v_caja.estado <> 'abierta' then raise exception 'La caja está cerrada'; end if;
  if v_caja.usuario_id <> v_uid and not public.es_admin() then raise exception 'Sin permiso sobre esta caja'; end if;

  insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, usuario_id)
  values (p_caja_id, p_tipo, p_monto, p_descripcion, v_uid)
  returning id into v_id;

  return v_id;
end $$;

create or replace function public.cerrar_caja(
  p_caja_id uuid,
  p_monto_contado numeric,
  p_observacion text default null
) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_caja public.caja;
  v_ingresos numeric(12,2);
  v_egresos numeric(12,2);
  v_esperado numeric(12,2);
  v_dif numeric(12,2);
begin
  if p_monto_contado is null or p_monto_contado < 0 then raise exception 'Monto contado inválido'; end if;

  select * into v_caja from public.caja where id = p_caja_id for update;
  if not found then raise exception 'Caja no encontrada'; end if;
  if v_caja.estado <> 'abierta' then raise exception 'La caja ya está cerrada'; end if;
  if v_caja.usuario_id <> auth.uid() and not public.es_admin() then raise exception 'Sin permiso sobre esta caja'; end if;

  select coalesce(sum(case when tipo in ('ingreso','venta') then monto else 0 end), 0),
         coalesce(sum(case when tipo in ('egreso','gasto') then monto else 0 end), 0)
    into v_ingresos, v_egresos
    from public.movimientos_caja
   where caja_id = p_caja_id and tipo <> 'apertura';

  v_esperado := v_caja.monto_inicial + v_ingresos - v_egresos;
  v_dif := round(p_monto_contado - v_esperado, 2);

  update public.caja
     set estado = 'cerrada',
         saldo_esperado = v_esperado,
         monto_contado = p_monto_contado,
         diferencia = v_dif,
         observacion = coalesce(p_observacion, observacion),
         cerrada_en = now()
   where id = p_caja_id;

  insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, usuario_id)
  values (p_caja_id, 'cierre', greatest(p_monto_contado, 0), 'Cierre de caja', auth.uid());

  return jsonb_build_object(
    'esperado', v_esperado,
    'contado', p_monto_contado,
    'diferencia', v_dif,
    'ventas', v_ingresos,
    'egresos', v_egresos
  );
end $$;

-- ---------- gastos ----------
create or replace function public.registrar_gasto(
  p_categoria text,
  p_descripcion text,
  p_valor numeric,
  p_metodo smallint,
  p_comprobante text default null,
  p_fecha date default null
) returns uuid
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_caja uuid;
  v_efectivo boolean;
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede registrar gastos'; end if;
  if p_valor is null or p_valor <= 0 then raise exception 'Valor inválido'; end if;
  if coalesce(trim(p_descripcion), '') = '' then raise exception 'La descripción es obligatoria'; end if;

  select es_efectivo into v_efectivo from public.metodos_pago where id = p_metodo and activo;
  if not found then raise exception 'Método de pago inválido'; end if;

  select id into v_caja from public.caja where usuario_id = v_uid and estado = 'abierta' limit 1;

  insert into public.gastos (categoria, descripcion, fecha, valor, medio_pago_id, comprobante, usuario_id, caja_id)
  values (p_categoria, p_descripcion, coalesce(p_fecha, current_date), p_valor, p_metodo, p_comprobante, v_uid,
          case when v_efectivo then v_caja else null end)
  returning id into v_id;

  if v_efectivo and v_caja is not null then
    insert into public.movimientos_caja (caja_id, tipo, monto, descripcion, referencia_id, usuario_id)
    values (v_caja, 'gasto', p_valor, 'Gasto: ' || p_descripcion, v_id, v_uid);
  end if;

  return v_id;
end $$;

-- ---------- resumen del dashboard ----------
create or replace function public.resumen_dashboard()
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_inicio_dia timestamptz;
  v_inicio_mes timestamptz;
  v_result jsonb;
begin
  if not exists (select 1 from public.perfiles where id = auth.uid() and activo) then
    raise exception 'Sin perfil activo';
  end if;

  v_inicio_dia := date_trunc('day', now() at time zone 'America/Guayaquil') at time zone 'America/Guayaquil';
  v_inicio_mes := date_trunc('month', now() at time zone 'America/Guayaquil') at time zone 'America/Guayaquil';

  select jsonb_build_object(
    'ventas_hoy', coalesce((select sum(total) from public.ventas where estado = 'confirmada' and fecha >= v_inicio_dia), 0),
    'cantidad_ventas_hoy', coalesce((select count(*) from public.ventas where estado = 'confirmada' and fecha >= v_inicio_dia), 0),
    'ventas_mes', coalesce((select sum(total) from public.ventas where estado = 'confirmada' and fecha >= v_inicio_mes), 0),
    'cantidad_ventas_mes', coalesce((select count(*) from public.ventas where estado = 'confirmada' and fecha >= v_inicio_mes), 0),
    'productos_total', coalesce((select count(*) from public.productos where activo), 0),
    'stock_bajo', coalesce((select count(*) from public.productos where activo and stock <= stock_minimo), 0),
    'compras_mes', coalesce((select sum(total) from public.compras where estado = 'confirmada' and fecha >= v_inicio_mes::date), 0),
    'gastos_mes', coalesce((select sum(valor) from public.gastos where estado = 'confirmado' and fecha >= v_inicio_mes::date), 0),
    'utilidad_mes', coalesce((
      select sum(dv.subtotal - dv.cantidad * p.precio_compra)
      from public.detalle_ventas dv
      join public.ventas v on v.id = dv.venta_id and v.estado = 'confirmada' and v.fecha >= v_inicio_mes
      join public.productos p on p.id = dv.producto_id
    ), 0) - coalesce((select sum(valor) from public.gastos where estado = 'confirmado' and fecha >= v_inicio_mes::date), 0),
    'caja_abierta', (select id from public.caja where usuario_id = auth.uid() and estado = 'abierta' limit 1),
    'productos_bajo', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'stock', stock, 'stock_minimo', stock_minimo))
      from (
        select id, nombre, stock, stock_minimo from public.productos
        where activo and stock <= stock_minimo order by stock asc limit 6
      ) s
    ), '[]'::jsonb),
    'top_productos', coalesce((
      select jsonb_agg(jsonb_build_object('nombre', nombre, 'cantidad', cantidad, 'total', total))
      from (
        select p.nombre, sum(dv.cantidad)::numeric(12,2) as cantidad, sum(dv.subtotal)::numeric(12,2) as total
        from public.detalle_ventas dv
        join public.ventas v on v.id = dv.venta_id and v.estado = 'confirmada' and v.fecha >= v_inicio_mes
        join public.productos p on p.id = dv.producto_id
        group by p.nombre order by 2 desc limit 5
      ) t
    ), '[]'::jsonb),
    'ultimas_ventas', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'total', total, 'fecha', fecha, 'estado', estado))
      from (select id, numero, total, fecha, estado from public.ventas order by fecha desc limit 6) u
    ), '[]'::jsonb),
    'ventas_por_dia', coalesce((
      select jsonb_agg(jsonb_build_object('dia', dia, 'total', total) order by dia)
      from (
        select (fecha at time zone 'America/Guayaquil')::date as dia, sum(total)::numeric(12,2) as total
        from public.ventas
        where estado = 'confirmada' and fecha >= now() - interval '13 days'
        group by 1
      ) d
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end $$;

revoke all on function public.confirmar_compra(uuid,jsonb,text,numeric) from anon;
revoke all on function public.confirmar_venta(jsonb,smallint,uuid,numeric,numeric) from anon;
revoke all on function public.anular_venta(uuid,text) from anon;
revoke all on function public.anular_compra(uuid,text) from anon;
revoke all on function public.abrir_caja(numeric,text) from anon;
revoke all on function public.registrar_movimiento_caja(uuid,text,numeric,text) from anon;
revoke all on function public.cerrar_caja(uuid,numeric,text) from anon;
revoke all on function public.registrar_gasto(text,text,numeric,smallint,text,date) from anon;
revoke all on function public.resumen_dashboard() from anon;

grant execute on function public.confirmar_compra(uuid,jsonb,text,numeric) to authenticated;
grant execute on function public.confirmar_venta(jsonb,smallint,uuid,numeric,numeric) to authenticated;
grant execute on function public.anular_venta(uuid,text) to authenticated;
grant execute on function public.anular_compra(uuid,text) to authenticated;
grant execute on function public.abrir_caja(numeric,text) to authenticated;
grant execute on function public.registrar_movimiento_caja(uuid,text,numeric,text) to authenticated;
grant execute on function public.cerrar_caja(uuid,numeric,text) to authenticated;
grant execute on function public.registrar_gasto(text,text,numeric,smallint,text,date) to authenticated;
grant execute on function public.resumen_dashboard() to authenticated;
