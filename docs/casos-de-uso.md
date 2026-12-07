# Casos de uso

Actores, casos principales y flujos. Sirve como referencia funcional y como base
para la defensa del proyecto.

---

## 1. Actores

| Actor | Descripción |
| --- | --- |
| **Administrador** | Dueño o responsable del bar. Acceso total. |
| **Encargado** | Personal de atención. Operación diaria, sin configuración crítica. |
| **Encargado con compras** | Encargado con el permiso adicional `puede_compras`. |
| **Supabase** | Sistema externo: Auth, base de datos, Storage. |
| **SRI** | Sistema externo de facturación (integración futura). |

---

## 2. Diagrama de casos de uso

```mermaid
flowchart LR
    A([Administrador])
    E([Encargado])
    S[(Supabase)]
    R[(SRI)]

    A --> CU1[Iniciar sesión]
    E --> CU1
    A --> CU2[Gestionar catálogo]
    A --> CU3[Gestionar usuarios]
    A --> CU4[Registrar compras]
    E --> CU5[Vender]
    E --> CU6[Abrir y cerrar caja]
    A --> CU6
    E --> CU7[Consultar inventario]
    E --> CU8[Registrar clientes]
    A --> CU9[Registrar gastos]
    A --> CU10[Ver reportes]
    A --> CU11[Consultar auditoría]
    A --> CU12[Configurar negocio]
    A --> CU13[Preparar comprobante]
    CU1 --> S
    CU5 --> S
    CU13 -.-> R
```

---

## 3. Casos principales

### CU-01 · Iniciar sesión

| Campo | Detalle |
| --- | --- |
| Actor | Administrador, encargado |
| Precondición | Cuenta creada y perfil activo |
| Flujo | Ingresa correo y contraseña → Supabase Auth valida → se carga el perfil → el router muestra el dashboard |
| Alternativa | Credenciales inválidas → mensaje de error; cuenta inactiva → acceso denegado |
| Postcondición | Sesión activa con rol aplicado |

### CU-02 · Vender en el punto de venta

| Campo | Detalle |
| --- | --- |
| Actor | Encargado, administrador |
| Precondición | Caja abierta (recomendado), productos con stock |
| Flujo | Busca producto → agrega al carrito → ajusta cantidades → elige cliente y método de pago → cobra |
| Interno | `confirmar_venta` bloquea filas, valida stock, crea venta/detalle/pago, descuenta inventario y mueve caja si es efectivo |
| Alternativa | Stock insuficiente → error y no se registra nada |
| Postcondición | Venta numerada, stock actualizado, comprobante disponible |

### CU-03 · Abrir caja

| Campo | Detalle |
| --- | --- |
| Actor | Encargado, administrador |
| Precondición | Sin caja abierta para ese usuario |
| Flujo | Ingresa monto inicial y observación → confirma |
| Alternativa | Ya hay caja abierta → error |
| Postcondición | Turno abierto con movimiento de apertura |

### CU-04 · Cerrar caja

| Campo | Detalle |
| --- | --- |
| Actor | Dueño del turno |
| Precondición | Caja abierta |
| Flujo | Cuenta efectivo → ingresa monto contado → observación → confirma |
| Interno | Calcula saldo esperado y diferencia; cierra el turno |
| Postcondición | Turno cerrado con diferencia registrada |

### CU-05 · Registrar compra

| Campo | Detalle |
| --- | --- |
| Actor | Administrador o encargado con `puede_compras` |
| Precondición | Proveedor y productos existentes |
| Flujo | Elige proveedor → agrega productos con costo → confirma |
| Interno | `confirmar_compra` crea documento, sube stock y actualiza costo |
| Postcondición | Stock disponible para vender |

### CU-06 · Anular venta

| Campo | Detalle |
| --- | --- |
| Actor | Administrador (o dueño de la venta según política) |
| Precondición | Venta confirmada |
| Flujo | Selecciona venta → escribe motivo → confirma |
| Interno | Estado `anulada`, stock devuelto, egreso de caja si fue efectivo |
| Postcondición | Venta conservada en historial, fuera de totales |

### CU-07 · Ajustar inventario

| Campo | Detalle |
| --- | --- |
| Actor | Administrador |
| Precondición | Producto existente |
| Flujo | Elige producto, tipo, cantidad y motivo |
| Interno | `ajustar_inventario` actualiza stock y crea movimiento auditado |
| Postcondición | Existencias corregidas con trazabilidad |

### CU-08 · Gestionar usuarios

| Campo | Detalle |
| --- | --- |
| Actor | Administrador |
| Precondición | Edge Function desplegada (o alternativa por correo) |
| Flujo | Nuevo usuario → correo, contraseña, rol, permiso de compras → crea |
| Interno | Edge Function valida el JWT del administrador y usa `service_role` en el servidor |
| Alternativa | Función no desplegada → aviso y enlace de recuperación |
| Postcondición | Cuenta y perfil creados con el rol elegido |

### CU-09 · Registrar gasto

| Campo | Detalle |
| --- | --- |
| Actor | Administrador |
| Flujo | Categoría, descripción, valor, método y comprobante |
| Interno | Si es efectivo, egreso en caja |
| Postcondición | Gasto en el reporte financiero |

### CU-10 · Consultar reportes

| Campo | Detalle |
| --- | --- |
| Actor | Administrador |
| Flujo | Elige tipo y fechas → aplica → revisa → exporta PDF/Excel |
| Postcondición | Documento descargado con datos reales |

### CU-11 · Preparar comprobante

| Campo | Detalle |
| --- | --- |
| Actor | Administrador |
| Flujo | Elige venta → prepara comprobante → descarga PDF |
| Restricción | El PDF indica **no autorizado por el SRI** |
| Postcondición | Registro en `facturas` con estado interno |

---

## 4. Reglas de negocio

| Código | Regla |
| --- | --- |
| RN-01 | El stock nunca puede ser negativo. |
| RN-02 | El precio y el total se calculan en el servidor, no en el cliente. |
| RN-03 | Un usuario solo puede tener una caja abierta. |
| RN-04 | Solo las ventas en efectivo afectan la caja. |
| RN-05 | Una venta o compra anulada no se borra: cambia de estado. |
| RN-06 | El descuento no puede superar el subtotal. |
| RN-07 | El encargado no modifica precios, stock ni configuración. |
| RN-08 | Las compras del encargado requieren `puede_compras`. |
| RN-09 | La numeración de ventas y compras es secuencial y única. |
| RN-10 | Las fechas de reporte usan la zona horaria del negocio. |
| RN-11 | Los datos demo se marcan y se pueden retirar sin romper historial. |
| RN-12 | La facturación electrónica no se marca como autorizada sin el SRI. |

---

## 5. Escenarios de ejemplo

### Escenario A · Un día de operación

1. 07:00 · El administrador abre caja con $20.
2. 07:15 · Llega mercadería: registra una compra; el stock sube.
3. 08:00 · Los estudiantes empiezan a comprar; el encargado vende en efectivo.
4. 12:30 · Una venta se cobró dos veces; el administrador la anula con motivo.
5. 14:00 · Se paga un servicio básico en efectivo; se registra como gasto.
6. 17:00 · El encargado cuenta el efectivo y cierra caja; diferencia $0.00.
7. 17:10 · El administrador revisa el reporte del día y exporta el PDF.

### Escenario B · Dos cajeros y el último producto

1. Queda 1 unidad de jugo.
2. Cajero A y cajero B lo agregan al mismo tiempo.
3. A cobra primero: stock 0.
4. B cobra: PostgreSQL devuelve "stock insuficiente".
5. B quita el producto o lo cambia; no hay sobreventa ni stock negativo.

### Escenario C · Cambio de personal

1. El administrador crea la cuenta del nuevo encargado.
2. Le asigna rol encargado, sin permiso de compras.
3. Al terminar el contrato, lo **desactiva** (no lo borra).
4. El historial de ventas y caja se conserva íntegro.

---

## 6. Fuera de alcance

- Facturación electrónica autorizada por el SRI (requiere certificado y firma).
- Pagos con tarjeta integrados a un procesador (solo se registra el método).
- Multi-sucursal con inventarios separados.
- Aplicación móvil nativa (la web es responsive).
- Actualizaciones automáticas del `.exe`.
- Contabilidad formal con plan de cuentas.
