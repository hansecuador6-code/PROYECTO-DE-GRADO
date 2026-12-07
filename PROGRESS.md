# PROGRESS · Bitácora de construcción

Registro cronológico de lo hecho, lo verificado y lo que queda pendiente.
El estado rápido está en `.progress`; las tareas en `TASKS.md` y las decisiones
técnicas en `DECISIONS.md`.

---

## 2026-12-07 · Sesión de construcción

### 1. Entorno y repositorio

- Repositorio privado `hansecuador6-code/PROYECTO-DE-GRADO` sincronizado.
- Se movió la sesión a `C:\Users\Hans\Desktop\PROYECTO-DE-GRADO` (ruta sin espacios).
- Node `v24.22.1`, npm `11.19.1`, Python `3.12.10`, git en `C:\Program Files\Git\cmd`.
- `npm install` completado: 320 paquetes. Electron 38 presente en
  `node_modules/electron/dist/electron.exe`.
- Playwright y Chromium instalados para pruebas E2E.

**Nota:** los scripts de instalación de npm se ejecutan en `cmd.exe`, donde `node`
no estaba en el PATH. Se resolvió anteponiendo `C:\Program Files\nodejs` al PATH
de la sesión y ejecutando manualmente `node node_modules/electron/install.js`.

### 2. Conexión con Supabase

- URL del proyecto: `https://gmphfzgmdmkoslalkpwp.supabase.co`.
- Clave usada en el cliente: *publishable key* (`sb_publishable_...`), guardada en
  `js/config.js`. No hay `service_role` en el repositorio.
- Verificado: `GET /auth/v1/settings` responde `200`.
- **Bloqueo:** la publishable key no tiene permisos DDL ni de escritura directa
  (`403 Resource not accessible by integration`). No hay contraseña de base de
  datos, `service_role` ni token de Supabase en el entorno. Por eso el esquema no
  se ha aplicado desde aquí; queda el script listo para pegar en el SQL Editor.

### 3. Base de datos (escrita, no aplicada)

Migraciones en `supabase/migrations/`:

| Archivo | Contenido |
| --- | --- |
| `001_esquema.sql` | 19 tablas, restricciones, índices, secuencias, configuración inicial |
| `002_funciones.sql` | `confirmar_venta`, `confirmar_compra`, `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja`, `registrar_gasto`, `anular_venta`, `anular_compra`, `resumen_dashboard`, auditoría, trigger de perfiles |
| `003_rls.sql` | Row Level Security por rol en todas las tablas |
| `004_vistas.sql` | `v_stock_bajo`, `v_ventas_detalle`, `v_productos_mas_vendidos`, `v_caja_resumen`, `v_compras_detalle` |
| `005_storage.sql` | buckets `documentos` (privado) y `logos` (público) con políticas |
| `006_ajustes.sql` | `ajustar_inventario` (solo administrador, con movimiento auditado) |

- Dinero en `NUMERIC(12,2)`; cantidades en `NUMERIC(12,3)`. Sin `FLOAT`.
- `confirmar_venta` bloquea filas con `FOR UPDATE` antes de validar stock, de modo
  que dos ventas simultáneas no pueden sobrevender.
- `supabase/seed_demo.sql` marca todo con `es_demo = true`.
- `supabase/limpiar_demo.sql` elimina lo demo sin romper historiales (desactiva lo
  que ya tiene ventas o compras).
- `scripts/generar-sql.mjs` concatena las migraciones en
  `supabase/aplicar-todo.sql` (generado, 6 migraciones).

### 4. Interfaz

- `css/styles.css`: sistema de diseño completo con la paleta solicitada
  (`#16324F`, `#2563EB`, `#16A34A`, `#F3F4F6`, `#FFFFFF`, `#1F2937`), sidebar,
  topbar, tarjetas, tablas, POS, login dividido, responsive y estilos de impresión.
- `assets/logo.svg` + iconos generados (`assets/icon.png`, `assets/icon.ico`) con
  `scripts/generar-icono.mjs`, sin dependencias externas.
- Núcleo JS:
  - `js/core/formato.js`: moneda USD, fechas `DD/MM/YYYY`, 24 h, zona Guayaquil,
    escape HTML, cédula/RUC ecuatorianos.
  - `js/core/carrito.js`: lógica pura del carrito, validación de stock, impuesto y
    descuento. Exporta para Node (pruebas).
  - `js/core/ui.js`: toasts, modales, confirmaciones, paginación, exportación
    PDF/Excel, estados vacíos.
  - `js/core/auth.js`: sesión, perfil, roles, recuperación y cambio de contraseña.
- `js/app.js`: router por hash, guardas por rol, shell, realtime y login.
- Páginas implementadas:
  `dashboard`, `ventas` (POS + historial), `caja`, `inventario`, `productos`,
  `categorias`, `proveedores`, `clientes`, `compras`, `gastos`, `reportes`,
  `usuarios`, `configuracion`, `auditoria`, `facturacion`.
- Se eliminaron `onclick` inline para cumplir la CSP.
- Login: "Recordar mi correo" guarda solo el correo en `localStorage`.

### 5. Escritorio

- `main.js` endurecido: `sandbox: true`, `contextIsolation`, sin integración de
  Node, instancia única, bloqueo de navegación externa y de `webview`, permisos
  restringidos, tamaño de ventana persistido.
- `package.json`: scripts `start`, `serve`, `icono`, `sql`, `test`, `test:e2e`,
  `dist`, `dist:portable`; configuración NSIS con icono, accesos directos y
  directorio de instalación seleccionable.
- Pendiente: ejecutar `npm run dist` y verificar el `.exe` (ver `TASKS.md`).

### 6. Pruebas

- `tests/carrito.test.js` (10 pruebas) y `tests/formato.test.js` (9 pruebas):
  lógica pura.
- `tests/estructura.test.js` (6 pruebas): scripts referenciados existen, CSP,
  ausencia de `service_role`, migraciones y RPC presentes, bloqueo de stock,
  facturación sin simulación.
- Resultado real: **25/25 pruebas unitarias en verde** (`npm test`).
- `tests/e2e/arranque.spec.js`: arranque, validación de login, ver contraseña y
  vista móvil. Configurado en `playwright.config.js` con Chromium y Pixel 7.
- Resultado real: **8/8 pruebas E2E en verde** (Chromium y Pixel 7, 54 s).

### 7. Documentación

- `README.md`, `PROGRESS.md`, `TASKS.md`, `DECISIONS.md`, `.progress`.
- `docs/arquitectura.md`, `base-de-datos.md`, `instalacion.md`,
  `manual-administrador.md`, `manual-encargado.md`, `seguridad.md`, `pruebas.md`,
  `publicacion.md`, `aplicacion-escritorio.md`, `casos-de-uso.md`.
- Diagramas en Mermaid (arquitectura, ER, flujos, estados) dentro de los documentos.

### 8. Publicación del código

Commits publicados en `origin/main`:

| Commit | Contenido |
| --- | --- |
| `e757bcd` | Interfaz completa, núcleo JS y Electron endurecido |
| `f5e90d4` | Esquema SQL, RLS, RPC, vistas, demo y Edge Function |
| `a070a47` | Pruebas, documentación y bitácora |

Verificado con la API de GitHub: los tres commits y los 10 documentos están en la
rama `main`.

### 9. Instalador y Release

- `npm run dist` (electron-builder 26.18.0, Electron 38.8.6, NSIS x64) terminó sin
  errores.
- Artefacto: `dist/Bar Escolar Setup 1.0.0.exe` — **102 741 555 bytes**.
- Prueba de arranque del ejecutable empaquetado: el proceso siguió vivo y la
  ventana mostró el título `Bar Escolar · Sistema de Gestión`.
- `npm run checksum` generó `dist/SHA256SUMS.txt`:
  `d1c68364f47a12b1262dafd23127e74b5c735227bafc08b0a819dadc5812db4b`.
- Release `v1.0.0` publicado con el instalador adjunto. GitHub reporta el mismo
  `sha256` y el mismo tamaño, lo que confirma que la subida está íntegra.
- El instalador no está firmado con certificado de código; Windows puede mostrar
  el aviso de SmartScreen (documentado).

Enlace: <https://github.com/hansecuador6-code/PROYECTO-DE-GRADO/releases/tag/v1.0.0>

### 10. Repositorio público y GitHub Pages

- El repositorio se cambió a **público** y se activó GitHub Pages sobre
  `main` / raíz.
- Build de Pages verificado: estado `built`, commit `5dafafb`.
- Comprobación real del sitio: HTTP 200, título `Bar Escolar · Sistema de Gestión`,
  login y shell presentes.
- URL: <https://hansecuador6-code.github.io/PROYECTO-DE-GRADO/>

### 11. Validación del SQL en PostgreSQL real

- `scripts/validar-sql.py` levanta un PostgreSQL 16 temporal (paquete `pgserver`)
  con esquemas `auth` y `storage` simulados y ejecuta las seis migraciones.
- Resultado: **19 tablas, 17 funciones, 5 vistas**, sin errores.
- Prueba transaccional: venta de 2 unidades bajó el stock de 10 a 8, creó la venta
  y el movimiento de inventario; una segunda venta de 9999 fue rechazada con
  `Stock insuficiente`.
- También se verificó que el disparador de `auth.users` crea el perfil al insertar
  un usuario.
- Se agregó `supabase/diagnostico.sql` para que el usuario revise el estado real de
  su proyecto (tablas, RLS, funciones, permisos, buckets).

### 12. Esquema aplicado en Supabase

Con un Personal Access Token proporcionado por el usuario se ejecutó
`supabase/aplicar-todo.sql` contra el proyecto real mediante la API de
administración (`scripts/aplicar-supabase.mjs`).

| Comprobación | Resultado |
| --- | --- |
| Tablas | 19 |
| Funciones | 17 |
| Vistas | 5 |
| RLS | 19 de 19 |
| Datos demo | 7 productos, 3 categorías, 1 proveedor |
| Login real | HTTP 200 |
| `productos` con JWT | visible |
| `perfiles` con JWT | solo el propio |
| `resumen_dashboard` | HTTP 200 |
| Alta/baja de producto como admin | 201 / 204 |
| Anónimo sin sesión | 401 |

**Fallo encontrado y corregido:** el primer login funcionaba pero toda consulta
devolvía `42501 permission denied`. Faltaban los `GRANT` de tabla para el rol
`authenticated`; RLS no llegaba a evaluarse. Se agregó `007_permisos.sql`
(`grant select/insert/update/delete` a `authenticated`, `revoke` a `anon` y
`alter default privileges`) y se volvió a aplicar. Tras el cambio, todas las
operaciones funcionan.

El token de administración se usó solo en memoria, no se guardó en el repositorio
ni en archivos del proyecto.

### 13. Edge Function y pruebas reales en navegador

- Se desplegó `admin-usuarios` por la API de administración: estado `ACTIVE`.
- La función creó una cuenta de encargado y el login funcionó; el perfil se creó
  solo por el disparador de `auth.users`.
- Segundo fallo real corregido: `service_role` tampoco tenía `GRANT` de tabla y la
  función devolvía `permission denied for table perfiles`. Se amplió
  `007_permisos.sql` a `service_role` y se volvió a aplicar.
- Pruebas nuevas contra el Supabase real (`npm run e2e:live` y `npm run e2e:venta`):
  - Administrador: 15 entradas de menú.
  - Encargado: 6 entradas; con `puede_compras = true`, 7 (incluye Compras).
  - Venta completa por la interfaz: `V-000001`, $0,60, stock 40 → 39.
  - Anulación: stock de vuelta a 40; la venta queda `anulada`.
  - RLS: el encargado no ve gastos ni auditoría ajenos, no puede escribir en
    `gastos`/`auditoria`, no puede cambiar la configuración ni ascenderse a
    administrador; todo intento devuelve 0 filas o 403.
- **Tercer fallo corregido:** el guard del menú evaluaba `roles.includes("admin")`
  antes que `"encargado"`, así que los módulos compartidos se ocultaban al
  encargado y su menú quedaba vacío. Se corrigió `js/app.js` y se verificó con
  ambos roles.
- Capturas reales en `docs/capturas/`.
- Se cerró el registro público de Supabase (`disable_signup = true`): con la clave
  publicable ya no se puede crear una cuenta; `signup` responde
  `422 signup_disabled`. El login y la recuperación siguen funcionando.

### 14. Instalador 1.0.1

Se recompiló el instalador para incluir la corrección del menú del encargado.

- Artefacto: `dist/Bar Escolar Setup 1.0.1.exe` — **102 741 585 bytes**.
- SHA-256: `1c3f7679e7f78e1a24e7b50350196d042905ff3d953eba72761bf12f8b601a52`.
- Se comprobó que `app.asar` contiene el `js/app.js` corregido.
- Prueba de arranque del ejecutable: ventana «Bar Escolar · Sistema de Gestión»,
  proceso respondiendo.
- Release `v1.0.1` publicada con el instalador adjunto; GitHub reporta el mismo
  tamaño y `sha256`. `v1.0.0` queda como histórica.

### 15. Detección de versiones nuevas

- La web compara `js/version.js` con `version.json` del mismo sitio (caché de 6 h)
  y muestra una píldora en la barra superior cuando hay una versión mayor.
- El menú del usuario incluye **Buscar actualizaciones** y la versión instalada.
- El escritorio usa `electron-updater` con `autoDownload = false`: primero avisa,
  luego descarga con progreso y finalmente ofrece **Reiniciar e instalar**.
- `main.js` revisa al arrancar (7 s) y cada 6 horas. `preload.js` expone solo los
  métodos necesarios mediante `contextBridge`; el renderer sigue sin Node.
- `package.json` publica con proveedor GitHub y `npm run dist` sincroniza
  `version.json` y `js/version.js`.
- Verificado: 28/28 unitarias y 12/12 E2E; el aviso se probó interceptando
  `version.json` con 99.0.0 en Chromium y Pixel 7. El instalador 1.0.2 incluye
  `app-update.yml`, `latest.yml` y el `.blockmap` para futuras actualizaciones.
- Release `v1.0.2` publicada con el `.exe` (102 943 992 bytes, SHA-256
  `b2348cf8…c0587d`), el `.blockmap` y `latest.yml`. El proveedor real de
  `electron-updater` leyó el feed y marcó 1.0.2 como actualización para 1.0.1.
- Pages publica `version.json` con 1.0.2; la prueba E2E contra la web real
  (administrador) siguió en verde: 15 entradas de menú y 7 productos.

---

### 16. Versión 1.0.3

- Instalador dist/Bar Escolar Setup 1.0.3.exe (102 944 753 bytes), SHA-256
  433b259aaa996a72fa4af6b94919e1435be893179c01b63bfa6958d7fcd6788.
- Incluye la foto de producto y el nombre del cliente en la venta.
- Release 1.0.3 con .exe, .blockmap y latest.yml. La descarga coincide
  con el hash publicado.
- Desde 1.0.1 y 1.0.2, el actualizador ya detecta esta versión.

---

## Pendiente inmediato

1. ~~Aplicar el esquema en Supabase~~ **Hecho** el 2026-12-07 con la API de
   administración: 19 tablas, 17 funciones, 5 vistas y RLS en las 19 tablas.
2. ~~Crear el primer usuario administrador~~ **Hecho**: `hansecuador6@gmail.com`
   con `rol_id = 1`. La contraseña temporal se entregó por chat; debe cambiarse.
3. Desplegar la Edge Function `admin-usuarios` para crear cuentas desde la interfaz.
4. Probar el flujo completo en navegador: login → producto → compra → venta →
   caja → reporte.
5. Probar la instalación y desinstalación del `.exe` en un equipo limpio.
6. Cargar capturas reales en los manuales.
7. Facturación SRI: integrar certificado, firma y servicio de autorización cuando
   el establecimiento lo disponga.

## Bloqueos conocidos

- La Edge Function `admin-usuarios` aún no está desplegada; mientras tanto, las
  cuentas nuevas se crean desde el panel de Supabase (Authentication → Users).
- La autorización del SRI no puede simularse: depende de un certificado digital y
  de la firma electrónica del contribuyente.
- El instalador no está firmado con certificado de código.
