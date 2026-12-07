/* Catálogo de productos. */
(function () {
  const UI = window.BE.ui;
  const { money, num, fecha, esc } = window.BE.fmt;

  const estado = {
    filas: [], categorias: [], filtro: "", categoria: "", stockEstado: "",
    pagina: 1, porPagina: 10,
  };

  const sb = () => window.supabaseClient;

  const BUCKET_IMAGENES = "productos";
  const TIPOS_IMAGEN = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
  const MAX_IMAGEN_BYTES = 2 * 1024 * 1024;
  const PREFIJO_IMAGEN = `/object/public/${BUCKET_IMAGENES}/`;

  function rutaImagen(url) {
    const i = (url || "").indexOf(PREFIJO_IMAGEN);
    return i === -1 ? null : decodeURIComponent(url.slice(i + PREFIJO_IMAGEN.length));
  }

  async function subirImagen(archivo) {
    const ext = TIPOS_IMAGEN[archivo.type];
    const ruta = `${crypto.randomUUID()}/${Date.now()}.${ext}`;
    const { error } = await sb().storage.from(BUCKET_IMAGENES).upload(ruta, archivo, {
      contentType: archivo.type,
      cacheControl: "3600",
      upsert: false,
    });
    if (error) throw error;
    return sb().storage.from(BUCKET_IMAGENES).getPublicUrl(ruta).data.publicUrl;
  }

  async function borrarImagen(url) {
    const ruta = rutaImagen(url);
    if (!ruta) return;
    try {
      await sb().storage.from(BUCKET_IMAGENES).remove([ruta]);
    } catch (_) { /* la imagen huérfana no afecta al negocio */ }
  }

  async function cargarCategorias() {
    const { data, error } = await sb().from("categorias").select("id, nombre").order("nombre");
    if (error) throw error;
    estado.categorias = data || [];
  }

  async function cargar() {
    let consulta = sb()
      .from("productos")
      .select("id, codigo, nombre, descripcion, imagen_url, categoria_id, precio_compra, precio_venta, stock, stock_minimo, unidad_medida, activo, creado_en, categorias(nombre)")
      .order("nombre");
    if (estado.categoria) consulta = consulta.eq("categoria_id", estado.categoria);
    const { data, error } = await consulta;
    if (error) throw error;
    estado.filas = data || [];
  }

  function filtradas() {
    const t = estado.filtro.trim().toLowerCase();
    return estado.filas.filter((p) => {
      if (estado.stockEstado === "bajo" && !(Number(p.stock) <= Number(p.stock_minimo))) return false;
      if (estado.stockEstado === "agotado" && Number(p.stock) > 0) return false;
      if (estado.stockEstado === "activos" && !p.activo) return false;
      if (!t) return true;
      return `${p.codigo} ${p.nombre} ${p.descripcion || ""}`.toLowerCase().includes(t);
    });
  }

  function tablaHTML(cont) {
    const filas = filtradas();
    const pag = UI.paginar(filas, estado.pagina, estado.porPagina);
    estado.pagina = pag.pagina;
    const esAdmin = window.BE.Auth.esAdmin();

    const filasHTML = pag.filas.map((p) => {
      const bajo = Number(p.stock) <= Number(p.stock_minimo);
      return `
        <tr>
          <td>
            <div class="celda-principal">
              ${p.imagen_url
                ? `<img class="miniatura-producto" src="${esc(p.imagen_url)}" alt="" loading="lazy" />`
                : `<div class="mini-avatar">${esc((p.categorias && p.categorias.nombre || "P").slice(0, 1).toUpperCase())}</div>`}
              <div>
                <div class="nombre">${esc(p.nombre)}</div>
                <div class="detalle mono">${esc(p.codigo)}</div>
              </div>
            </div>
          </td>
          <td class="texto-tenue">${esc((p.categorias && p.categorias.nombre) || "Sin categoría")}</td>
          <td class="num">${money(p.precio_compra)}</td>
          <td class="num"><strong>${money(p.precio_venta)}</strong></td>
          <td class="num"><span class="chip ${bajo ? (Number(p.stock) <= 0 ? "rojo" : "ambar") : "verde"}">${num(p.stock)} ${esc(p.unidad_medida)}</span></td>
          <td class="num texto-tenue">${num(p.stock_minimo)}</td>
          <td>${UI.chipEstado(p.activo ? "activo" : "inactivo")}</td>
          <td class="acciones">
            ${esAdmin ? `
              <button class="btn btn-sm btn-outline-secondary" data-editar="${p.id}" title="Editar"><i class="bi bi-pencil"></i></button>
              <button class="btn btn-sm btn-outline-secondary" data-estado="${p.id}" title="${p.activo ? "Desactivar" : "Activar"}">
                <i class="bi ${p.activo ? "bi-pause-circle" : "bi-play-circle"}"></i>
              </button>` : `<span class="texto-tenue small">Consulta</span>`}
          </td>
        </tr>`;
    }).join("");

    cont.querySelector("#tabla-productos").innerHTML = filas.length
      ? `<div class="table-responsive">
          <table class="table tabla-app mb-0">
            <thead><tr>
              <th>Producto</th><th>Categoría</th><th class="num">Compra</th><th class="num">Venta</th>
              <th class="num">Stock</th><th class="num">Mínimo</th><th>Estado</th><th class="acciones">Acciones</th>
            </tr></thead>
            <tbody>${filasHTML}</tbody>
          </table>
         </div>
         ${UI.controlesPaginacion(pag)}`
      : `<div class="card-body">${UI.vacio({ icono: "bi-box", titulo: "No hay productos", texto: "Crea tu primer producto para poder venderlo." })}</div>`;

    cont.querySelector("#tabla-productos").querySelectorAll("[data-pagina]").forEach((b) => {
      b.addEventListener("click", () => {
        estado.pagina = Number(b.dataset.pagina);
        tablaHTML(cont);
      });
    });
    cont.querySelectorAll("[data-editar]").forEach((b) => {
      b.addEventListener("click", () => abrirFormulario(b.dataset.editar, cont));
    });
    cont.querySelectorAll("[data-estado]").forEach((b) => {
      b.addEventListener("click", () => cambiarEstado(b.dataset.estado, cont));
    });
  }

  function abrirFormulario(id, cont) {
    const p = id ? estado.filas.find((x) => x.id === id) : null;
    const cats = estado.categorias.map((c) =>
      `<option value="${c.id}" ${p && p.categoria_id === c.id ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");

    UI.modal({
      titulo: p ? "Editar producto" : "Nuevo producto",
      tamano: "modal-lg",
      contenido: `
        <form id="form-producto" class="row g-3" novalidate>
          <div class="col-md-4">
            <label class="form-label" for="p-codigo">Código *</label>
            <input class="form-control mono" id="p-codigo" required maxlength="40" value="${p ? esc(p.codigo) : ""}" placeholder="Ej. BEB-001" />
          </div>
          <div class="col-md-8">
            <label class="form-label" for="p-nombre">Nombre *</label>
            <input class="form-control" id="p-nombre" required maxlength="120" value="${p ? esc(p.nombre) : ""}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="p-descripcion">Descripción</label>
            <textarea class="form-control" id="p-descripcion" rows="2" maxlength="300">${p ? esc(p.descripcion || "") : ""}</textarea>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="p-categoria">Categoría</label>
            <select class="form-select" id="p-categoria">
              <option value="">Sin categoría</option>${cats}
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-unidad">Unidad</label>
            <select class="form-select" id="p-unidad">
              ${["unidad", "caja", "paquete", "botella", "libra", "litro"].map((u) =>
                `<option value="${u}" ${p && p.unidad_medida === u ? "selected" : ""}>${u}</option>`).join("")}
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-activo">Estado</label>
            <select class="form-select" id="p-activo">
              <option value="true" ${!p || p.activo ? "selected" : ""}>Activo</option>
              <option value="false" ${p && !p.activo ? "selected" : ""}>Inactivo</option>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-compra">Precio compra *</label>
            <div class="input-group"><span class="input-group-text">$</span>
              <input type="number" class="form-control" id="p-compra" min="0" step="0.01" required value="${p ? p.precio_compra : "0.00"}" />
            </div>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-venta">Precio venta *</label>
            <div class="input-group"><span class="input-group-text">$</span>
              <input type="number" class="form-control" id="p-venta" min="0" step="0.01" required value="${p ? p.precio_venta : "0.00"}" />
            </div>
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-stock">${p ? "Stock actual" : "Stock inicial"}</label>
            <input type="number" class="form-control" id="p-stock" min="0" step="0.001" value="${p ? p.stock : "0"}" ${p ? "disabled" : ""} />
            ${p ? `<div class="form-text">Se ajusta desde Inventario.</div>` : ""}
          </div>
          <div class="col-md-3">
            <label class="form-label" for="p-minimo">Stock mínimo</label>
            <input type="number" class="form-control" id="p-minimo" min="0" step="0.001" value="${p ? p.stock_minimo : "0"}" />
          </div>
          <div class="col-12">
            <label class="form-label" for="p-imagen">Imagen del producto</label>
            <div class="d-flex align-items-center gap-3">
              <div class="imagen-producto-preview" id="p-imagen-preview">
                ${p && p.imagen_url
                  ? `<img src="${esc(p.imagen_url)}" alt="" />`
                  : `<i class="bi bi-image"></i>`}
              </div>
              <div class="flex-grow-1">
                <input type="file" class="form-control form-control-sm" id="p-imagen" accept="image/png,image/jpeg,image/webp" />
                <div class="form-text">PNG, JPG o WebP · máximo 2 MB.</div>
                <button type="button" class="btn btn-link btn-sm text-danger p-0 ${p && p.imagen_url ? "" : "d-none"}" id="p-imagen-quitar">
                  <i class="bi bi-trash"></i> Quitar imagen
                </button>
              </div>
            </div>
          </div>
          <div class="col-12"><div id="p-error" class="text-danger small"></div></div>
        </form>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="p-guardar">${p ? "Guardar cambios" : "Crear producto"}</button>`,
      onMount: (el, api) => {
        let archivoNuevo = null;
        let quitarImagen = false;
        const preview = el.querySelector("#p-imagen-preview");
        const btnQuitar = el.querySelector("#p-imagen-quitar");

        el.querySelector("#p-imagen").addEventListener("change", (e) => {
          const archivo = e.target.files && e.target.files[0];
          const errorEl = el.querySelector("#p-error");
          errorEl.textContent = "";
          if (!archivo) return;
          if (!TIPOS_IMAGEN[archivo.type]) {
            e.target.value = "";
            errorEl.textContent = "La imagen debe ser PNG, JPG o WebP.";
            return;
          }
          if (archivo.size > MAX_IMAGEN_BYTES) {
            e.target.value = "";
            errorEl.textContent = "La imagen supera los 2 MB permitidos.";
            return;
          }
          archivoNuevo = archivo;
          quitarImagen = false;
          preview.innerHTML = `<img src="${URL.createObjectURL(archivo)}" alt="" />`;
          btnQuitar.classList.remove("d-none");
        });

        btnQuitar.addEventListener("click", () => {
          archivoNuevo = null;
          quitarImagen = true;
          el.querySelector("#p-imagen").value = "";
          preview.innerHTML = `<i class="bi bi-image"></i>`;
          btnQuitar.classList.add("d-none");
        });

        el.querySelector("#p-guardar").addEventListener("click", async (ev) => {
          const errorEl = el.querySelector("#p-error");
          errorEl.textContent = "";
          const datos = {
            codigo: el.querySelector("#p-codigo").value.trim(),
            nombre: el.querySelector("#p-nombre").value.trim(),
            descripcion: el.querySelector("#p-descripcion").value.trim() || null,
            categoria_id: el.querySelector("#p-categoria").value || null,
            precio_compra: Number(el.querySelector("#p-compra").value),
            precio_venta: Number(el.querySelector("#p-venta").value),
            stock_minimo: Number(el.querySelector("#p-minimo").value) || 0,
            unidad_medida: el.querySelector("#p-unidad").value,
            activo: el.querySelector("#p-activo").value === "true",
          };
          const stockInicial = Number(el.querySelector("#p-stock").value) || 0;

          if (!datos.codigo) return (errorEl.textContent = "El código es obligatorio.");
          if (!datos.nombre) return (errorEl.textContent = "El nombre es obligatorio.");
          if (!(datos.precio_venta >= 0) || !(datos.precio_compra >= 0)) return (errorEl.textContent = "Los precios no son válidos.");
          if (datos.precio_venta < datos.precio_compra) {
            UI.toast("El precio de venta es menor al de compra: revisa el margen.", "warning", 5000);
          }

          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          let subida = null;
          try {
            if (archivoNuevo) {
              subida = await subirImagen(archivoNuevo);
              datos.imagen_url = subida;
            } else if (quitarImagen) {
              datos.imagen_url = null;
            }

            if (p) {
              const { error } = await sb().from("productos").update(datos).eq("id", p.id);
              if (error) throw error;
              const anterior = p.imagen_url;
              if (anterior && (subida || quitarImagen)) await borrarImagen(anterior);
            } else {
              datos.stock = 0;
              const { data, error } = await sb().from("productos").insert(datos).select("id").single();
              if (error) throw error;
              if (stockInicial > 0) {
                const { error: e2 } = await sb().rpc("ajustar_inventario", {
                  p_producto: data.id, p_tipo: "entrada", p_cantidad: stockInicial, p_motivo: "Stock inicial",
                });
                if (e2) throw e2;
              }
            }
            api.cerrar();
            UI.toast(p ? "Producto actualizado" : "Producto creado");
            await cargar();
            tablaHTML(cont);
          } catch (error) {
            if (subida) await borrarImagen(subida);
            UI.mensajeError(error, "productos");
            errorEl.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function cambiarEstado(id, cont) {
    const p = estado.filas.find((x) => x.id === id);
    if (!p) return;
    const ok = await UI.confirmar({
      titulo: p.activo ? "Desactivar producto" : "Activar producto",
      mensaje: p.activo
        ? `"${p.nombre}" dejará de estar disponible para la venta.`
        : `"${p.nombre}" volverá a estar disponible.`,
      textoOk: p.activo ? "Desactivar" : "Activar",
      peligro: p.activo,
    });
    if (!ok) return;
    try {
      const { error } = await sb().from("productos").update({ activo: !p.activo }).eq("id", id);
      if (error) throw error;
      UI.toast(p.activo ? "Producto desactivado" : "Producto activado");
      await cargar();
      tablaHTML(cont);
    } catch (error) {
      UI.mensajeError(error, "productos");
    }
  }

  window.Pages = window.Pages || {};
  window.Pages.productos = {
    titulo: "Productos",
    async render(cont) {
      const esAdmin = window.BE.Auth.esAdmin();
      await Promise.all([cargarCategorias(), cargar()]);
      estado.pagina = 1;

      cont.innerHTML = `
        <div class="card">
          <div class="card-header">
            <div class="toolbar flex-grow-1">
              <div class="buscador">
                <i class="bi bi-search"></i>
                <input class="form-control" id="buscar-producto" placeholder="Buscar por nombre o código…" />
              </div>
              <div class="filtros">
                <select class="form-select" id="filtro-categoria">
                  <option value="">Todas las categorías</option>
                  ${estado.categorias.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join("")}
                </select>
                <select class="form-select" id="filtro-stock">
                  <option value="">Todos</option>
                  <option value="activos">Solo activos</option>
                  <option value="bajo">Stock bajo</option>
                  <option value="agotado">Agotados</option>
                </select>
              </div>
            </div>
            <div class="d-flex gap-2">
              <button class="btn btn-outline-secondary" id="btn-exportar"><i class="bi bi-file-earmark-excel me-1"></i>Excel</button>
              ${esAdmin ? `<button class="btn btn-primary" id="btn-nuevo"><i class="bi bi-plus-lg me-1"></i>Nuevo producto</button>` : ""}
            </div>
          </div>
          <div id="tabla-productos"></div>
        </div>`;

      tablaHTML(cont);

      const buscar = document.getElementById("buscar-producto");
      buscar.addEventListener("input", UI.debounce(() => {
        estado.filtro = buscar.value;
        estado.pagina = 1;
        tablaHTML(cont);
      }, 200));
      document.getElementById("filtro-categoria").addEventListener("change", (e) => {
        estado.categoria = e.target.value;
        estado.pagina = 1;
        cargar().then(() => tablaHTML(cont)).catch((err) => UI.mensajeError(err));
      });
      document.getElementById("filtro-stock").addEventListener("change", (e) => {
        estado.stockEstado = e.target.value;
        estado.pagina = 1;
        tablaHTML(cont);
      });
      document.getElementById("btn-exportar").addEventListener("click", () => {
        const filas = filtradas().map((p) => ({
          Código: p.codigo, Producto: p.nombre, Categoría: (p.categorias && p.categorias.nombre) || "",
          "Precio compra": Number(p.precio_compra), "Precio venta": Number(p.precio_venta),
          Stock: Number(p.stock), "Stock mínimo": Number(p.stock_minimo), Estado: p.activo ? "Activo" : "Inactivo",
        }));
        UI.exportarExcel("productos", filas, "Productos");
      });
      if (esAdmin) {
        document.getElementById("btn-nuevo").addEventListener("click", () => abrirFormulario(null, cont));
      }
    },
  };
})();
