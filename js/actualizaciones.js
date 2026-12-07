/* Aviso de nuevas versiones.
 *
 * Web: compara la versión local con version.json (mismo origen, sin API externa).
 * Escritorio: electron-updater revisa las releases de GitHub y descarga el
 * instalador; la interfaz solo muestra el estado que envía el proceso principal.
 */
(function () {
  const raiz = typeof window !== "undefined" ? window : globalThis;
  const VERSION = raiz.BAR_ESCOLAR_VERSION || "0.0.0";
  const CLAVE_CACHE = "be_version_cache";
  const CLAVE_AVISO = "be_version_avisada";
  const TTL_MS = 6 * 60 * 60 * 1000;
  const ES_ESCRITORIO = !!(raiz.BE_ESCRITORIO && raiz.BE_ESCRITORIO.esEscritorio);
  const FASES_CON_AVISO = ["disponible", "descargando", "lista"];

  let estado = { fase: "inactivo" };
  let info = null;
  let dialogo = null;
  let comprobacionManual = false;

  /** Devuelve 1 si `a` es mayor que `b`, -1 si es menor y 0 si son iguales. */
  function compararVersiones(a, b) {
    const partes = (valor) => String(valor || "")
      .trim()
      .replace(/^v/i, "")
      .split("-")[0]
      .split("+")[0]
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
    const x = partes(a);
    const y = partes(b);
    for (let i = 0; i < 3; i += 1) {
      if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1;
    }
    return 0;
  }

  function leerJSON(clave) {
    try {
      return JSON.parse(raiz.localStorage.getItem(clave) || "null");
    } catch (_) {
      return null;
    }
  }

  function guardarJSON(clave, valor) {
    try {
      raiz.localStorage.setItem(clave, JSON.stringify(valor));
    } catch (_) { /* almacenamiento no disponible */ }
  }

  function limpiarNotas(notas) {
    if (!notas) return "";
    const texto = Array.isArray(notas)
      ? notas.map((n) => (n && (n.note || n.notas)) || "").join(" ")
      : String(notas);
    return texto.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600);
  }

  function pintar() {
    const btn = document.getElementById("btn-actualizacion");
    const textoVersion = document.getElementById("texto-version");
    if (textoVersion) textoVersion.textContent = `Versión ${VERSION}`;
    if (!btn) return;

    const visible = FASES_CON_AVISO.indexOf(estado.fase) !== -1;
    btn.classList.toggle("d-none", !visible);
    btn.classList.toggle("lista", estado.fase === "lista");
    btn.classList.toggle("descargando", estado.fase === "descargando");
    if (!visible) return;

    const icono = btn.querySelector("i");
    const etiqueta = btn.querySelector("span");
    let titulo = "Actualización disponible";

    if (estado.fase === "disponible") {
      if (icono) icono.className = "bi bi-arrow-up-circle";
      if (etiqueta) etiqueta.textContent = info && info.version ? `v${info.version}` : "Actualizar";
      titulo = info && info.version
        ? `Actualización ${info.version} disponible`
        : "Actualización disponible";
    } else if (estado.fase === "descargando") {
      const pct = Math.max(0, Math.min(100, Math.round(estado.porcentaje || 0)));
      if (icono) icono.className = "bi bi-cloud-arrow-down";
      if (etiqueta) etiqueta.textContent = `${pct} %`;
      titulo = `Descargando actualización: ${pct} %`;
    } else {
      if (icono) icono.className = "bi bi-arrow-clockwise";
      if (etiqueta) etiqueta.textContent = "Reiniciar";
      titulo = "La actualización está lista: reinicia para instalarla";
    }

    btn.title = titulo;
    btn.setAttribute("aria-label", titulo);
  }

  function pintarDialogo() {
    if (!dialogo) return;
    const el = dialogo.el;
    const ver = el.querySelector("#dlg-ver");
    const descargar = el.querySelector("#dlg-descargar");
    const instalar = el.querySelector("#dlg-instalar");
    const progreso = el.querySelector("#dlg-progreso");
    const barra = el.querySelector("#dlg-barra");
    const porcentaje = el.querySelector("#dlg-porcentaje");

    if (ver) {
      const url = info && info.url ? info.url : "";
      ver.classList.toggle("d-none", ES_ESCRITORIO || !url);
      if (url) ver.href = url;
    }
    if (descargar) descargar.classList.toggle("d-none", ES_ESCRITORIO === false || estado.fase !== "disponible");
    if (instalar) instalar.classList.toggle("d-none", ES_ESCRITORIO === false || estado.fase !== "lista");
    if (progreso) progreso.classList.toggle("d-none", estado.fase !== "descargando");

    if (estado.fase === "descargando") {
      const pct = Math.max(0, Math.min(100, Math.round(estado.porcentaje || 0)));
      if (barra) barra.style.width = `${pct}%`;
      if (porcentaje) porcentaje.textContent = `Descargando… ${pct} %`;
    }
  }

  function avisar() {
    if (!info || !info.version) return;
    let avisada = null;
    try {
      avisada = raiz.localStorage.getItem(CLAVE_AVISO);
    } catch (_) { /* almacenamiento no disponible */ }
    if (avisada === info.version) return;
    try {
      raiz.localStorage.setItem(CLAVE_AVISO, info.version);
    } catch (_) { /* almacenamiento no disponible */ }
    const UI = raiz.BE && raiz.BE.ui;
    if (UI) UI.toast(`Hay una versión nueva disponible: ${info.version}`, "info", 7000);
  }

  function abrirDialogo() {
    const UI = raiz.BE && raiz.BE.ui;
    if (!UI || !info || dialogo) return;

    const notas = limpiarNotas(info.notas);
    dialogo = UI.modal({
      titulo: "Actualización disponible",
      contenido: `
        <div class="d-flex gap-3 mb-3">
          <div class="icono-novedad"><i class="bi bi-stars"></i></div>
          <div>
            <div class="fw-semibold">Bar Escolar ${UI.esc(info.version)}</div>
            <div class="text-secondary small">Tienes la versión ${UI.esc(VERSION)}.</div>
          </div>
        </div>
        ${notas ? `<p class="text-secondary small mb-3">${UI.esc(notas)}</p>` : ""}
        <div id="dlg-progreso" class="d-none">
          <div class="progress" style="height: 8px">
            <div class="progress-bar" id="dlg-barra" style="width: 0%"></div>
          </div>
          <div class="small text-secondary mt-2" id="dlg-porcentaje">Descargando…</div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Ahora no</button>
        <a class="btn btn-primary d-none" id="dlg-ver" target="_blank" rel="noopener">Ver novedades</a>
        <button class="btn btn-primary d-none" id="dlg-descargar">Descargar actualización</button>
        <button class="btn btn-success d-none" id="dlg-instalar">Reiniciar e instalar</button>`,
      onMount: (el) => {
        const descargar = el.querySelector("#dlg-descargar");
        const instalar = el.querySelector("#dlg-instalar");
        if (descargar) {
          descargar.addEventListener("click", async () => {
            estado = { fase: "descargando", porcentaje: 0 };
            pintar();
            pintarDialogo();
            try {
              await raiz.BE_ESCRITORIO.descargar();
            } catch (error) {
              estado = { fase: "disponible" };
              pintar();
              pintarDialogo();
              UI.toast("No se pudo iniciar la descarga. Inténtalo de nuevo.", "danger");
            }
          });
        }
        if (instalar) {
          instalar.addEventListener("click", () => raiz.BE_ESCRITORIO.instalar());
        }
      },
      alCerrar: () => { dialogo = null; },
    });
    pintarDialogo();
  }

  function aplicarWeb(datos, manual) {
    if (!datos || !datos.version) {
      if (manual) UItoast("No se pudo comprobar la versión.", "warning");
      return;
    }
    if (compararVersiones(datos.version, VERSION) > 0) {
      info = { version: String(datos.version), url: datos.url || "", notas: datos.notas || "" };
      estado = { fase: "disponible" };
      pintar();
      avisar();
    } else if (manual) {
      UItoast(`Ya tienes la última versión (${VERSION}).`, "info");
    }
  }

  function UItoast(mensaje, tipo, ms) {
    const UI = raiz.BE && raiz.BE.ui;
    if (UI) UI.toast(mensaje, tipo, ms);
  }

  async function comprobarWeb(manual) {
    if (raiz.location && raiz.location.protocol === "file:") return;
    try {
      const respuesta = await raiz.fetch(`version.json?t=${Date.now()}`, {
        cache: "no-store",
        headers: { Accept: "application/json" },
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      const datos = await respuesta.json();
      guardarJSON(CLAVE_CACHE, { en: Date.now(), ...datos });
      aplicarWeb(datos, manual);
    } catch (_) {
      const cache = leerJSON(CLAVE_CACHE);
      if (cache && cache.version) aplicarWeb(cache, manual);
      else if (manual) UItoast("No se pudo comprobar la versión. Revisa tu conexión.", "warning");
    }
  }

  function iniciarWeb() {
    const cache = leerJSON(CLAVE_CACHE);
    if (cache && cache.version && Date.now() - Number(cache.en || 0) < TTL_MS) {
      aplicarWeb(cache, false);
    } else {
      comprobarWeb(false);
    }
    raiz.addEventListener("online", () => comprobarWeb(false));
  }

  function iniciarEscritorio() {
    const puente = raiz.BE_ESCRITORIO;
    puente.alCambiarEstado((nuevo) => {
      if (!nuevo || !nuevo.fase) return;

      if (nuevo.fase === "disponible") {
        info = { version: nuevo.version || "", notas: nuevo.notas || "", url: "" };
      } else if (nuevo.fase === "lista") {
        info = { version: nuevo.version || (info && info.version) || "", notas: "", url: "" };
      }
      estado = nuevo;
      pintar();
      pintarDialogo();

      if (nuevo.fase === "disponible") avisar();
      if (nuevo.fase === "al-dia" && comprobacionManual) {
        UItoast(`Ya tienes la última versión (${nuevo.version || VERSION}).`, "info");
      }
      if (nuevo.fase === "disponible" || nuevo.fase === "al-dia" || nuevo.fase === "error") {
        comprobacionManual = false;
      }
      if (nuevo.fase === "error" && nuevo.visible && nuevo.mensaje) {
        UItoast(nuevo.mensaje, "warning", 6000);
        comprobacionManual = false;
      }
    });

    Promise.resolve(puente.estado())
      .then((actual) => {
        if (!actual || !actual.fase || actual.fase === "inactivo") return;
        if (actual.fase === "disponible" || actual.fase === "lista") {
          info = { version: actual.version || "", notas: actual.notas || "", url: "" };
        }
        estado = actual;
        pintar();
      })
      .catch(() => { /* sin estado inicial */ });

    Promise.resolve(puente.version())
      .then((v) => {
        const el = document.getElementById("texto-version");
        if (el && v) el.textContent = `Versión ${v}`;
      })
      .catch(() => { /* no crítico */ });
  }

  async function comprobarManual() {
    if (ES_ESCRITORIO) {
      UItoast("Buscando actualizaciones…", "info", 2200);
      comprobacionManual = true;
      try {
        await raiz.BE_ESCRITORIO.comprobar();
      } catch (_) {
        comprobacionManual = false;
        UItoast("No se pudo comprobar la actualización.", "warning");
      }
      return;
    }

    if (estado.fase === "disponible" || estado.fase === "descargando" || estado.fase === "lista") {
      abrirDialogo();
      return;
    }
    UItoast("Buscando actualizaciones…", "info", 1800);
    await comprobarWeb(true);
  }

  function iniciar() {
    const textoVersion = document.getElementById("texto-version");
    if (textoVersion) textoVersion.textContent = `Versión ${VERSION}`;

    const btn = document.getElementById("btn-actualizacion");
    if (btn) {
      btn.addEventListener("click", () => {
        if (FASES_CON_AVISO.indexOf(estado.fase) !== -1 && info) abrirDialogo();
        else comprobarManual();
      });
    }

    const buscar = document.getElementById("btn-buscar-actualizacion");
    if (buscar) buscar.addEventListener("click", comprobarManual);

    pintar();

    if (ES_ESCRITORIO) iniciarEscritorio();
    else iniciarWeb();
  }

  raiz.Actualizaciones = {
    iniciar,
    comprobar: comprobarManual,
    abrirDialogo,
    compararVersiones,
    version: VERSION,
    estadoActual: () => estado,
  };

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
    else iniciar();
  }
})(typeof window !== "undefined" ? window : globalThis);
