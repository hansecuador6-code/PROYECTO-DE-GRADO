# Manual del encargado

Guía para el personal que atiende el bar: vender, cobrar, manejar la caja, revisar
inventario y registrar clientes. El encargado **no** administra usuarios,
configuración ni precios.

> Si tu usuario tiene además el permiso de **compras**, verás también ese módulo.
> Todo lo demás de este manual aplica igual.

---

## 1. Ingreso

1. Abre la aplicación.
2. Escribe tu correo y contraseña.
3. Pulsa **Entrar**.

Verás el menú con: Dashboard, Ventas, Caja, Inventario, Clientes y Productos
(solo consulta). Si algo no aparece, es porque tu rol no lo permite.

### Cambiar contraseña

Menú de usuario (arriba a la derecha) → **Cambiar contraseña**. Necesitas la
actual y una nueva de al menos 8 caracteres.

---

## 2. Antes de vender: abrir caja

**Caja → Abrir caja**:

- **Monto inicial**: el efectivo con el que empiezas (fondo para cambio).
- **Observación**: opcional, por ejemplo "turno mañana".

Pulsa **Abrir caja**. Solo puedes tener una caja abierta a la vez.

> Si ya hay una caja abierta tuya, ciérrala antes de abrir otra. Si es de otro
> usuario, no la toques: cada quien cierra la suya.

---

## 3. Vender

Entra a **Ventas**. La pantalla tiene dos partes: catálogo (izquierda) y carrito
(derecha). En el celular se apilan.

### Agregar productos

- Escribe en el buscador por nombre o código.
- O filtra por categoría.
- Pulsa el producto para agregarlo.

Cada producto muestra nombre y precio. Si no tiene stock, no se puede agregar.

### Ajustar el carrito

- **+ / −** cambia la cantidad de a uno.
- El número central se puede escribir directamente.
- La **papelera** quita el producto.
- **Vaciar** deja el carrito en cero (pide confirmación).

El sistema no deja superar el stock disponible. Si intentas, avisa cuánto queda.

### Cliente, descuento e IVA

- **Nombre del cliente**: si el cliente no está registrado, escribe su nombre en el
  campo bajo el selector. Aparece en el comprobante y en el historial de ventas.
- **Cliente**: opcional. Sin cliente se registra como consumidor final. Para
  asignar uno, búscalo por nombre o identificación.
- **Descuento**: monto en dólares sobre el subtotal. No puede superar el subtotal.
- **IVA**: se aplica según la configuración del negocio (por ejemplo 15 %). Se
  calcula sobre el subtotal menos el descuento.

### Cobrar

1. Elige el **método de pago**: efectivo, transferencia o tarjeta.
2. Verifica el total.
3. Pulsa **Cobrar**.

Si todo está bien, aparece la confirmación con el número de venta. Desde ahí
puedes **Imprimir** o descargar el **PDF**.

> Si aparece "stock insuficiente", alguien más vendió ese producto mientras
> armabas el carrito. Quita el producto o ajusta la cantidad y vuelve a cobrar.
> La venta no se registró.

---

## 4. Caja durante el turno

En **Caja** ves tu turno abierto, el monto inicial, los movimientos y el saldo
esperado en vivo.

### Registrar ingreso o egreso

- **Ingreso**: dinero que entra a la caja y no es una venta (por ejemplo, cambio
  que trae el administrador).
- **Egreso**: dinero que sale y no es un gasto formal (por ejemplo, compra menor
  de insumos).

Pide monto y descripción. Sé específico: "compra de fundas" es mejor que "varios".

Las ventas en efectivo y los gastos en efectivo se registran solos; no los anotes
a mano.

### Consultar movimientos

La tabla muestra tipo, monto, descripción, hora y usuario. Al final, el resumen:

```
Monto inicial + Ingresos + Ventas efectivo − Egresos − Gastos efectivo = Saldo esperado
```

---

## 5. Cerrar caja

Al terminar el turno: **Cerrar caja**.

1. Cuenta el efectivo físico.
2. Escribe el **monto contado**.
3. Agrega una **observación** si hay diferencia.
4. Confirma.

El sistema calcula la **diferencia**:

| Diferencia | Significado | Qué hacer |
| --- | --- | --- |
| `0.00` | Cuadra perfecto | Nada |
| Positiva | Sobra dinero | Revisa si faltó registrar un egreso |
| Negativa | Falta dinero | Revisa vueltos y ventas; explica en la observación |

El cierre es definitivo. Si necesitas seguir vendiendo, abre una caja nueva.

> Nunca cierres la caja de otra persona. Si tu compañero se fue sin cerrar, avisa
> al administrador.

---

## 6. Consultar inventario

**Inventario** muestra:

- Productos con existencias y su valor.
- **Alertas** de stock bajo.
- Historial de movimientos (entradas por compra, salidas por venta, ajustes).

El encargado **no** puede ajustar existencias. Si un producto aparece con stock
equivocado, avisa al administrador para que haga el ajuste con su motivo.

---

## 7. Clientes

**Clientes** permite:

- Buscar por nombre o identificación.
- **Nuevo cliente**: tipo de identificación, número, nombres/apellidos o razón
  social, teléfono, correo y dirección.
- Editar los clientes que registraste.
- Ver el historial de compras del cliente.

La cédula y el RUC se validan: si el número no es válido, el sistema no guarda.
Para ventas ocasionales no hace falta crear cliente.

---

## 8. Consultar productos

**Productos** está en modo consulta: puedes buscar y ver precio, categoría y
stock. **No** puedes crear, editar ni desactivar. Si un precio está mal, avisa al
administrador.

---

## 9. Compras (solo si tienes el permiso)

Si el administrador te habilitó **puede_compras**, verás el módulo **Compras**:

1. **Nueva compra**: proveedor, fecha, productos, cantidades y costos.
2. Revisa el total y confirma.
3. El stock sube automáticamente.

No puedes **anular** compras; eso queda para el administrador. Si te equivocaste,
avísale de inmediato.

---

## 10. Preguntas frecuentes

**No veo el menú de Reportes ni Usuarios.**
Es correcto: son funciones de administrador.

**Me equivoqué en una venta.**
Avísale al administrador para que la anule. Tú no puedes anular ventas ajenas. Si
la venta es tuya y la pantalla lo permite, anúlala con motivo; si no, no la borres.

**El sistema dice "stock insuficiente" pero veo el producto.**
Alguien más lo vendió o el stock está desactualizado. Recarga la pantalla; si
persiste, avisa al administrador.

**La caja no cuadra.**
Revisa: ventas en efectivo, ingresos/egresos mal anotados, vueltos entregados de
más. Escribe la diferencia en la observación; no la "arregles" inventando
movimientos.

**Se cortó el internet.**
La app muestra un aviso de sin conexión. No podrás cobrar hasta recuperar la
conexión; espera y vuelve a intentar. No cierres la ventana.

**Olvidé mi contraseña.**
Usa **¿Olvidaste tu contraseña?** en el login. Si no llega el correo, pídele al
administrador que te envíe el enlace de recuperación.

**¿Puedo usar la app en el celular?**
Sí, la interfaz es responsive. La caja y las ventas funcionan igual, aunque el POS
es más cómodo en tablet o computadora.

---

## 11. Rutina del turno

**Al empezar**

1. Inicia sesión.
2. Abre caja con el fondo inicial.
3. Verifica que el POS cargue productos y precios.

**Durante**

1. Cobra cada venta en el POS.
2. Anota ingresos y egresos con descripción clara.
3. Revisa el stock de lo que se está agotando.

**Al terminar**

1. Cuenta el efectivo.
2. Cierra caja y explica cualquier diferencia.
3. Cierra sesión, sobre todo en equipos compartidos.

---

## 12. Lo que nunca debes hacer

- Compartir tu contraseña o dejar la sesión abierta.
- Borrar o "corregir" ventas por tu cuenta.
- Inventar movimientos para cuadrar la caja.
- Cambiar precios o stock (no tienes permiso; si lo intentas, la base de datos lo
  rechaza y queda en auditoría).
- Cerrar la caja de otra persona.
- Usar la cuenta de administrador para tareas operativas.
