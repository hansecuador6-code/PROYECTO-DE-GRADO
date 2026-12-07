/* Gastos del negocio. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, fecha, isoDia, inicioMesISO } = window.BE.fmt;
  const sb = () => window.supabaseClient;
  const S = { filas: [], metodos: [], desde: inicioMesISO(), hasta: isoDia(), filtro: "", pagina: 1 };

  async function cargar() {
    const [g, m] = await Promise.all([
      sb().from("gastos")
        .select("id, categoria, descripcion, fecha, valor, comprobante, estado, medio_pago_id, metodos_pago(nombre), perfiles(nombre_completo)")
        .gte("fecha", S.desde).lte("fecha", S.hasta)
        .order("fecha", { ascending: false }),
      sb().from("metodos_pago").select("id, nombre, es_efectivo").eq("activo", true).order("id"),
    ]);
    if (g.error) throw g.error;
    if (m.error) throw m.error;
    S.filas = g.data || [];
    S.metodos = m.data || [];
  }

  function filtradas() {
    const t = S.filtro.toLowerCase();
    return S.filas.filter((g) => `${g.categoria} ${g.descripcion} ${g.comprobante || ""}`.toLowerCase().includes(t));
  }

  function pintar(cont) {
    const pag = UI.paginar(filtradas(), S.pagina, 10);
    S.pagina = pag.pagina;
    const total = filtradas().filter((g) => g.estado === "confirmado").reduce((s, g) => s + Number(g.valor), 0);

    cont.innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-12 col-md-5 col-xl-4">
          <div class="card tarjeta-stat">
            <div class="icono ambar"><i class="bi bi-wallet2"></i></div>
            <div><div class="etiqueta">Gastos del período</div><div class="valor">${money(total)}</div>
              <div class="nota">${fecha(S.desde)} — ${fecha(S.hasta)}</div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar flex-grow-1">
            <div class="buscador"><i class="bi bi-search"></i>
              <input class="form-control" id="buscar-gasto" placeholder="Buscar gasto…" />
            </div>
            <div class="filtros">
              <input type="date" class="form-control" id="g-desde" value="${S.desde}" aria-label="Desde" />
              <input type="date" class="form-control" id="g-hasta" value="${S.hasta}" aria-label="Hasta" />
            </div>
          </div>
          <div class="d-flex gap-2">
            <button class="btn btn-outline-secondary" id="btn-exportar-gastos"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
            <button class="btn btn-primary" id="btn-nuevo-gasto"><i class="bi bi-plus-lg me-1"></i>Nuevo gasto</button>
          </div>
        </div>
        <div id="tabla-gastos">
          ${pag.filas.length ? `
            <div class="table-responsive"><table class="table tabla-app mb-0">
              <thead><tr><th>Descripción</th><th>Categoría</th><th>Fecha</th><th>Pago</th><th>Registró</th><th class="num">Valor</th><th>Estado</th></tr></thead>
              <tbody>${pag.filas.map((g) => `
                <tr>
                  <td><strong>${esc(g.descripcion)}</strong>${g.comprobante ? `<div class="detalle texto-tenue">${esc(g.comprobante)}</div>` : ""}</td>
                  <td><span class="chip">${esc(g.categoria)}</span></td>
                  <td class="texto-tenue">${fecha(g.fecha)}</td>
                  <td class="texto-tenue">${esc(g.metodos_pago ? g.metodos_pago.nombre : "—")}</td>
                  <td class="texto-tenue">${esc(g.perfiles ? g.perfiles.nombre_completo : "—")}</td>
                  <td class="num"><strong>${money(g.valor)}</strong></td>
                  <td>${UI.chipEstado(g.estado)}</td>
                </tr>`).join("")}</tbody>
            </table></div>
            ${UI.controlesPaginacion(pag)}`
            : `<div class="card-body">${UI.vacio({ icono: "bi-wallet2", titulo: "Sin gastos en el período", texto: "Registra los egresos para reflejarlos en reportes y caja." })}</div>`}
        </div>
      </div>`;

    cont.querySelectorAll("[data-pagina]").forEach((btn) => btn.addEventListener("click", () => {
      S.pagina = Number(btn.dataset.pagina); pintar(cont);
    }));
  }

  function formulario() {
    const metodos = S.metodos.map((m) => `<option value="${m.id}">${esc(m.nombre)}</option>`).join("");
    UI.modal({
      titulo: "Nuevo gasto",
      contenido: `
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label" for="ga-categoria">Categoría *</label>
            <input class="form-control" id="ga-categoria" list="lista-categorias" maxlength="60" placeholder="Ej. Servicios básicos" />
            <datalist id="lista-categorias">
              <option>Servicios básicos</option><option>Mantenimiento</option>
              <option>Insumos</option><option>Transporte</option><option>Otros</option>
            </datalist>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="ga-fecha">Fecha *</label>
            <input type="date" class="form-control" id="ga-fecha" value="${isoDia()}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="ga-desc">Descripción *</label>
            <input class="form-control" id="ga-desc" maxlength="150" />
          </div>
          <div class="col-md-4">
            <label class="form-label" for="ga-valor">Valor *</label>
            <div class="input-group"><span class="input-group-text">$</span>
              <input type="number" class="form-control" id="ga-valor" min="0.01" step="0.01" />
            </div>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="ga-metodo">Medio de pago</label>
            <select class="form-select" id="ga-metodo">${metodos}</select>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="ga-comprobante">Comprobante</label>
            <input class="form-control" id="ga-comprobante" maxlength="60" />
          </div>
          <div class="col-12"><div class="text-danger small" id="ga-error"></div></div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="ga-guardar">Registrar gasto</button>`,
      onMount: (el, api) => {
        el.querySelector("#ga-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#ga-error");
          err.textContent = "";
          const categoria = el.querySelector("#ga-categoria").value.trim();
          const descripcion = el.querySelector("#ga-desc").value.trim();
          const valor = Number(el.querySelector("#ga-valor").value);
          if (!categoria) return (err.textContent = "La categoría es obligatoria.");
          if (!descripcion) return (err.textContent = "La descripción es obligatoria.");
          if (!(valor > 0)) return (err.textContent = "El valor debe ser mayor que cero.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          try {
            const { error } = await sb().rpc("registrar_gasto", {
              p_categoria: categoria, p_descripcion: descripcion, p_valor: valor,
              p_metodo: Number(el.querySelector("#ga-metodo").value),
              p_comprobante: el.querySelector("#ga-comprobante").value.trim() || null,
              p_fecha: el.querySelector("#ga-fecha").value || isoDia(),
            });
            if (error) throw error;
            api.cerrar();
            UI.toast("Gasto registrado");
            await cargar();
            pintar(S.cont);
          } catch (error) {
            UI.mensajeError(error, "gastos");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.gastos = {
    titulo: "Gastos",
    async render(cont) {
      S.cont = cont;
      await cargar();
      pintar(cont);

      cont.querySelector("#btn-nuevo-gasto").addEventListener("click", formulario);
      cont.querySelector("#btn-exportar-gastos").addEventListener("click", () => {
        UI.exportarExcel("gastos", filtradas().map((g) => ({
          Fecha: g.fecha, Categoría: g.categoria, Descripción: g.descripcion,
          Valor: Number(g.valor), Pago: g.metodos_pago ? g.metodos_pago.nombre : "",
          Comprobante: g.comprobante || "", Estado: g.estado,
        })), "Gastos");
      });
      const b = cont.querySelector("#buscar-gasto");
      b.addEventListener("input", UI.debounce(() => { S.filtro = b.value; S.pagina = 1; pintar(cont); }, 200));
      cont.querySelector("#g-desde").addEventListener("change", async (e) => {
        S.desde = e.target.value || inicioMesISO(); S.pagina = 1; await cargar(); pintar(cont);
      });
      cont.querySelector("#g-hasta").addEventListener("change", async (e) => {
        S.hasta = e.target.value || isoDia(); S.pagina = 1; await cargar(); pintar(cont);
      });
    },
  };
})();
