# Base de datos

PostgreSQL 15+ sobre Supabase. El esquema vive en `supabase/migrations/` y se
consolida en `supabase/aplicar-todo.sql`.

- 19 tablas, 5 vistas, 10 funciones de negocio y disparadores de auditoría.
- RLS activo en todas las tablas.
- Dinero: `NUMERIC(12,2)`. Cantidades: `NUMERIC(12,3)`. No se usa `FLOAT`.
- Identificadores: `UUID` con `gen_random_uuid()` (extensión `pgcrypto`).
- Fechas: `timestamptz` en UTC; la aplicación muestra `America/Guayaquil`.
- El cliente **no** escribe stock, totales ni estados críticos: usa RPC.

---

## Diagrama entidad-relación

```mermaid
erDiagram
    roles ||--o{ perfiles : "rol_id"
    auth_users ||--|| perfiles : "id"
    perfiles ||--o{ ventas : "usuario_id"
    perfiles ||--o{ compras : "usuario_id"
    perfiles ||--o{ caja : "usuario_id"
    perfiles ||--o{ gastos : "usuario_id"
    perfiles ||--o{ auditoria : "usuario_id"

    categorias ||--o{ productos : "categoria_id"
    productos ||--o{ detalle_ventas : "producto_id"
    productos ||--o{ detalle_compras : "producto_id"
    productos ||--o{ movimientos_inventario : "producto_id"

    proveedores ||--o{ compras : "proveedor_id"
    compras ||--|{ detalle_compras : "compra_id"

    clientes ||--o{ ventas : "cliente_id"
    ventas ||--|{ detalle_ventas : "venta_id"
    ventas ||--o{ pagos : "venta_id"
    ventas ||--o| facturas : "venta_id"
    metodos_pago ||--o{ ventas : "medio_pago_id"
    metodos_pago ||--o{ pagos : "metodo_pago_id"
    metodos_pago ||--o{ gastos : "medio_pago_id"

    caja ||--o{ movimientos_caja : "caja_id"
    caja ||--o{ ventas : "caja_id"
    caja ||--o{ gastos : "caja_id"
```

`auth.users` pertenece al esquema interno de Supabase Auth; `perfiles.id` es su
clave foránea con `ON DELETE CASCADE`.

---

## Diccionario de datos

### `roles`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | smallint identity | no | — | 1 = administrador, 2 = encargado |
| `nombre` | text unique | no | — | Nombre del rol |
| `descripcion` | text | sí | — | Detalle |

### `metodos_pago`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | smallint identity | no | — | 1 = Efectivo, 2 = Transferencia |
| `nombre` | text unique | no | — | Nombre visible |
| `es_efectivo` | boolean | no | false | Si afecta la caja |
| `activo` | boolean | no | true | Disponible para operar |

### `perfiles`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | — | Referencia a `auth.users(id)` |
| `nombre_completo` | text | no | `''` | Nombre mostrado |
| `email` | text | sí | — | Copia del correo de Auth |
| `rol_id` | smallint FK → `roles` | no | 2 | Rol del usuario |
| `activo` | boolean | no | true | Si puede iniciar sesión |
| `puede_compras` | boolean | no | false | Permiso granular de compras |
| `creado_en` | timestamptz | no | now() | Alta |
| `actualizado_en` | timestamptz | no | now() | Última modificación |

### `categorias`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `nombre` | text unique | no | — | Nombre de categoría |
| `descripcion` | text | sí | — | Detalle |
| `activo` | boolean | no | true | Visible en catálogo |
| `es_demo` | boolean | no | false | Marca de datos de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |

### `productos`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `codigo` | text unique | no | — | Código interno (ej. BEB-001) |
| `nombre` | text | no | — | Nombre del producto |
| `descripcion` | text | sí | — | Detalle |
| `categoria_id` | uuid FK → `categorias` | sí | — | `ON DELETE SET NULL` |
| `imagen_url` | text | sí | null | URL pública de la foto en el bucket `productos` (máx. 500 caracteres). Migración 008; el bucket admite hasta 8 MB por imagen (migración 009) |
| `precio_compra` | numeric(12,2) | no | 0 | Último costo |
| `precio_venta` | numeric(12,2) | no | 0 | Precio de venta |
| `stock` | numeric(12,3) | no | 0 | Existencias actuales (≥ 0) |
| `stock_minimo` | numeric(12,3) | no | 0 | Umbral de alerta |
| `unidad_medida` | text | no | `unidad` | unidad, caja, botella… |
| `activo` | boolean | no | true | Disponible para venta |
| `es_demo` | boolean | no | false | Marca de datos de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |
| `actualizado_en` | timestamptz | no | now() | Última modificación |

### `proveedores`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `identificacion` | text | sí | — | Cédula/RUC genérico |
| `ruc` | text | sí | — | RUC tributario |
| `razon_social` | text | no | — | Nombre legal |
| `nombre_comercial` | text | sí | — | Nombre de fantasía |
| `direccion` | text | sí | — | Dirección |
| `telefono` | text | sí | — | Teléfono |
| `correo` | text | sí | — | Correo |
| `contacto` | text | sí | — | Persona de contacto |
| `activo` | boolean | no | true | Disponible |
| `es_demo` | boolean | no | false | Marca de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |

### `compras`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `numero` | text unique | no | — | `C-000001` (secuencia) |
| `proveedor_id` | uuid FK → `proveedores` | no | — | Proveedor |
| `fecha` | date | no | current_date | Fecha de compra |
| `comprobante` | text | sí | — | Nº de factura del proveedor |
| `subtotal` | numeric(12,2) | no | 0 | Base imponible |
| `impuesto` | numeric(12,2) | no | 0 | Impuesto calculado |
| `total` | numeric(12,2) | no | 0 | Total |
| `estado` | text | no | `confirmada` | `confirmada` / `anulada` |
| `usuario_id` | uuid FK → `perfiles` | sí | — | Quién registró |
| `es_demo` | boolean | no | false | Marca de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |

### `detalle_compras`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `id` | uuid PK | no | Identificador |
| `compra_id` | uuid FK → `compras` | no | `ON DELETE CASCADE` |
| `producto_id` | uuid FK → `productos` | no | Producto |
| `cantidad` | numeric(12,3) | no | > 0 |
| `costo_unitario` | numeric(12,2) | no | ≥ 0 |
| `subtotal` | numeric(12,2) | no | cantidad × costo |

### `clientes`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `tipo_identificacion` | text | no | `consumidor_final` | cédula, ruc, pasaporte, consumidor_final |
| `identificacion` | text | sí | — | Número |
| `nombres` | text | sí | — | Nombres |
| `apellidos` | text | sí | — | Apellidos |
| `razon_social` | text | sí | — | Empresa |
| `telefono` | text | sí | — | Teléfono |
| `correo` | text | sí | — | Correo |
| `direccion` | text | sí | — | Dirección |
| `es_demo` | boolean | no | false | Marca de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |
| `creado_por` | uuid FK → `perfiles` | sí | — | Autor |

Índice único parcial `(tipo_identificacion, identificacion)` cuando la
identificación no está vacía.

### `caja`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Turno |
| `usuario_id` | uuid FK → `perfiles` | no | — | Dueño del turno |
| `monto_inicial` | numeric(12,2) | no | 0 | Efectivo inicial |
| `saldo_esperado` | numeric(12,2) | sí | — | Calculado al cerrar |
| `monto_contado` | numeric(12,2) | sí | — | Contado físico |
| `diferencia` | numeric(12,2) | sí | — | Contado − esperado |
| `estado` | text | no | `abierta` | `abierta` / `cerrada` |
| `observacion` | text | sí | — | Notas |
| `abierta_en` | timestamptz | no | now() | Apertura |
| `cerrada_en` | timestamptz | sí | — | Cierre |

Índice único parcial: un solo turno `abierta` por usuario.

### `ventas`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `numero` | text unique | no | — | `V-000001` |
| `cliente_id` | uuid FK → `clientes` | sí | — | `ON DELETE SET NULL` |
| `cliente_nombre` | text | sí | null | Nombre libre al vender, si el cliente no está registrado (máx. 120). Migración 008 |
| `fecha` | timestamptz | no | now() | Momento de la venta |
| `subtotal` | numeric(12,2) | no | 0 | Suma de líneas |
| `descuento` | numeric(12,2) | no | 0 | Descuento global |
| `impuesto` | numeric(12,2) | no | 0 | IVA |
| `total` | numeric(12,2) | no | 0 | Total cobrado |
| `medio_pago_id` | smallint FK → `metodos_pago` | no | — | Forma de pago |
| `estado` | text | no | `confirmada` | `confirmada` / `anulada` |
| `usuario_id` | uuid FK → `perfiles` | no | — | Vendedor |
| `caja_id` | uuid FK → `caja` | sí | — | Turno (solo efectivo) |
| `anulada_en` | timestamptz | sí | — | Fecha de anulación |
| `anulada_motivo` | text | sí | — | Motivo |
| `es_demo` | boolean | no | false | Marca de ejemplo |
| `creado_en` | timestamptz | no | now() | Alta |

### `detalle_ventas`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `id` | uuid PK | no | Identificador |
| `venta_id` | uuid FK → `ventas` | no | `ON DELETE CASCADE` |
| `producto_id` | uuid FK → `productos` | no | Producto |
| `cantidad` | numeric(12,3) | no | > 0 |
| `precio_unitario` | numeric(12,2) | no | Precio al momento de la venta |
| `subtotal` | numeric(12,2) | no | cantidad × precio |

### `pagos`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `venta_id` | uuid FK → `ventas` | no | — | `ON DELETE CASCADE` |
| `metodo_pago_id` | smallint FK → `metodos_pago` | no | — | Método |
| `monto` | numeric(12,2) | no | — | ≥ 0 |
| `referencia` | text | sí | — | Nº de transacción |
| `creado_en` | timestamptz | no | now() | Alta |

### `movimientos_inventario`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `id` | uuid PK | no | Identificador |
| `producto_id` | uuid FK → `productos` | no | Producto |
| `tipo` | text | no | `entrada`, `salida`, `ajuste` |
| `cantidad` | numeric(12,3) | no | > 0 |
| `stock_anterior` | numeric(12,3) | no | Antes |
| `stock_nuevo` | numeric(12,3) | no | Después (≥ 0) |
| `motivo` | text | sí | Descripción legible |
| `referencia_tipo` | text | sí | venta, compra, ajuste |
| `referencia_id` | uuid | sí | Documento origen |
| `usuario_id` | uuid FK → `perfiles` | sí | Autor |
| `creado_en` | timestamptz | no | Momento |

### `movimientos_caja`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `id` | uuid PK | no | Identificador |
| `caja_id` | uuid FK → `caja` | no | `ON DELETE CASCADE` |
| `tipo` | text | no | apertura, ingreso, egreso, venta, gasto, cierre, devolucion |
| `monto` | numeric(12,2) | no | ≥ 0 |
| `descripcion` | text | sí | Detalle |
| `referencia_id` | uuid | sí | Venta o gasto asociado |
| `usuario_id` | uuid FK → `perfiles` | sí | Autor |
| `creado_en` | timestamptz | no | Momento |

### `gastos`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `categoria` | text | no | — | Servicios, insumos… |
| `descripcion` | text | no | — | Detalle |
| `fecha` | date | no | current_date | Fecha contable |
| `valor` | numeric(12,2) | no | — | > 0 |
| `medio_pago_id` | smallint FK → `metodos_pago` | no | — | Método |
| `comprobante` | text | sí | — | Nº de documento |
| `estado` | text | no | `confirmado` | `confirmado` / `anulado` |
| `usuario_id` | uuid FK → `perfiles` | no | — | Autor |
| `caja_id` | uuid FK → `caja` | sí | — | Turno si fue efectivo |
| `creado_en` | timestamptz | no | now() | Alta |

### `facturas`

| Columna | Tipo | Nulo | Default | Descripción |
| --- | --- | --- | --- | --- |
| `id` | uuid PK | no | random | Identificador |
| `venta_id` | uuid FK → `ventas` unique | no | — | `ON DELETE CASCADE` |
| `numero` | text | no | — | Número del comprobante |
| `estado` | text | no | `borrador` | borrador, generada, firmada, enviada, autorizada, rechazada, anulada |
| `clave_acceso` | text | sí | — | Clave del SRI (cuando exista) |
| `xml_url` | text | sí | — | Ruta del XML firmado |
| `pdf_url` | text | sí | — | Ruta del PDF |
| `mensaje_sri` | text | sí | — | Respuesta o nota |
| `creado_en` | timestamptz | no | now() | Alta |
| `actualizado_en` | timestamptz | no | now() | Actualización |

### `auditoria`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `id` | bigserial PK | no | Identificador |
| `tabla` | text | no | Tabla afectada |
| `operacion` | text | no | INSERT, UPDATE, DELETE |
| `registro_id` | text | sí | id del registro |
| `datos_anteriores` | jsonb | sí | Estado previo |
| `datos_nuevos` | jsonb | sí | Estado nuevo |
| `usuario_id` | uuid | sí | Autor (sin FK para conservar el rastro) |
| `creado_en` | timestamptz | no | Momento |

### `configuracion_sistema`

| Columna | Tipo | Nulo | Descripción |
| --- | --- | --- | --- |
| `clave` | text PK | no | Nombre del parámetro |
| `valor` | text | sí | Valor serializado como texto |
| `descripcion` | text | sí | Ayuda |
| `actualizado_en` | timestamptz | no | Última modificación |

Claves iniciales: `nombre_negocio`, `ruc`, `direccion`, `telefono`, `correo`,
`iva_porcentaje`, `moneda`, `zona_horaria`, `stock_alerta`,
`facturacion_habilitada`. La interfaz agrega `logo_url` cuando se sube un logotipo.

---

## Funciones de negocio (RPC)

| Función | Argumentos | Permiso | Efecto |
| --- | --- | --- | --- |
| `confirmar_venta` | `items jsonb, metodo smallint, cliente uuid, descuento numeric, impuesto_pct numeric` | autenticado activo | Bloquea productos, valida stock, crea venta, detalle, pago, movimiento de inventario y de caja (si efectivo) |
| `anular_venta` | `venta_id uuid, motivo text` | admin o dueño de la venta | Estado `anulada`, revierte stock, egreso de caja |
| `confirmar_compra` | `proveedor uuid, items jsonb, comprobante text, impuesto_pct numeric` | admin o `puede_compras` | Crea compra, detalle, entrada de stock y actualiza costo |
| `anular_compra` | `compra_id uuid, motivo text` | admin | Revierte stock y estado |
| `abrir_caja` | `monto_inicial numeric, observacion text` | autenticado activo | Crea turno y movimiento de apertura |
| `registrar_movimiento_caja` | `caja_id uuid, tipo text, monto numeric, descripcion text` | dueño o admin | Ingreso/egreso |
| `cerrar_caja` | `caja_id uuid, monto_contado numeric, observacion text` | dueño o admin | Calcula esperado, diferencia y cierra |
| `registrar_gasto` | `categoria, descripcion, valor, metodo, comprobante, fecha` | admin | Gasto y, si es efectivo, egreso de caja |
| `ajustar_inventario` | `producto uuid, tipo text, cantidad numeric, motivo text` | admin | Entrada/salida manual con movimiento |
| `resumen_dashboard` | — | autenticado activo | Métricas, series y listas del panel |

Funciones auxiliares: `mi_perfil()`, `es_admin()`, `puede_compras()`,
`fn_nuevo_usuario()` (trigger), `fn_auditoria()` (trigger), `fn_touch_updated()`
(trigger).

Todas las funciones de negocio usan `security definer` y
`set search_path = public, pg_temp`.

---

## Disparadores

| Disparador | Tabla | Acción |
| --- | --- | --- |
| `tr_auth_nuevo_usuario` | `auth.users` | Crea el perfil con rol encargado al registrarse |
| `tr_<tabla>_audit` | productos, categorias, proveedores, clientes, ventas, compras, gastos, perfiles, configuracion_sistema | Inserta en `auditoria` |
| `tr_<tabla>_touch` | tablas con `actualizado_en` | Actualiza la marca de tiempo |

---

## Vistas

| Vista | Uso |
| --- | --- |
| `v_stock_bajo` | Productos activos con stock ≤ mínimo |
| `v_ventas_detalle` | Ventas con cliente, método de pago y vendedor |
| `v_productos_mas_vendidos` | Ranking histórico por unidades e ingresos |
| `v_caja_resumen` | Totales de ingresos, egresos, ventas y gastos por turno |
| `v_compras_detalle` | Compras con proveedor y usuario |

Todas usan `security_invoker = true`, por lo que respetan las políticas RLS del
usuario que consulta.

---

## RLS por rol

| Tabla | Administrador | Encargado |
| --- | --- | --- |
| `perfiles` | Todo | Solo su propia fila |
| `categorias`, `productos`, `proveedores` | Todo | Lectura |
| `clientes` | Todo | Lectura, alta y edición de los que creó |
| `ventas`, `detalle_ventas`, `pagos` | Todo | Solo sus ventas |
| `compras`, `detalle_compras` | Todo | Solo lectura si `puede_compras` |
| `caja`, `movimientos_caja` | Todo | Solo sus turnos |
| `movimientos_inventario` | Lectura | Lectura |
| `gastos` | Todo | Sin acceso |
| `facturas` | Todo | Solo las de sus ventas |
| `auditoria` | Lectura | Sin acceso |
| `configuracion_sistema` | Todo | Lectura |

La escritura de stock, totales y estados se hace exclusivamente por RPC.

> RLS decide **qué filas** se ven, pero primero el rol necesita permiso sobre la
> tabla. La migración `007_permisos.sql` concede `select/insert/update/delete` a
> `authenticated`, retira el acceso de `anon` y deja los `alter default privileges`
> para tablas futuras. Sin esos `GRANT`, PostgREST responde
> `42501 permission denied` aunque el login sea correcto.

---

## Numeración

| Documento | Secuencia | Formato |
| --- | --- | --- |
| Venta | `seq_ventas` | `V-000001` |
| Compra | `seq_compras` | `C-000001` |

La secuencia se consume dentro de la transacción; si la operación falla, el
número no se reutiliza, lo que evita duplicados.

---

## Aplicar y mantener

```bash
# regenerar el script consolidado tras editar migraciones
npm run sql

# orden de ejecución manual en Supabase
001_esquema.sql → 002_funciones.sql → 003_rls.sql
→ 004_vistas.sql → 005_storage.sql → 006_ajustes.sql → 007_permisos.sql
→ 008_imagen_y_cliente.sql → 009_imagen_8mb.sql
```

- Todo es idempotente: se puede volver a ejecutar.
- Los datos de ejemplo se cargan con `seed_demo.sql` y se retiran con
  `limpiar_demo.sql`.
- Respaldos: Supabase → Database → Backups (plan de pago) o
  `pg_dump` con la cadena de conexión.

### Restauración lógica

```bash
pg_dump "postgresql://postgres:CLAVE@db.PROYECTO.supabase.co:5432/postgres" \
  --schema=public --no-owner --file=respaldo.sql
psql "postgresql://postgres:CLAVE@db.PROYECTO.supabase.co:5432/postgres" \
  --file=respaldo.sql
```

Nunca se versiona un respaldo con datos reales.
