/* Componentes de interfaz compartidos. */
(function (root) {
  const { esc, money, fecha, fechaHora } = root.BE.fmt;

  function toast(mensaje, tipo = "success", ms = 3800) {
    const cont = document.getElementById("toasts");
    if (!cont) return;
    const iconos = {
      success: "bi-check-circle-fill", danger: "bi-x-circle-fill",
      warning: "bi-exclamation-triangle-fill", info: "bi-info-circle-fill",
    };
    const el = document.createElement("div");
    el.className = `toast align-items-center border-0 shadow-sm text-bg-${tipo}`;
    el.setAttribute("role", "alert");
    el.innerHTML = `
      <div class="d-flex">
        <div class="toast-body d-flex align-items-center gap-2">
          <i class="bi ${iconos[tipo] || iconos.info}"></i>
          <span>${esc(mensaje)}</span>
        </div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button>
      </div>`;
    cont.appendChild(el);
    const t = new bootstrap.Toast(el, { delay: ms });
    el.addEventListener("hidden.bs.toast", () => el.remove());
    t.show();
  }

  function mensajeError(error, contexto = "") {
    if (!error) return;
    let texto = error.message || String(error);
    const codigo = error.code || "";
    if (codigo === "23505" || /duplicate key|ya existe/i.test(texto)) {
      texto = "Ya existe un registro con ese código o nombre.";
    } else if (codigo === "42501" || /permission denied|row-level security/i.test(texto)) {
      texto = "No tienes permisos para realizar esta acción.";
    } else if (/JWT|sesión|session/i.test(texto) && /expirad|inval/i.test(texto)) {
      texto = "Tu sesión expiró. Vuelve a iniciar sesión.";
    } else if (/relation .* does not exist|Could not find the table/i.test(texto)) {
      texto = "Falta crear las tablas. Ejecuta supabase/aplicar-todo.sql en Supabase.";
    } else if (/schema cache/i.test(texto)) {
      texto = "La base de datos aún no está lista. Recarga en unos segundos.";
    }
    console.error("[Bar Escolar]", contexto, error);
    toast(texto, "danger", 6000);
  }

  function confirmar({ titulo = "Confirmar", mensaje = "", textoOk = "Aceptar", peligro = false, textoCancelar = "Cancelar" }) {
    return new Promise((resolve) => {
      const rootEl = document.getElementById("modal-root");
      const wrap = document.createElement("div");
      wrap.className = "modal fade";
      wrap.tabIndex = -1;
      wrap.innerHTML = `
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content">
            <div class="modal-header border-0 pb-0">
              <h5 class="modal-title">${esc(titulo)}</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
            </div>
            <div class="modal-body pt-2">
              <p class="mb-0 text-secondary">${esc(mensaje)}</p>
            </div>
            <div class="modal-footer border-0 pt-0">
              <button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">${esc(textoCancelar)}</button>
              <button type="button" class="btn ${peligro ? "btn-danger" : "btn-primary"}" data-ok>${esc(textoOk)}</button>
            </div>
          </div>
        </div>`;
      rootEl.appendChild(wrap);
      const modal = new bootstrap.Modal(wrap);
      let resultado = false;
      wrap.querySelector("[data-ok]").addEventListener("click", () => {
        resultado = true;
        modal.hide();
      });
      wrap.addEventListener("hidden.bs.modal", () => {
        modal.dispose();
        wrap.remove();
        resolve(resultado);
      });
      modal.show();
    });
  }

  let modalSeq = 0;

  /**
   * Abre un modal con HTML propio.
   * Devuelve { el, modal, cerrar, consultar } y ejecuta onMount(el) tras mostrarse.
   */
  function modal({ titulo, contenido = "", footer = "", tamano = "", onMount, alCerrar }) {
    const rootEl = document.getElementById("modal-root");
    const id = `modal-${++modalSeq}`;
    const wrap = document.createElement("div");
    wrap.className = "modal fade";
    wrap.tabIndex = -1;
    wrap.id = id;
    wrap.innerHTML = `
      <div class="modal-dialog ${tamano} modal-dialog-scrollable">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">${esc(titulo)}</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
          </div>
          <div class="modal-body">${contenido}</div>
          ${footer ? `<div class="modal-footer">${footer}</div>` : ""}
        </div>
      </div>`;
    rootEl.appendChild(wrap);
    const inst = new bootstrap.Modal(wrap);
    const api = {
      el: wrap,
      modal: inst,
      cerrar: () => inst.hide(),
      consultar: (sel) => wrap.querySelector(sel),
    };
    wrap.addEventListener("shown.bs.modal", () => {
      if (typeof onMount === "function") onMount(wrap, api);
    });
    wrap.addEventListener("hidden.bs.modal", () => {
      if (typeof alCerrar === "function") alCerrar();
      inst.dispose();
      wrap.remove();
    });
    inst.show();
    return api;
  }

  function vacio({ icono = "bi-inbox", titulo = "Sin registros", texto = "" }) {
    return `
      <div class="estado-vacio">
        <div class="icono"><i class="bi ${icono}"></i></div>
        <h3>${esc(titulo)}</h3>
        <p>${esc(texto)}</p>
      </div>`;
  }

  function paginar(rows, pagina, porPagina = 10) {
    const total = rows.length;
    const paginas = Math.max(1, Math.ceil(total / porPagina));
    const actual = Math.min(Math.max(1, pagina), paginas);
    const inicio = (actual - 1) * porPagina;
    return {
      filas: rows.slice(inicio, inicio + porPagina),
      total, paginas, pagina: actual, desde: total ? inicio + 1 : 0,
      hasta: Math.min(inicio + porPagina, total),
    };
  }

  function controlesPaginacion(pag, atributo = "data-pagina") {
    if (pag.paginas <= 1) {
      return `<div class="paginacion"><span class="info">${pag.total} registro(s)</span></div>`;
    }
    let botones = "";
    const desde = Math.max(1, pag.pagina - 2);
    const hasta = Math.min(pag.paginas, desde + 4);
    for (let p = desde; p <= hasta; p++) {
      botones += `<button class="btn ${p === pag.pagina ? "btn-primary" : "btn-outline-secondary"}"
        ${atributo}="${p}">${p}</button>`;
    }
    return `
      <div class="paginacion">
        <span class="info">Mostrando ${pag.desde}–${pag.hasta} de ${pag.total}</span>
        <div class="pager">
          <button class="btn btn-outline-secondary" ${atributo}="${pag.pagina - 1}" ${pag.pagina === 1 ? "disabled" : ""}>
            <i class="bi bi-chevron-left"></i>
          </button>
          ${botones}
          <button class="btn btn-outline-secondary" ${atributo}="${pag.pagina + 1}" ${pag.pagina === pag.paginas ? "disabled" : ""}>
            <i class="bi bi-chevron-right"></i>
          </button>
        </div>
      </div>`;
  }

  function debounce(fn, espera = 250) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), espera);
    };
  }

  function botonCargando(btn, cargando, textoOriginal) {
    if (!btn) return;
    if (cargando) {
      btn.dataset.texto = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${textoOriginal || "Guardando…"}`;
    } else {
      btn.disabled = false;
      btn.innerHTML = btn.dataset.texto || btn.innerHTML;
    }
  }

  function exportarExcel(nombre, filas, hoja = "Datos") {
    const XLSX = root.XLSX;
    if (!XLSX) return toast("No se pudo cargar el módulo de Excel", "danger");
    const ws = XLSX.utils.json_to_sheet(filas);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, hoja);
    XLSX.writeFile(wb, `${nombre}-${root.BE.fmt.isoDia()}.xlsx`);
  }

  function exportarPDF({ titulo, subtitulo = "", columnas, filas, nombre = "reporte", resumen = "" }) {
    const jsPDF = root.jspdf && root.jspdf.jsPDF;
    if (!jsPDF) return toast("No se pudo cargar el módulo PDF", "danger");
    const doc = new jsPDF({ orientation: columnas.length > 5 ? "landscape" : "portrait", unit: "pt", format: "a4" });
    const ancho = doc.internal.pageSize.getWidth();

    doc.setFillColor(22, 50, 79);
    doc.rect(0, 0, ancho, 62, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text("Bar Escolar", 40, 27);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(titulo, 40, 44);
    doc.text(`Generado: ${fechaHora(new Date())}`, ancho - 40, 44, { align: "right" });

    doc.setTextColor(31, 41, 55);
    let y = 82;
    if (subtitulo) {
      doc.setFontSize(10);
      doc.text(subtitulo, 40, y);
      y += 16;
    }
    if (resumen) {
      doc.setFontSize(9);
      doc.setTextColor(107, 114, 128);
      doc.text(resumen, 40, y);
      y += 10;
      doc.setTextColor(31, 41, 55);
    }

    doc.autoTable({
      startY: y,
      head: [columnas],
      body: filas,
      margin: { left: 40, right: 40 },
      styles: { fontSize: 8, cellPadding: 5, textColor: [31, 41, 55] },
      headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [249, 250, 251] },
      didDrawPage: () => {
        const hojas = doc.internal.getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(156, 163, 175);
        doc.text(`Página ${hojas}`, ancho - 40, doc.internal.pageSize.getHeight() - 20, { align: "right" });
      },
    });

    doc.save(`${nombre}-${root.BE.fmt.isoDia()}.pdf`);
  }

  function descargarTexto(nombre, contenido, mime = "text/plain") {
    const blob = new Blob([contenido], { type: `${mime};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function chipEstado(estado) {
    const mapa = {
      confirmada: "verde", cerrada: "gris", abierta: "azul",
      anulada: "rojo", activo: "verde", inactivo: "gris",
      autorizada: "verde", rechazada: "rojo", borrador: "ambar",
    };
    const color = mapa[estado] || "gris";
    return `<span class="chip ${color}">${esc(estado)}</span>`;
  }

  /** Agrupa importes para los resúmenes de cabecera. */
  function lineaResumen(etiqueta, valor) {
    return `<div class="resumen-linea"><span>${esc(etiqueta)}</span><span>${money(valor)}</span></div>`;
  }

  root.BE.ui = {
    toast, mensajeError, confirmar, modal, vacio, paginar, controlesPaginacion,
    debounce, botonCargando, exportarExcel, exportarPDF, descargarTexto,
    chipEstado, lineaResumen, esc, money, fecha, fechaHora,
  };
})(typeof window !== "undefined" ? window : globalThis);
