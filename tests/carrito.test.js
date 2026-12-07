const test = require("node:test");
const assert = require("node:assert/strict");
const { crear } = require("../js/core/carrito.js");

const producto = (id, precio, stock, nombre = `Producto ${id}`) => ({
  id, nombre, precio_venta: precio, stock,
});

test("agrega un producto y calcula el subtotal", () => {
  const c = crear();
  c.agregar(producto("a", 1.25, 10), 2);
  assert.equal(c.items.length, 1);
  assert.equal(c.items[0].cantidad, 2);
  assert.equal(c.subtotal(), 2.5);
});

test("suma cantidades del mismo producto", () => {
  const c = crear();
  c.agregar(producto("a", 1, 10), 2);
  c.agregar(producto("a", 1, 10), 3);
  assert.equal(c.items.length, 1);
  assert.equal(c.items[0].cantidad, 5);
});

test("no permite superar el stock disponible", () => {
  const c = crear();
  c.agregar(producto("a", 1, 3), 2);
  assert.throws(() => c.agregar(producto("a", 1, 3), 2), /Solo hay 3/);
});

test("no permite agregar productos sin existencias", () => {
  const c = crear();
  assert.throws(() => c.agregar(producto("a", 1, 0), 1), /no tiene existencias/);
});

test("cambiar cantidad a cero elimina el artículo", () => {
  const c = crear();
  c.agregar(producto("a", 2, 10), 3);
  c.cambiarCantidad("a", 0);
  assert.equal(c.vacio, true);
});

test("cambiar cantidad por encima del stock lanza error", () => {
  const c = crear();
  c.agregar(producto("a", 2, 4), 1);
  assert.throws(() => c.cambiarCantidad("a", 5), /Solo hay 4/);
});

test("calcula descuento e impuesto sobre el subtotal menos descuento", () => {
  const c = crear();
  c.agregar(producto("a", 10, 10), 2); // 20.00
  const t = c.calcular(15, 5);
  assert.equal(t.subtotal, 20);
  assert.equal(t.descuento, 5);
  assert.equal(t.impuesto, 2.25); // 15 % de 15.00
  assert.equal(t.total, 17.25);
});

test("el descuento no puede superar el subtotal", () => {
  const c = crear();
  c.agregar(producto("a", 3, 10), 1);
  const t = c.calcular(0, 100);
  assert.equal(t.descuento, 3);
  assert.equal(t.total, 0);
});

test("el payload contiene solo producto_id y cantidad", () => {
  const c = crear();
  c.agregar(producto("a", 1, 10), 2);
  c.agregar(producto("b", 2, 10), 1);
  assert.deepEqual(c.payload(), [
    { producto_id: "a", cantidad: 2 },
    { producto_id: "b", cantidad: 1 },
  ]);
});

test("vaciar deja el carrito sin artículos", () => {
  const c = crear();
  c.agregar(producto("a", 1, 10), 1);
  c.vaciar();
  assert.equal(c.items.length, 0);
  assert.equal(c.calcular().total, 0);
});
