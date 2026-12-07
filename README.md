# Bar Escolar

Sistema de gestión para el bar de una institución educativa. Cubre el ciclo completo
del negocio: catálogo, inventario, compras, punto de venta, caja, gastos, reportes y
comprobantes internos, con control de acceso por roles.

Funciona como **aplicación web** (GitHub Pages o cualquier servidor estático) y como
**aplicación de escritorio para Windows** (Electron, instalador `.exe`). Ambos clientes
usan el mismo backend en Supabase (PostgreSQL + Auth + Storage + RLS).

> Proyecto de grado 2026-2027 · Ecuador · USD · zona horaria `America/Guayaquil`.

---

## Estado del proyecto

| Área | Estado |
| --- | --- |
| Interfaz web y de escritorio | Funcional |
| Web publicada | <https://hansecuador6-code.github.io/PROYECTO-DE-GRADO/> |
| Esquema, RLS, RPC y vistas SQL | Escritos y listos para aplicar |
| Script consolidado `supabase/aplicar-todo.sql` | Generado |
| Pruebas unitarias (`node:test`) | 30/30 en verde |
| Pruebas E2E (Playwright) | 12/12 en verde (Chromium + Pixel 7) |
| Pruebas contra Supabase real | Login, menú por rol, venta y RLS verificados |
| Edge Function `admin-usuarios` | Desplegada y probada |
| Instalador `.exe` | Compilado y publicado en [Releases v1.0.3](https://github.com/hansecuador6-code/PROYECTO-DE-GRADO/releases/tag/v1.0.3) |
| Actualizaciones | Aviso en la web y descarga/instalación automática en Windows |
| Aplicación del esquema en el proyecto Supabase | **Aplicado y verificado** (19 tablas, 17 funciones, 5 vistas, RLS 19/19) |
| Facturación electrónica SRI | Módulo preparado; autorización real pendiente de certificado |

El detalle cronológico está en [PROGRESS.md](PROGRESS.md), las tareas en
[TASKS.md](TASKS.md) y las decisiones técnicas en [DECISIONS.md](DECISIONS.md).

---

## Funcionalidades

- **Dashboard** con ventas del día y del mes, utilidad estimada, stock bajo y últimas ventas.
- **Punto de venta** con búsqueda, filtro por categoría, carrito con validación de stock,
  descuento, IVA configurable y comprobante imprimible/PDF.
- **Inventario** con alertas de stock mínimo, valor de existencias, historial de
  movimientos y ajustes auditados (solo administrador).
- **Compras** con detalle por producto, actualización de costo y entrada automática de stock.
- **Caja** con apertura, ingresos, egresos, cierre y diferencia entre saldo esperado y contado.
- **Productos, categorías, proveedores y clientes** con validación de cédula/RUC ecuatorianos.
- **Gastos** con categoría, medio de pago y descuento automático de caja cuando es efectivo.
- **Reportes** de ventas, productos, compras, inventario, financiero y caja; exportación a
  PDF y Excel.
- **Usuarios y permisos**: administrador o encargado, con opción de habilitar compras.
- **Auditoría** de altas, cambios y bajas sobre las tablas sensibles.
- **Facturación interna**: preparación de comprobantes y estado SRI, sin simular autorizaciones.
- **Realtime**: el dashboard, el inventario y la caja se refrescan ante cambios.
- **Actualizaciones**: la web avisa cuando hay una versión nueva; la app de Windows
  la descarga y se reinicia para instalarla. La versión se publica en `version.json`.

---

## Stack

| Capa | Tecnología |
| --- | --- |
| Interfaz | HTML5, CSS3, JavaScript ES6+ (scripts clásicos), Bootstrap 5, Bootstrap Icons |
| Gráficos | Chart.js |
| PDF / Excel | jsPDF + AutoTable, SheetJS (`xlsx`) |
| Backend | Supabase: PostgreSQL, Auth, Row Level Security, Storage, Edge Functions |
| Escritorio | Electron + electron-builder (NSIS) |
| Pruebas | `node:test`, Playwright |
| Publicación | GitHub Pages / GitHub Releases |

Todo el frontend usa **scripts clásicos** (sin módulos ES) para que funcione tanto en
`file://` dentro de Electron como en GitHub Pages. Las librerías están vendorizadas en
`js/vendor` y `css/vendor`, sin CDN.

---

## Inicio rápido

### 1. Clonar e instalar dependencias

```bash
git clone https://github.com/hansecuador6-code/PROYECTO-DE-GRADO.git
cd PROYECTO-DE-GRADO
npm install
```

### 2. Preparar Supabase

1. Abre el proyecto en <https://supabase.com/dashboard>.
2. Ve a **SQL Editor → New query**.
3. Pega el contenido de [`supabase/aplicar-todo.sql`](supabase/aplicar-todo.sql) y pulsa **Run**.
4. En **Authentication → Users** crea el primer usuario.
5. En el SQL Editor ejecuta:

   ```sql
   update public.perfiles set rol_id = 1 where email = 'tu-correo@ejemplo.com';
   ```

6. Opcional: carga datos de ejemplo con [`supabase/seed_demo.sql`](supabase/seed_demo.sql)
   (se eliminan con [`supabase/limpiar_demo.sql`](supabase/limpiar_demo.sql)).

Los pasos detallados están en [docs/instalacion.md](docs/instalacion.md).

### 3. Configurar el cliente

Edita `js/config.js`:

```js
window.SUPABASE_CONFIG = {
  url: "https://TU-PROYECTO.supabase.co",
  anonKey: "sb_publishable_...", // publishable / anon key, nunca service_role
};
```

### 4. Ejecutar

```bash
npm run serve   # web en http://localhost:8080
npm start       # aplicación de escritorio (Electron)
```

### 5. Compilar el instalador

```bash
npm run icono   # genera assets/icon.ico
npm run dist    # instalador NSIS en dist/
```

### 6. Pruebas

```bash
npm test        # 30 pruebas unitarias
npm run test:e2e   # 12 pruebas Playwright (Chromium + móvil)
```

Las pruebas contra el Supabase real necesitan credenciales en el entorno:

```powershell
$env:E2E_EMAIL = "tu-correo@ejemplo.com"
$env:E2E_PASSWORD = "tu-contraseña"
npm run e2e:live    # login, menú por rol, dashboard y productos
npm run e2e:venta   # venta completa con nombre de cliente, stock y anulación
npm run e2e:imagen   # sube y quita la foto de un producto
```

---

## Estructura del repositorio

```
.
├─ index.html                 # shell, login y carga de scripts
├─ main.js                    # proceso principal de Electron (endurecido)
├─ preload.js                 # puente seguro para las actualizaciones
├─ version.json               # última versión publicada (aviso web)
├─ package.json               # scripts y configuración de electron-builder
├─ css/
│  ├─ styles.css              # sistema de diseño
│  └─ vendor/                 # Bootstrap, Bootstrap Icons
├─ js/
│  ├─ config.js               # URL + publishable key de Supabase
│  ├─ version.js              # versión generada desde package.json
│  ├─ actualizaciones.js      # aviso web y estados de electron-updater
│  ├─ supabaseClient.js       # cliente único (window.supabaseClient)
│  ├─ core/                   # formato, carrito, UI, autenticación
│  ├─ pages/                  # un archivo por módulo
│  ├─ app.js                  # router, shell, sesión, realtime
│  └─ vendor/                 # Supabase JS, Chart.js, jsPDF, XLSX
├─ assets/                    # logo SVG, cultura (SVG propios), iconos PNG/ICO
├─ supabase/
│  ├─ migrations/             # 001..007 (fuente de verdad)
│  ├─ aplicar-todo.sql        # generado por npm run sql
│  ├─ seed_demo.sql
│  ├─ limpiar_demo.sql
│  └─ functions/admin-usuarios # Edge Function para crear cuentas
├─ scripts/                   # servidor estático, iconos, SQL consolidado
├─ tests/                     # unitarias + e2e
└─ docs/                      # arquitectura, base de datos, manuales, etc.
```

---

## Roles

| Rol | Puede |
| --- | --- |
| **Administrador** | Todo: catálogo, compras, gastos, usuarios, configuración, auditoría, reportes. |
| **Encargado** | Ventas, caja, inventario (consulta y ajustes no), clientes, consulta de catálogo. Compras solo si se habilita el permiso. |

Los permisos se aplican **dos veces**: en la interfaz (menú y botones) y en PostgreSQL
con Row Level Security y funciones `security definer`. Ocultar un botón no es la
seguridad; la base de datos es la última línea.

---

## Documentación

- [Arquitectura](docs/arquitectura.md) · [Base de datos](docs/base-de-datos.md)
- [Instalación](docs/instalacion.md) · [Seguridad](docs/seguridad.md)
- [Manual del administrador](docs/manual-administrador.md) · [Manual del encargado](docs/manual-encargado.md)
- [Casos de uso](docs/casos-de-uso.md) · [Pruebas](docs/pruebas.md)
- [Publicación web](docs/publicacion.md) · [Aplicación de escritorio](docs/aplicacion-escritorio.md)
- [Sistema visual](docs/diseno.md)

---

## Seguridad en una línea

La clave `service_role` **nunca** se incluye en el frontend. Las cuentas se crean con
una Edge Function que la usa solo en el servidor. El cliente únicamente conoce la
*publishable key*, protegida por RLS.

---

## Licencia

Uso académico. Todos los derechos reservados.
