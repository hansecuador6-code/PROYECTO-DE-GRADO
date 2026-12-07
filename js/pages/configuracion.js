/* Configuración del sistema (solo administrador). */
(function () {
  const UI = window.BE.ui;
  const { esc, fmt } = window.BE.fmt;
  const sb = () => window.supabaseClient;

  const CAMPOS = [
    { clave: "nombre_negocio", etiqueta: "Nombre del negocio", tipo: "text", requerido: true, ayuda: "Aparece en el menú y en los comprobantes." },
    { clave: "ruc", etiqueta: "RUC", tipo: "text", ayuda: "13 dígitos. Se usa en comprobantes y facturación." },
    { clave: "direccion", etiqueta: "Dirección", tipo: "text" },
    { clave: "telefono", etiqueta: "Teléfono", tipo: "text" },
    { clave: "correo", etiqueta: "Correo de contacto", tipo: "email" },
    { clave: "iva_porcentaje", etiqueta: "IVA (%)", tipo: "number", ayuda: "0 si no aplicas impuesto. Ecuador: 15 %." },
    { clave: "stock_alerta", etiqueta: "Umbral global de stock", tipo: "number", ayuda: "Sugerencia para nuevos productos." },
  ];

  const S = { config: {}, cont: null };

  async function cargar() {
    const { data, error } = await sb().from("configuracion_sistema").select("clave, valor, descripcion");
    if (error) throw error;
    S.config = Object.fromEntries((data || []).map((c) => [c.clave, c.valor]));
  }

  function valor(clave) {
    return S.config[clave] == null ? "" : S.config[clave];
  }

  async function guardarCambios(datos, boton) {
    const filas = Object.entries(datos).map(([clave, val]) => ({
      clave, valor: val == null ? "" : String(val),
    }));
    if (!filas.length) return;
    const { error } = await sb().from("configuracion_sistema").upsert(filas, { onConflict: "clave" });
    if (error) throw error;
    filas.forEach((f) => { S.config[f.clave] = f.valor; });
    document.getElementById("sidebar-negocio").textContent = S.config.nombre_negocio || "Gestión administrativa";
  }

  function pintar(cont) {
    const facturacion = String(valor("facturacion_habilitada")).toLowerCase() === "true";
    const logo = valor("logo_url");

    cont.innerHTML = `
      <div class="row g-3">
        <div class="col-12 col-xl-8">
          <form class="card" id="form-config" novalidate>
            <div class="card-header">
              <h2>Datos del negocio</h2>
              <span class="chip azul ms-auto">USD · America/Guayaquil</span>
            </div>
            <div class="card-body">
              <div class="row g-3">
                ${CAMPOS.map((c) => `
                  <div class="col-md-6">
                    <label class="form-label" for="cfg-${c.clave}">${esc(c.etiqueta)}${c.requerido ? " *" : ""}</label>
                    <input class="form-control" id="cfg-${c.clave}" type="${c.tipo}"
                      ${c.tipo === "number" ? 'min="0" step="0.01"' : ""}
                      value="${esc(valor(c.clave))}" />
                    ${c.ayuda ? `<div class="form-text">${esc(c.ayuda)}</div>` : ""}
                  </div>`).join("")}
                <div class="col-12">
                  <div class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" id="cfg-facturacion" ${facturacion ? "checked" : ""} />
                    <label class="form-check-label" for="cfg-facturacion">
                      Habilitar módulo de facturación electrónica (SRI)
                    </label>
                  </div>
                  <div class="form-text">
                    Requiere certificado digital, firma y autorización del SRI. El sistema prepara
                    el comprobante, pero no simula autorizaciones.
                  </div>
                </div>
              </div>
              <div class="text-danger small mt-3" id="cfg-error"></div>
            </div>
            <div class="card-footer bg-transparent d-flex justify-content-end gap-2">
              <button type="button" class="btn btn-outline-secondary" id="cfg-restaurar">Descartar cambios</button>
              <button type="submit" class="btn btn-primary" id="cfg-guardar">
                <i class="bi bi-check2 me-1"></i>Guardar configuración
              </button>
            </div>
          </form>
        </div>

        <div class="col-12 col-xl-4">
          <div class="card mb-3">
            <div class="card-header"><h2>Logotipo</h2></div>
            <div class="card-body text-center">
              <div class="mb-3 d-flex justify-content-center">
                <img id="cfg-logo-preview" src="${logo ? esc(logo) : "assets/logo.svg"}" alt="Logotipo del negocio"
                     style="max-width:150px;max-height:120px;object-fit:contain" />
              </div>
              <input type="file" class="form-control form-control-sm" id="cfg-logo-file"
                     accept="image/png,image/jpeg,image/webp,image/svg+xml" />
              <div class="form-text text-start">PNG, JPG, WebP o SVG · máximo 2 MB.</div>
              <div class="text-danger small mt-2" id="cfg-logo-error"></div>
            </div>
          </div>

          <div class="card mb-3">
            <div class="card-header"><h2>Seguridad</h2></div>
            <div class="card-body small">
              <ul class="mb-0 ps-3 text-secondary">
                <li>El registro público está deshabilitado.</li>
                <li>Las cuentas se crean desde <strong>Usuarios</strong>.</li>
                <li>Los permisos se controlan con RLS en Supabase.</li>
                <li>La clave <code>service_role</code> nunca se guarda en el cliente.</li>
              </ul>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h2>Sesión</h2></div>
            <div class="card-body small">
              <div class="d-flex justify-content-between py-1">
                <span class="texto-tenue">Usuario</span>
                <strong>${esc((window.BE.Auth.perfil && window.BE.Auth.perfil.email) || "—")}</strong>
              </div>
              <div class="d-flex justify-content-between py-1">
                <span class="texto-tenue">Rol</span>
                <strong>${window.BE.Auth.esAdmin() ? "Administrador" : "Encargado"}</strong>
              </div>
              <div class="d-flex justify-content-between py-1">
                <span class="texto-tenue">Zona horaria</span>
                <strong>Guayaquil (UTC−5)</strong>
              </div>
            </div>
          </div>
        </div>
      </div>`;

    cont.querySelector("#form-config").addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = cont.querySelector("#cfg-error");
      err.textContent = "";
      const nombre = cont.querySelector("#cfg-nombre_negocio").value.trim();
      const correo = cont.querySelector("#cfg-correo").value.trim();
      const iva = Number(cont.querySelector("#cfg-iva_porcentaje").value);
      if (!nombre) return (err.textContent = "El nombre del negocio es obligatorio.");
      if (correo && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo)) {
        return (err.textContent = "El correo no es válido.");
      }
      if (!(iva >= 0 && iva <= 50)) return (err.textContent = "El IVA debe estar entre 0 y 50.");

      const datos = {};
      CAMPOS.forEach((c) => { datos[c.clave] = cont.querySelector(`#cfg-${c.clave}`).value.trim(); });
      datos.facturacion_habilitada = cont.querySelector("#cfg-facturacion").checked ? "true" : "false";

      const btn = cont.querySelector("#cfg-guardar");
      UI.botonCargando(btn, true, "Guardando…");
      try {
        await guardarCambios(datos, btn);
        UI.toast("Configuración guardada");
        pintar(cont);
      } catch (error) {
        UI.mensajeError(error, "configuracion");
        err.textContent = error.message || "";
        UI.botonCargando(btn, false);
      }
    });

    cont.querySelector("#cfg-restaurar").addEventListener("click", async () => {
      await cargar();
      pintar(cont);
      UI.toast("Cambios descartados", "info");
    });

    cont.querySelector("#cfg-logo-file").addEventListener("change", async (e) => {
      const archivo = e.target.files && e.target.files[0];
      if (!archivo) return;
      const err = cont.querySelector("#cfg-logo-error");
      err.textContent = "";
      if (archivo.size > 2 * 1024 * 1024) {
        err.textContent = "El archivo supera los 2 MB.";
        return;
      }
      const ext = (archivo.name.split(".").pop() || "png").toLowerCase();
      const ruta = `principal-${Date.now()}.${ext}`;
      try {
        const { error } = await sb().storage.from("logos").upload(ruta, archivo, {
          cacheControl: "3600", upsert: true, contentType: archivo.type,
        });
        if (error) throw error;
        const { data } = sb().storage.from("logos").getPublicUrl(ruta);
        await guardarCambios({ logo_url: data.publicUrl });
        cont.querySelector("#cfg-logo-preview").src = data.publicUrl;
        UI.toast("Logotipo actualizado");
      } catch (error) {
        UI.mensajeError(error, "logo");
        err.textContent = error.message || "No se pudo subir el logotipo.";
      }
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.configuracion = {
    titulo: "Configuración",
    async render(cont) {
      S.cont = cont;
      await cargar();
      pintar(cont);
    },
  };
})();
