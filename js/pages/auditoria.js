/* Auditoría de cambios (solo administrador). */
(function () {
  const UI = window.BE.ui;
  const { esc, fechaHora, isoDia, haceDiasISO } = window.BE.fmt;
  const sb = () => window.supabaseClient;

  const S = {
    filas: [], usuarios: new Map(), desde: haceDiasISO(7), hasta: isoDia(),
    tabla: "", operacion: "", filtro: "", pagina: 1, cont: null,
  };

  const TABLAS = [
    "productos", "categorias", "proveedores", "clientes", "ventas",
    "compras", "gastos", "perfiles", "configuracion_sistema",
  ];

  async function cargar() {
    const [a, u] = await Promise.all([
      sb().from("auditoria")
        .select("id, tabla, operacion, registro_id, datos_anteriores, datos_nuevos, usuario_id, creado_en")
        .gte("creado_en", `${S.desde}T00:00:00-05:00`)
        .lte("creado_en", `${S.hasta}T23:59:59-05:00`)
        .order("creado_en", { ascending: false })
        .limit(1000),
      sb().from("perfiles").select("id, nombre_completo, email"),
    ]);
    if (a.error) throw a.error;
    if (u.error) throw u.error;
    S.filas = a.data || [];
    S.usuarios = new Map((u.data || []).map((p) => [p.id, p]));
  }

  function usuario(id) {
    const p = S.usuarios.get(id);
    return p ? (p.nombre_completo || p.email) : "Sistema";
  }

  function filtradas() {
    const t = S.filtro.toLowerCase();
    return S.filas.filter((f) => {
      if (S.tabla && f.tabla !== S.tabla) return false;
      if (S.operacion && f.operacion !== S.operacion) return false;
      if (!t) return true;
      return `${f.tabla} ${f.registro_id || ""} ${usuario(f.usuario_id)} ${JSON.stringify(f.datos_nuevos || {})}`
        .toLowerCase().includes(t);
    });
  }

  const COLORES = { INSERT: "verde", UPDATE: "azul", DELETE: "rojo" };
  const ETIQUETAS = { INSERT: "Creación", UPDATE: "Edición", DELETE: "Eliminación" };

  function pintar(cont) {
    const pag = UI.paginar(filtradas(), S.pagina, 15);
    S.pagina = pag.pagina;
    const conteo = { INSERT: 0, UPDATE: 0, DELETE: 0 };
    S.filas.forEach((f) => { if (conteo[f.operacion] != null) conteo[f.operacion]++; });

    cont.innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-4">
          <div class="card tarjeta-stat">
            <div class="icono verde"><i class="bi bi-plus-circle"></i></div>
            <div><div class="etiqueta">Creaciones</div><div class="valor">${conteo.INSERT}</div></div>
          </div>
        </div>
        <div class="col-4">
          <div class="card tarjeta-stat">
            <div class="icono"><i class="bi bi-pencil-square"></i></div>
            <div><div class="etiqueta">Ediciones</div><div class="valor">${conteo.UPDATE}</div></div>
          </div>
        </div>
        <div class="col-4">
          <div class="card tarjeta-stat">
            <div class="icono rojo"><i class="bi bi-trash3"></i></div>
            <div><div class="etiqueta">Eliminaciones</div><div class="valor">${conteo.DELETE}</div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar flex-grow-1">
            <div class="buscador">
              <i class="bi bi-search"></i>
              <input class="form-control" id="buscar-audit" placeholder="Buscar por tabla, usuario o dato…" />
            </div>
            <div class="filtros">
              <select class="form-select" id="audit-tabla">
                <option value="">Todas las tablas</option>
                ${TABLAS.map((t) => `<option value="${t}" ${S.tabla === t ? "selected" : ""}>${t}</option>`).join("")}
              </select>
              <select class="form-select" id="audit-operacion">
                <option value="">Toda operación</option>
                <option value="INSERT" ${S.operacion === "INSERT" ? "selected" : ""}>Creación</option>
                <option value="UPDATE" ${S.operacion === "UPDATE" ? "selected" : ""}>Edición</option>
                <option value="DELETE" ${S.operacion === "DELETE" ? "selected" : ""}>Eliminación</option>
              </select>
              <input type="date" class="form-control" id="audit-desde" value="${S.desde}" aria-label="Desde" />
              <input type="date" class="form-control" id="audit-hasta" value="${S.hasta}" aria-label="Hasta" />
            </div>
          </div>
          <button class="btn btn-outline-secondary" id="audit-exportar">
            <i class="bi bi-file-earmark-excel me-1"></i>Excel
          </button>
        </div>
        <div id="tabla-auditoria">
          ${pag.filas.length ? `
            <div class="table-responsive">
              <table class="table tabla-app mb-0">
                <thead><tr>
                  <th>Fecha</th><th>Usuario</th><th>Tabla</th><th>Operación</th>
                  <th>Registro</th><th class="acciones"></th>
                </tr></thead>
                <tbody>${pag.filas.map((f) => `
                  <tr>
                    <td class="texto-tenue">${fechaHora(f.creado_en)}</td>
                    <td>${esc(usuario(f.usuario_id))}</td>
                    <td><span class="chip">${esc(f.tabla)}</span></td>
                    <td><span class="chip ${COLORES[f.operacion] || ""}">${ETIQUETAS[f.operacion] || f.operacion}</span></td>
                    <td class="mono texto-tenue">${esc((f.registro_id || "—").slice(0, 12))}</td>
                    <td class="acciones">
                      <button class="btn btn-sm btn-outline-secondary" data-detalle="${f.id}" title="Ver detalle">
                        <i class="bi bi-eye"></i>
                      </button>
                    </td>
                  </tr>`).join("")}</tbody>
              </table>
            </div>
            ${UI.controlesPaginacion(pag)}`
            : `<div class="card-body">${UI.vacio({
                icono: "bi-shield-check",
                titulo: "Sin registros de auditoría",
                texto: "Las modificaciones a productos, ventas, compras y configuración aparecerán aquí.",
              })}</div>`}
        </div>
      </div>`;

    cont.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      S.pagina = Number(b.dataset.pagina);
      pintar(cont);
    }));
    cont.querySelectorAll("[data-detalle]").forEach((b) => b.addEventListener("click", () => {
      verDetalle(Number(b.dataset.detalle));
    }));

    const buscar = cont.querySelector("#buscar-audit");
    buscar.addEventListener("input", UI.debounce(() => {
      S.filtro = buscar.value; S.pagina = 1; pintar(cont);
    }, 200));
    cont.querySelector("#audit-tabla").addEventListener("change", (e) => {
      S.tabla = e.target.value; S.pagina = 1; pintar(cont);
    });
    cont.querySelector("#audit-operacion").addEventListener("change", (e) => {
      S.operacion = e.target.value; S.pagina = 1; pintar(cont);
    });
    const recargarRango = async () => {
      S.desde = cont.querySelector("#audit-desde").value || haceDiasISO(7);
      S.hasta = cont.querySelector("#audit-hasta").value || isoDia();
      S.pagina = 1;
      await cargar();
      pintar(cont);
    };
    cont.querySelector("#audit-desde").addEventListener("change", recargarRango);
    cont.querySelector("#audit-hasta").addEventListener("change", recargarRango);
    cont.querySelector("#audit-exportar").addEventListener("click", () => {
      UI.exportarExcel("auditoria", filtradas().map((f) => ({
        Fecha: fechaHora(f.creado_en),
        Usuario: usuario(f.usuario_id),
        Tabla: f.tabla,
        Operación: ETIQUETAS[f.operacion] || f.operacion,
        Registro: f.registro_id || "",
      })), "Auditoría");
    });
  }

  function verDetalle(id) {
    const f = S.filas.find((x) => x.id === id);
    if (!f) return;
    const claves = new Set([
      ...Object.keys(f.datos_anteriores || {}),
      ...Object.keys(f.datos_nuevos || {}),
    ]);
    const ignorar = new Set(["actualizado_en", "creado_en"]);
    const filas = [...claves].filter((k) => !ignorar.has(k)).sort().map((k) => {
      const antes = f.datos_anteriores ? f.datos_anteriores[k] : undefined;
      const despues = f.datos_nuevos ? f.datos_nuevos[k] : undefined;
      const cambio = JSON.stringify(antes) !== JSON.stringify(despues);
      return `
        <tr class="${cambio ? "" : "texto-tenue"}">
          <td class="mono">${esc(k)}</td>
          <td class="small">${antes === undefined ? "—" : esc(JSON.stringify(antes))}</td>
          <td class="small">${despues === undefined ? "—" : esc(JSON.stringify(despues))}</td>
        </tr>`;
    }).join("");

    UI.modal({
      titulo: `Auditoría · ${f.tabla}`,
      tamano: "modal-lg",
      contenido: `
        <div class="d-flex flex-wrap gap-4 mb-3">
          <div><div class="etiqueta-mini">Fecha</div><div class="fw-semibold">${fechaHora(f.creado_en)}</div></div>
          <div><div class="etiqueta-mini">Usuario</div><div class="fw-semibold">${esc(usuario(f.usuario_id))}</div></div>
          <div><div class="etiqueta-mini">Operación</div><span class="chip ${COLORES[f.operacion] || ""}">${ETIQUETAS[f.operacion] || f.operacion}</span></div>
          <div><div class="etiqueta-mini">Registro</div><div class="mono small">${esc(f.registro_id || "—")}</div></div>
        </div>
        ${filas ? `
          <div class="table-responsive border rounded">
            <table class="table tabla-app mb-0">
              <thead><tr><th>Campo</th><th>Antes</th><th>Después</th></tr></thead>
              <tbody>${filas}</tbody>
            </table>
          </div>` : '<p class="text-secondary small mb-0">Sin datos para mostrar.</p>'}`,
      footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>`,
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.auditoria = {
    titulo: "Auditoría",
    async render(cont) {
      S.cont = cont;
      S.desde = haceDiasISO(7);
      S.hasta = isoDia();
      await cargar();
      S.pagina = 1;
      pintar(cont);
    },
  };
})();
