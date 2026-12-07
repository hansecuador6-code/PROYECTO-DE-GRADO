-- ============================================================
-- LIMPIAR DATOS DE DEMOSTRACIÓN
-- Elimina únicamente registros marcados con es_demo = true.
-- Si un producto demo ya tiene ventas o compras, se desactiva
-- en lugar de borrarse para no romper el historial.
-- ============================================================

begin;

-- Movimientos de inventario generados solo por ajustes sobre demo.
delete from public.movimientos_inventario mi
using public.productos p
where mi.producto_id = p.id
  and p.es_demo
  and mi.referencia_tipo = 'ajuste';

-- Productos demo sin ventas ni compras: se eliminan.
delete from public.productos p
where p.es_demo
  and not exists (select 1 from public.detalle_ventas dv where dv.producto_id = p.id)
  and not exists (select 1 from public.detalle_compras dc where dc.producto_id = p.id);

-- Productos demo con historial: se desactivan y se quita la marca.
update public.productos
   set activo = false, es_demo = false
 where es_demo;

-- Categorías demo solo si quedaron vacías.
delete from public.categorias c
where c.es_demo
  and not exists (select 1 from public.productos p where p.categoria_id = c.id);

-- Proveedores demo solo si no tienen compras.
delete from public.proveedores pr
where pr.es_demo
  and not exists (select 1 from public.compras c where c.proveedor_id = pr.id);

update public.proveedores set es_demo = false where es_demo;

-- Clientes demo (si se cargaron manualmente) sin ventas.
delete from public.clientes cl
where cl.es_demo
  and not exists (select 1 from public.ventas v where v.cliente_id = cl.id);

update public.clientes set es_demo = false where es_demo;

commit;

select
  (select count(*) from public.productos where es_demo) as productos_demo_restantes,
  (select count(*) from public.categorias where es_demo) as categorias_demo_restantes,
  (select count(*) from public.proveedores where es_demo) as proveedores_demo_restantes;
