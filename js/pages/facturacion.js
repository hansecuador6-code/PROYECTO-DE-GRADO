/* Facturación: comprobantes internos y preparación SRI. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, fecha, fechaHora, isoDia, inicioMesISO, num } = window.BE.fmt;
  const sb = () => window.supabaseClient;

  const S = {
    ventas: [], facturas: new Map(), filtro: "", estado: "",
    desde: inicioMesISO(), hasta: isoDia(), pagina: 1, cont: null,
    config: {},
  };

  async function cargar() {
    const [v, f, cfg] = await Promise.all([
      sb().from("v_ventas_detalle").select("*")
        .gte("fecha", `${S.desde}T00:00:00-05:00`).lte("fecha", `${S.hasta}T23:59:59-05:00`)
        .eq("estado", "confirmada").order("fecha", { ascending: false }),
      sb().from("facturas").select("*").order("creado_en", { ascending: false }),
      sb().from("configuracion_sistema").select("clave, valor")
        .in("clave", ["nombre_negocio", "ruc", "direccion", "telefono", "facturacion_habilitada", "iva_porcentaje"]),
    ]);
    if (v.error) throw v.error;
    if (f.error) throw f.error;
    if (cfg.error) throw cfg.error;
    S.ventas = v.data || [];
    S.facturas = new Map((f.data || []).map((x) => [x.venta_id, x]));
    S.config = Object.fromEntries((cfg.data || []).map((c) => [c.clave, c.valor]));
  }

  function habilitada() {
    return String(S.config.facturacion_habilitada || "").toLowerCase() === "true";
  }

  function filtradas() {
    const t = S.filtro.toLowerCase();
    return S.ventas.filter((v) => {
      const f = S.facturas.get(v.id);
      const estado = f ? f.estado : "sin_comprobante";
      if (S.estado && estado !== S.estado) return false;
      return `${v.numero} ${v.cliente || ""}`.toLowerCase().includes(t);
    });
  }

  function chipFactura(estado) {
    const mapa = {
      sin_comprobante: ["", "Sin comprobante"],
      borrador: ["ambar", "Borrador"],
      generada: ["azul", "Generada"],
      firmada: ["azul", "Firmada"],
      enviada: ["azul", "Enviada"],
      autorizada: ["verde", "Autorizada"],
      rechazada: ["rojo", "Rechazada"],
      anulada: ["rojo", "Anulada"],
    };
    const [color, texto] = mapa[estado] || ["", estado];
    return `<span class="chip ${color}">${esc(texto)}</span>`;
  }

  function pintar(cont) {
    const pag = UI.paginar(filtradas(), S.pagina, 10);
    S.pagina = pag.pagina;
    const conFactura = S.ventas.filter((v) => S.facturas.has(v.id)).length;
    const totalPeriodo = S.ventas.reduce((s, v) => s + Number(v.total), 0);

    cont.innerHTML = `
      <div class="alert ${habilitada() ? "alert-light" : "alert-warning"} border d-flex gap-3 align-items-start mb-3">
        <i class="bi ${habilitada() ? "bi-info-circle" : "bi-exclamation-triangle"} fs-5"></i>
        <div class="small">
          <strong>${habilitada() ? "Módulo de facturación preparado." : "Facturación electrónica no habilitada."}</strong>
          <div class="mt-1">
            ${habilitada()
              ? "El sistema genera comprobantes internos y deja el registro listo para firma y envío. La autorización del SRI requiere certificado digital, firma XAdES-BES y un servicio de integración externo (ver <code>docs/arquitectura.md</code>)."
              : "La emisión de facturas electrónicas requiere certificado digital, firma electrónica y autorización del SRI. Este módulo <strong>no simula</strong> autorizaciones: mientras no tengas la integración, los comprobantes son internos."}
          </div>
          <div class="mt-2 text-secondary">
            Configura el RUC y los datos del negocio en <a href="#/configuracion">Configuración</a>.
          </div>
        </div>
      </div>

      <div class="row g-3 mb-3">
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono"><i class="bi bi-receipt"></i></div>
            <div><div class="etiqueta">Ventas del período</div><div class="valor">${num(S.ventas.length)}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono verde"><i class="bi bi-file-earmark-check"></i></div>
            <div><div class="etiqueta">Con comprobante</div><div class="valor">${num(conFactura)}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono ambar"><i class="bi bi-hourglass-split"></i></div>
            <div><div class="etiqueta">Pendientes</div><div class="valor">${num(S.ventas.length - conFactura)}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono gris"><i class="bi bi-cash-coin"></i></div>
            <div><div class="etiqueta">Total facturable</div><div class="valor">${money(totalPeriodo)}</div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar flex-grow-1">
            <div class="buscador">
              <i class="bi bi-search"></i>
              <input class="form-control" id="buscar-fact" placeholder="Buscar por comprobante o cliente…" />
            </div>
            <div class="filtros">
              <select class="form-select" id="filtro-estado-fact">
                <option value="">Todos los estados</option>
                <option value="sin_comprobante">Sin comprobante</option>
                <option value="borrador">Borrador</option>
                <option value="generada">Generada</option>
                <option value="autorizada">Autorizada</option>
                <option value="rechazada">Rechazada</option>
              </select>
              <input type="date" class="form-control" id="fact-desde" value="${S.desde}" aria-label="Desde" />
              <input type="date" class="form-control" id="fact-hasta" value="${S.hasta}" aria-label="Hasta" />
            </div>
          </div>
        </div>
        <div id="tabla-facturas">
          ${pag.filas.length ? `
            <div class="table-responsive">
              <table class="table tabla-app mb-0">
                <thead><tr>
                  <th>Venta</th><th>Cliente</th><th>Fecha</th><th class="num">Total</th>
                  <th>Comprobante</th><th>Estado</th><th class="acciones">Acciones</th>
                </tr></thead>
                <tbody>${pag.filas.map((v) => {
                  const f = S.facturas.get(v.id);
                  const estado = f ? f.estado : "sin_comprobante";
                  return `
                    <tr>
                      <td class="mono">${esc(v.numero)}</td>
                      <td>${esc(v.cliente || "Consumidor final")}</td>
                      <td class="texto-tenue">${fecha(v.fecha)}</td>
                      <td class="num"><strong>${money(v.total)}</strong></td>
                      <td class="mono texto-tenue">${f ? esc(f.numero) : "—"}</td>
                      <td>${chipFactura(estado)}</td>
                      <td class="acciones">
                        ${f
                          ? `<button class="btn btn-sm btn-outline-secondary" data-ver-factura="${v.id}" title="Ver comprobante"><i class="bi bi-eye"></i></button>
                             <button class="btn btn-sm btn-outline-secondary" data-pdf-factura="${v.id}" title="Descargar PDF"><i class="bi bi-file-earmark-pdf"></i></button>`
                          : `<button class="btn btn-sm btn-primary" data-preparar="${v.id}" title="Preparar comprobante"><i class="bi bi-plus-lg me-1"></i>Preparar</button>`}
                      </td>
                    </tr>`;
                }).join("")}</tbody>
              </table>
            </div>
            ${UI.controlesPaginacion(pag)}`
            : `<div class="card-body">${UI.vacio({
                icono: "bi-receipt",
                titulo: "Sin ventas en el período",
                texto: "Cambia el rango de fechas o registra ventas para preparar comprobantes.",
              })}</div>`}
        </div>
      </div>

      <div class="card mt-3">
        <div class="card-header"><h2>Requisitos para facturación electrónica</h2></div>
        <div class="card-body">
          <div class="row g-3 small">
            ${[
              ["Certificado digital", "Archivo .p12 vigente emitido por una entidad autorizada (Security Data, BCE, Uanataca…)."],
              ["Firma electrónica", "XAdES-BES sobre el XML de la factura, con la clave del certificado."],
              ["Ambiente SRI", "Pruebas (1) y producción (2). El sistema no cambia de ambiente por sí solo."],
              ["Autorización", "Solo el SRI autoriza el comprobante; el estado se actualiza cuando la integración responde."],
            ].map(([titulo, texto]) => `
              <div class="col-md-6">
                <div class="d-flex gap-2">
                  <i class="bi bi-check2-circle text-success"></i>
                  <div><strong>${esc(titulo)}</strong><div class="texto-tenue">${esc(texto)}</div></div>
                </div>
              </div>`).join("")}
          </div>
        </div>
      </div>`;

    cont.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      S.pagina = Number(b.dataset.pagina);
      pintar(cont);
    }));
    cont.querySelectorAll("[data-preparar]").forEach((b) => b.addEventListener("click", () => preparar(b.dataset.preparar)));
    cont.querySelectorAll("[data-ver-factura]").forEach((b) => b.addEventListener("click", () => verFactura(b.dataset.verFactura)));
    cont.querySelectorAll("[data-pdf-factura]").forEach((b) => b.addEventListener("click", () => descargarPDF(b.dataset.pdfFactura)));

    const buscar = cont.querySelector("#buscar-fact");
    buscar.addEventListener("input", UI.debounce(() => {
      S.filtro = buscar.value; S.pagina = 1; pintar(cont);
    }, 200));
    cont.querySelector("#filtro-estado-fact").addEventListener("change", (e) => {
      S.estado = e.target.value; S.pagina = 1; pintar(cont);
    });
    const rango = async () => {
      S.desde = cont.querySelector("#fact-desde").value || inicioMesISO();
      S.hasta = cont.querySelector("#fact-hasta").value || isoDia();
      S.pagina = 1;
      await cargar();
      pintar(cont);
    };
    cont.querySelector("#fact-desde").addEventListener("change", rango);
    cont.querySelector("#fact-hasta").addEventListener("change", rango);
  }

  async function preparar(ventaId) {
    const v = S.ventas.find((x) => x.id === ventaId);
    if (!v) return;
    if (!S.config.ruc) {
      const ok = await UI.confirmar({
        titulo: "Falta el RUC del negocio",
        mensaje: "Un comprobante electrónico requiere el RUC. Puedes continuar para guardar un borrador interno, pero no será válido para el SRI.",
        textoOk: "Continuar como borrador",
      });
      if (!ok) return;
    }

    const { data: detalle, error: e1 } = await sb().from("detalle_ventas")
      .select("cantidad, precio_unitario, subtotal, productos(nombre, codigo)")
      .eq("venta_id", ventaId);
    if (e1) return UI.mensajeError(e1, "detalle factura");

    const secuencial = String(Date.now()).slice(-9);
    const numero = `${String(S.config.ruc || "0000000000000").slice(0, 13)}001001${secuencial}`;

    const { data, error } = await sb().from("facturas").insert({
      venta_id: ventaId,
      numero,
      estado: "borrador",
      mensaje_sri: "Comprobante interno. No autorizado por el SRI.",
    }).select("*").single();
    if (error) return UI.mensajeError(error, "crear factura");

    S.facturas.set(ventaId, data);
    await cargar();
    pintar(S.cont);
    await descargarPDF(ventaId, detalle || []);
    UI.toast("Comprobante preparado como borrador", "info", 5000);
  }

  function lineasFactura(ventaId) {
    return sb().from("detalle_ventas")
      .select("cantidad, precio_unitario, subtotal, productos(nombre, codigo)")
      .eq("venta_id", ventaId);
  }

  async function descargarPDF(ventaId, detalleCache) {
    const v = S.ventas.find((x) => x.id === ventaId);
    const f = S.facturas.get(ventaId);
    if (!v || !f) return;
    let filas = detalleCache;
    if (!filas) {
      const { data, error } = await lineasFactura(ventaId);
      if (error) return UI.mensajeError(error, "detalle factura");
      filas = data || [];
    }

    const jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF) return UI.toast("No se pudo cargar el módulo PDF", "danger");

    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const ancho = doc.internal.pageSize.getWidth();

    doc.setFillColor(22, 50, 79);
    doc.rect(0, 0, ancho, 74, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(S.config.nombre_negocio || "Bar Escolar", 40, 30);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`RUC: ${S.config.ruc || "—"}`, 40, 46);
    doc.text(`Comprobante interno · ${f.numero}`, 40, 60);
    doc.text(`Emitido: ${fechaHora(f.creado_en)}`, ancho - 40, 60, { align: "right" });

    doc.setTextColor(31, 41, 55);
    doc.setFontSize(10);
    doc.text(`Cliente: ${v.cliente || "Consumidor final"}`, 40, 104);
    doc.text(`Venta: ${v.numero} · ${fecha(v.fecha)}`, 40, 120);

    doc.autoTable({
      startY: 140,
      head: [["#", "Producto", "Cant.", "P. unit.", "Subtotal"]],
      body: filas.map((r, i) => [
        i + 1,
        r.productos ? r.productos.nombre : "—",
        num(r.cantidad),
        money(r.precio_unitario),
        money(r.subtotal),
      ]),
      margin: { left: 40, right: 40 },
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [37, 99, 235], textColor: 255 },
      columnStyles: { 0: { cellWidth: 24 }, 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    });

    const y = doc.lastAutoTable.finalY + 20;
    doc.setFontSize(10);
    doc.text(`Total: ${money(v.total)}`, ancho - 40, y, { align: "right" });
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text("Comprobante interno generado por el sistema. No constituye una factura autorizada por el SRI.", 40, y + 28);
    doc.text(`Estado del comprobante: ${f.estado}`, 40, y + 42);

    const nombre = `comprobante-${v.numero}.pdf`;
    const blob = doc.output("blob");
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);

    try {
      const ruta = `${window.BE.Auth.usuario.id}/facturas/${nombre}`;
      const { error } = await sb().storage.from("documentos").upload(ruta, blob, {
        contentType: "application/pdf", upsert: true,
      });
      if (!error) await sb().from("facturas").update({ pdf_url: ruta }).eq("id", f.id);
    } catch (_) { /* almacenamiento opcional */ }
  }

  function verFactura(ventaId) {
    const v = S.ventas.find((x) => x.id === ventaId);
    const f = S.facturas.get(ventaId);
    if (!v || !f) return;
    UI.modal({
      titulo: `Comprobante ${f.numero}`,
      contenido: `
        <div class="d-flex flex-wrap gap-4 mb-3">
          <div><div class="etiqueta-mini">Venta</div><div class="mono">${esc(v.numero)}</div></div>
          <div><div class="etiqueta-mini">Cliente</div><div class="fw-semibold">${esc(v.cliente || "Consumidor final")}</div></div>
          <div><div class="etiqueta-mini">Total</div><div class="fw-semibold">${money(v.total)}</div></div>
          <div><div class="etiqueta-mini">Estado</div>${chipFactura(f.estado)}</div>
        </div>
        <dl class="row small mb-0">
          <dt class="col-sm-3">Número</dt><dd class="col-sm-9 mono">${esc(f.numero)}</dd>
          <dt class="col-sm-3">Clave de acceso</dt><dd class="col-sm-9 mono">${esc(f.clave_acceso || "No generada")}</dd>
          <dt class="col-sm-3">Mensaje SRI</dt><dd class="col-sm-9">${esc(f.mensaje_sri || "—")}</dd>
          <dt class="col-sm-3">XML</dt><dd class="col-sm-9">${f.xml_url ? `<a href="${esc(f.xml_url)}" target="_blank" rel="noopener">Ver XML</a>` : "No generado"}</dd>
          <dt class="col-sm-3">PDF</dt><dd class="col-sm-9">${f.pdf_url ? "Guardado en Storage" : "No almacenado"}</dd>
        </dl>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
        <button class="btn btn-primary" id="ver-pdf"><i class="bi bi-file-earmark-pdf me-1"></i>Descargar PDF</button>`,
      onMount: (el) => {
        el.querySelector("#ver-pdf").addEventListener("click", () => descargarPDF(ventaId));
      },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.facturacion = {
    titulo: "Facturación",
    async render(cont) {
      S.cont = cont;
      S.desde = inicioMesISO();
      S.hasta = isoDia();
      await cargar();
      S.pagina = 1;
      pintar(cont);
    },
  };
})();
