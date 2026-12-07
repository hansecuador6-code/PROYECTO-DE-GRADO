/* Punto de venta e historial. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, num, fecha, fechaHora, isoDia } = window.BE.fmt;
  const sb = () => window.supabaseClient;

  const S = {
    productos: [], clientes: [], metodos: [], negocio: {},
    carrito: window.BE.Carrito.crear(),
    clienteId: "", clienteNombre: "", metodo: 1, descuento: 0, iva: 0,
    filtro: "", categoria: "",
    historial: [], desde: isoDia(), hasta: isoDia(), pagina: 1,
    tab: "pos", cont: null,
  };

  async function cargarBase() {
    const [p, c, m, cfg] = await Promise.all([
      sb().from("productos").select("id, codigo, nombre, precio_venta, stock, activo, imagen_url, categoria_id, categorias(nombre)").eq("activo", true).gt("stock", 0).order("nombre"),
      sb().from("clientes").select("id, nombres, apellidos, razon_social, identificacion").order("nombres"),
      sb().from("metodos_pago").select("id, nombre, es_efectivo").eq("activo", true).order("id"),
      sb().from("configuracion_sistema").select("clave, valor").in("clave", ["iva_porcentaje", "nombre_negocio", "ruc", "direccion", "telefono", "correo"]),
    ]);
    if (p.error) throw p.error;
    if (c.error) throw c.error;
    if (m.error) throw m.error;
    S.productos = p.data || [];
    S.clientes = c.data || [];
    S.metodos = m.data || [];
    if (cfg.data) {
      cfg.data.forEach((x) => { S.negocio[x.clave] = x.valor; });
    }
    S.iva = Number(S.negocio.iva_porcentaje || 0) || 0;
    if (!S.metodos.find((x) => x.id === Number(S.metodo))) {
      S.metodo = S.metodos.length ? S.metodos[0].id : 1;
    }
  }

  function nombreCliente(c) {
    return [c.nombres, c.apellidos].filter(Boolean).join(" ") || c.razon_social || "Cliente";
  }

  function productosFiltrados() {
    const t = S.filtro.toLowerCase();
    return S.productos.filter((p) => {
      if (S.categoria && p.categoria_id !== S.categoria) return false;
      return `${p.nombre} ${p.codigo}`.toLowerCase().includes(t);
    });
  }

  function pintarCatalogo() {
    const el = S.cont.querySelector("#catalogo");
    const lista = productosFiltrados();
    el.innerHTML = lista.length
      ? lista.map((p) => `
          <button class="producto-card" data-producto="${p.id}" ${Number(p.stock) <= 0 ? "disabled" : ""}>
            ${p.imagen_url
              ? `<img class="producto-card-img" src="${esc(p.imagen_url)}" alt="" loading="lazy" />`
              : `<div class="producto-card-img sin-imagen"><i class="bi bi-cup-hot"></i></div>`}
            <div class="nombre">${esc(p.nombre)}</div>
            <div class="precio">${money(p.precio_venta)}</div>
            <div class="stock">Stock: ${num(p.stock)}</div>
          </button>`).join("")
      : UI.vacio({ icono: "bi-box", titulo: "Sin productos disponibles", texto: "No hay productos activos con existencias para los filtros seleccionados." });

    el.querySelectorAll("[data-producto]").forEach((b) => {
      b.addEventListener("click", () => {
        const p = S.productos.find((x) => x.id === b.dataset.producto);
        try {
          S.carrito.agregar(p, 1);
          pintarCarrito();
        } catch (error) {
          UI.toast(error.message, "warning");
        }
      });
    });
  }

  function pintarCarrito() {
    const el = S.cont.querySelector("#carrito");
    const items = S.carrito.items;
    const t = S.carrito.calcular(S.iva, S.descuento);

    el.innerHTML = `
      <div class="card-header">
        <h2>Venta actual</h2>
        <span class="chip azul ms-auto">${items.length} ítem(s)</span>
        ${items.length ? `<button class="btn btn-sm btn-outline-secondary" id="carrito-vaciar" title="Vaciar"><i class="bi bi-trash"></i></button>` : ""}
      </div>
      <div class="card-body">
        ${items.length ? `
          <div class="carrito-items" id="carrito-items">
            ${items.map((i) => `
              <div class="carrito-item">
                <div class="flex-grow-1 min-w-0">
                  <div class="nombre text-truncate">${esc(i.nombre)}</div>
                  <div class="precio">${money(i.precio)} × ${num(i.cantidad)} = <strong>${money(i.precio * i.cantidad)}</strong></div>
                </div>
                <div class="cantidad">
                  <button class="btn btn-sm btn-outline-secondary" data-menos="${i.producto_id}">−</button>
                  <input class="form-control form-control-sm" data-cant="${i.producto_id}" value="${i.cantidad}" />
                  <button class="btn btn-sm btn-outline-secondary" data-mas="${i.producto_id}">+</button>
                </div>
                <button class="quitar" data-quitar="${i.producto_id}" aria-label="Quitar"><i class="bi bi-x-lg"></i></button>
              </div>`).join("")}
          </div>

          <div class="mt-3">
            <label class="form-label" for="v-cliente">Cliente</label>
            <select class="form-select form-select-sm" id="v-cliente">
              <option value="">Consumidor final</option>
              ${S.clientes.map((c) => `<option value="${c.id}" ${S.clienteId === c.id ? "selected" : ""}>${esc(nombreCliente(c))}</option>`).join("")}
            </select>
            <input class="form-control form-control-sm mt-2" id="v-cliente-nombre" maxlength="120"
              placeholder="Nombre del cliente (opcional)" value="${esc(S.clienteNombre)}" autocomplete="off" />
            <div class="form-text">Escríbelo si el cliente no está registrado; aparece en el comprobante.</div>
          </div>

          <div class="row g-2 mt-2">
            <div class="col-6">
              <label class="form-label" for="v-metodo">Pago</label>
              <select class="form-select form-select-sm" id="v-metodo">
                ${S.metodos.map((m) => `<option value="${m.id}" ${Number(S.metodo) === m.id ? "selected" : ""}>${esc(m.nombre)}</option>`).join("")}
              </select>
            </div>
            <div class="col-6">
              <label class="form-label" for="v-descuento">Descuento</label>
              <input type="number" class="form-control form-control-sm" id="v-descuento" min="0" step="0.01" value="${S.descuento}" />
            </div>
          </div>

          <div class="mt-3">
            ${UI.lineaResumen("Subtotal", t.subtotal)}
            ${S.descuento > 0 ? UI.lineaResumen("Descuento", -t.descuento) : ""}
            ${S.iva > 0 ? UI.lineaResumen(`IVA ${S.iva}%`, t.impuesto) : ""}
            <div class="resumen-linea total"><span>Total</span><span>${money(t.total)}</span></div>
          </div>

          <button class="btn btn-success w-100 btn-lg mt-3" id="btn-cobrar">
            <i class="bi bi-check2-circle me-1"></i> Cobrar ${money(t.total)}
          </button>`
        : `<div class="estado-vacio py-4">
             <div class="icono"><i class="bi bi-cart3"></i></div>
             <h3>Carrito vacío</h3>
             <p>Toca un producto del catálogo para agregarlo.</p>
           </div>`}
      </div>`;

    if (!items.length) return;

    el.querySelector("#carrito-vaciar").addEventListener("click", async () => {
      if (await UI.confirmar({ titulo: "Vaciar carrito", mensaje: "¿Quitar todos los productos de la venta?", textoOk: "Vaciar", peligro: true })) {
        S.carrito.vaciar();
        pintarCarrito();
      }
    });

    el.querySelectorAll("[data-mas]").forEach((b) => b.addEventListener("click", () => {
      const item = S.carrito.buscar(b.dataset.mas);
      const prod = S.productos.find((p) => p.id === b.dataset.mas);
      try { S.carrito.cambiarCantidad(b.dataset.mas, item.cantidad + 1); pintarCarrito(); }
      catch (e) { UI.toast(e.message, "warning"); }
    }));
    el.querySelectorAll("[data-menos]").forEach((b) => b.addEventListener("click", () => {
      const item = S.carrito.buscar(b.dataset.menos);
      S.carrito.cambiarCantidad(b.dataset.menos, item.cantidad - 1);
      pintarCarrito();
    }));
    el.querySelectorAll("[data-quitar]").forEach((b) => b.addEventListener("click", () => {
      S.carrito.quitar(b.dataset.quitar);
      pintarCarrito();
    }));
    el.querySelectorAll("[data-cant]").forEach((input) => {
      input.addEventListener("change", () => {
        try {
          S.carrito.cambiarCantidad(input.dataset.cant, Number(input.value));
          pintarCarrito();
        } catch (e) {
          UI.toast(e.message, "warning");
          pintarCarrito();
        }
      });
    });
    el.querySelector("#v-cliente").addEventListener("change", (e) => { S.clienteId = e.target.value; });
    el.querySelector("#v-cliente-nombre").addEventListener("input", (e) => { S.clienteNombre = e.target.value; });
    el.querySelector("#v-metodo").addEventListener("change", (e) => { S.metodo = Number(e.target.value); });
    el.querySelector("#v-descuento").addEventListener("change", (e) => {
      S.descuento = Math.max(0, Number(e.target.value) || 0);
      pintarCarrito();
    });
    el.querySelector("#btn-cobrar").addEventListener("click", cobrar);
  }

  async function cobrar() {
    if (S.carrito.vacio) return;
    const t = S.carrito.calcular(S.iva, S.descuento);
    const ok = await UI.confirmar({
      titulo: "Confirmar venta",
      mensaje: `Total a cobrar: ${money(t.total)}. La venta descontará el inventario.`,
      textoOk: "Confirmar venta",
    });
    if (!ok) return;

    const boton = S.cont.querySelector("#btn-cobrar");
    const itemsVenta = S.carrito.items.map((i) => ({ ...i }));
    const nombreLibre = S.clienteNombre.trim();
    const clienteNombre = S.clienteId
      ? nombreCliente(S.clientes.find((c) => c.id === S.clienteId) || {})
      : (nombreLibre || "Consumidor final");
    const metodoNombre = (S.metodos.find((m) => Number(m.id) === Number(S.metodo)) || {}).nombre || "Efectivo";

    UI.botonCargando(boton, true, "Registrando…");
    try {
      const { data, error } = await sb().rpc("confirmar_venta", {
        p_items: S.carrito.payload(),
        p_metodo: Number(S.metodo),
        p_cliente: S.clienteId || null,
        p_cliente_nombre: nombreLibre || null,
        p_descuento: Number(S.descuento) || 0,
        p_impuesto_pct: S.iva,
      });
      if (error) throw error;

      S.carrito.vaciar();
      S.descuento = 0;
      S.clienteNombre = "";
      await cargarBase();
      pintarCatalogo();
      pintarCarrito();
      const venta = {
        numero: data.numero, total: Number(data.total), fecha: new Date(),
        subtotal: t.subtotal, descuento: t.descuento, impuesto: t.impuesto,
        cliente: clienteNombre,
        metodo: metodoNombre,
        items: itemsVenta,
      };
      UI.toast(`Venta ${data.numero} registrada`);
      comprobante(venta, t);
      await cargarHistorial();
      if (S.tab === "historial") pintarHistorial();
    } catch (error) {
      UI.mensajeError(error, "venta");
    } finally {
      UI.botonCargando(boton, false);
    }
  }

  function comprobante(venta, totales) {
    const negocio = S.negocio || {};
    const lineas = venta.items && venta.items.length
      ? venta.items
      : S.carrito.items;

    const html = `
      <div id="comprobante" class="p-2">
        <div class="text-center mb-3">
          <div class="fw-bold fs-5">${esc(negocio.nombre_negocio || "Bar Escolar")}</div>
          ${negocio.ruc ? `<div class="small">RUC: ${esc(negocio.ruc)}</div>` : ""}
          ${negocio.direccion ? `<div class="small">${esc(negocio.direccion)}</div>` : ""}
          ${negocio.telefono ? `<div class="small">Tel: ${esc(negocio.telefono)}</div>` : ""}
        </div>
        <div class="d-flex justify-content-between small border-top border-bottom py-2 mb-2">
          <span><strong>${esc(venta.numero)}</strong></span>
          <span>${fechaHora(venta.fecha)}</span>
        </div>
        <div class="small mb-2">Cliente: <strong>${esc(venta.cliente || "Consumidor final")}</strong><br />Pago: ${esc(venta.metodo || "Efectivo")}</div>
        <table class="table table-sm tabla-app">
          <thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">P. unit.</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${lineas.map((i) => `
            <tr><td>${esc(i.nombre || "")}</td><td class="num">${num(i.cantidad)}</td>
            <td class="num">${money(i.precio || i.precio_unitario || 0)}</td>
            <td class="num">${money((i.precio || i.precio_unitario || 0) * i.cantidad)}</td></tr>`).join("")}</tbody>
        </table>
        <div class="ms-auto" style="max-width:280px">
          ${UI.lineaResumen("Subtotal", venta.subtotal || totales.subtotal)}
          ${Number(venta.descuento || totales.descuento) > 0 ? UI.lineaResumen("Descuento", -Number(venta.descuento || totales.descuento)) : ""}
          ${Number(venta.impuesto || totales.impuesto) > 0 ? UI.lineaResumen("Impuesto", Number(venta.impuesto || totales.impuesto)) : ""}
          <div class="resumen-linea total"><span>Total</span><span>${money(venta.total || totales.total)}</span></div>
        </div>
        <p class="text-center small text-secondary mt-3 mb-0">Comprobante interno · No es una factura autorizada por el SRI</p>
      </div>`;

    UI.modal({
      titulo: "Venta registrada",
      contenido: html,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
        <button class="btn btn-outline-primary" id="btn-pdf-venta"><i class="bi bi-file-earmark-pdf me-1"></i>PDF</button>
        <button class="btn btn-primary" id="btn-imprimir-venta"><i class="bi bi-printer me-1"></i>Imprimir</button>`,
      onMount: (el) => {
        el.querySelector("#btn-imprimir-venta").addEventListener("click", () => window.print());
        el.querySelector("#btn-pdf-venta").addEventListener("click", () => {
          UI.exportarPDF({
            titulo: `Comprobante de venta ${venta.numero}`,
            subtitulo: `Cliente: ${venta.cliente || "Consumidor final"} · ${venta.metodo || "Efectivo"}`,
            columnas: ["Producto", "Cant.", "P. unit.", "Subtotal"],
            filas: lineas.map((i) => [i.nombre || "", num(i.cantidad), money(i.precio || i.precio_unitario || 0), money((i.precio || i.precio_unitario || 0) * i.cantidad)]),
            nombre: `venta-${venta.numero}`,
            resumen: `Total: ${money(venta.total || totales.total)} · Generado ${fechaHora(new Date())}`,
          });
        });
      },
    });
  }

  async function cargarHistorial() {
    let consulta = sb().from("v_ventas_detalle")
      .select("id, numero, fecha, total, estado, cliente, medio_pago, usuario")
      .gte("fecha", `${S.desde}T00:00:00-05:00`)
      .lte("fecha", `${S.hasta}T23:59:59-05:00`)
      .order("fecha", { ascending: false });
    const { data, error } = await consulta;
    if (error) throw error;
    S.historial = data || [];
  }

  function pintarHistorial() {
    const el = S.cont.querySelector("#panel-historial");
    const pag = UI.paginar(S.historial, S.pagina, 10);
    S.pagina = pag.pagina;
    const totalDia = S.historial.filter((v) => v.estado === "confirmada").reduce((s, v) => s + Number(v.total), 0);

    el.innerHTML = `
      <div class="card mb-3">
        <div class="card-body d-flex flex-wrap gap-3 align-items-end">
          <div>
            <label class="form-label" for="h-desde">Desde</label>
            <input type="date" class="form-control form-control-sm" id="h-desde" value="${S.desde}" />
          </div>
          <div>
            <label class="form-label" for="h-hasta">Hasta</label>
            <input type="date" class="form-control form-control-sm" id="h-hasta" value="${S.hasta}" />
          </div>
          <button class="btn btn-primary btn-sm" id="h-filtrar"><i class="bi bi-funnel me-1"></i>Filtrar</button>
          <div class="ms-auto text-end">
            <div class="etiqueta-mini">Total confirmado</div>
            <div class="cifra-grande">${money(totalDia)}</div>
          </div>
        </div>
      </div>
      <div class="card">
        ${S.historial.length ? `
          <div class="table-responsive">
            <table class="table tabla-app mb-0">
              <thead><tr><th>Comprobante</th><th>Cliente</th><th>Pago</th><th>Vendedor</th><th>Fecha</th><th class="num">Total</th><th>Estado</th><th class="acciones"></th></tr></thead>
              <tbody>${pag.filas.map((v) => `
                <tr>
                  <td class="mono">${esc(v.numero)}</td>
                  <td>${esc(v.cliente || "Consumidor final")}</td>
                  <td class="texto-tenue">${esc(v.medio_pago)}</td>
                  <td class="texto-tenue">${esc(v.usuario || "—")}</td>
                  <td class="texto-tenue">${fechaHora(v.fecha)}</td>
                  <td class="num"><strong>${money(v.total)}</strong></td>
                  <td>${UI.chipEstado(v.estado)}</td>
                  <td class="acciones">
                    <button class="btn btn-sm btn-outline-secondary" data-ver-venta="${v.id}"><i class="bi bi-eye"></i></button>
                    ${v.estado === "confirmada" ? `<button class="btn btn-sm btn-outline-secondary" data-anular-venta="${v.id}" title="Anular"><i class="bi bi-x-circle"></i></button>` : ""}
                  </td>
                </tr>`).join("")}</tbody>
            </table>
          </div>
          ${UI.controlesPaginacion(pag, "data-pagina-hist")}`
          : `<div class="card-body">${UI.vacio({ icono: "bi-receipt", titulo: "Sin ventas en el período", texto: "Cambia las fechas o registra una venta nueva." })}</div>`}
      </div>`;

    el.querySelectorAll("[data-pagina-hist]").forEach((b) => b.addEventListener("click", () => {
      S.pagina = Number(b.dataset.paginaHist); pintarHistorial();
    }));
    el.querySelector("#h-filtrar").addEventListener("click", async () => {
      S.desde = el.querySelector("#h-desde").value || isoDia();
      S.hasta = el.querySelector("#h-hasta").value || S.desde;
      S.pagina = 1;
      await cargarHistorial();
      pintarHistorial();
    });
    el.querySelectorAll("[data-ver-venta]").forEach((b) => b.addEventListener("click", () => verVenta(b.dataset.verVenta)));
    el.querySelectorAll("[data-anular-venta]").forEach((b) => b.addEventListener("click", () => anularVenta(b.dataset.anularVenta)));
  }

  async function verVenta(id) {
    const { data, error } = await sb().from("detalle_ventas")
      .select("cantidad, precio_unitario, subtotal, productos(nombre, codigo)")
      .eq("venta_id", id);
    if (error) return UI.mensajeError(error, "detalle venta");
    const v = S.historial.find((x) => x.id === id);
    const filas = data || [];
    UI.modal({
      titulo: `Venta ${v.numero}`,
      contenido: `
        <div class="d-flex flex-wrap gap-4 mb-3">
          <div><div class="etiqueta-mini">Cliente</div><div class="fw-semibold">${esc(v.cliente || "Consumidor final")}</div></div>
          <div><div class="etiqueta-mini">Pago</div><div class="fw-semibold">${esc(v.medio_pago)}</div></div>
          <div><div class="etiqueta-mini">Fecha</div><div class="fw-semibold">${fechaHora(v.fecha)}</div></div>
          <div><div class="etiqueta-mini">Estado</div>${UI.chipEstado(v.estado)}</div>
        </div>
        <div class="table-responsive"><table class="table tabla-app mb-0">
          <thead><tr><th>Producto</th><th class="num">Cant.</th><th class="num">P. unit.</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${filas.map((f) => `<tr>
            <td>${esc(f.productos ? f.productos.nombre : "—")}</td>
            <td class="num">${num(f.cantidad)}</td>
            <td class="num">${money(f.precio_unitario)}</td>
            <td class="num">${money(f.subtotal)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="resumen-linea total mt-2"><span>Total</span><span>${money(v.total)}</span></div>`,
      footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>`,
    });
  }

  async function anularVenta(id) {
    const v = S.historial.find((x) => x.id === id);
    const ok = await UI.confirmar({
      titulo: "Anular venta",
      mensaje: `La venta ${v.numero} (${money(v.total)}) se anulará, el stock volverá al inventario y quedará registrada la trazabilidad.`,
      textoOk: "Anular venta", peligro: true,
    });
    if (!ok) return;
    const motivo = window.prompt("Motivo de la anulación (obligatorio):", "");
    if (!motivo || !motivo.trim()) return UI.toast("Se requiere un motivo", "warning");
    try {
      const { error } = await sb().rpc("anular_venta", { p_venta_id: id, p_motivo: motivo.trim() });
      if (error) throw error;
      UI.toast("Venta anulada y stock restituido");
      await cargarBase();
      await cargarHistorial();
      pintarCatalogo();
      pintarHistorial();
    } catch (error) {
      UI.mensajeError(error, "anular venta");
    }
  }

  function cambiarTab(tab) {
    S.tab = tab;
    S.cont.querySelectorAll(".pill-tabs button").forEach((b) => b.classList.toggle("activo", b.dataset.tab === tab));
    S.cont.querySelector("#seccion-pos").classList.toggle("d-none", tab !== "pos");
    S.cont.querySelector("#seccion-historial").classList.toggle("d-none", tab !== "historial");
    if (tab === "historial") pintarHistorial();
  }

  window.Pages = window.Pages || {};
  window.Pages.ventas = {
    titulo: "Ventas",
    async render(cont) {
      S.cont = cont;
      await cargarBase();
      S.desde = isoDia();
      S.hasta = isoDia();
      await cargarHistorial();

      cont.innerHTML = `
        <div class="d-flex align-items-center gap-2 mb-3">
          <div class="pill-tabs">
            <button data-tab="pos" class="activo"><i class="bi bi-cart3 me-1"></i>Nueva venta</button>
            <button data-tab="historial"><i class="bi bi-clock-history me-1"></i>Historial</button>
          </div>
          <a href="#/caja" class="btn btn-sm btn-outline-secondary ms-auto"><i class="bi bi-cash-stack me-1"></i>Caja</a>
        </div>

        <section id="seccion-pos">
          <div class="pos-grid">
            <div class="card">
              <div class="card-header">
                <div class="toolbar flex-grow-1">
                  <div class="buscador"><i class="bi bi-search"></i>
                    <input class="form-control" id="buscar-pos" placeholder="Buscar producto o código…" autofocus />
                  </div>
                  <select class="form-select" id="filtro-cat-pos" style="max-width:180px">
                    <option value="">Todas</option>
                    ${[...new Map(S.productos.map((p) => [p.categoria_id, (p.categorias && p.categorias.nombre) || "Sin categoría"]))]
                      .filter(([id]) => id)
                      .map(([id, nombre]) => `<option value="${id}">${esc(nombre)}</option>`).join("")}
                  </select>
                </div>
              </div>
              <div class="card-body">
                <div class="catalogo-productos" id="catalogo"></div>
              </div>
            </div>
            <aside class="card carrito" id="carrito"></aside>
          </div>
        </section>

        <section id="seccion-historial" class="d-none"><div id="panel-historial"></div></section>`;

      pintarCatalogo();
      pintarCarrito();
      cambiarTab("pos");

      cont.querySelectorAll(".pill-tabs button").forEach((b) => {
        b.addEventListener("click", () => cambiarTab(b.dataset.tab));
      });
      const buscar = cont.querySelector("#buscar-pos");
      buscar.addEventListener("input", UI.debounce(() => {
        S.filtro = buscar.value; pintarCatalogo();
      }, 150));
      cont.querySelector("#filtro-cat-pos").addEventListener("change", (e) => {
        S.categoria = e.target.value; pintarCatalogo();
      });
    },
  };
})();
