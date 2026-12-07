# Seguridad

Modelo de seguridad de Bar Escolar: qué se protege, dónde y con qué. Está escrito
para que puedas defenderlo en una revisión técnica.

---

## 1. Principio central

> La interfaz no es la seguridad.

Ocultar un botón no impide que alguien llame a la API con la publishable key. Por
eso los permisos se aplican **tres veces**:

1. **Navegación**: el router no muestra rutas que el rol no puede usar.
2. **Acciones**: los botones se pintan según el rol.
3. **Base de datos**: RLS y funciones `security definer` vuelven a comprobar el rol.
   Esta es la que realmente manda.

---

## 2. Claves y secretos

| Clave | Dónde vive | Se puede publicar |
| --- | --- | --- |
| `anon` / `publishable` | `js/config.js` | Sí, por diseño |
| `service_role` | Solo Edge Function (servidor) | **Nunca** |
| Contraseña de base de datos | Fuera del repositorio | **Nunca** |
| Certificado SRI | Fuera del repositorio | **Nunca** |

La publishable key solo permite lo que RLS autorice. La `service_role` salta RLS:
si se filtra, cualquiera puede leer y borrar todo.

`tests/estructura.test.js` falla si detecta `service_role` o un JWT de servicio en
los archivos del cliente.

---

## 3. Row Level Security

RLS está activo en **todas** las tablas. Resumen:

| Tabla | Administrador | Encargado |
| --- | --- | --- |
| `perfiles` | Todo | Solo su fila |
| `categorias`, `productos`, `proveedores` | Todo | Lectura |
| `clientes` | Todo | Lectura, alta y edición de los suyos |
| `ventas`, `detalle_ventas`, `pagos` | Todo | Solo sus ventas |
| `compras`, `detalle_compras` | Todo | Lectura si `puede_compras` |
| `caja`, `movimientos_caja` | Todo | Solo sus turnos |
| `movimientos_inventario` | Lectura | Lectura |
| `gastos` | Todo | Sin acceso |
| `facturas` | Todo | Solo las de sus ventas |
| `auditoria` | Lectura | Sin acceso |
| `configuracion_sistema` | Todo | Lectura |

Un encargado no puede cambiar precios, borrar productos ni ver la auditoría.
Aunque construya la petición a mano, PostgreSQL la rechaza.

### 3.1 Privilegios de tabla y RLS

RLS decide **qué filas** se ven, pero no sustituye al privilegio de tabla: si al rol
`authenticated` le falta `SELECT`, PostgreSQL responde `42501 permission denied`
antes de evaluar las políticas. `007_permisos.sql` cubre las dos capas:

- concede `select/insert/update/delete` a `authenticated` y `service_role`;
- retira todo acceso directo a `anon`;
- fija `alter default privileges` para tablas y secuencias futuras.

Comprobado con usuarios reales contra el proyecto:

| Intento del encargado | Resultado |
| --- | --- |
| Leer `gastos` o `auditoria` | `200 []` (no ve filas) |
| Insertar en `gastos` o `auditoria` | `403` RLS |
| Cambiar `configuracion_sistema` | `200 []`, valor intacto |
| Ponerse `rol_id = 1` | `200 []`, rol intacto |
| Insertar producto | `403` RLS |
| Rol anónimo sin sesión | `401` |

### 3.2 Registro público

El alta de cuentas está **deshabilitada** en el proyecto
(`disable_signup = true`). Las cuentas se crean solo desde la pantalla de Usuarios
(Edge Function con `service_role`) o desde el panel de Supabase. Si se dejara
abierto, cualquiera con la clave publicable podría registrarse y obtener un perfil
de encargado.

Comprobado: `POST /auth/v1/signup` responde `422 signup_disabled`. El inicio de
sesión y la recuperación de contraseña siguen funcionando.

---

## 4. Funciones transaccionales

Operaciones sensibles solo existen como `security definer` con
`set search_path = public, pg_temp`:

- `confirmar_venta`, `anular_venta`
- `confirmar_compra`, `anular_compra`
- `abrir_caja`, `registrar_movimiento_caja`, `cerrar_caja`
- `registrar_gasto`
- `ajustar_inventario`

Cada una:

- verifica que el perfil exista y esté activo,
- comprueba el rol cuando corresponde,
- valida cantidades y montos contra restricciones `check`,
- calcula precios y totales en el servidor (nunca confía en el cliente),
- bloquea filas con `for update` antes de tocar stock.

### Por qué esto evita la sobreventa

```sql
select stock into v_stock from public.productos where id = v_producto for update;
if v_stock < v_cantidad then raise exception 'Stock insuficiente...'; end if;
```

Dos transacciones simultáneas se serializan sobre esa fila. La segunda ve el stock
ya descontado y falla.

### Por qué esto evita el fraude de precios

El cliente envía `{producto_id, cantidad}`. El precio se lee de `productos` dentro
de la función. Cambiar el JSON en el navegador no cambia el total.

---

## 5. Autenticación

- Supabase Auth emite el JWT; el cliente lo renueva solo.
- La sesión se guarda en `localStorage`. Cerrar sesión la elimina.
- "Recordar mi correo" guarda **solo el correo**, nunca la contraseña.
- Un usuario desactivado (`perfiles.activo = false`) no puede operar aunque su JWT
  siga vigente: las funciones lo comprueban en cada llamada.
- El registro público, si está habilitado en Supabase, crea encargados. Para
  cerrarlo: **Authentication → Providers → Email → Disable signups**.

---

## 6. Edge Function `admin-usuarios`

Crear cuentas exige la Admin API con `service_role`. El flujo es:

```mermaid
sequenceDiagram
    participant C as Cliente
    participant F as Edge Function
    participant A as Auth Admin API
    C->>F: POST + Bearer JWT
    F->>A: getUser(JWT)
    F->>F: perfiles.rol_id == 1 y activo
    alt no es admin
        F-->>C: 403
    else es admin
        F->>A: createUser (service_role)
        F-->>C: 200
    end
```

La clave de servicio **nunca** sale del servidor. Si la función no está desplegada,
la app no inventa un atajo inseguro: muestra el error y ofrece recuperación por
correo.

---

## 7. CSP y superficie del navegador

`index.html` declara:

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://*.supabase.co;
connect-src 'self' https://*.supabase.co wss://*.supabase.co;
font-src 'self';
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

Consecuencias:

- Sin `eval`, sin scripts inline, sin CDN.
- Todo evento se conecta con `addEventListener`.
- `frame-ancestors 'none'` evita clickjacking.
- Las peticiones solo van al propio origen y a Supabase.

---

## 8. Endurecimiento de Electron

`main.js`:

- `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`,
  `webSecurity: true`.
- Instancia única (evita dos cajas abiertas en paralelo).
- `will-navigate` bloquea salir de `file://`; los enlaces externos se abren en el
  navegador del sistema.
- `setWindowOpenHandler` deniega ventanas nuevas.
- `will-attach-webview` bloquea `webview`.
- `setPermissionRequestHandler` solo permite portapapeles y pantalla completa.
- DevTools deshabilitado en producción.
- `preload.js` usa `contextBridge` con seis métodos acotados; no expone
  `ipcRenderer` ni `require`. Los canales IPC son fijos
  (`app:version`, `actualizacion:estado|comprobar|descargar|instalar`).
- `electron-updater` verifica el `sha512` publicado en `latest.yml` antes de
  instalar; la descarga y el reinicio los autoriza el usuario.

El renderer es el mismo código que la web: no tiene acceso a Node ni al sistema de
archivos.

---

## 9. Datos y respaldos

- Dinero en `NUMERIC(12,2)`; sin errores de coma flotante.
- Borrados lógicos: ventas y compras se **anulan**, no se eliminan.
- Auditoría de altas, cambios y bajas en tablas sensibles, con `datos_anteriores`
  y `datos_nuevos` en `jsonb`.
- Respaldos: Supabase → Database → Backups (según plan) o `pg_dump`.
- Un respaldo con datos reales **no** se versiona.

---

## 10. Riesgos residuales y mitigaciones

| Riesgo | Mitigación |
| --- | --- |
| Fuga de la `service_role` | Solo existe en el servidor de la Edge Function; nunca en el repo ni en el cliente |
| Fuerza bruta al login | Rate limiting de Supabase Auth; contraseña mínima de 8 caracteres |
| Usuario con contraseña débil | La interfaz exige 8+; se recomienda política interna |
| Dispositivo compartido | Cerrar sesión al terminar; "recordar correo" no guarda contraseña |
| Repositorio privado mal configurado | Revisar colaboradores y tokens; no commitear `.env` |
| Instalador sin firma | SmartScreen puede advertir; firmar con certificado de código cuando sea posible |
| Phishing | Educar al personal: la app no pide contraseña por correo |

---

## 11. Lista de verificación antes de producción

- [x] `service_role` ausente del repositorio y del cliente.
- [x] RLS activo en las 19 tablas (verificado en Supabase).
- [x] Privilegios de tabla para `authenticated` y `service_role` (007).
- [x] Registro público deshabilitado (verificado: `422 signup_disabled`).
- [x] Primer administrador creado y contraseña fuerte.
- [x] Edge Function desplegada (o flujo alternativo documentado).
- [ ] Respaldos configurados y **probada** una restauración.
- [ ] Variables y correos revisados; sin datos de prueba en producción.
- [ ] HTTPS en el hosting (GitHub Pages lo da por defecto).
- [ ] Política de contraseñas comunicada al personal.
