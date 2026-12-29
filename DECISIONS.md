# DECISIONS · Decisiones técnicas

Registro de decisiones con su contexto y consecuencias. Si una decisión cambia, se
agrega una nueva entrada; no se reescribe la historia.

---

## D-01 · Scripts clásicos en lugar de módulos ES

**Contexto:** la aplicación debe abrirse desde `file://` en Electron y desde GitHub
Pages, sin paso de compilación.

**Decisión:** usar `<script>` clásicos, un espacio de nombres global `window.BE` y
`window.Pages`, sin `import`/`export` ni bundler.

**Consecuencias:** funciona en ambos entornos y es fácil de auditar. Se pierde
tree-shaking y hay que cuidar el orden de carga en `index.html`. Las librerías se
cargan antes del código propio.

---

## D-02 · Librerías vendorizadas, sin CDN

**Contexto:** Electron con `file://`, CSP estricta y disponibilidad sin internet
para los archivos estáticos.

**Decisión:** Bootstrap, Bootstrap Icons, Chart.js, jsPDF, AutoTable, SheetJS y
Supabase JS se guardan en `css/vendor` y `js/vendor`.

**Consecuencias:** la interfaz no depende de terceros en tiempo de ejecución y la
CSP puede limitar `script-src` a `'self'`. El repositorio pesa más y las
actualizaciones son manuales.

---

## D-03 · La base de datos es la fuente de verdad

**Contexto:** ocultar botones no impide que alguien llame a la API directamente.

**Decisión:** el cliente nunca escribe stock, totales ni estados críticos. Todo
movimiento pasa por funciones `security definer` (`confirmar_venta`,
`confirmar_compra`, `abrir_caja`, `cerrar_caja`, `registrar_gasto`,
`ajustar_inventario`, etc.) y RLS restringe el resto.

**Consecuencias:** la seguridad no depende de la interfaz. Las funciones deben
validar rol, estado y cantidades, y se prueban en SQL.

---

## D-04 · Dinero con `NUMERIC`, nunca `FLOAT`

**Contexto:** los errores de coma flotante producen descuadres de caja y totales
que no cuadran.

**Decisión:** `NUMERIC(12,2)` para dinero y `NUMERIC(12,3)` para cantidades. En
JavaScript se redondea con `Math.round((n + Number.EPSILON) * 100) / 100`.

**Consecuencias:** los totales coinciden con los de PostgreSQL. Las comparaciones
de igualdad en pruebas usan valores redondeados.

---

## D-05 · Bloqueo pesimista contra la sobreventa

**Contexto:** dos cajeros pueden vender el último producto al mismo tiempo.

**Decisión:** `confirmar_venta` recorre los ítems y hace `SELECT ... FOR UPDATE`
sobre cada producto antes de validar el stock; la venta, el detalle, el movimiento
de inventario y el pago ocurren en una sola transacción.

**Consecuencias:** la segunda transacción espera y falla con "stock insuficiente"
si ya no alcanza. Se sacrifica algo de concurrencia a cambio de exactitud.

---

## D-06 · Migraciones idempotentes y script consolidado

**Contexto:** no hay CLI de Supabase ni credenciales DDL en el entorno; el usuario
aplicará el SQL desde el panel.

**Decisión:** cada migración usa `create table if not exists`,
`create or replace function`, `drop policy if exists` + `create policy`. Un script
`scripts/generar-sql.mjs` concatena todo en `supabase/aplicar-todo.sql`.

**Consecuencias:** se puede ejecutar varias veces sin borrar datos. El archivo
consolidado es generado; la fuente de verdad son las migraciones.

---

## D-07 · Datos demo separados con `es_demo`

**Contexto:** se necesita demostrar el sistema sin mezclar datos ficticios con los
reales.

**Decisión:** categorías, productos, proveedores y clientes de ejemplo llevan
`es_demo = true`. `limpiar_demo.sql` los borra, pero si ya tienen ventas o compras
los desactiva y les quita la marca para no romper el historial.

**Consecuencias:** la limpieza es segura y no deja referencias huérfanas.

---

## D-08 · Roles con `rol_id` y permiso granular de compras

**Contexto:** se pidieron dos roles, con compras opcionales para el encargado.

**Decisión:** `perfiles.rol_id` (1 = administrador, 2 = encargado) y
`perfiles.puede_compras` como permiso adicional. Las funciones `es_admin()` y
`puede_compras()` centralizan la comprobación.

**Consecuencias:** el menú y los botones se adaptan, y RLS/RPC aplican el mismo
criterio. Un encargado con compras habilitadas puede registrar compras pero no
anularlas (eso queda para administración).

---

## D-09 · `service_role` solo en una Edge Function

**Contexto:** crear usuarios requiere la Admin API de Supabase y la clave
`service_role`, que jamás debe llegar al navegador.

**Decisión:** la función `supabase/functions/admin-usuarios` verifica el JWT,
comprueba que el solicitante sea administrador y recién entonces usa
`SUPABASE_SERVICE_ROLE_KEY` en el servidor. El cliente solo invoca la función.

**Consecuencias:** si la función no está desplegada, la creación de usuarios se
bloquea con un mensaje claro; no se implementa un atajo inseguro en el frontend.

---

## D-10 · Electron endurecido

**Contexto:** una app de escritorio con Node habilitado y navegación libre es una
superficie de ataque innecesaria.

**Decisión:** `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`,
`webSecurity: true`, instancia única, bloqueo de `will-navigate` fuera de
`file://`, bloqueo de ventanas nuevas y de `webview`, permisos limitados.

**Consecuencias:** los enlaces externos se abren en el navegador del sistema. No se
usan APIs de Node en el renderer, así que la app es esencialmente la misma web.

---

## D-11 · Router por hash

**Contexto:** `file://` no soporta `history.pushState` con rutas limpias.

**Decisión:** navegación con `#/ruta`, guardas de rol en `App.navegar` y
renderizado por página.

**Consecuencias:** funciona igual en Electron, GitHub Pages y servidor local. Las
URL no son "bonitas", pero son portables.

---

## D-12 · Facturación SRI preparada, no simulada

**Contexto:** la autorización electrónica exige certificado, firma y trámites
externos.

**Decisión:** el módulo crea comprobantes internos en `facturas`, guarda estado,
número y mensajes, y genera un PDF rotulado como **no autorizado por el SRI**. No
se inventan claves de acceso ni estados `autorizada`.

**Consecuencias:** el sistema es honesto sobre lo que hace. La integración real
requiere un servicio de firma y el web service del SRI, documentado en
`docs/arquitectura.md`.

---

## D-13 · Caja por usuario y solo efectivo

**Contexto:** mezclar todas las cajas impide cuadrar turnos.

**Decisión:** cada usuario abre su propia caja; las ventas con método de pago en
efectivo se asocian a la caja abierta. Los pagos con tarjeta o transferencia no
afectan el efectivo.

**Consecuencias:** el cierre compara lo esperado con lo contado por turno. Si no
hay caja abierta, la venta se registra igual pero sin movimiento de caja.

---

## D-14 · Anulaciones como estado, no borrado

**Contexto:** borrar ventas o compras destruye la trazabilidad.

**Decisión:** `anular_venta` y `anular_compra` cambian el estado a `anulada`,
revisten el stock con un movimiento de inventario y, si corresponde, registran el
egreso en caja. El motivo es obligatorio en ventas.

**Consecuencias:** los reportes pueden excluir anuladas sin perder el historial. La
auditoría conserva el cambio.

---

## D-15 · Fechas y zona horaria

**Contexto:** el servidor y el navegador pueden estar en zonas distintas.

**Decisión:** `Intl.DateTimeFormat` con `America/Guayaquil` en el cliente y
`date_trunc(... at time zone 'America/Guayaquil')` en SQL. Los filtros de fecha
envían límites con offset `-05:00`.

**Consecuencias:** "hoy" significa el día del bar, no el del servidor. Los reportes
no se corren de día por un desfase UTC.

---

## D-16 · Realtime con debounce y solo en pantallas relevantes

**Contexto:** escuchar todas las tablas puede recargar la vista mientras el usuario
escribe.

**Decisión:** se escuchan `ventas`, `productos` y `movimientos_caja`; el refresco
se agrupa con debounce (2,2 s) y se omite si la pestaña no está visible o hay un
modal abierto.

**Consecuencias:** el dashboard refleja cambios sin parpadeos ni pérdida de foco.
Las demás pantallas se actualizan al entrar o con el botón de recarga.

---

## D-17 · Pruebas con `node:test` y Playwright

**Contexto:** se necesita verificar lógica y arranque sin un framework pesado.

**Decisión:** pruebas unitarias con el runner nativo de Node (sin dependencias) y
E2E con Playwright contra el servidor estático. Los módulos puros exportan para
Node mediante UMD.

**Consecuencias:** `npm test` es rápido y no requiere navegador. `npm run test:e2e`
verifica la interfaz real en Chromium y un viewport móvil.

---

## D-18 · Actualizaciones sin servicio propio

**Contexto:** los bares no van a descargar un `.exe` nuevo a mano en cada
corrección, y la web publicada tampoco debe quedar desactualizada.

**Decisión:** dos mecanismos independientes.

- **Web:** `js/version.js` (generado) contra `version.json` del mismo origen.
  Sin API de GitHub, sin límites de peticiones y sin claves; caché de 6 horas.
- **Escritorio:** `electron-updater` con proveedor GitHub y `latest.yml`.
  `autoDownload = false`; la descarga y el reinicio los autoriza el usuario.

`npm run dist` sincroniza la versión y `preload.js` expone solo los métodos
necesarios con `contextBridge`; el renderer sigue sin acceso a Node.

**Consecuencias:** publicar una versión exige adjuntar el `.exe`, el `.blockmap`
y `latest.yml` al Release.

---

## D-19 · Identidad visual afroesmeraldeña como sistema, no como decoración

**Contexto:** el proyecto pidió una identidad propia inspirada en Esmeraldas, sin
convertir el sistema administrativo en un afiche.

**Decisión:** un sistema de variables CSS con la paleta solicitada, dos fuentes
libres guardadas dentro del proyecto y cuatro recursos SVG propios. Los nombres de
clases y variables antiguas se conservan como alias. La cultura aparece en el
menú, el logo y el inicio de sesión; las pantallas de trabajo no llevan
decoración. Se evitaron efectos de estilo "galería" (cristal, degradados,
animaciones de scroll) porque una herramienta de uso diario debe ser rápida y
legible. Se documentó en `docs/diseno.md`.

**Consecuencias:** cambiar la paleta es editar `:root`. Los gráficos tienen colores
fijos en JavaScript y hay que actualizarlos a mano. Los elementos culturales deben
ser validados por personas de la comunidad antes de presentarlos como oficiales. El portable no se autoactualiza y el instalador no
está firmado, así que SmartScreen puede advertir.

---

## D-20 · Motivos culturales solo con fuente y procedencia

**Contexto:** se pidió investigar logos y símbolos afros para la aplicación.

**Decisión:** usar únicamente instrumentos, paisajes y artesanías de Esmeraldas que
una fuente documenta (UNESCO, Ministerio de Cultura de Ecuador, Relatos
Esmeraldeños). No usar símbolos adinkra, kente ni la bandera panafricana: son de
otras regiones de África o de movimientos políticos, y atribuirlos a Esmeraldas
sería una falsa identificación. Las imágenes de referencia son de Wikimedia Commons
con licencia abierta; se revisaron visualmente y se registraron sus créditos.

**Consecuencias:** la licencia CC BY-SA de las fotos no es compatible de forma
automática con el código marcado como UNLICENSED; queda pendiente de revisión con
el tutor. Los textos culturales deben validarlos personas de la comunidad.

---

## D-21 · Imagen de producto hasta 8 MB, con arrastrar, pegar o elegir archivo

**Contexto:** el bucket `productos` limitaba las fotos a 2 MB y el formulario solo
ofrecía un selector de archivo. En la práctica la foto suele estar en el
explorador o copiada en el portapapeles (captura, imagen de la web).

**Decisión:** subir el límite del bucket `productos` a 8 MB mediante la migración
no destructiva `009_imagen_8mb.sql` (`on conflict do update`; no toca archivos ni
datos) y validar tipo y tamaño en el cliente antes de subir. El recuadro del
formulario de producto acepta arrastrar y soltar, el botón «Pegar imagen» y
Ctrl + V. En la web se usa `navigator.clipboard.read()`; en Electron se añadió el
canal IPC `portapapeles:leer-imagen`, que lee la imagen con el módulo `clipboard`
y la devuelve como PNG en base64, porque la app solo concede al renderer los
permisos `clipboard-sanitized-write` y `fullscreen`.

**Consecuencias:** la subida sigue ocurriendo al guardar el producto, con la
misma ruta UUID en Storage y el mismo borrado de la foto anterior. El límite del
logotipo (bucket `logos`, 2 MB) no cambia. La migración 009 debe aplicarse en
Supabase antes de subir imágenes de más de 2 MB en producción.

