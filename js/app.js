/* Arranque, navegación y ciclo de sesión. */
(function () {
  const UI = window.BE.ui;
  const Auth = window.BE.Auth;
  const Pages = window.Pages || (window.Pages = {});
  const esc = window.BE.fmt.esc;

  const NAV = [
    {
      grupo: "Operación",
      items: [
        { ruta: "dashboard", icono: "bi-speedometer2", titulo: "Dashboard", sub: "Resumen del bar en tiempo real", roles: ["admin", "encargado"] },
        { ruta: "ventas", icono: "bi-cart3", titulo: "Ventas", sub: "Punto de venta e historial", roles: ["admin", "encargado"] },
        { ruta: "caja", icono: "bi-cash-stack", titulo: "Caja", sub: "Apertura, movimientos y cierre", roles: ["admin", "encargado"] },
        { ruta: "inventario", icono: "bi-boxes", titulo: "Inventario", sub: "Existencias y movimientos", roles: ["admin", "encargado"] },
        { ruta: "clientes", icono: "bi-people", titulo: "Clientes", sub: "Registro e historial de clientes", roles: ["admin", "encargado"] },
      ],
    },
    {
      grupo: "Catálogo",
      items: [
        { ruta: "productos", icono: "bi-box-seam", titulo: "Productos", sub: "Catálogo y precios", roles: ["admin", "encargado"] },
        { ruta: "categorias", icono: "bi-tags", titulo: "Categorías", sub: "Organiza el catálogo", roles: ["admin"] },
        { ruta: "proveedores", icono: "bi-truck", titulo: "Proveedores", sub: "Contactos y datos tributarios", roles: ["admin"] },
      ],
    },
    {
      grupo: "Abastecimiento",
      items: [
        { ruta: "compras", icono: "bi-bag-check", titulo: "Compras", sub: "Ingreso de mercadería", roles: ["admin", "compras"] },
      ],
    },
    {
      grupo: "Administración",
      items: [
        { ruta: "gastos", icono: "bi-wallet2", titulo: "Gastos", sub: "Egresos del negocio", roles: ["admin"] },
        { ruta: "reportes", icono: "bi-bar-chart-line", titulo: "Reportes", sub: "Análisis, filtros y exportación", roles: ["admin"] },
        { ruta: "facturacion", icono: "bi-receipt-cutoff", titulo: "Facturación", sub: "Comprobantes y SRI", roles: ["admin"] },
        { ruta: "usuarios", icono: "bi-person-gear", titulo: "Usuarios", sub: "Cuentas y permisos", roles: ["admin"] },
        { ruta: "configuracion", icono: "bi-sliders", titulo: "Configuración", sub: "Datos del negocio", roles: ["admin"] },
        { ruta: "auditoria", icono: "bi-shield-check", titulo: "Auditoría", sub: "Trazabilidad de cambios", roles: ["admin"] },
      ],
    },
  ];

  const FONDOS_SECCION = {
    dashboard: "img-0303.jpg", ventas: "img-0305.jpg", caja: "img-0306.jpg",
    inventario: "img-0307.jpg", clientes: "img-0302.jpg", productos: "img-0304.jpg",
    categorias: "img-0300.jpg", proveedores: "img-0303.jpg", compras: "img-0305.jpg",
    gastos: "img-0306.jpg", reportes: "img-0307.jpg", facturacion: "img-0302.jpg",
    usuarios: "img-0304.jpg", configuracion: "img-0300.jpg", auditoria: "img-0306.jpg",
  };

  const App = {
    ruta: "dashboard",
    canal: null,

    esAdmin() { return Auth.esAdmin(); },

    puede(ruta) {
      const item = NAV.flatMap((g) => g.items).find((i) => i.ruta === ruta);
      if (!item) return false;
      // roles es una lista de "cualquiera de estos": no basta con buscar "admin".
      if (Auth.esAdmin()) return true;
      if (item.roles.includes("encargado")) return true;
      if (item.roles.includes("compras")) return Auth.puedeCompras();
      return false;
    },

    navegar(ruta, silencioso) {
      if (!this.puede(ruta)) {
        if (!silencioso) UI.toast("No tienes acceso a ese módulo", "warning");
        ruta = "dashboard";
      }
      this.ruta = ruta;
      const destino = `#/${ruta}`;
      if (location.hash !== destino) location.hash = destino;
      else this.mostrar(ruta);
    },

    async mostrar(ruta) {
      const def = Pages[ruta];
      const cont = document.getElementById("contenido");
      if (!def) {
        location.hash = "#/dashboard";
        return;
      }

      this.ruta = ruta;

      const banda = document.getElementById("banda-seccion");
      if (banda) {
        const imagen = FONDOS_SECCION[ruta];
        banda.style.backgroundImage = imagen ? `url("assets/fondos/${imagen}")` : "none";
      }

      const item = NAV.flatMap((g) => g.items).find((i) => i.ruta === ruta);
      document.getElementById("titulo-pagina").textContent = (item && item.titulo) || def.titulo || ruta;
      document.getElementById("subtitulo-pagina").textContent = (item && item.sub) || def.subtitulo || "";

      document.querySelectorAll(".nav-link-app").forEach((a) => {
        a.classList.toggle("activo", a.dataset.ruta === ruta);
      });
      document.title = `${(item && item.titulo) || "Bar Escolar"} · Bar Escolar`;

      cont.innerHTML = esqueleto();
      this.cerrarMenu();

      try {
        await def.render(cont);
      } catch (error) {
        UI.mensajeError(error, ruta);
        cont.innerHTML = `
          <div class="card"><div class="card-body">
            ${UI.vacio({
              icono: "bi-exclamation-triangle",
              titulo: "No se pudo cargar el módulo",
              texto: error.message || "Revisa la conexión e inténtalo de nuevo.",
            })}
            <div class="text-center"><a class="btn btn-primary" href="">Recargar</a></div>
          </div></div>`;
      }
    },

    async recargar(silencioso) {
      await this.mostrar(this.ruta);
      if (!silencioso) UI.toast("Datos actualizados");
    },

    async iniciarRealtime() {
      if (!window.supabaseClient || this.canal) return;
      const refrescar = UI.debounce(async () => {
        if (document.visibilityState !== "visible") return;
        if (document.querySelector("#modal-root .modal.show")) return;
        if (!["dashboard", "inventario", "caja"].includes(this.ruta)) return;
        await this.mostrar(this.ruta);
      }, 2200);

      try {
        this.canal = window.supabaseClient
          .channel("bar-escolar-cambios")
          .on("postgres_changes", { event: "*", schema: "public", table: "ventas" }, refrescar)
          .on("postgres_changes", { event: "*", schema: "public", table: "productos" }, refrescar)
          .on("postgres_changes", { event: "*", schema: "public", table: "movimientos_caja" }, refrescar)
          .subscribe();
      } catch (e) {
        console.warn("Realtime no disponible", e);
      }
    },

    abrirMenu() {
      document.getElementById("sidebar").classList.add("abierto");
      document.getElementById("sidebar-backdrop").classList.add("visible");
    },

    cerrarMenu() {
      document.getElementById("sidebar").classList.remove("abierto");
      document.getElementById("sidebar-backdrop").classList.remove("visible");
    },

    pintarNavegacion() {
      const nav = document.getElementById("sidebar-nav");
      nav.innerHTML = NAV.map((g) => {
        const items = g.items.filter((i) => this.puede(i.ruta));
        if (!items.length) return "";
        return `
          <div class="nav-grupo">
            <div class="nav-grupo-titulo">${esc(g.grupo)}</div>
            ${items.map((i) => `
              <a class="nav-link-app" href="#/${i.ruta}" data-ruta="${i.ruta}">
                <i class="bi ${i.icono}"></i><span>${esc(i.titulo)}</span>
              </a>`).join("")}
          </div>`;
      }).join("");

      nav.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", (e) => {
          e.preventDefault();
          this.navegar(a.dataset.ruta);
        });
      });
    },

    pintarUsuario() {
      const p = Auth.perfil || {};
      const nombre = p.nombre_completo || (Auth.usuario && Auth.usuario.email) || "Usuario";
      document.getElementById("nombre-user").textContent = nombre;
      document.getElementById("rol-user").textContent = Auth.esAdmin() ? "Administrador" : "Encargado del bar";
      document.getElementById("avatar-user").textContent = window.BE.fmt.iniciales(nombre);
      document.getElementById("menu-email").textContent = p.email || "";
      const inicial = document.getElementById("avatar-user");
      inicial.title = nombre;
    },
  };

  function abrirIdentidad() {
    UI.modal({
      titulo: "Identidad afroesmeraldeña",
      tamano: "modal-lg",
      contenido: `
        <p class="mb-3">La marimba esmeraldeña fue declarada Patrimonio Cultural Inmaterial de la Humanidad por la UNESCO el 2 de diciembre de 2015, junto con las músicas de marimba del Pacífico Sur colombiano.</p>
        <div class="cultura-grid">
          <article class="cultura-card">
            <img src="assets/referencias/marimba-esmeraldas.jpg" alt="Instrumento de marimba de Esmeraldas" loading="lazy" />
            <div class="cultura-texto">
              <h3>Marimba</h3>
              <p>Teclas de chonta o pambil y resonadores de caña guadua. La afinación depende del tamaño de cada pieza y de la experiencia del constructor.</p>
            </div>
          </article>
          <article class="cultura-card">
            <img src="assets/referencias/bombo-esmeraldas.jpg" alt="Tambor tradicional afroesmeraldeño" loading="lazy" />
            <div class="cultura-texto">
              <h3>Bombo</h3>
              <p>Tambor cilíndrico con parches tensados. Tiene dos funciones: el macho, que marca la base rítmica, y la hembra, que desarrolla variaciones.</p>
            </div>
          </article>
          <article class="cultura-card">
            <img src="assets/referencias/instrumentos-esmeraldas.jpg" alt="Piezas tradicionales exhibidas en un museo" loading="lazy" />
            <div class="cultura-texto">
              <h3>Cununo y guasá</h3>
              <p>El cununo es un tambor de madera que se afina con cuñas. El guasá es una caña de guadua con semillas que suena al sacudirla. La fotografía muestra piezas exhibidas en el Museo del Banco Central de Cuenca.</p>
            </div>
          </article>
          <article class="cultura-card">
            <img src="assets/referencias/tejido-esmeraldas.jpg" alt="Cestería afroesmeraldeña" loading="lazy" />
            <div class="cultura-texto">
              <h3>Cestería y tejido</h3>
              <p>La cestería forma parte de la memoria artesanal de la provincia y de sus formas de trabajo con materiales de la selva.</p>
            </div>
          </article>
        </div>`,
      footer: `
        <p class="cultura-creditos">Fotos: Jen (CC BY-SA 3.0), Wikimedia Commons. Íconos: Lucide (ISC). Fuentes y créditos completos en <code>docs/cultura-afroesmeraldena.md</code>.</p>`,
    });
  }

  function esqueleto() {
    return `
      <div class="row g-3">
        <div class="col-12"><div class="card"><div class="card-body py-5 text-center">
          <div class="spinner-border text-primary" role="status"></div>
          <p class="text-secondary small mb-0 mt-3">Cargando información…</p>
        </div></div></div>
      </div>`;
  }

  function mostrarLogin(mensaje) {
    document.getElementById("vista-app").classList.add("d-none");
    document.getElementById("vista-login").classList.remove("d-none");
    document.getElementById("pantalla-carga").classList.add("d-none");
    const alerta = document.getElementById("login-alerta");
    if (mensaje) {
      alerta.className = "alert alert-danger";
      alerta.textContent = mensaje;
    } else {
      alerta.className = "alert d-none";
      alerta.textContent = "";
    }
    const email = document.getElementById("login-email");
    if (email) {
      try {
        const guardado = localStorage.getItem("be_email");
        if (guardado && !email.value) email.value = guardado;
      } catch (_) { /* almacenamiento no disponible */ }
      setTimeout(() => email.focus(), 80);
    }
  }

  function mostrarApp() {
    document.getElementById("vista-login").classList.add("d-none");
    document.getElementById("vista-app").classList.remove("d-none");
    document.getElementById("pantalla-carga").classList.add("d-none");
    App.pintarNavegacion();
    App.pintarUsuario();
    const ruta = (location.hash || "").replace(/^#\/?/, "") || "dashboard";
    App.navegar(ruta, true);
    App.iniciarRealtime();
  }

  async function cargarNegocio() {
    try {
      const { data } = await window.supabaseClient
        .from("configuracion_sistema")
        .select("clave, valor")
        .in("clave", ["nombre_negocio"]);
      const nombre = data && data.find((c) => c.clave === "nombre_negocio");
      if (nombre && nombre.valor) {
        document.getElementById("sidebar-negocio").textContent = nombre.valor;
      }
    } catch (_) { /* no crítico */ }
  }

  function eventosLogin() {
    const form = document.getElementById("form-login");
    const btn = document.getElementById("btn-entrar");
    const alerta = document.getElementById("login-alerta");
    const inputClave = document.getElementById("login-password");
    const btnVer = document.getElementById("btn-ver-clave");

    btnVer.addEventListener("click", () => {
      const ver = inputClave.type === "password";
      inputClave.type = ver ? "text" : "password";
      btnVer.innerHTML = `<i class="bi ${ver ? "bi-eye-slash" : "bi-eye"}"></i>`;
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim();
      const password = inputClave.value;
      alerta.className = "alert d-none";

      if (!email || !password) {
        alerta.className = "alert alert-warning";
        alerta.textContent = "Ingresa tu correo y contraseña.";
        return;
      }

      UI.botonCargando(btn, true, "Ingresando…");
      try {
        await Auth.entrar(email, password);
        try {
          if (document.getElementById("recordarme").checked) localStorage.setItem("be_email", email);
          else localStorage.removeItem("be_email");
        } catch (_) { /* almacenamiento no disponible */ }
        await cargarNegocio();
        mostrarApp();
        UI.toast(`Bienvenido, ${Auth.perfil.nombre_completo || email}`);
      } catch (error) {
        alerta.className = "alert alert-danger";
        alerta.textContent = traducirErrorLogin(error);
      } finally {
        UI.botonCargando(btn, false);
      }
    });

    document.getElementById("btn-olvido").addEventListener("click", () => {
      UI.modal({
        titulo: "Recuperar contraseña",
        contenido: `
          <p class="text-secondary small">Te enviaremos un enlace para restablecer tu contraseña.</p>
          <label class="form-label" for="rec-email">Correo electrónico</label>
          <input type="email" class="form-control" id="rec-email" value="${esc(document.getElementById("login-email").value.trim())}" />`,
        footer: `
          <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
          <button class="btn btn-primary" id="rec-enviar">Enviar enlace</button>`,
        onMount: (el, api) => {
          el.querySelector("#rec-enviar").addEventListener("click", async (ev) => {
            const correo = el.querySelector("#rec-email").value.trim();
            if (!correo) return UI.toast("Ingresa tu correo", "warning");
            const b = ev.currentTarget;
            UI.botonCargando(b, true, "Enviando…");
            try {
              await Auth.recuperar(correo);
              api.cerrar();
              UI.toast("Si el correo existe, recibirás el enlace.", "info", 6000);
            } catch (error) {
              UI.mensajeError(error, "recuperar");
              UI.botonCargando(b, false);
            }
          });
        },
      });
    });
  }

  function traducirErrorLogin(error) {
    const m = (error && error.message) || "";
    if (/invalid login credentials/i.test(m)) return "Correo o contraseña incorrectos.";
    if (/email not confirmed/i.test(m)) return "Debes confirmar tu correo antes de ingresar.";
    if (/rate limit|too many/i.test(m)) return "Demasiados intentos. Espera unos minutos.";
    if (/fetch|network|Failed to fetch/i.test(m)) return "No hay conexión con Supabase. Revisa tu internet.";
    return m || "No se pudo iniciar sesión.";
  }

  function eventosApp() {
    document.getElementById("btn-abrir-menu").addEventListener("click", () => App.abrirMenu());
    document.getElementById("btn-cerrar-menu").addEventListener("click", () => App.cerrarMenu());
    document.getElementById("sidebar-backdrop").addEventListener("click", () => App.cerrarMenu());

    document.getElementById("btn-recargar").addEventListener("click", async () => {
      await App.recargar(true);
      UI.toast("Datos actualizados");
    });

    document.getElementById("btn-salir").addEventListener("click", async () => {
      const ok = await UI.confirmar({
        titulo: "Cerrar sesión",
        mensaje: "¿Deseas salir del sistema?",
        textoOk: "Cerrar sesión",
      });
      if (!ok) return;
      await Auth.salir();
      location.hash = "";
      mostrarLogin();
      UI.toast("Sesión cerrada", "info");
    });

    document.getElementById("btn-identidad").addEventListener("click", () => abrirIdentidad());

    document.getElementById("btn-perfil-clave").addEventListener("click", () => {
      UI.modal({
        titulo: "Cambiar contraseña",
        contenido: `
          <div class="mb-3">
            <label class="form-label" for="clave-nueva">Nueva contraseña</label>
            <input type="password" class="form-control" id="clave-nueva" minlength="8" autocomplete="new-password" />
            <div class="form-text">Mínimo 8 caracteres.</div>
          </div>
          <div>
            <label class="form-label" for="clave-confirmar">Confirmar contraseña</label>
            <input type="password" class="form-control" id="clave-confirmar" autocomplete="new-password" />
          </div>
          <div id="clave-error" class="text-danger small mt-2"></div>`,
        footer: `
          <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
          <button class="btn btn-primary" id="clave-guardar">Guardar</button>`,
        onMount: (el, api) => {
          el.querySelector("#clave-guardar").addEventListener("click", async (ev) => {
            const nueva = el.querySelector("#clave-nueva").value;
            const conf = el.querySelector("#clave-confirmar").value;
            const err = el.querySelector("#clave-error");
            const b = ev.currentTarget;
            if (nueva.length < 8) { err.textContent = "La contraseña debe tener al menos 8 caracteres."; return; }
            if (nueva !== conf) { err.textContent = "Las contraseñas no coinciden."; return; }
            UI.botonCargando(b, true, "Guardando…");
            try {
              await Auth.cambiarClave(nueva);
              api.cerrar();
              UI.toast("Contraseña actualizada");
            } catch (error) {
              err.textContent = error.message || "No se pudo actualizar.";
              UI.botonCargando(b, false);
            }
          });
        },
      });
    });

    window.addEventListener("hashchange", () => {
      if (!Auth.sesion) return;
      const ruta = location.hash.replace(/^#\/?/, "") || "dashboard";
      App.navegar(ruta, true);
    });

    const badge = document.getElementById("badge-conexion");
    const pintarConexion = () => {
      const online = navigator.onLine;
      badge.classList.toggle("offline", !online);
      badge.innerHTML = online
        ? '<i class="bi bi-circle-fill"></i> En línea'
        : '<i class="bi bi-circle-fill"></i> Sin conexión';
    };
    window.addEventListener("online", pintarConexion);
    window.addEventListener("offline", pintarConexion);
    pintarConexion();
  }

  async function iniciar() {
    if (!window.supabaseClient) {
      document.getElementById("pantalla-carga").classList.add("d-none");
      document.getElementById("vista-sin-config").classList.remove("d-none");
      return;
    }

    eventosLogin();
    eventosApp();

    window.supabaseClient.auth.onAuthStateChange((evento) => {
      if (evento === "PASSWORD_RECOVERY") {
        document.getElementById("btn-perfil-clave")?.click();
      }
    });

    try {
      const sesion = await Auth.restaurarSesion();
      if (!sesion) return mostrarLogin();
      if (!Auth.perfil) return mostrarLogin("Tu usuario no tiene perfil asignado. Contacta al administrador.");
      await cargarNegocio();
      mostrarApp();
    } catch (error) {
      mostrarLogin(traducirErrorLogin(error));
    }
  }

  document.addEventListener("DOMContentLoaded", iniciar);
  window.App = App;
})();
