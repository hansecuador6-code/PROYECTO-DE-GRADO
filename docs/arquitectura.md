# Arquitectura

Documento de referencia técnica: cómo se organiza Bar Escolar, qué capa hace cada
cosa y por qué. Las decisiones puntuales están en [DECISIONS.md](../DECISIONS.md).

---

## 1. Vista general

Bar Escolar es una aplicación **cliente–servidor** sin backend propio. El cliente
(web o escritorio) habla directamente con Supabase a través de HTTPS; toda la
autoridad vive en PostgreSQL: Row Level Security, funciones transaccionales y
disparadores.

```mermaid
flowchart TB
    subgraph Clientes
        W["Navegador<br/>GitHub Pages / servidor estático"]
        E["Windows<br/>Electron .exe"]
    end

    subgraph Supabase
        A["Auth<br/>JWT + usuarios"]
        P["PostgREST<br/>API REST automática"]
        D[("PostgreSQL<br/>19 tablas · RLS · RPC")]
        S["Storage<br/>documentos · logos"]
        F["Edge Function<br/>admin-usuarios"]
    end

    W -->|HTTPS| A
    W -->|HTTPS| P
    W -->|HTTPS| S
    E -->|HTTPS| A
    E -->|HTTPS| P
    E -->|HTTPS| S
    P --> D
    A --> D
    D -->|trigger auth.users| D
    F -->|service_role, solo servidor| A
    F --> D
    W -.->|invoca con JWT| F
    E -.->|invoca con JWT| F
```

No existe servidor intermedio que pueda caerse o que haya que administrar. El
precio es que **toda la seguridad debe estar en la base de datos**, no en la
interfaz.

---

## 2. Capas del cliente

```
index.html            shell estático: login, sidebar, topbar, contenedores, CSP
js/config.js          URL + publishable key
js/supabaseClient.js  cliente único (window.supabaseClient)
js/core/              lógica transversal
  formato.js          dinero, fechas, escape HTML, cédula/RUC
  carrito.js          lógica pura del carrito (probada en Node)
  ui.js               toasts, modales, paginación, PDF/Excel, estados vacíos
  auth.js             sesión, perfil, rol, contraseña
js/pages/*.js         un módulo por pantalla; contrato Pages.<ruta>.render(cont)
js/app.js             router por hash, guardas de rol, shell, realtime
js/actualizaciones.js aviso de versión y estados del actualizador
js/version.js         versión generada desde package.json
main.js               proceso principal de Electron (hardening)
preload.js            puente contextBridge para actualizaciones
version.json          última versión publicada (aviso web)
```

### Contrato de página

Cada archivo de `js/pages/` registra:

```js
window.Pages.ventas = {
  async render(contenedor) { /* pinta y conecta eventos */ },
};
```

El router (`js/app.js`) decide si el rol puede entrar, limpia el contenedor,
invoca `render` y marca el ítem activo del menú. No hay framework: el DOM se
construye con plantillas de cadena y `addEventListener`. La CSP prohíbe
`unsafe-inline`, así que **no se usa `onclick` en el HTML**.

### Por qué scripts clásicos

`file://` (Electron empaquetado) no admite módulos ES con la misma naturalidad que
un servidor, y GitHub Pages no ejecuta ningún paso de build. Los scripts clásicos
con espacios de nombres globales (`window.BE`, `window.Pages`) funcionan en ambos
sin bundler. Ver `DECISIONS.md` D-01.

---

## 3. Capas de la base de datos

| Objeto | Responsabilidad |
| --- | --- |
| Tablas | Estado normalizado; restricciones `check`, claves foráneas, índices |
| RLS | Quién puede leer/escribir cada fila según `perfiles.rol_id` |
| RPC `security definer` | Operaciones atómicas: vender, comprar, abrir/cerrar caja, gasto, ajuste, anulación |
| Disparadores | Perfil automático al registrarse, auditoría, marcas de tiempo |
| Vistas `security_invoker` | Consultas de reporte que respetan RLS |
| Secuencias | Numeración `V-000001`, `C-000001` |

### Por qué RPC y no escrituras directas

Una venta toca cinco tablas (venta, detalle, pago, inventario, caja) y debe ser
atómica. Si el cliente pudiera escribir `productos.stock`, cualquiera con la
publishable key podría alterar existencias. Por eso:

- El cliente **solo** puede `select` en la mayoría de tablas.
- Las escrituras críticas pasan por funciones que validan rol, bloquean filas con
  `for update` y calculan totales en el servidor.
- El cliente envía `producto_id` y `cantidad`; **nunca** precios ni totales.

---

## 4. Flujo de venta

```mermaid
sequenceDiagram
    actor C as Cajero
    participant UI as POS (ventas.js)
    participant API as PostgREST
    participant DB as PostgreSQL

    C->>UI: agrega productos y cobra
    UI->>UI: valida stock local y calcula vista previa
    UI->>API: rpc confirmar_venta(items, metodo, cliente, descuento, iva)
    API->>DB: begin
    DB->>DB: verifica perfil activo
    loop cada ítem
        DB->>DB: select producto for update
        DB->>DB: valida stock suficiente
    end
    DB->>DB: insert venta + detalle + pago
    DB->>DB: descuenta stock + movimientos_inventario
    alt método es efectivo y hay caja abierta
        DB->>DB: insert movimiento_caja (venta)
    end
    DB->>DB: commit
    DB-->>API: venta creada (id, numero, total)
    API-->>UI: resultado
    UI->>C: comprobante, PDF o impresión
```

Si dos cajeros venden el último producto a la vez, la segunda transacción espera
el bloqueo y falla con `stock insuficiente`. No hay sobreventa.

---

## 5. Flujo de compra

```mermaid
sequenceDiagram
    actor A as Administrador / encargado con permiso
    participant UI as Compras
    participant DB as PostgreSQL

    A->>UI: proveedor + productos + costos
    UI->>DB: rpc confirmar_compra(...)
    DB->>DB: valida rol (admin o puede_compras)
    DB->>DB: insert compra + detalle
    DB->>DB: suma stock y actualiza precio_compra
    DB->>DB: registra movimientos de entrada
    DB-->>UI: compra confirmada
```

La anulación revierte el stock y deja el documento en estado `anulada`; no se
borra nada.

---

## 6. Flujo de caja

```mermaid
stateDiagram-v2
    [*] --> Cerrada
    Cerrada --> Abierta: abrir_caja(monto_inicial)
    Abierta --> Abierta: ingreso / egreso / venta efectivo / gasto efectivo
    Abierta --> Cerrada: cerrar_caja(monto_contado)
    Cerrada --> [*]
```

- Un usuario no puede tener dos cajas abiertas (índice único parcial).
- El saldo esperado es `monto_inicial + ingresos + ventas efectivo − egresos − gastos efectivo`.
- Al cerrar se guarda el contado, la diferencia y la observación.
- Las ventas con tarjeta o transferencia no mueven la caja.

---

## 7. Autenticación y autorización

```mermaid
flowchart LR
    L[Login] --> A[Supabase Auth]
    A -->|JWT| C[Cliente]
    A -->|trigger| P[perfiles<br/>rol_id 1/2]
    C -->|cada consulta| R[RLS]
    R -->|es_admin / puede_compras| D[(Datos)]
```

- El JWT se renueva automáticamente; la sesión persiste en `localStorage`.
- `perfiles` es la fuente del rol. Una cuenta sin perfil activo no opera.
- La interfaz oculta rutas y botones, pero RLS y las RPC vuelven a comprobar el rol.
- Desactivar un usuario (`activo = false`) le impide operar aunque tenga JWT válido,
  porque las funciones lo verifican.

### Creación de usuarios

Crear cuentas requiere la Admin API con `service_role`, que no puede vivir en el
navegador. La Edge Function `admin-usuarios`:

1. recibe el JWT del solicitante,
2. comprueba que sea administrador activo,
3. recién entonces usa `SUPABASE_SERVICE_ROLE_KEY` en el servidor.

Si la función no está desplegada, la pantalla de Usuarios lo informa y ofrece el
envío de correo de recuperación como alternativa manual.

---

## 8. Realtime

Se suscribe a cambios de `ventas`, `productos` y `movimientos_caja`. El refresco
se agrupa con debounce (2,2 s) y se omite si la pestaña está oculta o hay un modal
abierto. El objetivo es que el dashboard y el inventario reflejen la operación sin
recargar la vista mientras alguien escribe.

---

## 9. Despliegue

```mermaid
flowchart LR
    G[Repositorio GitHub] -->|Pages| P[Web estática]
    G -->|Release| X[Instalador .exe]
    P --> S[Supabase]
    X --> S
    S --> DB[(PostgreSQL)]
```

| Canal | Cómo se publica | Notas |
| --- | --- | --- |
| Web | GitHub Pages sobre la rama `main` | Repositorio privado requiere plan Pro |
| Escritorio | `npm run dist` → `dist/Bar Escolar Setup x.y.z.exe` | Se adjunta a GitHub Releases |
| Backend | SQL Editor de Supabase | `supabase/aplicar-todo.sql` |

El cliente no necesita variables de entorno: `js/config.js` contiene la URL y la
publishable key, que son públicas por diseño.

---

## 10. Facturación electrónica (SRI) — alcance real

El sistema **prepara** comprobantes internos y guarda su estado. No simula
autorizaciones.

Para emitir facturas electrónicas válidas en Ecuador se necesita, fuera de este
repositorio:

1. RUC activo y establecimiento habilitado en el SRI.
2. Certificado digital de firma electrónica (archivo `.p12` y su clave).
3. Generación del XML según ficha técnica vigente (versión de comprobante).
4. Firma XAdES-BES.
5. Envío al web service de recepción y consulta de autorización.
6. Almacenamiento del XML autorizado y del RIDE.

El módulo deja el modelo listo (`facturas` con `estado`, `clave_acceso`,
`xml_url`, `mensaje_sri`) y rotula cada PDF como **no autorizado por el SRI**
mientras no exista el paso de firma. La integración real debe hacerse con un
proveedor de firma o un servicio autorizado, y probarse primero en el ambiente de
pruebas del SRI.

---

## 11. Límites conocidos

- No hay backend propio: la lógica de negocio vive en SQL. Cambiar una regla
  implica una migración, no un despliegue de servidor.
- El cliente carga librerías vendorizadas; actualizarlas es manual.
- GitHub Pages no sirve para repositorios privados sin plan Pro.
- El instalador no está firmado con certificado de código; Windows puede mostrar
  el aviso de SmartScreen.
- La facturación electrónica depende de trámites y certificados externos.
