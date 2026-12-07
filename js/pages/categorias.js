/* Categorías de productos. */
(function () {
  const UI = window.BE.ui;
  const { esc, num } = window.BE.fmt;
  const sb = () => window.supabaseClient;
  const estado = { filas: [], filtro: "", pagina: 1, porPagina: 10 };

  async function cargar() {
    const { data, error } = await sb()
      .from("categorias")
      .select("id, nombre, descripcion, activo, es_demo, productos(count)")
      .order("nombre");
    if (error) throw error;
    estado.filas = data || [];
  }

  function filtradas() {
    const t = estado.filtro.toLowerCase();
    return estado.filas.filter((c) => `${c.nombre} ${c.descripcion || ""}`.toLowerCase().includes(t));
  }

  function tabla(cont) {
    const pag = UI.paginar(filtradas(), estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const el = cont.querySelector("#tabla-categorias");
    el.innerHTML = pag.filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr><th>Categoría</th><th>Descripción</th><th class="num">Productos</th><th>Estado</th><th class="acciones">Acciones</th></tr></thead>
            <tbody>${pag.filas.map((c) => `
              <tr>
                <td><strong>${esc(c.nombre)}</strong></td>
                <td class="texto-tenue">${esc(c.descripcion || "—")}</td>
                <td class="num">${num(c.productos && c.productos[0] ? c.productos[0].count : 0)}</td>
                <td>${UI.chipEstado(c.activo ? "activo" : "inactivo")}</td>
                <td class="acciones">
                  <button class="btn btn-sm btn-outline-secondary" data-editar="${c.id}"><i class="bi bi-pencil"></i></button>
                  <button class="btn btn-sm btn-outline-secondary" data-borrar="${c.id}"><i class="bi bi-trash"></i></button>
                </td>
              </tr>`).join("")}</tbody>
          </table>
        </div>${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-tags", titulo: "Sin categorías", texto: "Crea categorías para organizar tus productos." })}</div>`;

    el.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      estado.pagina = Number(b.dataset.pagina); tabla(cont);
    }));
    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => formulario(b.dataset.editar, cont)));
    el.querySelectorAll("[data-borrar]").forEach((b) => b.addEventListener("click", () => borrar(b.dataset.borrar, cont)));
  }

  function formulario(id, cont) {
    const c = id ? estado.filas.find((x) => x.id === id) : null;
    UI.modal({
      titulo: c ? "Editar categoría" : "Nueva categoría",
      contenido: `
        <div class="mb-3">
          <label class="form-label" for="c-nombre">Nombre *</label>
          <input class="form-control" id="c-nombre" maxlength="60" value="${c ? esc(c.nombre) : ""}" />
        </div>
        <div class="mb-3">
          <label class="form-label" for="c-desc">Descripción</label>
          <textarea class="form-control" id="c-desc" rows="2" maxlength="200">${c ? esc(c.descripcion || "") : ""}</textarea>
        </div>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" id="c-activo" ${!c || c.activo ? "checked" : ""} />
          <label class="form-check-label" for="c-activo">Activa</label>
        </div>
        <div class="text-danger small mt-2" id="c-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="c-guardar">Guardar</button>`,
      onMount: (el, api) => {
        el.querySelector("#c-guardar").addEventListener("click", async (ev) => {
          const nombre = el.querySelector("#c-nombre").value.trim();
          if (!nombre) return (el.querySelector("#c-error").textContent = "El nombre es obligatorio.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          try {
            const datos = {
              nombre,
              descripcion: el.querySelector("#c-desc").value.trim() || null,
              activo: el.querySelector("#c-activo").checked,
            };
            const { error } = c
              ? await sb().from("categorias").update(datos).eq("id", c.id)
              : await sb().from("categorias").insert(datos);
            if (error) throw error;
            api.cerrar();
            UI.toast(c ? "Categoría actualizada" : "Categoría creada");
            await cargar();
            tabla(cont);
          } catch (error) {
            UI.mensajeError(error, "categorias");
            el.querySelector("#c-error").textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function borrar(id, cont) {
    const c = estado.filas.find((x) => x.id === id);
    const total = c.productos && c.productos[0] ? c.productos[0].count : 0;
    if (total > 0) {
      return UI.toast("No se puede eliminar: la categoría tiene productos asignados", "warning");
    }
    const ok = await UI.confirmar({
      titulo: "Eliminar categoría",
      mensaje: `¿Eliminar "${c.nombre}"? Esta acción no se puede deshacer.`,
      textoOk: "Eliminar", peligro: true,
    });
    if (!ok) return;
    try {
      const { error } = await sb().from("categorias").delete().eq("id", id);
      if (error) throw error;
      UI.toast("Categoría eliminada");
      await cargar();
      tabla(cont);
    } catch (error) {
      UI.mensajeError(error, "categorias");
    }
  }

  window.Pages = window.Pages || {};
  window.Pages.categorias = {
    titulo: "Categorías",
    async render(cont) {
      await cargar();
      estado.pagina = 1;
      cont.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador"><i class="bi bi-search"></i>
                <input class="form-control" id="buscar-cat" placeholder="Buscar categoría…" />
              </div>
            </div>
            <button class="btn btn-primary" id="btn-nueva-cat"><i class="bi bi-plus-lg me-1"></i>Nueva categoría</button>
          </div>
          <div id="tabla-categorias"></div>
        </div>`;
      tabla(cont);
      const b = document.getElementById("buscar-cat");
      b.addEventListener("input", UI.debounce(() => {
        estado.filtro = b.value; estado.pagina = 1; tabla(cont);
      }, 200));
      document.getElementById("btn-nueva-cat").addEventListener("click", () => formulario(null, cont));
    },
  };
})();
