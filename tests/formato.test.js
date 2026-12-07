const test = require("node:test");
const assert = require("node:assert/strict");
require("../js/core/formato.js");

const fmt = globalThis.BE.fmt;

test("formatea dinero con dos decimales", () => {
  assert.equal(String(fmt.money(20)).replace(/\D/g, ""), "2000");
  assert.equal(String(fmt.money(0)).replace(/\D/g, ""), "000");
  assert.equal(String(fmt.money("abc")).replace(/\D/g, ""), "000");
});

test("formatea fecha en horario de Guayaquil (DD/MM/YYYY)", () => {
  assert.equal(fmt.fecha("2026-12-07T12:00:00-05:00"), "07/12/2026");
  assert.equal(fmt.fecha(null), "—");
});

test("formatea fecha y hora en 24 h", () => {
  const texto = fmt.fechaHora("2026-12-07T18:05:00-05:00");
  assert.match(texto, /07\/12\/2026/);
  assert.match(texto, /18:05/);
});

test("isoDia devuelve YYYY-MM-DD", () => {
  assert.match(fmt.isoDia(), /^\d{4}-\d{2}-\d{2}$/);
  assert.match(fmt.isoDia(new Date("2026-01-02T20:00:00-05:00")), /^2026-01-0[12]$/);
});

test("escapa caracteres peligrosos de HTML", () => {
  assert.equal(fmt.esc('<img src=x onerror="alert(1)">'),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.equal(fmt.esc("A & B"), "A &amp; B");
});

test("redondea a dos decimales sin errores de coma flotante", () => {
  assert.equal(fmt.redondear(0.1 + 0.2), 0.3);
  assert.equal(fmt.redondear(1.005), 1.01);
});

test("valida cédulas ecuatorianas", () => {
  assert.equal(fmt.validarCedula("1710034065"), true);
  assert.equal(fmt.validarCedula("1710034064"), false);
  assert.equal(fmt.validarCedula("123"), false);
  assert.equal(fmt.validarCedula("9910034065"), false);
});

test("valida RUC de persona natural y de sociedad", () => {
  assert.equal(fmt.validarRUC("1710034065001"), true);
  assert.equal(fmt.validarRUC("1799999999001"), true);
  assert.equal(fmt.validarRUC("17100340"), false);
});

test("iniciales toma la primera letra de las dos primeras palabras", () => {
  assert.equal(fmt.iniciales("Hans Ecuador"), "HE");
  assert.equal(fmt.iniciales("  "), "?");
});
