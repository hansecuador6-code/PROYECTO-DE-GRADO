/* Clientes. */
(function () {
  const UI = window.BE.ui;
  const fmt = window.BE.fmt;
  const { esc, money, fecha } = fmt;
  const sb = () => window.supabaseClient;
  const estado = { filas: [], filtro: "", pagina: 1, porPagina: 10 };

  async function cargar() {
    const { data, error } = await sb()
      .from("clientes")
      .select("id, tipo_identificacion, identificacion, nombres, apellidos, razon_social, telefono, correo, direccion, creado_en")
      .order("creado_en", { ascending: false });
    if (error) throw error;
    estado.filas = data || [];
  }

  function nombreCliente(c) {
    if (c.razon_social) return c.razon_social;
    return [c.nombres, c.apellidos].filter(Boolean).join(" ") || "Consumidor final";
  }

  function filtradas() {
    const t = estado.filtro.toLowerCase();
    return estado.filas.filter((c) =>
      `${nombreCliente(c)} ${c.identificacion || ""} ${c.correo || ""} ${c.telefono || ""}`.toLowerCase().includes(t));
  }

  function tabla(cont) {
    const pag = UI.paginar(filtradas(), estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const el = cont.querySelector("#tabla-clientes");
    el.innerHTML = pag.filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr><th>Cliente</th><th>Identificación</th><th>Contacto</th><th>Registrado</th><th class="acciones">Acciones</th></tr></thead>
            <tbody>${pag.filas.map((c) => `
              <tr>
                <td>
                  <div class="celda-principal">
                    <div class="mini-avatar">${esc(fmt.iniciales(nombreCliente(c)))}</div>
                    <div>
                      <div class="nombre">${esc(nombreCliente(c))}</div>
                      <div class="detalle">${esc(c.correo || "")}</div>
                    </div>
                  </div>
                </td>
                <td class="mono texto-tenue">${esc(c.identificacion || "—")}<div class="detalle text-capitalize">${esc((c.tipo_identificacion || "").replace("_", " "))}</div></td>
                <td class="texto-tenue">${esc(c.telefono || "—")}</td>
                <td class="texto-tenue">${fecha(c.creado_en)}</td>
                <td class="acciones">
                  <button class="btn btn-sm btn-outline-secondary" data-historial="${c.id}" title="Historial"><i class="bi bi-clock-history"></i></button>
                  <button class="btn btn-sm btn-outline-secondary" data-editar="${c.id}" title="Editar"><i class="bi bi-pencil"></i></button>
                </td>
              </tr>`).join("")}</tbody>
          </table>
        </div>${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-people", titulo: "Sin clientes registrados", texto: "Puedes vender a consumidor final sin registrar cliente." })}</div>`;

    el.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      estado.pagina = Number(b.dataset.pagina); tabla(cont);
    }));
    el.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => formulario(b.dataset.editar, cont)));
    el.querySelectorAll("[data-historial]").forEach((b) => b.addEventListener("click", () => historial(b.dataset.historial)));
  }

  function formulario(id, cont) {
    const c = id ? estado.filas.find((x) => x.id === id) : null;
    const tipos = [
      ["consumidor_final", "Consumidor final"], ["cedula", "Cédula"],
      ["ruc", "RUC"], ["pasaporte", "Pasaporte"],
    ];
    UI.modal({
      titulo: c ? "Editar cliente" : "Nuevo cliente",
      tamano: "modal-lg",
      contenido: `
        <div class="row g-3">
          <div class="col-md-5">
            <label class="form-label" for="cl-tipo">Tipo de identificación</label>
            <select class="form-select" id="cl-tipo">
              ${tipos.map(([v, t]) => `<option value="${v}" ${c && c.tipo_identificacion === v ? "selected" : ""}>${t}</option>`).join("")}
            </select>
          </div>
          <div class="col-md-7">
            <label class="form-label" for="cl-identificacion">Número de identificación</label>
            <input class="form-control" id="cl-identificacion" maxlength="20" value="${c ? esc(c.identificacion || "") : ""}" />
            <div class="form-text" id="cl-ayuda">Cédula: 10 dígitos · RUC: 13 dígitos</div>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="cl-nombres">Nombres</label>
            <input class="form-control" id="cl-nombres" maxlength="100" value="${c ? esc(c.nombres || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="cl-apellidos">Apellidos</label>
            <input class="form-control" id="cl-apellidos" maxlength="100" value="${c ? esc(c.apellidos || "") : ""}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="cl-razon">Razón social (empresas)</label>
            <input class="form-control" id="cl-razon" maxlength="150" value="${c ? esc(c.razon_social || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="cl-telefono">Teléfono</label>
            <input class="form-control" id="cl-telefono" maxlength="20" value="${c ? esc(c.telefono || "") : ""}" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="cl-correo">Correo</label>
            <input type="email" class="form-control" id="cl-correo" maxlength="120" value="${c ? esc(c.correo || "") : ""}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="cl-direccion">Dirección</label>
            <input class="form-control" id="cl-direccion" maxlength="200" value="${c ? esc(c.direccion || "") : ""}" />
          </div>
          <div class="col-12"><div class="text-danger small" id="cl-error"></div></div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="cl-guardar">Guardar</button>`,
      onMount: (el, api) => {
        el.querySelector("#cl-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#cl-error");
          err.textContent = "";
          const tipo = el.querySelector("#cl-tipo").value;
          const identificacion = el.querySelector("#cl-identificacion").value.trim();
          const nombres = el.querySelector("#cl-nombres").value.trim();
          const apellidos = el.querySelector("#cl-apellidos").value.trim();
          const razon = el.querySelector("#cl-razon").value.trim();

          if (tipo === "cedula" && identificacion && !fmt.validarCedula(identificacion)) {
            return (err.textContent = "La cédula no es válida.");
          }
          if (tipo === "ruc" && identificacion && !fmt.validarRUC(identificacion)) {
            return (err.textContent = "El RUC no es válido.");
          }
          if (tipo === "consumidor_final" && !nombres && !razon) {
            return (err.textContent = "Ingresa un nombre para identificar al cliente.");
          }
          if (!nombres && !apellidos && !razon) {
            return (err.textContent = "Ingresa nombres, apellidos o razón social.");
          }

          const datos = {
            tipo_identificacion: tipo,
            identificacion: identificacion || null,
            nombres: nombres || null,
            apellidos: apellidos || null,
            razon_social: razon || null,
            telefono: el.querySelector("#cl-telefono").value.trim() || null,
            correo: el.querySelector("#cl-correo").value.trim() || null,
            direccion: el.querySelector("#cl-direccion").value.trim() || null,
            creado_por: c ? undefined : window.BE.Auth.usuario.id,
          };

          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          try {
            const { error } = c
              ? await sb().from("clientes").update(datos).eq("id", c.id)
              : await sb().from("clientes").insert(datos);
            if (error) throw error;
            api.cerrar();
            UI.toast(c ? "Cliente actualizado" : "Cliente registrado");
            await cargar();
            tabla(cont);
          } catch (error) {
            UI.mensajeError(error, "clientes");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function historial(id) {
    const c = estado.filas.find((x) => x.id === id);
    const { data, error } = await sb()
      .from("ventas")
      .select("numero, fecha, total, estado")
      .eq("cliente_id", id)
      .order("fecha", { ascending: false })
      .limit(50);
    if (error) return UI.mensajeError(error, "historial cliente");
    const ventas = data || [];
    const total = ventas.filter((v) => v.estado === "confirmada").reduce((s, v) => s + Number(v.total), 0);

    UI.modal({
      titulo: `Historial · ${nombreCliente(c)}`,
      tamano: "modal-lg",
      contenido: ventas.length
        ? `<div class="d-flex gap-3 mb-3">
             <div><div class="etiqueta-mini">Compras</div><div class="cifra-grande">${ventas.length}</div></div>
             <div><div class="etiqueta-mini">Total</div><div class="cifra-grande">${money(total)}</div></div>
           </div>
           <div class="table-responsive"><table class="table tabla-app mb-0">
             <thead><tr><th>Comprobante</th><th>Fecha</th><th class="num">Total</th><th>Estado</th></tr></thead>
             <tbody>${ventas.map((v) => `<tr>
               <td class="mono">${esc(v.numero)}</td><td class="texto-tenue">${fecha(v.fecha)}</td>
               <td class="num">${money(v.total)}</td><td>${UI.chipEstado(v.estado)}</td></tr>`).join("")}
             </tbody></table></div>`
        : UI.vacio({ icono: "bi-receipt", titulo: "Sin compras", texto: "Este cliente aún no tiene ventas registradas." }),
      footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>`,
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.clientes = {
    titulo: "Clientes",
    async render(cont) {
      await cargar();
      estado.pagina = 1;
      cont.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador"><i class="bi bi-search"></i>
                <input class="form-control" id="buscar-cli" placeholder="Buscar por nombre, cédula o correo…" />
              </div>
            </div>
            <button class="btn btn-primary" id="btn-nuevo-cli"><i class="bi bi-person-plus me-1"></i>Nuevo cliente</button>
          </div>
          <div id="tabla-clientes"></div>
        </div>`;
      tabla(cont);
      const b = document.getElementById("buscar-cli");
      b.addEventListener("input", UI.debounce(() => {
        estado.filtro = b.value; estado.pagina = 1; tabla(cont);
      }, 200));
      document.getElementById("btn-nuevo-cli").addEventListener("click", () => formulario(null, cont));
    },
  };
})();
