# Manual del administrador

Guía de operación para quien tiene el rol **administrador**: configura el negocio,
gestiona el catálogo, compras, personal, reportes y auditoría.

> Convenciones: moneda USD, fechas `DD/MM/AAAA`, horas en formato 24 h, zona
> horaria `America/Guayaquil`.

---

## 1. Ingreso

1. Abre la aplicación (web o el `.exe`).
2. Escribe tu correo y contraseña.
3. Pulsa **Entrar**.

Si olvidaste la contraseña, usa **¿Olvidaste tu contraseña?** y revisa el correo.
La sesión se mantiene hasta que cierres sesión o venza el token.

### Cambiar contraseña

Menú de usuario (arriba a la derecha) → **Cambiar contraseña**. Se pide la actual y
la nueva (mínimo 8 caracteres).

---

## 2. Dashboard

Es la primera pantalla. Muestra:

- **Ventas de hoy** y su variación frente a ayer.
- **Ventas del mes** y **utilidad estimada**.
- **Productos con stock bajo** (según el umbral configurado).
- **Últimas ventas** y **productos más vendidos**.
- Gráfico de ventas de los últimos días.

Se actualiza solo cuando hay ventas nuevas (Realtime). El botón de recarga fuerza
la actualización si la conexión estuvo caída.

---

## 3. Configuración del negocio

**Configuración** → completa:

| Campo | Ejemplo | Efecto |
| --- | --- | --- |
| Nombre del negocio | Bar Escolar "San José" | Aparece en comprobantes y PDF |
| RUC | 1712345678001 | Datos tributarios del comprobante |
| Dirección | Av. Principal 123 | Comprobantes |
| Teléfono / correo | — | Contacto |
| IVA (%) | 15 | Se aplica en ventas y compras |
| Moneda | USD | Etiqueta de montos |
| Zona horaria | America/Guayaquil | Fechas y reportes |
| Stock bajo | 5 | Umbral de alerta |
| Facturación habilitada | Sí/No | Muestra el módulo de comprobantes |

También puedes subir el **logotipo** (bucket `logos`). Se guarda la URL en
`configuracion_sistema.logo_url`.

Guarda con **Guardar cambios**. Los cambios quedan en auditoría.

---

## 4. Catálogo

### 4.1 Categorías

**Categorías → Nueva categoría**: nombre y descripción. Sirven para filtrar el POS
y los reportes. No se puede repetir el nombre. Desactivar una categoría no borra
sus productos.

### 4.2 Productos

**Imagen del producto**: en el formulario (nuevo o edición) puedes agregar
la foto de tres maneras: **arrastrándola y soltándola** sobre el recuadro,
pulsando **Elegir archivo**, o copiándola al portapapeles y pulsando **Pegar
imagen** (también funciona **Ctrl + V** con el formulario abierto). Se aceptan
PNG, JPG o WebP de hasta **8 MB** por imagen. Verás una vista previa antes de
guardar. Aparece en la tabla de productos y en las tarjetas del punto de venta.
Para quitarla, pulsa **Quitar imagen** y guarda. Al reemplazarla o quitarla, la
foto anterior se elimina del almacenamiento.

**Productos → Nuevo producto**:

| Campo | Obligatorio | Nota |
| --- | --- | --- |
| Código | Sí | Único, por ejemplo `BEB-001` |
| Nombre | Sí | Visible en el POS |
| Categoría | Recomendado | Filtro del POS |
| Precio de compra | Sí | Último costo |
| Precio de venta | Sí | Debe ser ≥ 0 |
| Stock | Sí | Existencias actuales |
| Stock mínimo | Sí | Dispara la alerta |
| Unidad | Sí | unidad, caja, botella… |
| Activo | Sí | Si no, no se vende |

El listado permite buscar, filtrar por categoría, ordenar y ver el margen
(precio de venta − compra). **Editar** abre el mismo formulario; **Desactivar**
oculta el producto del POS sin borrar su historial.

> Para cambiar existencias por conteo físico usa **Inventario → Ajustar**, no la
> edición del producto: así queda el movimiento auditado.

### 4.3 Proveedores

**Proveedores → Nuevo proveedor**: razón social, RUC/identificación, contacto,
teléfono, correo y dirección. Se usan en las compras.

### 4.4 Clientes

**Clientes → Nuevo cliente**: tipo de identificación (cédula, RUC, pasaporte,
consumidor final), número, nombres/apellidos o razón social. La cédula y el RUC
ecuatorianos se validan con el dígito verificador; un número inválido se rechaza.

En el POS se puede vender sin cliente (consumidor final).

---

## 5. Compras

**Compras → Nueva compra**:

1. Elige proveedor y fecha.
2. Agrega productos con cantidad y costo unitario.
3. Escribe el número de comprobante del proveedor (opcional).
4. Ajusta el IVA si corresponde.
5. Revisa el total y pulsa **Confirmar compra**.

Efectos:

- Se crea la compra y su detalle.
- El stock **sube** automáticamente.
- Se actualiza el `precio_compra` del producto.
- Se registra el movimiento de inventario con referencia a la compra.

### Anular una compra

En el historial, **Anular** (solo administrador) pide un motivo. El stock se
revierte y el documento queda en estado `anulada`. No se borra.

---

## 6. Punto de venta

**Ventas** es el POS.

1. Busca por nombre o código, o filtra por categoría.
2. Pulsa un producto para agregarlo al carrito.
3. Ajusta cantidades con **+ / −** o escribiendo el número.
4. Opcional: elige cliente, aplica **descuento** y verifica el IVA.
5. Elige el **método de pago** (efectivo, transferencia, tarjeta).
6. Pulsa **Cobrar**.

El sistema valida stock antes de enviar. Si otro cajero vendió el último producto,
aparece "stock insuficiente" y la venta no se registra.

Al confirmar puedes **Imprimir** el comprobante o descargarlo en **PDF**.

### Historial y anulación

La pestaña de historial lista las ventas con filtros por fecha, cliente, usuario y
estado. **Ver detalle** muestra los ítems. **Anular** (administrador) exige motivo,
devuelve el stock y, si fue en efectivo, registra el egreso en caja.

---

## 7. Caja

### Abrir

**Caja → Abrir caja**: monto inicial en efectivo y observación. Solo puede haber
una caja abierta por usuario.

### Movimientos

Durante el turno puedes registrar **Ingreso** o **Egreso** con monto y descripción
(por ejemplo, cambio de billetes o un pago menor). Cada movimiento queda asociado
a la caja.

### Ventas y gastos

- Las ventas en **efectivo** suman al saldo esperado automáticamente.
- Los gastos pagados en efectivo restan.
- Tarjeta y transferencia no afectan la caja.

### Cerrar

**Cerrar caja**: el sistema muestra el **saldo esperado**; tú escribes el **monto
contado** y una observación. Se guarda la **diferencia** (contado − esperado):

- `0.00`: cuadra.
- Positiva: sobra dinero.
- Negativa: falta dinero; explica en la observación.

El cierre es definitivo para ese turno. Si necesitas seguir operando, abre una
caja nueva.

---

## 8. Inventario

**Inventario** muestra existencias, valor total (stock × costo), alertas y el
historial de movimientos (entrada, salida, ajuste) con su referencia.

### Ajustar existencias

**Ajustar** (solo administrador): elige producto, tipo (entrada/salida), cantidad
y motivo. Ejemplos: merma, conteo físico, producto dañado.

El ajuste:

- actualiza el stock,
- crea un movimiento con `referencia_tipo = 'ajuste'`,
- queda en auditoría.

No uses este ajuste para registrar compras: para eso está **Compras**, que además
actualiza el costo.

---

## 9. Gastos

**Gastos → Nuevo gasto**: categoría (servicios, insumos, mantenimiento…),
descripción, fecha, valor, método de pago y comprobante.

Si el método es **efectivo** y hay caja abierta, se registra el egreso en caja. Los
gastos aparecen en el reporte financiero y reducen la utilidad.

---

## 10. Reportes

**Reportes** permite elegir tipo y rango de fechas:

| Reporte | Contenido |
| --- | --- |
| Ventas | Totales, cantidad, ticket promedio, por día y por método |
| Productos | Más vendidos por unidades e ingresos |
| Compras | Compras por proveedor y periodo |
| Inventario | Existencias, valor y stock bajo |
| Financiero | Ventas − compras − gastos = utilidad estimada |
| Caja | Turnos, esperado, contado y diferencias |

Cada reporte se puede exportar a **PDF** (con encabezado del negocio) o **Excel**.
Los filtros de fecha usan la zona horaria del negocio, no la del servidor.

---

## 11. Usuarios y permisos

**Usuarios** (solo administrador):

- **Nuevo usuario**: nombre, correo, contraseña temporal (8+), rol y, si es
  encargado, permiso de compras.
- **Editar**: cambiar nombre, rol, permiso de compras o estado activo.
- **Restablecer**: envía correo de recuperación.
- **Desactivar**: impide operar sin borrar el historial.

Crear cuentas requiere la Edge Function `admin-usuarios` desplegada. Si no lo está,
la pantalla muestra el aviso y permite enviar el correo de recuperación.

### Roles

| Capacidad | Administrador | Encargado |
| --- | --- | --- |
| Ventas y caja | Sí | Sí |
| Inventario (consulta) | Sí | Sí |
| Ajustes de inventario | Sí | No |
| Clientes | Sí | Sí |
| Productos (editar) | Sí | No |
| Categorías y proveedores | Sí | No |
| Compras | Sí | Solo con permiso |
| Anular compras | Sí | No |
| Gastos | Sí | No |
| Reportes | Sí | No |
| Usuarios y configuración | Sí | No |
| Auditoría | Sí | No |

---

## 12. Auditoría

**Auditoría** lista los cambios en tablas sensibles: quién, cuándo, qué tabla,
operación y los datos anteriores/nuevos. Sirve para investigar diferencias de caja
o cambios de precios. No se puede editar ni borrar desde la interfaz.

---

## 13. Facturación y SRI

**Facturación** prepara un comprobante interno por venta y guarda número, estado y
mensajes. Mientras no exista integración con el SRI, cada PDF se rotula **no
autorizado por el SRI**.

Para emitir facturas electrónicas válidas necesitas certificado digital, firma
XAdES-BES y el web service del SRI (ver `docs/arquitectura.md`, sección 10). El
sistema no simula autorizaciones.

---

## 14. Rutina recomendada

**Al abrir**

1. Revisa el dashboard y las alertas de stock.
2. Abre caja con el fondo inicial.
3. Verifica que los precios estén correctos.

**Durante el día**

1. Registra ventas en el POS.
2. Anota ingresos/egresos de caja con descripción.
3. Registra compras cuando llegue mercadería.

**Al cerrar**

1. Cuenta el efectivo y cierra caja.
2. Revisa la diferencia y explica si no cuadra.
3. Registra gastos del día.
4. Revisa el reporte de ventas.

**Semanal / mensual**

1. Revisa productos más vendidos y stock bajo.
2. Exporta reportes para respaldo.
3. Revisa auditoría si hay anomalías.
4. Verifica que los respaldos de Supabase estén activos.

---

## 15. Buenas prácticas

- Una cuenta por persona; no compartas contraseñas.
- Desactiva a quien deje de trabajar; no borres su usuario.
- No cambies precios a mitad de una venta.
- Anula en lugar de borrar; el historial es tu respaldo.
- Cierra la caja todos los días, incluso si no hubo ventas.
- No uses la `service_role` en ningún archivo del cliente.
