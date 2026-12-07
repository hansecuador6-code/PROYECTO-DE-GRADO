-- ============================================================
-- 003. ROW LEVEL SECURITY
-- El cliente nunca escribe stock ni totales: lo hacen las RPC.
-- ============================================================

alter table public.roles                  enable row level security;
alter table public.perfiles               enable row level security;
alter table public.categorias             enable row level security;
alter table public.productos              enable row level security;
alter table public.proveedores            enable row level security;
alter table public.compras                enable row level security;
alter table public.detalle_compras        enable row level security;
alter table public.clientes               enable row level security;
alter table public.ventas                 enable row level security;
alter table public.detalle_ventas         enable row level security;
alter table public.pagos                  enable row level security;
alter table public.movimientos_inventario enable row level security;
alter table public.metodos_pago           enable row level security;
alter table public.caja                   enable row level security;
alter table public.movimientos_caja       enable row level security;
alter table public.gastos                 enable row level security;
alter table public.facturas               enable row level security;
alter table public.auditoria              enable row level security;
alter table public.configuracion_sistema  enable row level security;

-- roles
drop policy if exists roles_select on public.roles;
create policy roles_select on public.roles for select to authenticated using (true);
drop policy if exists roles_admin on public.roles;
create policy roles_admin on public.roles for all to authenticated using (public.es_admin()) with check (public.es_admin());

-- perfiles
drop policy if exists perfiles_select on public.perfiles;
create policy perfiles_select on public.perfiles for select to authenticated
using (id = auth.uid() or public.es_admin());
drop policy if exists perfiles_admin on public.perfiles;
create policy perfiles_admin on public.perfiles for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- categorías
drop policy if exists categorias_select on public.categorias;
create policy categorias_select on public.categorias for select to authenticated using (true);
drop policy if exists categorias_admin on public.categorias;
create policy categorias_admin on public.categorias for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- productos
drop policy if exists productos_select on public.productos;
create policy productos_select on public.productos for select to authenticated using (true);
drop policy if exists productos_admin on public.productos;
create policy productos_admin on public.productos for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- proveedores
drop policy if exists proveedores_select on public.proveedores;
create policy proveedores_select on public.proveedores for select to authenticated using (true);
drop policy if exists proveedores_admin on public.proveedores;
create policy proveedores_admin on public.proveedores for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- compras
drop policy if exists compras_select on public.compras;
create policy compras_select on public.compras for select to authenticated
using (public.es_admin() or public.puede_compras());
drop policy if exists detalle_compras_select on public.detalle_compras;
create policy detalle_compras_select on public.detalle_compras for select to authenticated
using (exists (
  select 1 from public.compras c
  where c.id = detalle_compras.compra_id
    and (public.es_admin() or public.puede_compras())
));

-- clientes
drop policy if exists clientes_select on public.clientes;
create policy clientes_select on public.clientes for select to authenticated using (true);
drop policy if exists clientes_insert on public.clientes;
create policy clientes_insert on public.clientes for insert to authenticated
with check (auth.uid() is not null);
drop policy if exists clientes_update on public.clientes;
create policy clientes_update on public.clientes for update to authenticated
using (public.es_admin() or creado_por = auth.uid())
with check (public.es_admin() or creado_por = auth.uid());
drop policy if exists clientes_delete on public.clientes;
create policy clientes_delete on public.clientes for delete to authenticated using (public.es_admin());

-- ventas
drop policy if exists ventas_select on public.ventas;
create policy ventas_select on public.ventas for select to authenticated
using (public.es_admin() or usuario_id = auth.uid());
drop policy if exists detalle_ventas_select on public.detalle_ventas;
create policy detalle_ventas_select on public.detalle_ventas for select to authenticated
using (exists (
  select 1 from public.ventas v
  where v.id = detalle_ventas.venta_id
    and (public.es_admin() or v.usuario_id = auth.uid())
));
drop policy if exists pagos_select on public.pagos;
create policy pagos_select on public.pagos for select to authenticated
using (exists (
  select 1 from public.ventas v
  where v.id = pagos.venta_id
    and (public.es_admin() or v.usuario_id = auth.uid())
));

-- inventario (solo lectura; escritura por RPC)
drop policy if exists movimientos_inventario_select on public.movimientos_inventario;
create policy movimientos_inventario_select on public.movimientos_inventario for select to authenticated using (true);

-- métodos de pago
drop policy if exists metodos_pago_select on public.metodos_pago;
create policy metodos_pago_select on public.metodos_pago for select to authenticated using (true);
drop policy if exists metodos_pago_admin on public.metodos_pago;
create policy metodos_pago_admin on public.metodos_pago for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- caja
drop policy if exists caja_select on public.caja;
create policy caja_select on public.caja for select to authenticated
using (public.es_admin() or usuario_id = auth.uid());
drop policy if exists movimientos_caja_select on public.movimientos_caja;
create policy movimientos_caja_select on public.movimientos_caja for select to authenticated
using (exists (
  select 1 from public.caja c
  where c.id = movimientos_caja.caja_id
    and (public.es_admin() or c.usuario_id = auth.uid())
));

-- gastos
drop policy if exists gastos_admin on public.gastos;
create policy gastos_admin on public.gastos for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- facturas
drop policy if exists facturas_select on public.facturas;
create policy facturas_select on public.facturas for select to authenticated
using (exists (
  select 1 from public.ventas v
  where v.id = facturas.venta_id
    and (public.es_admin() or v.usuario_id = auth.uid())
));
drop policy if exists facturas_admin on public.facturas;
create policy facturas_admin on public.facturas for all to authenticated
using (public.es_admin()) with check (public.es_admin());

-- auditoría
drop policy if exists auditoria_admin on public.auditoria;
create policy auditoria_admin on public.auditoria for select to authenticated using (public.es_admin());

-- configuración
drop policy if exists configuracion_select on public.configuracion_sistema;
create policy configuracion_select on public.configuracion_sistema for select to authenticated using (true);
drop policy if exists configuracion_admin on public.configuracion_sistema;
create policy configuracion_admin on public.configuracion_sistema for all to authenticated
using (public.es_admin()) with check (public.es_admin());
