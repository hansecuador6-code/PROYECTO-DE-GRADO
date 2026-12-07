-- ============================================================
-- 004. VISTAS DE CONSULTA
-- security_invoker: respetan las políticas RLS del usuario.
-- ============================================================

create or replace view public.v_stock_bajo
with (security_invoker = true) as
select p.id, p.codigo, p.nombre, p.stock, p.stock_minimo, p.unidad_medida,
       c.nombre as categoria
from public.productos p
left join public.categorias c on c.id = p.categoria_id
where p.activo and p.stock <= p.stock_minimo;

create or replace view public.v_ventas_detalle
with (security_invoker = true) as
select v.id, v.numero, v.fecha, v.subtotal, v.descuento, v.impuesto, v.total,
       v.estado, v.usuario_id, v.caja_id,
       coalesce(nullif(trim(coalesce(cl.nombres,'') || ' ' || coalesce(cl.apellidos,'')), ''), cl.razon_social, 'Consumidor final') as cliente,
       mp.nombre as medio_pago,
       pf.nombre_completo as usuario
from public.ventas v
left join public.clientes cl on cl.id = v.cliente_id
join public.metodos_pago mp on mp.id = v.medio_pago_id
left join public.perfiles pf on pf.id = v.usuario_id;

create or replace view public.v_productos_mas_vendidos
with (security_invoker = true) as
select p.id as producto_id, p.nombre, p.codigo,
       sum(dv.cantidad)::numeric(12,3) as cantidad,
       sum(dv.subtotal)::numeric(12,2) as total
from public.detalle_ventas dv
join public.ventas v on v.id = dv.venta_id and v.estado = 'confirmada'
join public.productos p on p.id = dv.producto_id
group by p.id, p.nombre, p.codigo;

create or replace view public.v_caja_resumen
with (security_invoker = true) as
select c.id, c.usuario_id, pf.nombre_completo as usuario,
       c.monto_inicial, c.estado, c.abierta_en, c.cerrada_en,
       c.saldo_esperado, c.monto_contado, c.diferencia, c.observacion,
       coalesce(sum(case when mc.tipo = 'ingreso' then mc.monto else 0 end), 0)::numeric(12,2) as ingresos,
       coalesce(sum(case when mc.tipo = 'egreso' then mc.monto else 0 end), 0)::numeric(12,2) as egresos,
       coalesce(sum(case when mc.tipo = 'venta' then mc.monto else 0 end), 0)::numeric(12,2) as ventas,
       coalesce(sum(case when mc.tipo = 'gasto' then mc.monto else 0 end), 0)::numeric(12,2) as gastos
from public.caja c
left join public.perfiles pf on pf.id = c.usuario_id
left join public.movimientos_caja mc on mc.caja_id = c.id
group by c.id, c.usuario_id, pf.nombre_completo;

create or replace view public.v_compras_detalle
with (security_invoker = true) as
select c.id, c.numero, c.fecha, c.comprobante, c.subtotal, c.impuesto, c.total,
       c.estado, pr.razon_social as proveedor, pf.nombre_completo as usuario
from public.compras c
join public.proveedores pr on pr.id = c.proveedor_id
left join public.perfiles pf on pf.id = c.usuario_id;

grant select on public.v_stock_bajo, public.v_ventas_detalle, public.v_productos_mas_vendidos,
  public.v_caja_resumen, public.v_compras_detalle to authenticated;
