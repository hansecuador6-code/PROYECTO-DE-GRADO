/* Reportes y exportación. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, num, fecha, isoDia, inicioMesISO, fechaHora } = window.BE.fmt;
  const sb = () => window.supabaseClient;

  const S = {
    tipo: "ventas", desde: inicioMesISO(), hasta: isoDia(),
    filas: [], columnas: [], resumen: [], pagina: 1, cargando: false, cont: null,
  };

  const TIPOS = [
    { id: "ventas", nombre: "Ventas", icono: "bi-receipt" },
    { id: "productos", nombre: "Productos", icono: "bi-box-seam" },
    { id: "compras", nombre: "Compras", icono: "bi-bag-check" },
    { id: "inventario", nombre: "Inventario", icono: "bi-boxes" },
    { id: "financiero", nombre: "Financiero", icono: "bi-calculator" },
    { id: "caja", nombre: "Caja", icono: "bi-safe" },
  ];

  async function consultar() {
    const d = S.desde, h = S.hasta;
    S.columnas = [];
    S.filas = [];
    S.resumen = [];

    if (S.tipo === "ventas") {
      const { data, error } = await sb().from("v_ventas_detalle")
        .select("*").gte("fecha", `${d}T00:00:00-05:00`).lte("fecha", `${h}T23:59:59-05:00`)
        .order("fecha", { ascending: false });
      if (error) throw error;
      const confirmadas = (data || []).filter((v) => v.estado === "confirmada");
      const total = confirmadas.reduce((s, v) => s + Number(v.total), 0);
      S.resumen = [
        ["Ventas confirmadas", num(confirmadas.length)],
        ["Ingresos", money(total)],
        ["Ticket promedio", money(confirmadas.length ? total / confirmadas.length : 0)],
        ["Anuladas", num((data || []).length - confirmadas.length)],
      ];
      S.columnas = ["Comprobante", "Fecha", "Cliente", "Pago", "Vendedor", "Estado", "Total"];
      S.filas = (data || []).map((v) => [v.numero, fechaHora(v.fecha), v.cliente || "Consumidor final",
        v.medio_pago, v.usuario || "", v.estado, money(v.total)]);
    }

    if (S.tipo === "productos") {
      const { data, error } = await sb().from("detalle_ventas")
        .select("cantidad, subtotal, productos(nombre, codigo, precio_compra), ventas!inner(fecha, estado)")
        .gte("ventas.fecha", `${d}T00:00:00-05:00`).lte("ventas.fecha", `${h}T23:59:59-05:00`)
        .eq("ventas.estado", "confirmada");
      if (error) throw error;
      const mapa = new Map();
      (data || []).forEach((r) => {
        const p = r.productos || {};
        const clave = p.codigo || p.nombre;
        const actual = mapa.get(clave) || { codigo: p.codigo, nombre: p.nombre, cantidad: 0, total: 0, margen: 0 };
        actual.cantidad += Number(r.cantidad);
        actual.total += Number(r.subtotal);
        actual.margen += Number(r.subtotal) - Number(r.cantidad) * Number(p.precio_compra || 0);
        mapa.set(clave, actual);
      });
      const filas = [...mapa.values()].sort((a, b) => b.cantidad - a.cantidad);
      S.resumen = [
        ["Productos vendidos", num(filas.length)],
        ["Unidades", num(filas.reduce((s, f) => s + f.cantidad, 0))],
        ["Ingresos", money(filas.reduce((s, f) => s + f.total, 0))],
        ["Margen estimado", money(filas.reduce((s, f) => s + f.margen, 0))],
      ];
      S.columnas = ["Código", "Producto", "Cantidad", "Venta total", "Margen estimado"];
      S.filas = filas.map((f) => [f.codigo || "", f.nombre, num(f.cantidad), money(f.total), money(f.margen)]);
    }

    if (S.tipo === "compras") {
      const { data, error } = await sb().from("v_compras_detalle").select("*")
        .gte("fecha", d).lte("fecha", h).order("fecha", { ascending: false });
      if (error) throw error;
      const confirmadas = (data || []).filter((c) => c.estado === "confirmada");
      S.resumen = [
        ["Compras", num(confirmadas.length)],
        ["Subtotal", money(confirmadas.reduce((s, c) => s + Number(c.subtotal), 0))],
        ["Impuestos", money(confirmadas.reduce((s, c) => s + Number(c.impuesto), 0))],
        ["Total", money(confirmadas.reduce((s, c) => s + Number(c.total), 0))],
      ];
      S.columnas = ["Compra", "Fecha", "Proveedor", "Comprobante", "Usuario", "Estado", "Total"];
      S.filas = (data || []).map((c) => [c.numero, fecha(c.fecha), c.proveedor, c.comprobante || "—", c.usuario || "", c.estado, money(c.total)]);
    }

    if (S.tipo === "inventario") {
      const [bajo, movs] = await Promise.all([
        sb().from("v_stock_bajo").select("*"),
        sb().from("movimientos_inventario")
          .select("tipo, cantidad, stock_anterior, stock_nuevo, motivo, creado_en, productos(nombre, codigo), perfiles(nombre_completo)")
          .gte("creado_en", `${d}T00:00:00-05:00`).lte("creado_en", `${h}T23:59:59-05:00`)
          .order("creado_en", { ascending: false }).limit(1000),
      ]);
      if (bajo.error) throw bajo.error;
      if (movs.error) throw movs.error;
      S.resumen = [
        ["Productos bajo mínimo", num((bajo.data || []).length)],
        ["Movimientos", num((movs.data || []).length)],
        ["Entradas", num((movs.data || []).filter((m) => m.tipo === "entrada").length)],
        ["Salidas", num((movs.data || []).filter((m) => m.tipo === "salida").length)],
      ];
      S.columnas = ["Producto", "Tipo", "Cantidad", "Stock anterior", "Stock nuevo", "Motivo", "Usuario", "Fecha"];
      S.filas = (movs.data || []).map((m) => [
        m.productos ? `${m.productos.codigo} · ${m.productos.nombre}` : "—", m.tipo, num(m.cantidad),
        num(m.stock_anterior), num(m.stock_nuevo), m.motivo || "—",
        m.perfiles ? m.perfiles.nombre_completo : "—", fechaHora(m.creado_en),
      ]);
    }

    if (S.tipo === "financiero") {
      const [v, g, c] = await Promise.all([
        sb().from("detalle_ventas").select("cantidad, subtotal, productos(precio_compra), ventas!inner(fecha, estado)")
          .gte("ventas.fecha", `${d}T00:00:00-05:00`).lte("ventas.fecha", `${h}T23:59:59-05:00`).eq("ventas.estado", "confirmada"),
        sb().from("gastos").select("valor, estado, fecha").gte("fecha", d).lte("fecha", h),
        sb().from("compras").select("total, estado, fecha").gte("fecha", d).lte("fecha", h),
      ]);
      if (v.error) throw v.error; if (g.error) throw g.error; if (c.error) throw c.error;
      const ingresos = (v.data || []).reduce((s, x) => s + Number(x.subtotal), 0);
      const costo = (v.data || []).reduce((s, x) => s + Number(x.cantidad) * Number(x.productos ? x.productos.precio_compra : 0), 0);
      const gastos = (g.data || []).filter((x) => x.estado === "confirmado").reduce((s, x) => s + Number(x.valor), 0);
      const compras = (c.data || []).filter((x) => x.estado === "confirmada").reduce((s, x) => s + Number(x.total), 0);
      const utilidad = ingresos - costo - gastos;
      S.resumen = [
        ["Ingresos por ventas", money(ingresos)],
        ["Costo de lo vendido", money(costo)],
        ["Compras del período", money(compras)],
        ["Gastos", money(gastos)],
        ["Utilidad estimada", money(utilidad)],
        ["Margen", `${ingresos ? ((utilidad / ingresos) * 100).toFixed(1) : "0.0"}%`],
      ];
      S.columnas = ["Concepto", "Valor"];
      S.filas = [
        ["Ingresos por ventas", money(ingresos)],
        ["Costo de productos vendidos", money(costo)],
        ["Utilidad bruta", money(ingresos - costo)],
        ["Gastos operativos", money(gastos)],
        ["Utilidad estimada", money(utilidad)],
        ["Compras de mercadería (no es gasto)", money(compras)],
      ];
    }

    if (S.tipo === "caja") {
      const { data, error } = await sb().from("v_caja_resumen").select("*")
        .gte("abierta_en", `${d}T00:00:00-05:00`).lte("abierta_en", `${h}T23:59:59-05:00`)
        .order("abierta_en", { ascending: false });
      if (error) throw error;
      const filas = data || [];
      S.resumen = [
        ["Cajas", num(filas.length)],
        ["Diferencias", money(filas.reduce((s, c) => s + Number(c.diferencia || 0), 0))],
        ["Ventas registradas", money(filas.reduce((s, c) => s + Number(c.ventas || 0), 0))],
        ["Gastos de caja", money(filas.reduce((s, c) => s + Number(c.gastos || 0), 0))],
      ];
      S.columnas = ["Apertura", "Usuario", "Estado", "Inicial", "Esperado", "Contado", "Diferencia", "Ventas"];
      S.filas = filas.map((c) => [fechaHora(c.abierta_en), c.usuario || "", c.estado,
        money(c.monto_inicial), c.saldo_esperado == null ? "—" : money(c.saldo_esperado),
        c.monto_contado == null ? "—" : money(c.monto_contado),
        c.diferencia == null ? "—" : money(c.diferencia), money(c.ventas)]);
    }
  }

  function pintar(cont) {
    const pag = UI.paginar(S.filas, S.pagina, 15);
    S.pagina = pag.pagina;
    const desde = (pag.pagina - 1) * 15;

    cont.innerHTML = `
      <div class="d-flex flex-wrap gap-2 align-items-center mb-3">
        <div class="pill-tabs">
          ${TIPOS.map((t) => `<button data-tipo="${t.id}" class="${t.id === S.tipo ? "activo" : ""}">
            <i class="bi ${t.icono} me-1"></i>${t.nombre}</button>`).join("")}
        </div>
      </div>

      <div class="card mb-3">
        <div class="card-body d-flex flex-wrap gap-3 align-items-end">
          <div><label class="form-label" for="r-desde">Desde</label>
            <input type="date" class="form-control form-control-sm" id="r-desde" value="${S.desde}" /></div>
          <div><label class="form-label" for="r-hasta">Hasta</label>
            <input type="date" class="form-control form-control-sm" id="r-hasta" value="${S.hasta}" /></div>
          <button class="btn btn-primary btn-sm" id="r-aplicar"><i class="bi bi-funnel me-1"></i>Aplicar</button>
          <div class="ms-auto d-flex gap-2">
            <button class="btn btn-outline-secondary btn-sm" id="r-pdf"><i class="bi bi-file-earmark-pdf me-1"></i>PDF</button>
            <button class="btn btn-outline-secondary btn-sm" id="r-excel"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
          </div>
        </div>
      </div>

      <div class="row g-3 mb-3">
        ${S.resumen.map(([etiqueta, valor], i) => `
          <div class="col-6 col-xl-${S.resumen.length >= 5 ? 2 : 3}">
            <div class="card tarjeta-stat">
              <div class="icono ${["verde","","ambar","gris","",""][i] || ""}"><i class="bi bi-dot"></i></div>
              <div><div class="etiqueta">${esc(etiqueta)}</div><div class="valor">${valor}</div></div>
            </div>
          </div>`).join("")}
      </div>

      <div class="card">
        ${S.filas.length ? `
          <div class="table-responsive"><table class="table tabla-app mb-0">
            <thead><tr>${S.columnas.map((c, i) => `<th class="${i > 2 ? "num" : ""}">${esc(c)}</th>`).join("")}</tr></thead>
            <tbody>${pag.filas.map((f) => `<tr>${f.map((c, i) => `<td class="${i > 2 ? "num" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
          </table></div>
          ${UI.controlesPaginacion(pag, "data-pagina-rep")}`
          : `<div class="card-body">${UI.vacio({ icono: "bi-bar-chart", titulo: "Sin datos en el período", texto: "Prueba con otro rango de fechas." })}</div>`}
      </div>`;

    cont.querySelectorAll("[data-tipo]").forEach((b) => b.addEventListener("click", async () => {
      S.tipo = b.dataset.tipo; S.pagina = 1;
      await cargarYpintar();
    }));
    cont.querySelector("#r-aplicar").addEventListener("click", async () => {
      S.desde = cont.querySelector("#r-desde").value || inicioMesISO();
      S.hasta = cont.querySelector("#r-hasta").value || isoDia();
      S.pagina = 1;
      await cargarYpintar();
    });
    cont.querySelector("#r-pdf").addEventListener("click", () => {
      if (!S.filas.length) return UI.toast("No hay datos para exportar", "warning");
      UI.exportarPDF({
        titulo: `Reporte de ${TIPOS.find((t) => t.id === S.tipo).nombre.toLowerCase()}`,
        subtitulo: `Período: ${fecha(S.desde)} — ${fecha(S.hasta)}`,
        columnas: S.columnas,
        filas: S.filas,
        nombre: `reporte-${S.tipo}`,
        resumen: S.resumen.map(([k, v]) => `${k}: ${v}`).join(" · "),
      });
    });
    cont.querySelector("#r-excel").addEventListener("click", () => {
      if (!S.filas.length) return UI.toast("No hay datos para exportar", "warning");
      const objetos = S.filas.map((f) => Object.fromEntries(S.columnas.map((c, i) => [c, f[i]])));
      UI.exportarExcel(`reporte-${S.tipo}`, objetos, "Reporte");
    });
    cont.querySelectorAll("[data-pagina-rep]").forEach((b) => b.addEventListener("click", () => {
      S.pagina = Number(b.dataset.paginaRep); pintar(cont);
    }));
  }

  async function cargarYpintar() {
    const cont = S.cont;
    cont.innerHTML = `<div class="card"><div class="card-body py-5 text-center">
      <div class="spinner-border text-primary"></div><p class="text-secondary small mt-3 mb-0">Generando reporte…</p></div></div>`;
    try {
      await consultar();
      pintar(cont);
    } catch (error) {
      UI.mensajeError(error, "reportes");
      cont.innerHTML = `<div class="card"><div class="card-body">${UI.vacio({
        icono: "bi-exclamation-triangle", titulo: "No se pudo generar el reporte", texto: error.message || "",
      })}<div class="text-center"><a class="btn btn-primary" href="">Reintentar</a></div></div></div>`;
    }
  }

  window.Pages = window.Pages || {};
  window.Pages.reportes = {
    titulo: "Reportes",
    async render(cont) {
      S.cont = cont;
      S.desde = inicioMesISO();
      S.hasta = isoDia();
      await cargarYpintar();
    },
  };
})();
