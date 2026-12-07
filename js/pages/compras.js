/* Compras a proveedores. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, num, fecha, fechaHora } = window.BE.fmt;
  const sb = () => window.supabaseClient;
  const estado = { filas: [], proveedores: [], productos: [], pagina: 1, porPagina: 10, filtro: "" };

  async function cargar() {
    const [c, p, pr] = await Promise.all([
      sb().from("v_compras_detalle").select("*").order("fecha", { ascending: false }),
      sb().from("proveedores").select("id, razon_social").eq("activo", true).order("razon_social"),
      sb().from("productos").select("id, codigo, nombre, precio_compra, stock, activo").eq("activo", true).order("nombre"),
    ]);
    if (c.error) throw c.error;
    if (p.error) throw p.error;
    if (pr.error) throw pr.error;
    estado.filas = c.data || [];
    estado.proveedores = p.data || [];
    estado.productos = pr.data || [];
  }

  function filtradas() {
    const t = estado.filtro.toLowerCase();
    return estado.filas.filter((c) => `${c.numero} ${c.proveedor} ${c.comprobante || ""}`.toLowerCase().includes(t));
  }

  function tabla(cont) {
    const pag = UI.paginar(filtradas(), estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const el = cont.querySelector("#tabla-compras");
    el.innerHTML = pag.filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr><th>Compra</th><th>Proveedor</th><th>Fecha</th><th class="num">Total</th><th>Estado</th><th class="acciones">Acciones</th></tr></thead>
            <tbody>${pag.filas.map((c) => `
              <tr>
                <td class="mono">${esc(c.numero)}<div class="detalle texto-tenue">${esc(c.comprobante || "Sin comprobante")}</div></td>
                <td>${esc(c.proveedor)}</td>
                <td class="texto-tenue">${fecha(c.fecha)}</td>
                <td class="num"><strong>${money(c.total)}</strong></td>
                <td>${UI.chipEstado(c.estado)}</td>
                <td class="acciones">
                  <button class="btn btn-sm btn-outline-secondary" data-ver="${c.id}" title="Ver detalle"><i class="bi bi-eye"></i></button>
                  ${window.BE.Auth.esAdmin() && c.estado === "confirmada"
                    ? `<button class="btn btn-sm btn-outline-secondary" data-anular="${c.id}" title="Anular"><i class="bi bi-x-circle"></i></button>` : ""}
                </td>
              </tr>`).join("")}</tbody>
          </table>
        </div>${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-bag", titulo: "Sin compras registradas", texto: "Registra la mercadería que ingresa al bar." })}</div>`;

    el.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      estado.pagina = Number(b.dataset.pagina); tabla(cont);
    }));
    el.querySelectorAll("[data-ver]").forEach((b) => b.addEventListener("click", () => verDetalle(b.dataset.ver)));
    el.querySelectorAll("[data-anular]").forEach((b) => b.addEventListener("click", () => anular(b.dataset.anular, cont)));
  }

  function nuevaCompra(cont) {
    if (!estado.proveedores.length) {
      return UI.toast("Primero registra un proveedor", "warning");
    }
    if (!estado.productos.length) {
      return UI.toast("Primero registra productos", "warning");
    }
    const opciones = estado.productos.map((p) =>
      `<option value="${p.id}" data-costo="${p.precio_compra}">${esc(p.codigo)} · ${esc(p.nombre)}</option>`).join("");
    const proveedores = estado.proveedores.map((p) => `<option value="${p.id}">${esc(p.razon_social)}</option>`).join("");

    let filas = [{ producto: "", cantidad: 1, costo: 0 }];

    function pintarFilas(el) {
      const cont2 = el.querySelector("#filas-compra");
      cont2.innerHTML = filas.map((f, i) => `
        <tr>
          <td>
            <select class="form-select form-select-sm" data-campo="producto" data-i="${i}">
              <option value="">Selecciona…</option>
              ${opciones}
            </select>
          </td>
          <td><input type="number" class="form-control form-control-sm" min="0.001" step="0.001" data-campo="cantidad" data-i="${i}" value="${f.cantidad}" /></td>
          <td><input type="number" class="form-control form-control-sm" min="0" step="0.01" data-campo="costo" data-i="${i}" value="${f.costo}" /></td>
          <td class="num" data-subtotal="${i}">${money(f.cantidad * f.costo)}</td>
          <td class="text-end"><button class="btn btn-sm btn-outline-secondary" data-quitar="${i}"><i class="bi bi-x"></i></button></td>
        </tr>`).join("");

      cont2.querySelectorAll("select[data-campo='producto']").forEach((s) => {
        s.value = filas[Number(s.dataset.i)].producto;
      });
      cont2.querySelectorAll("[data-campo]").forEach((input) => {
        input.addEventListener("change", () => {
          const i = Number(input.dataset.i);
          const campo = input.dataset.campo;
          if (campo === "producto") {
            const prod = estado.productos.find((p) => p.id === input.value);
            filas[i].producto = input.value;
            if (prod) filas[i].costo = Number(prod.precio_compra);
          } else {
            filas[i][campo] = Number(input.value) || 0;
          }
          pintarFilas(el);
          recalcular(el);
        });
      });
      cont2.querySelectorAll("[data-quitar]").forEach((b) => b.addEventListener("click", () => {
        filas.splice(Number(b.dataset.quitar), 1);
        if (!filas.length) filas.push({ producto: "", cantidad: 1, costo: 0 });
        pintarFilas(el);
        recalcular(el);
      }));
    }

    function recalcular(el) {
      const subtotal = filas.reduce((s, f) => s + (Number(f.cantidad) * Number(f.costo)), 0);
      const pct = Number(el.querySelector("#c-impuesto").value) || 0;
      const impuesto = Math.round((subtotal * pct / 100) * 100) / 100;
      el.querySelector("#c-subtotal").textContent = money(subtotal);
      el.querySelector("#c-iva").textContent = money(impuesto);
      el.querySelector("#c-total").textContent = money(subtotal + impuesto);
    }

    UI.modal({
      titulo: "Registrar compra",
      tamano: "modal-xl",
      contenido: `
        <div class="row g-3 mb-3">
          <div class="col-md-5">
            <label class="form-label" for="c-proveedor">Proveedor *</label>
            <select class="form-select" id="c-proveedor"><option value="">Selecciona…</option>${proveedores}</select>
          </div>
          <div class="col-md-4">
            <label class="form-label" for="c-comprobante">Nº comprobante</label>
            <input class="form-control" id="c-comprobante" maxlength="60" placeholder="Factura / nota de venta" />
          </div>
          <div class="col-md-3">
            <label class="form-label" for="c-impuesto">Impuesto %</label>
            <input type="number" class="form-control" id="c-impuesto" min="0" max="50" step="0.01" value="0" />
          </div>
        </div>

        <div class="table-responsive border rounded">
          <table class="table tabla-app mb-0 align-middle">
            <thead><tr><th style="min-width:240px">Producto</th><th style="width:110px">Cantidad</th><th style="width:120px">Costo unit.</th><th class="num" style="width:110px">Subtotal</th><th style="width:50px"></th></tr></thead>
            <tbody id="filas-compra"></tbody>
          </table>
        </div>
        <button class="btn btn-sm btn-outline-primary mt-2" id="c-agregar"><i class="bi bi-plus-lg me-1"></i>Agregar producto</button>

        <div class="row justify-content-end mt-3">
          <div class="col-sm-5">
            <div class="resumen-linea"><span>Subtotal</span><span id="c-subtotal">$0.00</span></div>
            <div class="resumen-linea"><span>Impuesto</span><span id="c-iva">$0.00</span></div>
            <div class="resumen-linea total"><span>Total</span><span id="c-total">$0.00</span></div>
          </div>
        </div>
        <div class="text-danger small mt-2" id="c-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="c-guardar">Confirmar compra</button>`,
      onMount: (el, api) => {
        pintarFilas(el);
        recalcular(el);
        el.querySelector("#c-agregar").addEventListener("click", () => {
          filas.push({ producto: "", cantidad: 1, costo: 0 });
          pintarFilas(el);
        });
        el.querySelector("#c-impuesto").addEventListener("input", () => recalcular(el));

        el.querySelector("#c-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#c-error");
          err.textContent = "";
          const proveedor = el.querySelector("#c-proveedor").value;
          if (!proveedor) return (err.textContent = "Selecciona un proveedor.");

          const items = filas.filter((f) => f.producto && Number(f.cantidad) > 0);
          if (!items.length) return (err.textContent = "Agrega al menos un producto.");
          if (items.some((f) => Number(f.costo) < 0)) return (err.textContent = "Los costos no pueden ser negativos.");

          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Registrando…");
          try {
            const { data, error } = await sb().rpc("confirmar_compra", {
              p_proveedor: proveedor,
              p_items: items.map((f) => ({ producto_id: f.producto, cantidad: Number(f.cantidad), costo_unitario: Number(f.costo) })),
              p_comprobante: el.querySelector("#c-comprobante").value.trim() || null,
              p_impuesto_pct: Number(el.querySelector("#c-impuesto").value) || 0,
            });
            if (error) throw error;
            api.cerrar();
            UI.toast(`Compra ${data.numero} registrada · ${money(data.total)}`);
            await cargar();
            tabla(cont);
          } catch (error) {
            UI.mensajeError(error, "compras");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function verDetalle(id) {
    const { data, error } = await sb()
      .from("detalle_compras")
      .select("cantidad, costo_unitario, subtotal, productos(codigo, nombre, unidad_medida)")
      .eq("compra_id", id);
    if (error) return UI.mensajeError(error, "detalle compra");
    const compra = estado.filas.find((c) => c.id === id);
    const filas = data || [];
    UI.modal({
      titulo: `Compra ${compra.numero}`,
      tamano: "modal-lg",
      contenido: `
        <div class="d-flex flex-wrap gap-4 mb-3">
          <div><div class="etiqueta-mini">Proveedor</div><div class="fw-semibold">${esc(compra.proveedor)}</div></div>
          <div><div class="etiqueta-mini">Fecha</div><div class="fw-semibold">${fecha(compra.fecha)}</div></div>
          <div><div class="etiqueta-mini">Registró</div><div class="fw-semibold">${esc(compra.usuario || "—")}</div></div>
          <div><div class="etiqueta-mini">Estado</div>${UI.chipEstado(compra.estado)}</div>
        </div>
        <div class="table-responsive"><table class="table tabla-app mb-0">
          <thead><tr><th>Producto</th><th class="num">Cantidad</th><th class="num">Costo</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${filas.map((f) => `<tr>
            <td>${esc(f.productos ? f.productos.nombre : "—")}<div class="detalle mono">${esc(f.productos ? f.productos.codigo : "")}</div></td>
            <td class="num">${num(f.cantidad)}</td>
            <td class="num">${money(f.costo_unitario)}</td>
            <td class="num">${money(f.subtotal)}</td></tr>`).join("")}</tbody>
        </table></div>
        <div class="row justify-content-end mt-3"><div class="col-sm-5">
          <div class="resumen-linea"><span>Subtotal</span><span>${money(compra.subtotal)}</span></div>
          <div class="resumen-linea"><span>Impuesto</span><span>${money(compra.impuesto)}</span></div>
          <div class="resumen-linea total"><span>Total</span><span>${money(compra.total)}</span></div>
        </div></div>`,
      footer: `<button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>`,
    });
  }

  async function anular(id, cont) {
    const c = estado.filas.find((x) => x.id === id);
    const ok = await UI.confirmar({
      titulo: "Anular compra",
      mensaje: `Se revertirá el stock ingresado por la compra ${c.numero}. Esta acción queda registrada.`,
      textoOk: "Anular compra", peligro: true,
    });
    if (!ok) return;
    try {
      const { error } = await sb().rpc("anular_compra", { p_compra_id: id, p_motivo: "Anulación desde el sistema" });
      if (error) throw error;
      UI.toast("Compra anulada y stock revertido");
      await cargar();
      tabla(cont);
    } catch (error) {
      UI.mensajeError(error, "compras");
    }
  }

  window.Pages = window.Pages || {};
  window.Pages.compras = {
    titulo: "Compras",
    async render(cont) {
      await cargar();
      estado.pagina = 1;
      cont.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador"><i class="bi bi-search"></i>
                <input class="form-control" id="buscar-compra" placeholder="Buscar por número, proveedor…" />
              </div>
            </div>
            <button class="btn btn-primary" id="btn-nueva-compra"><i class="bi bi-plus-lg me-1"></i>Nueva compra</button>
          </div>
          <div id="tabla-compras"></div>
        </div>`;
      tabla(cont);
      const b = document.getElementById("buscar-compra");
      b.addEventListener("input", UI.debounce(() => {
        estado.filtro = b.value; estado.pagina = 1; tabla(cont);
      }, 200));
      document.getElementById("btn-nueva-compra").addEventListener("click", () => nuevaCompra(cont));
    },
  };
})();
