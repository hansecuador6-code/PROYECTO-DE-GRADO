# Pruebas

Qué se prueba, cómo se ejecuta y qué resultados se obtuvieron realmente. No se
registran resultados inventados: si una prueba no se ejecutó, figura como pendiente.

---

## 1. Herramientas

| Tipo | Herramienta | Comando |
| --- | --- | --- |
| Unitarias / estructura | `node:test` (nativo) | `npm test` |
| Extremo a extremo | Playwright | `npm run test:e2e` |
| SQL | Manual en Supabase | ver sección 7 |
| Aplicación real | Playwright contra Supabase | `npm run e2e:live` / `npm run e2e:venta` |

Sin Jest, sin Mocha: el runner nativo de Node evita dependencias y arranca en
segundos.

---

## 2. Pruebas unitarias

### `tests/carrito.test.js` — 10 pruebas

Lógica pura del carrito (`js/core/carrito.js`), sin DOM:

1. Agregar un producto y calcular subtotal.
2. Sumar cantidades del mismo producto.
3. Rechazar cantidades por encima del stock.
4. Rechazar productos sin existencias.
5. Cantidad cero elimina el artículo.
6. Cambiar cantidad por encima del stock lanza error.
7. Calcular descuento e impuesto sobre subtotal − descuento.
8. El descuento no puede superar el subtotal.
9. El payload solo contiene `producto_id` y `cantidad`.
10. Vaciar deja el carrito sin artículos.

### `tests/formato.test.js` — 9 pruebas

1. Dinero con dos decimales.
2. Fecha `DD/MM/AAAA` en zona Guayaquil.
3. Fecha y hora en formato 24 h.
4. `isoDia` devuelve `AAAA-MM-DD`.
5. Escape de HTML peligroso.
6. Redondeo sin errores de coma flotante (`0.1 + 0.2`, `1.005`).
7. Validación de cédula ecuatoriana (válida e inválida).
8. Validación de RUC (persona natural, sociedad, longitud incorrecta).
9. Iniciales para avatares.

### `tests/estructura.test.js` — 6 pruebas

Verifican que el proyecto esté coherente y seguro:

1. `index.html` referencia scripts existentes y carga las 15 páginas.
2. CSP sin `eval` y con Supabase permitido.
3. El cliente no contiene `service_role` ni JWT de servicio.
4. Existen las migraciones 001–007 y el script consolidado con las RPC.
5. Las funciones transaccionales usan `for update`, validan stock y no usan
   `float`/`double precision`.
6. La facturación no simula autorización del SRI.

### `tests/actualizaciones.test.js` — 3 pruebas

1. Comparación de versiones (`1.0.10 > 1.0.9`, prefijo `v`, sufijos).
2. `package.json`, `js/version.js` y `version.json` tienen la misma versión.
3. El aviso está conectado: scripts en `index.html`, `electron-updater` en las
   dependencias, `preload.js` empaquetado y `build.publish` con el repositorio.

### Resultado real

```
28 tests
28 pass
0 fail
```

---

## 3. Pruebas E2E (Playwright)

Archivo: `tests/e2e/arranque.spec.js`. Se ejecutan en dos proyectos: **Chromium**
(escritorio) y **Pixel 7** (móvil). El servidor estático lo levanta Playwright con
`node scripts/servir.mjs`.

| Prueba | Qué verifica |
| --- | --- |
| Arranque | Login visible, pantalla de carga oculta, sin errores de página |
| Librerías | `supabase`, cliente, Bootstrap, Chart.js, jsPDF, XLSX y carrito cargados |
| Credenciales vacías | Mensaje de validación sin recargar |
| Ver contraseña | Alterna `password` ↔ `text` |
| Vista móvil | Panel lateral oculto, formulario visible |
| Aviso de versión | No aparece si `version.json` coincide con la versión local |
| Actualización simulada | `version.json` con 99.0.0 muestra la píldora y el detalle |

### Resultado real

```
Running 12 tests using 2 workers

ok 1  [chromium] arranque: login y librerías
ok 2  [chromium] actualización: sin aviso si la versión es la misma
ok 3  [chromium] arranque: credenciales vacías
ok 4  [chromium] actualización: muestra 99.0.0 y abre el detalle
ok 5  [chromium] arranque: ver contraseña
ok 6  [chromium] arranque: panel móvil oculto
ok 7  [movil]    actualización: sin aviso si la versión es la misma
ok 8  [movil]    arranque: login y librerías
ok 9  [movil]    actualización: muestra 99.0.0 y abre el detalle
ok 10 [movil]    arranque: credenciales vacías
ok 11 [movil]    arranque: ver contraseña
ok 12 [movil]    arranque: panel móvil oculto

12 passed (34.5s)
```

### Requisitos

```bash
npx playwright install chromium
npm run test:e2e
```

Si el puerto 8080 está ocupado, cambia `PORT` en `playwright.config.js` o detén el
otro proceso.

---

## 4. Pruebas reales contra Supabase (navegador)

Estas pruebas usan la aplicación tal como la ve el usuario, pero contra el proyecto
Supabase real: no hay mocks ni datos simulados. Las credenciales se pasan por
variables de entorno y **no** se guardan en el repositorio.

```powershell
$env:E2E_EMAIL = "correo@ejemplo.com"
$env:E2E_PASSWORD = "contraseña"
npm run e2e:live        # login, menú por rol, dashboard, productos, recarga
npm run e2e:venta       # venta completa, stock y anulación
```

### 4.1 Login y menú por rol (`scripts/e2e-live.mjs`)

Resultado real del 2026-12-07:

| Perfil | Entradas de menú | Detalle |
| --- | --- | --- |
| Administrador | 15 | Todos los módulos |
| Encargado (`puede_compras = false`) | 6 | Dashboard, Ventas, Caja, Inventario, Clientes, Productos |
| Encargado (`puede_compras = true`) | 7 | Los anteriores + Compras |

También se comprobó: sesión persistente al recargar, dashboard con datos y
7 productos visibles en la tabla.

> **Fallo encontrado y corregido:** el guard del menú trataba cualquier elemento
> con `roles: ["admin", "encargado"]` como exclusivo de administrador, porque
> comprobaba `roles.includes("admin")` antes que `"encargado"`. El encargado veía
> el menú vacío. Se corrigió en `js/app.js` y se volvió a probar con ambos roles.

### 4.2 Venta completa (`scripts/e2e-venta.mjs`)

Resultado real:

```
Producto: Agua sin gas 500 ml (DEMO-001) · stock 40
Carrito: Cobrar $0,60
Venta en la base: V-000001 · total 0,60 · estado confirmada
Stock después de la venta: 39
Detalle: 1 unidad a $0,60
Estado tras anular: anulada · stock: 40
```

La venta se hizo desde la interfaz (catálogo → carrito → confirmar), se verificó
por API que el stock bajó exactamente una unidad y que el detalle quedó bien
registrado; después se anuló y el stock volvió a 40. La venta anulada permanece en
la base porque un disparador impide borrar registros confirmados (trazabilidad).

### 4.3 Imagen de producto y nombre del cliente (migración 008)

Ejecutado el 2026-12-07 contra el proyecto real:

| Prueba | Resultado |
| --- | --- |
| `npm run e2e:imagen` (interfaz): sube foto, vista previa, guarda, verifica URL, miniatura, quita la foto | 7/7 OK |
| URL pública de la imagen sin sesión | `200 image/png` |
| `npm run e2e:venta` (interfaz) con nombre "Cliente Prueba 8845" | comprobante lo muestra; `cliente_nombre` guardado; stock 40 → 39 |
| Anulación de esa venta | estado `anulada`, stock 39 → 40 |
| API: venta con nombre con espacios sobrantes | nombre guardado sin espacios; historial lo muestra |
| Validación local PostgreSQL (`npm run sql:validar`) | 8 migraciones sin error; sobreventa sigue bloqueada |

Las ventas de prueba quedan anuladas por trazabilidad, como las anteriores.

### 4.4 RLS con usuarios reales

Con el JWT del encargado, contra el proyecto real:

| Operación | Resultado |
| --- | --- |
| Leer `productos` y `categorias` | 200, datos visibles |
| Leer `gastos` ajenos | 200 con `[]` (no ve filas) |
| Insertar `gastos` | 403 RLS |
| Leer `auditoria` | 200 con `[]` |
| Insertar `auditoria` | 403 RLS |
| Modificar `configuracion_sistema` | 200 con `[]`, valor sin cambios |
| Ascenderse a administrador (`rol_id = 1`) | 200 con `[]`, rol sin cambios |
| Insertar producto | 403 RLS |

---

## 5. Validación con PostgreSQL local

Además del parser de sintaxis, las migraciones se ejecutaron completas en un
PostgreSQL 16 temporal con un esquema `auth` y `storage` simulado (paquete
`pgserver`), como aproximación al entorno de Supabase.

Script: `scripts/validar-sql.py` (requiere `pip install pgserver "psycopg[binary]" pglast`).

Resultado real:

```
OK   001_esquema.sql: 56 sentencias
OK   002_funciones.sql: 41 sentencias
OK   003_rls.sql: 79 sentencias
OK   004_vistas.sql: 6 sentencias
OK   005_storage.sql: 11 sentencias
OK   006_ajustes.sql: 3 sentencias
tablas public: 19
funciones public: 17
vistas public: 5
venta de prueba: ejecutada
stock tras la venta: 8.000   (inicial 10)
ventas registradas: 1
movimientos de inventario: 1
sobreventa rechazada correctamente:
  Stock insuficiente de Prueba (disponible: 8.000, solicitado: 9999)
```

Esto comprueba además que el disparador de `auth.users` crea el perfil solo y que
la función transaccional descuenta stock y bloquea la sobreventa.

> La única diferencia con Supabase es que `pgserver` no incluye `pgcrypto`; como
> `gen_random_uuid()` es nativo desde PostgreSQL 13, no afecta al esquema.

---

## 6. Pruebas manuales de interfaz

Checklist para una revisión antes de entregar. Marca solo lo que hayas visto.

### Sesión

- [ ] Login con credenciales correctas entra al dashboard.
- [ ] Credenciales incorrectas muestran error claro.
- [ ] Cerrar sesión vuelve al login y bloquea rutas por hash.
- [ ] "Recordar mi correo" guarda el correo, no la contraseña.
- [ ] Cambio de contraseña funciona y la nueva permite entrar.

### Roles

- [ ] El encargado no ve Usuarios, Configuración, Reportes, Gastos ni Auditoría.
- [ ] El encargado no puede abrir `#/usuarios` escribiendo la URL.
- [ ] El encargado con `puede_compras` ve Compras; sin permiso, no.
- [ ] Un usuario desactivado no puede operar.

### Venta

- [ ] Agregar, sumar y quitar productos actualiza el total.
- [ ] No se puede superar el stock.
- [ ] Descuento e IVA se calculan bien.
- [ ] Cobrar descuenta stock y crea el número de venta.
- [ ] El PDF y la impresión muestran los datos correctos.
- [ ] Anular devuelve el stock y pide motivo.

### Caja

- [ ] Abrir caja impide una segunda apertura del mismo usuario.
- [ ] Ingreso y egreso actualizan el saldo esperado.
- [ ] Venta en efectivo suma; tarjeta no.
- [ ] Cerrar caja calcula la diferencia.
- [ ] La caja cerrada no admite movimientos.

### Compras e inventario

- [ ] Confirmar compra sube el stock y actualiza el costo.
- [ ] Anular compra revierte el stock.
- [ ] El ajuste manual deja movimiento y auditoría.
- [ ] La alerta de stock bajo aparece en el umbral configurado.

### Reportes y exportación

- [ ] Los filtros de fecha respetan la zona horaria.
- [ ] Ventas anuladas no suman en los totales.
- [ ] PDF y Excel descargan con datos reales.
- [ ] El reporte financiero cuadra: ventas − compras − gastos.

### Responsive

- [ ] 1366×768: sidebar y tablas legibles, sin scroll horizontal innecesario.
- [ ] 1920×1080: el contenido no se estira en exceso.
- [ ] 390×844: menú hamburguesa, POS apilado, botones tocables.

### Escritorio

- [ ] `npm start` abre la ventana y carga la app.
- [ ] Los enlaces externos se abren en el navegador, no dentro de Electron.
- [ ] El tamaño de ventana se conserva al reabrir.
- [ ] Una segunda instancia no abre otra ventana.

### Actualizaciones

- [x] La web no muestra aviso si `version.json` coincide con la versión local.
- [x] Con `version.json` en 99.0.0 aparece la píldora y el modal (Chromium y Pixel 7).
- [x] `latest.yml` de `v1.0.2` publicado junto al `.exe` y el `.blockmap`.
- [x] El proveedor de `electron-updater` lee el feed real y marca 1.0.2 como
      actualización disponible para una instalación 1.0.1.
- [ ] Instalar 1.0.2 y actualizar a una versión posterior en un equipo limpio.

---

## 7. Pruebas de base de datos

Ejecutar en el SQL Editor **después** de aplicar el esquema, en un proyecto de
pruebas (no en producción con datos reales).

### 7.0 Resultado real en el proyecto Supabase

Ejecutado el 2026-12-07 con el esquema aplicado por la API de administración:

| Comprobación | Resultado |
| --- | --- |
| Migraciones 001–007 | Aplicadas sin errores |
| Tablas | 19 |
| Funciones | 17 |
| Vistas | 5 |
| RLS | 19 de 19 tablas |
| Login real (correo + contraseña) | HTTP 200, token emitido |
| `GET /rest/v1/productos` con JWT | 7 productos demo visibles |
| `GET /rest/v1/perfiles` con JWT | Solo el perfil propio |
| `rpc/resumen_dashboard` | HTTP 200 con métricas |
| `POST` y `DELETE` de producto (admin) | 201 / 204 |
| `GET` con la publishable key sin sesión | 401 (RLS) |
| Edge Function `admin-usuarios` | `ACTIVE`; creó una cuenta de encargado y el login funcionó |

Fallo encontrado y corregido en esta prueba: las tablas no tenían `GRANT` para el
rol `authenticated`, así que RLS nunca llegaba a evaluarse y PostgREST devolvía
`42501 permission denied`. Se agregó `007_permisos.sql` y se volvió a verificar.

### 7.1 Estructura

```sql
select table_name from information_schema.tables
 where table_schema = 'public' order by 1;
-- Deben aparecer 19 tablas

select count(*) from pg_policies where schemaname = 'public';
-- Debe ser > 0
```

### 7.2 Venta descuenta stock

```sql
select stock from public.productos where codigo = 'BEB-001';
-- anota el valor
select public.confirmar_venta(
  '[{"producto_id":"<uuid>","cantidad":2}]'::jsonb,
  1::smallint, null::uuid, 0::numeric, 15::numeric
);
select stock from public.productos where codigo = 'BEB-001';
-- debe haber bajado 2
```

> Los tipos se escriben explícitos (`::smallint`, `::uuid`, `::numeric`) porque un
> literal `1` es `integer` y PostgreSQL no lo convierte solo a `smallint` al elegir
> la función. PostgREST sí hace la conversión, por eso el cliente no necesita casts.

### 7.3 No se puede sobrevender

En dos sesiones simultáneas, vender más que el stock:

```sql
select public.confirmar_venta(
  '[{"producto_id":"<uuid>","cantidad":9999}]'::jsonb,
  1::smallint, null::uuid, 0::numeric, 15::numeric
);
-- ERROR: Stock insuficiente para ...
```

### 7.4 RLS

Con un JWT de encargado (desde el cliente):

```sql
-- debe devolver solo sus propias ventas
select * from public.ventas;
-- debe fallar o devolver vacío
select * from public.gastos;
```

### 7.5 Caja

```sql
select public.abrir_caja(20, 'prueba');
select public.abrir_caja(20, 'prueba');
-- ERROR: ya existe una caja abierta para este usuario
```

### 7.6 Dinero sin float

```sql
select data_type, numeric_precision, numeric_scale
  from information_schema.columns
 where table_schema = 'public'
   and column_name in ('total','subtotal','precio_venta','valor');
-- todos numeric, ninguno double precision
```

---

## 8. Pruebas pendientes (requieren entorno real)

Ya ejecutado contra Supabase: aplicación del esquema, login real, lectura y
escritura con RLS, RPC del dashboard y bloqueo anónimo.

Pendiente:

- [x] E2E autenticado en navegador (venta completa por la interfaz).
- [x] Edge Function `admin-usuarios` desplegada: creó una cuenta y el login funcionó.
- [ ] Concurrencia: dos navegadores vendiendo el último producto.
- [ ] Restauración de un respaldo `pg_dump`.
- [ ] Instalador en equipo limpio (instalar, usar, desinstalar).
- [ ] Actualización de una versión instalada a la siguiente (requiere dos releases).

No se marcan como exitosas hasta ejecutarlas.

---

## 9. Interpretar un fallo

| Mensaje | Dónde mirar |
| --- | --- |
| `Cannot find module` | `npm install` incompleto o ruta mal escrita |
| `pageerror` en E2E | Consola del navegador; script faltante o error de sintaxis |
| `new row violates row-level security` | Escritura directa sin RPC o rol incorrecto |
| `Stock insuficiente` | Comportamiento esperado si el stock ya se agotó |
| Timeout en Playwright | Servidor no levantó o puerto ocupado |

Para depurar una prueba E2E con navegador visible:

```bash
npx playwright test --headed --debug
```
