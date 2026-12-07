/* Lógica pura del carrito (sin DOM), reutilizable en las pruebas. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else {
    root.BE = root.BE || {};
    root.BE.Carrito = api;
  }
})(typeof window !== "undefined" ? window : globalThis, function () {
  const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

  function crear() {
    const items = [];

    function buscar(productoId) {
      return items.find((i) => i.producto_id === productoId);
    }

    function agregar(producto, cantidad = 1) {
      const cant = Number(cantidad);
      if (!producto || !producto.id) throw new Error("Producto inválido");
      if (!Number.isFinite(cant) || cant <= 0) throw new Error("Cantidad inválida");
      if (Number(producto.stock) <= 0) throw new Error(`"${producto.nombre}" no tiene existencias`);

      const existente = buscar(producto.id);
      const nuevaCantidad = (existente ? existente.cantidad : 0) + cant;

      if (nuevaCantidad > Number(producto.stock)) {
        throw new Error(`Solo hay ${producto.stock} de "${producto.nombre}"`);
      }

      if (existente) {
        existente.cantidad = nuevaCantidad;
      } else {
        items.push({
          producto_id: producto.id,
          nombre: producto.nombre,
          precio: Number(producto.precio_venta),
          stock: Number(producto.stock),
          cantidad: cant,
        });
      }
      return items;
    }

    function cambiarCantidad(productoId, cantidad) {
      const item = buscar(productoId);
      if (!item) return items;
      const cant = Number(cantidad);
      if (!Number.isFinite(cant) || cant <= 0) return quitar(productoId);
      if (cant > item.stock) throw new Error(`Solo hay ${item.stock} disponibles`);
      item.cantidad = cant;
      return items;
    }

    function quitar(productoId) {
      const i = items.findIndex((x) => x.producto_id === productoId);
      if (i >= 0) items.splice(i, 1);
      return items;
    }

    function vaciar() {
      items.length = 0;
      return items;
    }

    function subtotal() {
      return r2(items.reduce((s, i) => s + i.precio * i.cantidad, 0));
    }

    function calcular(impuestoPct = 0, descuento = 0) {
      const sub = subtotal();
      const desc = Math.min(Math.max(Number(descuento) || 0, 0), sub);
      const pct = Math.max(Number(impuestoPct) || 0, 0);
      const impuesto = r2((sub - desc) * pct / 100);
      return {
        subtotal: sub,
        descuento: r2(desc),
        impuesto,
        total: r2(sub - desc + impuesto),
        articulos: items.reduce((s, i) => s + i.cantidad, 0),
      };
    }

    function payload() {
      return items.map((i) => ({ producto_id: i.producto_id, cantidad: i.cantidad }));
    }

    return {
      items,
      agregar,
      cambiarCantidad,
      quitar,
      vaciar,
      subtotal,
      calcular,
      payload,
      buscar,
      get cantidadTotal() {
        return items.reduce((s, i) => s + i.cantidad, 0);
      },
      get vacio() {
        return items.length === 0;
      },
    };
  }

  return { crear };
});
