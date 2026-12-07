-- ============================================================
-- 006. AJUSTES DE INVENTARIO
-- Toda variación de stock queda registrada como movimiento.
-- ============================================================

create or replace function public.ajustar_inventario(
  p_producto uuid,
  p_tipo text,
  p_cantidad numeric,
  p_motivo text
) returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_prod public.productos;
  v_nuevo numeric(12,3);
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede ajustar el inventario'; end if;
  if p_tipo not in ('entrada','salida') then raise exception 'Tipo de ajuste inválido'; end if;
  if p_cantidad is null or p_cantidad <= 0 then raise exception 'Cantidad inválida'; end if;
  if coalesce(trim(p_motivo), '') = '' then raise exception 'El motivo es obligatorio'; end if;

  select * into v_prod from public.productos where id = p_producto for update;
  if not found then raise exception 'Producto no encontrado'; end if;

  if p_tipo = 'salida' and v_prod.stock < p_cantidad then
    raise exception 'Stock insuficiente de % (disponible: %)', v_prod.nombre, v_prod.stock;
  end if;

  v_nuevo := case when p_tipo = 'entrada' then v_prod.stock + p_cantidad else v_prod.stock - p_cantidad end;

  update public.productos set stock = v_nuevo where id = p_producto;

  insert into public.movimientos_inventario
    (producto_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, referencia_tipo, usuario_id)
  values
    (p_producto, p_tipo, p_cantidad, v_prod.stock, v_nuevo, p_motivo, 'ajuste', auth.uid());

  return jsonb_build_object('stock_anterior', v_prod.stock, 'stock_nuevo', v_nuevo);
end $$;

revoke all on function public.ajustar_inventario(uuid,text,numeric,text) from anon;
grant execute on function public.ajustar_inventario(uuid,text,numeric,text) to authenticated;
