/* Proveedores. */
(function () {
  const UI = window.BE.ui;
  const fmt = window.BE.fmt;
  const { esc } = fmt;
  const sb = () => window.supabaseClient;
  const estado = { filas: [], filtro: "", pagina: 1, porPagina: 10 };

  async function cargar() {
    const { data, error } = await sb()
      .from("proveedores")
      .select("id, identificacion, ruc, razon_social, nombre_comercial, direccion, telefono, correo, contacto, activo")
      .order("razon_social");
    if (error) throw error;
    estado.filas = data || [];
  }

  function filtradas() {
    const t = estado.filtro.toLowerCase();
    return estado.filas.filter((p) =>
      `${p.razon_social} ${p.nombre_comercial || ""} ${p.identificacion || ""} ${p.ruc || ""} ${p.correo || ""}`.toLowerCase().includes(t));
  }

  function tabla(cont) {
    const pag = UI.paginar(filtradas(), estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const el = cont.querySelector("#tabla-proveedores");
    el.innerHTML = pag.filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr><th>Proveedor</th><th>Identificación</th><th>Contacto</th><th>Teléfono</th><th>Estado</th><th class="acciones">Acciones</th></tr></thead>
            <tbody>${pag.filas.map((p) => `
              <tr>
                <td>
                  <div class="celda-principal">
                    <div class="mini-avatar">${esc(p.razon_social.slice(0, 1).toUpperCase())}</div>
                    <div>
                      <div class="nombre">${esc(p.razon_social)}</div>
                      <div class="detalle">${esc(p.nombre_comercial || "")}</div>
                    </div>
                  </div>
                </td>
                <td class="mono texto-tenue">${esc(p.ruc || p.identificacion || "—")}</td>
                <td>${esc(p.contacto || "—")}<div class="detalle texto-tenue">${esc(p.correo || "")}</div></td>
                <td class="texto-tenue">${esc(p.telefono || "—")}</td>
                <td>${UI.chipEstado(p.activo ? "activo" : "inactivo")}</td>
                <td class="acciones">
                  <button class="btn btn-sm btn-outline-secondary" data-editar="${p.id}"><i class="bi bi-pencil"></i></button>
                </td>
              </tr>`).join("")}</tbody>
          </table>
        </div>${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-truck", titulo: "Sin proveedores", texto: "Registra a quién le compras la mercadería." })}</div>`;

    el.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      estado.pagina = Number(b.dataset.pagina); tabla(cont);
    }));
    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => formulario(b.dataset.editar, cont)));
  }

  function formulario(id, cont) {
    const p = id ? estado.filas.find((x) => x.id === id) : null;
    UI.modal({
      titulo: p ? "Editar proveedor" : "Nuevo proveedor",
      tamano: "modal-lg",
      contenido: `
        <div class="row g-3">
          <div class="col-md-4">
            <label class="form-label" for="pr-identificacion">Identificación</label>
            <input class="form-control" id="pr-identificacion" maxlength="13" value="${p ? esc(p.identificacion || "") : ""}" />
          </div>
          <div class="col-md-4">
            <label class="form-label" for="pr-ruc">RUC</label>
            <input class="form-control" id="pr-ruc" maxlength="13" value="${p ? esc(p.ruc || "") : ""}" />
          </div>
          <div class="col-md-4">
            <label class="form-label" for="pr-telefono">Teléfono</label>
            <input class="form-control" id="pr-telefono" maxlength="20" value="${p ? esc(p.telefono || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="pr-razon">Razón social *</label>
            <input class="form-control" id="pr-razon" maxlength="150" value="${p ? esc(p.razon_social) : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="pr-comercial">Nombre comercial</label>
            <input class="form-control" id="pr-comercial" maxlength="150" value="${p ? esc(p.nombre_comercial || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="pr-correo">Correo</label>
            <input type="email" class="form-control" id="pr-correo" maxlength="120" value="${p ? esc(p.correo || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="pr-contacto">Persona de contacto</label>
            <input class="form-control" id="pr-contacto" maxlength="100" value="${p ? esc(p.contacto || "") : ""}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="pr-direccion">Dirección</label>
            <input class="form-control" id="pr-direccion" maxlength="200" value="${p ? esc(p.direccion || "") : ""}" />
          </div>
          <div class="col-12 form-check form-switch ms-1">
            <input class="form-check-input" type="checkbox" id="pr-activo" ${!p || p.activo ? "checked" : ""} />
            <label class="form-check-label" for="pr-activo">Proveedor activo</label>
          </div>
          <div class="col-12"><div class="text-danger small" id="pr-error"></div></div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="pr-guardar">Guardar</button>`,
      onMount: (el, api) => {
        el.querySelector("#pr-guardar").addEventListener("click", async (ev) => {
          const razon = el.querySelector("#pr-razon").value.trim();
          const ruc = el.querySelector("#pr-ruc").value.trim();
          const err = el.querySelector("#pr-error");
          if (!razon) return (err.textContent = "La razón social es obligatoria.");
          if (ruc && !fmt.validarRUC(ruc) && !fmt.validarCedula(ruc)) return (err.textContent = "El RUC no es válido.");
          const datos = {
            identificacion: el.querySelector("#pr-identificacion").value.trim() || null,
            ruc: ruc || null,
            razon_social: razon,
            nombre_comercial: el.querySelector("#pr-comercial").value.trim() || null,
            correo: el.querySelector("#pr-correo").value.trim() || null,
            telefono: el.querySelector("#pr-telefono").value.trim() || null,
            contacto: el.querySelector("#pr-contacto").value.trim() || null,
            direccion: el.querySelector("#pr-direccion").value.trim() || null,
            activo: el.querySelector("#pr-activo").checked,
          };
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          try {
            const { error } = p
              ? await sb().from("proveedores").update(datos).eq("id", p.id)
              : await sb().from("proveedores").insert(datos);
            if (error) throw error;
            api.cerrar();
            UI.toast(p ? "Proveedor actualizado" : "Proveedor creado");
            await cargar();
            tabla(cont);
          } catch (error) {
            UI.mensajeError(error, "proveedores");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.proveedores = {
    titulo: "Proveedores",
    async render(cont) {
      await cargar();
      estado.pagina = 1;
      cont.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador"><i class="bi bi-search"></i>
                <input class="form-control" id="buscar-prov" placeholder="Buscar proveedor…" />
              </div>
            </div>
            <button class="btn btn-primary" id="btn-nuevo-prov"><i class="bi bi-plus-lg me-1"></i>Nuevo proveedor</button>
          </div>
          <div id="tabla-proveedores"></div>
        </div>`;
      tabla(cont);
      const b = document.getElementById("buscar-prov");
      b.addEventListener("input", UI.debounce(() => {
        estado.filtro = b.value; estado.pagina = 1; tabla(cont);
      }, 200));
      document.getElementById("btn-nuevo-prov").addEventListener("click", () => formulario(null, cont));
    },
  };
})();
