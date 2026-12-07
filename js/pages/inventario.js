/* Inventario: existencias, alertas y movimientos. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, num, fechaHora } = window.BE.fmt;
  const sb = () => window.supabaseClient;
  const estado = { productos: [], movimientos: [], filtro: "", soloBajo: false, pagina: 1, porPagina: 10 };

  async function cargar() {
    const [p, m] = await Promise.all([
      sb().from("productos").select("id, codigo, nombre, stock, stock_minimo, unidad_medida, precio_compra, precio_venta, activo, categorias(nombre)").order("nombre"),
      sb().from("movimientos_inventario")
        .select("id, tipo, cantidad, stock_anterior, stock_nuevo, motivo, creado_en, productos(nombre, codigo), perfiles(nombre_completo)")
        .order("creado_en", { ascending: false }).limit(40),
    ]);
    if (p.error) throw p.error;
    if (m.error) throw m.error;
    estado.productos = p.data || [];
    estado.movimientos = m.data || [];
  }

  function filtrados() {
    const t = estado.filtro.toLowerCase();
    return estado.productos.filter((p) => {
      if (estado.soloBajo && !(Number(p.stock) <= Number(p.stock_minimo))) return false;
      return `${p.codigo} ${p.nombre}`.toLowerCase().includes(t);
    });
  }

  function pintarResumen(cont) {
    const activos = estado.productos.filter((p) => p.activo);
    const bajo = activos.filter((p) => Number(p.stock) > 0 && Number(p.stock) <= Number(p.stock_minimo));
    const agotados = activos.filter((p) => Number(p.stock) <= 0);
    const valor = activos.reduce((s, p) => s + Number(p.stock) * Number(p.precio_compra), 0);

    cont.querySelector("#resumen-inventario").innerHTML = `
      <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
        <div class="icono"><i class="bi bi-boxes"></i></div>
        <div><div class="etiqueta">Productos activos</div><div class="valor">${num(activos.length)}</div></div>
      </div></div>
      <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
        <div class="icono ambar"><i class="bi bi-exclamation-triangle"></i></div>
        <div><div class="etiqueta">Stock bajo</div><div class="valor">${num(bajo.length)}</div></div>
      </div></div>
      <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
        <div class="icono rojo"><i class="bi bi-x-octagon"></i></div>
        <div><div class="etiqueta">Agotados</div><div class="valor">${num(agotados.length)}</div></div>
      </div></div>
      <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
        <div class="icono verde"><i class="bi bi-cash"></i></div>
        <div><div class="etiqueta">Valor del inventario</div><div class="valor">${money(valor)}</div><div class="nota">Costo de existencias</div></div>
      </div></div>`;
  }

  function tabla(cont) {
    const pag = UI.paginar(filtrados(), estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const esAdmin = window.BE.Auth.esAdmin();
    const el = cont.querySelector("#tabla-inventario");
    el.innerHTML = pag.filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr><th>Producto</th><th class="num">Stock</th><th class="num">Mínimo</th><th class="num">Valor</th><th>Estado</th><th class="acciones">Acciones</th></tr></thead>
            <tbody>${pag.filas.map((p) => {
              const agotado = Number(p.stock) <= 0;
              const bajo = Number(p.stock) <= Number(p.stock_minimo);
              return `<tr>
                <td><div class="celda-principal">
                  <div class="mini-avatar">${esc(p.nombre.slice(0, 1).toUpperCase())}</div>
                  <div><div class="nombre">${esc(p.nombre)}</div><div class="detalle mono">${esc(p.codigo)}</div></div>
                </div></td>
                <td class="num"><span class="chip ${agotado ? "rojo" : bajo ? "ambar" : "verde"}">${num(p.stock)}</span></td>
                <td class="num texto-tenue">${num(p.stock_minimo)}</td>
                <td class="num texto-tenue">${money(Number(p.stock) * Number(p.precio_compra))}</td>
                <td>${agotado ? '<span class="chip rojo">Agotado</span>' : bajo ? '<span class="chip ambar">Stock bajo</span>' : '<span class="chip verde">Disponible</span>'}</td>
                <td class="acciones">
                  <button class="btn btn-sm btn-outline-secondary" data-mov="${p.id}" title="Movimientos"><i class="bi bi-clock-history"></i></button>
                  ${esAdmin ? `<button class="btn btn-sm btn-outline-secondary" data-ajustar="${p.id}" title="Ajustar stock"><i class="bi bi-sliders"></i></button>` : ""}
                </td>
              </tr>`;
            }).join("")}</tbody>
          </table>
        </div>${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-boxes", titulo: "Sin resultados", texto: "Ajusta los filtros o registra productos." })}</div>`;

    el.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      estado.pagina = Number(b.dataset.pagina); tabla(cont);
    }));
    el.querySelectorAll("[data-mov]").forEach((b) => b.addEventListener("click", () => movimientosProducto(b.dataset.mov)));
    el.querySelectorAll("[data-ajustar]").forEach((b) => b.addEventListener("click", () => ajustar(b.dataset.ajustar, cont)));
  }

  function pintarMovimientos(cont) {
    const el = cont.querySelector("#lista-movimientos");
    el.innerHTML = estado.movimientos.length
      ? `<div class="table-responsive"><table class="table tabla-app mb-0">
          <thead><tr><th>Producto</th><th>Tipo</th><th class="num">Cantidad</th><th>Motivo</th><th>Usuario</th><th>Fecha</th></tr></thead>
          <tbody>${estado.movimientos.map((m) => `
            <tr>
              <td><strong>${esc(m.productos ? m.productos.nombre : "—")}</strong><div class="detalle mono">${esc(m.productos ? m.productos.codigo : "")}</div></td>
              <td>${m.tipo === "entrada" ? '<span class="chip verde"><i class="bi bi-arrow-down-left"></i> Entrada</span>'
                   : m.tipo === "salida" ? '<span class="chip rojo"><i class="bi bi-arrow-up-right"></i> Salida</span>'
                   : '<span class="chip ambar">Ajuste</span>'}</td>
              <td class="num">${num(m.cantidad)}<div class="detalle texto-tenue">${num(m.stock_anterior)} → ${num(m.stock_nuevo)}</div></td>
              <td class="texto-tenue">${esc(m.motivo || "—")}</td>
              <td class="texto-tenue">${esc(m.perfiles ? m.perfiles.nombre_completo : "—")}</td>
              <td class="texto-tenue">${fechaHora(m.creado_en)}</td>
            </tr>`).join("")}</tbody>
        </table></div>`
      : `<div class="card-body">${UI.vacio({ icono: "bi-arrow-left-right", titulo: "Sin movimientos", texto: "Las ventas y compras generarán movimientos automáticamente." })}</div>`;
  }

  async function movimientosProducto(id) {
    const p = estado.productos.find((x) => x.id === id);
    const { data, error } = await sb().from("movimientos_inventario")
      .select("tipo, cantidad, stock_anterior, stock_nuevo, motivo, creado_en, perfiles(nombre_completo)")
      .eq("producto_id", id).order("creado_en", { ascending: false }).limit(60);
    if (error) return UI.mensajeError(error, "movimientos");
    const filas = data || [];
    UI.modal({
      titulo: `Movimientos · ${p.nombre}`,
      tamano: "modal-lg",
      contenido: filas.length
        ? `<div class="table-responsive"><table class="table tabla-app mb-0">
            <thead><tr><th>Tipo</th><th class="num">Cantidad</th><th class="num">Stock</th><th>Motivo</th><th>Fecha</th></tr></thead>
            <tbody>${filas.map((m) => `<tr>
              <td>${m.tipo === "entrada" ? "Entrada" : m.tipo === "salida" ? "Salida" : "Ajuste"}</td>
              <td class="num">${num(m.cantidad)}</td>
              <td class="num">${num(m.stock_anterior)} → ${num(m.stock_nuevo)}</td>
              <td class="texto-tenue">${esc(m.motivo || "—")}</td>
              <td class="texto-tenue">${fechaHora(m.creado_en)}</td></tr>`).join("")}</tbody>
          </table></div>`
        : UI.vacio({ icono: "bi-clock", titulo: "Sin movimientos", texto: "Este producto todavía no tiene entradas ni salidas." }),
      footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>`,
    });
  }

  function ajustar(id, cont) {
    const p = estado.productos.find((x) => x.id === id);
    UI.modal({
      titulo: `Ajustar stock · ${p.nombre}`,
      contenido: `
        <div class="alert alert-light border small">
          Stock actual: <strong>${num(p.stock)} ${esc(p.unidad_medida)}</strong>. Todo ajuste queda registrado en el historial.
        </div>
        <div class="row g-3">
          <div class="col-6">
            <label class="form-label" for="a-tipo">Tipo</label>
            <select class="form-select" id="a-tipo">
              <option value="entrada">Entrada (sumar)</option>
              <option value="salida">Salida (restar)</option>
            </select>
          </div>
          <div class="col-6">
            <label class="form-label" for="a-cantidad">Cantidad</label>
            <input type="number" class="form-control" id="a-cantidad" min="0.001" step="0.001" />
          </div>
          <div class="col-12">
            <label class="form-label" for="a-motivo">Motivo *</label>
            <input class="form-control" id="a-motivo" maxlength="150" placeholder="Ej. conteo físico, producto dañado…" />
          </div>
          <div class="col-12"><div class="text-danger small" id="a-error"></div></div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="a-guardar">Aplicar ajuste</button>`,
      onMount: (el, api) => {
        el.querySelector("#a-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#a-error");
          err.textContent = "";
          const cantidad = Number(el.querySelector("#a-cantidad").value);
          const motivo = el.querySelector("#a-motivo").value.trim();
          if (!(cantidad > 0)) return (err.textContent = "La cantidad debe ser mayor que cero.");
          if (!motivo) return (err.textContent = "El motivo es obligatorio.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Aplicando…");
          try {
            const { error } = await sb().rpc("ajustar_inventario", {
              p_producto: id, p_tipo: el.querySelector("#a-tipo").value, p_cantidad: cantidad, p_motivo: motivo,
            });
            if (error) throw error;
            api.cerrar();
            UI.toast("Inventario ajustado");
            await cargar();
            pintarResumen(cont);
            tabla(cont);
            pintarMovimientos(cont);
          } catch (error) {
            UI.mensajeError(error, "ajuste inventario");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.inventario = {
    titulo: "Inventario",
    async render(cont) {
      await cargar();
      estado.pagina = 1;
      cont.innerHTML = `
        <div class="row g-3 mb-3" id="resumen-inventario"></div>
        <div class="card mb-3">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador"><i class="bi bi-search"></i>
                <input class="form-control" id="buscar-inv" placeholder="Buscar producto…" />
              </div>
              <div class="form-check form-switch ms-1">
                <input class="form-check-input" type="checkbox" id="solo-bajo" />
                <label class="form-check-label small" for="solo-bajo">Solo stock bajo</label>
              </div>
            </div>
            <button class="btn btn-outline-secondary" id="btn-exportar-inv"><i class="bi bi-file-earmark-excel me-1"></i>Exportar</button>
          </div>
          <div id="tabla-inventario"></div>
        </div>
        <div class="card">
          <div class="card-header"><h2>Movimientos recientes</h2></div>
          <div id="lista-movimientos"></div>
        </div>`;
      pintarResumen(cont);
      tabla(cont);
      pintarMovimientos(cont);

      const b = document.getElementById("buscar-inv");
      b.addEventListener("input", UI.debounce(() => {
        estado.filtro = b.value; estado.pagina = 1; tabla(cont);
      }, 200));
      document.getElementById("solo-bajo").addEventListener("change", (e) => {
        estado.soloBajo = e.target.checked; estado.pagina = 1; tabla(cont);
      });
      document.getElementById("btn-exportar-inv").addEventListener("click", () => {
        const filas = estado.productos.map((p) => ({
          Código: p.codigo, Producto: p.nombre, Categoría: (p.categorias && p.categorias.nombre) || "",
          Stock: Number(p.stock), Mínimo: Number(p.stock_minimo), Unidad: p.unidad_medida,
          "Costo unitario": Number(p.precio_compra), "Valor": Number(p.stock) * Number(p.precio_compra),
        }));
        UI.exportarExcel("inventario", filas, "Inventario");
      });
    },
  };
})();
