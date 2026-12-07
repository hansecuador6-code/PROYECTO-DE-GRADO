# TASKS · Lista de trabajo

Leyenda: `[x]` hecho y verificado · `[~]` escrito pero no verificado en entorno real ·
`[ ]` pendiente · `[!]` bloqueado.

---

## 1. Repositorio y entorno

- [x] Repositorio privado en GitHub (`hansecuador6-code/PROYECTO-DE-GRADO`).
- [x] Sincronización local y commits.
- [x] `npm install` con Electron 38 y electron-builder 26.
- [x] Playwright + Chromium instalados.
- [x] `.gitignore` excluye `node_modules`, `dist`, logs y archivos locales.
- [x] Verificar el push final y la URL del repositorio.
- [x] Repositorio público y GitHub Pages activo.

## 2. Supabase

- [x] URL y publishable key configuradas en `js/config.js`.
- [x] Conexión de Auth verificada (`/auth/v1/settings` → 200).
- [x] Migraciones 001–006 escritas.
- [x] RLS por rol en las 19 tablas.
- [x] RPC transaccionales con bloqueo `FOR UPDATE`.
- [x] Vistas de consulta con `security_invoker`.
- [x] Script consolidado `supabase/aplicar-todo.sql` generado.
- [x] `seed_demo.sql` y `limpiar_demo.sql`.
- [x] Buckets `documentos` y `logos` con políticas.
- [x] Esquema aplicado en el proyecto Supabase (19 tablas, 17 funciones, 5 vistas).
- [x] RLS verificado: 19/19 tablas, anónimo recibe 401.
- [x] `007_permisos.sql`: GRANT para `authenticated` (corrige 42501).
- [x] Primer usuario administrador creado y con `rol_id = 1`.
- [x] Datos demo cargados (7 productos, 3 categorías, 1 proveedor).
- [x] Login real y operaciones REST/RPC verificadas.
- [x] Edge Function `admin-usuarios` desplegada (`ACTIVE`) y probada creando un encargado.
- [x] `007_permisos.sql` amplía los GRANT a `service_role` (la función fallaba).

## 3. Frontend

- [x] Sistema de diseño con la paleta solicitada.
- [x] Login, recuperación y cambio de contraseña.
- [x] Shell con sidebar, topbar, menú móvil y estado de conexión.
- [x] Router por hash con guardas de rol.
- [x] Dashboard con métricas y gráficos.
- [x] POS con carrito, stock, descuento, IVA y comprobante.
- [x] Historial de ventas con filtros y anulación.
- [x] Caja: apertura, movimientos, cierre y diferencia.
- [x] Inventario con alertas, valor y movimientos.
- [x] Ajustes de inventario auditados.
- [x] Productos, categorías, proveedores y clientes.
- [x] Compras con detalle y anulación.
- [x] Gastos con medio de pago y efecto en caja.
- [x] Reportes con PDF y Excel.
- [x] Usuarios y permisos.
- [x] Configuración del negocio y logotipo.
- [x] Auditoría con detalle de cambios.
- [x] Facturación interna preparada, sin simular SRI.
- [x] Realtime en dashboard, inventario y caja.
- [x] Responsive verificado en viewport móvil (E2E).
- [x] Sin `onclick` inline (CSP estricta).
- [ ] Revisión visual en pantallas reales de 1366×768 y 1920×1080.

## 4. Escritorio (Electron)

- [x] Ventana principal endurecida (`sandbox`, `contextIsolation`, sin Node).
- [x] Instancia única.
- [x] Bloqueo de navegación externa y `webview`.
- [x] Persistencia de tamaño/posición.
- [x] Icono `.ico` generado.
- [x] Configuración NSIS en `package.json`.
- [x] Compilar `npm run dist`: `dist/Bar Escolar Setup 1.0.2.exe` (102 943 992 bytes).
- [x] Prueba de arranque del ejecutable empaquetado (ventana "Bar Escolar · Sistema de Gestión").
- [x] Instalador 1.0.2 arranca y contiene la corrección del menú.
- [x] Actualizador con `electron-updater`: aviso, descarga y reinicio.
- [x] Aviso web con `version.json` y botón "Buscar actualizaciones".
- [x] Foto de producto: subida al bucket `productos`, vista previa, miniatura y quitar (migración 008).
- [x] Nombre del cliente al vender (campo libre, comprobante e historial).
- [x] `npm run checksum` → `dist/SHA256SUMS.txt`.
- [ ] Probar instalación y desinstalación en un equipo limpio.
- [ ] Firmar el ejecutable (opcional, requiere certificado de código).

## 5. Pruebas

- [x] 10 pruebas del carrito.
- [x] 9 pruebas de formato/validaciones.
- [x] 6 pruebas de estructura, seguridad y SQL.
- [x] 3 pruebas de versiones y actualizaciones.
- [x] 28/28 unitarias en verde.
- [x] 12/12 E2E en verde (Chromium + Pixel 7).
- [x] Pruebas E2E con Supabase real: login, menú por rol, dashboard y productos.
- [x] Venta completa por la interfaz con descuento de stock y anulación.
- [x] RLS con encargado: sin gastos, auditoría, configuración ni cambio de rol.
- [x] Guard de menú corregido para roles compartidos.
- [ ] Prueba de concurrencia de ventas (dos sesiones simultáneas).
- [ ] Prueba de restauración de respaldo.

## 6. Documentación

- [x] `README.md`.
- [x] `PROGRESS.md`, `TASKS.md`, `DECISIONS.md`, `.progress`.
- [x] `docs/arquitectura.md` con diagramas Mermaid.
- [x] `docs/base-de-datos.md` con ER y diccionario de datos.
- [x] `docs/instalacion.md`.
- [x] `docs/manual-administrador.md`.
- [x] `docs/manual-encargado.md`.
- [x] `docs/seguridad.md`.
- [x] `docs/pruebas.md`.
- [x] `docs/publicacion.md`.
- [x] `docs/aplicacion-escritorio.md`.
- [x] `docs/casos-de-uso.md`.
- [ ] Capturas de pantalla reales para los manuales.

## 7. Publicación

- [x] Publicar la web en GitHub Pages (repositorio privado requiere Pro).
- [x] Publicar el `.exe` en GitHub Releases (`v1.0.2`; `v1.0.0` y `v1.0.1` quedan históricas).
- [ ] Verificar la descarga e instalación desde Releases.
- [x] Etiquetar la versión `v1.0.2`.

## 8. Facturación electrónica (SRI)

- [x] Módulo de comprobantes internos.
- [x] Registro de estado, clave de acceso y mensajes.
- [x] Documentación de requisitos externos.
- [ ] Integrar certificado digital y firma XAdES-BES.
- [ ] Implementar envío/recepción contra el SRI.
- [ ] Probar en ambiente de pruebas (1) antes de producción (2).

---

## Orden recomendado para terminar

1. Aplicar `supabase/aplicar-todo.sql` en el panel de Supabase.
2. Crear el administrador inicial y desplegar `admin-usuarios`.
3. Probar el flujo completo con datos reales: producto → compra → venta → caja → reporte.
4. Compilar el instalador y probarlo en otro equipo.
5. Publicar web y Releases; adjuntar capturas a los manuales.
6. Abordar SRI solo con certificado y proveedor de firma disponibles.
