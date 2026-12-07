/* Usuarios y permisos (solo administrador). */
(function () {
  const UI = window.BE.ui;
  const fmt = window.BE.fmt;
  const { esc, fecha } = fmt;
  const sb = () => window.supabaseClient;

  const S = {
    filas: [], filtro: "", rol: "", pagina: 1, porPagina: 10,
    cont: null, funcionDisponible: null,
  };

  async function cargar() {
    const { data, error } = await sb()
      .from("perfiles")
      .select("id, nombre_completo, email, rol_id, activo, puede_compras, creado_en, roles(nombre)")
      .order("nombre_completo");
    if (error) throw error;
    S.filas = data || [];
  }

  /** Comprueba si la Edge Function de administración está desplegada. */
  async function probarFuncion() {
    if (S.funcionDisponible !== null) return S.funcionDisponible;
    try {
      const { data, error } = await sb().functions.invoke("admin-usuarios", {
        body: { accion: "ping" },
      });
      S.funcionDisponible = !error && data && data.ok === true;
    } catch (_) {
      S.funcionDisponible = false;
    }
    return S.funcionDisponible;
  }

  function esYo(id) {
    return window.BE.Auth.usuario && window.BE.Auth.usuario.id === id;
  }

  function filtradas() {
    const t = S.filtro.toLowerCase();
    return S.filas.filter((p) => {
      if (S.rol === "admin" && p.rol_id !== 1) return false;
      if (S.rol === "encargado" && p.rol_id !== 2) return false;
      if (S.rol === "inactivos" && p.activo) return false;
      return `${p.nombre_completo} ${p.email || ""}`.toLowerCase().includes(t);
    });
  }

  function pintar(cont) {
    const pag = UI.paginar(filtradas(), S.pagina, S.porPagina);
    S.pagina = pag.pagina;
    const admins = S.filas.filter((p) => p.rol_id === 1 && p.activo).length;

    cont.innerHTML = `
      <div class="row g-3 mb-3">
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono"><i class="bi bi-people"></i></div>
            <div><div class="etiqueta">Usuarios</div><div class="valor">${S.filas.length}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono verde"><i class="bi bi-shield-check"></i></div>
            <div><div class="etiqueta">Administradores</div><div class="valor">${admins}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono gris"><i class="bi bi-person-badge"></i></div>
            <div><div class="etiqueta">Encargados</div><div class="valor">${S.filas.length - admins}</div></div>
          </div>
        </div>
        <div class="col-6 col-xl-3">
          <div class="card tarjeta-stat">
            <div class="icono ${S.filas.some((p) => !p.activo) ? "ambar" : "gris"}"><i class="bi bi-person-dash"></i></div>
            <div><div class="etiqueta">Inactivos</div><div class="valor">${S.filas.filter((p) => !p.activo).length}</div></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div class="toolbar flex-grow-1">
            <div class="buscador">
              <i class="bi bi-search"></i>
              <input class="form-control" id="buscar-usuario" placeholder="Buscar por nombre o correo…" />
            </div>
            <select class="form-select" id="filtro-rol" style="max-width:180px">
              <option value="">Todos los roles</option>
              <option value="admin">Administradores</option>
              <option value="encargado">Encargados</option>
              <option value="inactivos">Inactivos</option>
            </select>
          </div>
          <button class="btn btn-primary" id="btn-nuevo-usuario">
            <i class="bi bi-person-plus me-1"></i>Nuevo usuario
          </button>
        </div>
        <div id="tabla-usuarios">
          ${pag.filas.length ? `
            <div class="table-responsive">
              <table class="table tabla-app mb-0">
                <thead><tr>
                  <th>Usuario</th><th>Rol</th><th>Compras</th><th>Estado</th>
                  <th>Creado</th><th class="acciones">Acciones</th>
                </tr></thead>
                <tbody>${pag.filas.map((p) => {
                  const admin = p.rol_id === 1;
                  return `
                    <tr>
                      <td>
                        <div class="celda-principal">
                          <div class="avatar-tabla">${esc(fmt.iniciales(p.nombre_completo || p.email))}</div>
                          <div>
                            <div class="nombre">${esc(p.nombre_completo || "Sin nombre")}
                              ${esYo(p.id) ? '<span class="chip azul ms-1">Tú</span>' : ""}
                            </div>
                            <div class="detalle">${esc(p.email || "")}</div>
                          </div>
                        </div>
                      </td>
                      <td>${admin
                        ? '<span class="chip azul"><i class="bi bi-shield-check"></i> Administrador</span>'
                        : '<span class="chip">Encargado</span>'}</td>
                      <td>${p.puede_compras
                        ? '<span class="chip verde">Habilitado</span>'
                        : '<span class="chip">No</span>'}</td>
                      <td>${UI.chipEstado(p.activo ? "activo" : "inactivo")}</td>
                      <td class="texto-tenue">${fecha(p.creado_en)}</td>
                      <td class="acciones">
                        <button class="btn btn-sm btn-outline-secondary" data-editar="${p.id}" title="Editar permisos">
                          <i class="bi bi-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-outline-secondary" data-clave="${p.id}" title="Restablecer contraseña">
                          <i class="bi bi-key"></i>
                        </button>
                      </td>
                    </tr>`;
                }).join("")}</tbody>
              </table>
            </div>
            ${UI.controlesPaginacion(pag)}`
            : `<div class="card-body">${UI.vacio({
                icono: "bi-people",
                titulo: "Sin usuarios",
                texto: "Crea la primera cuenta de encargado o administrador.",
              })}</div>`}
        </div>
      </div>

      <div class="alert alert-light border small mt-3 d-flex gap-2">
        <i class="bi bi-info-circle text-primary"></i>
        <div>
          Las cuentas se crean con la función segura <code>admin-usuarios</code> (requiere
          <code>service_role</code> en el servidor). Consulta <code>docs/aplicacion-escritorio.md</code>
          si la función no está desplegada.
        </div>
      </div>`;

    cont.querySelectorAll("[data-pagina]").forEach((b) => b.addEventListener("click", () => {
      S.pagina = Number(b.dataset.pagina);
      pintar(cont);
    }));
    cont.querySelectorAll("[data-editar]").forEach((b) => b.addEventListener("click", () => editar(b.dataset.editar)));
    cont.querySelectorAll("[data-clave]").forEach((b) => b.addEventListener("click", () => restablecer(b.dataset.clave)));

    const buscar = cont.querySelector("#buscar-usuario");
    buscar.addEventListener("input", UI.debounce(() => {
      S.filtro = buscar.value; S.pagina = 1; pintar(cont);
    }, 200));
    cont.querySelector("#filtro-rol").addEventListener("change", (e) => {
      S.rol = e.target.value; S.pagina = 1; pintar(cont);
    });
    cont.querySelector("#btn-nuevo-usuario").addEventListener("click", nuevo);
  }

  function editar(id) {
    const p = S.filas.find((x) => x.id === id);
    if (!p) return;
    const yo = esYo(id);
    UI.modal({
      titulo: `Permisos · ${p.nombre_completo || p.email}`,
      contenido: `
        <div class="mb-3">
          <label class="form-label" for="u-nombre">Nombre completo</label>
          <input class="form-control" id="u-nombre" maxlength="120" value="${esc(p.nombre_completo || "")}" />
        </div>
        <div class="mb-3">
          <label class="form-label" for="u-rol">Rol</label>
          <select class="form-select" id="u-rol" ${yo ? "disabled" : ""}>
            <option value="2" ${p.rol_id === 2 ? "selected" : ""}>Encargado del bar</option>
            <option value="1" ${p.rol_id === 1 ? "selected" : ""}>Administrador</option>
          </select>
          ${yo ? '<div class="form-text">No puedes cambiar tu propio rol.</div>' : ""}
        </div>
        <div class="form-check form-switch mb-3">
          <input class="form-check-input" type="checkbox" id="u-compras" ${p.puede_compras ? "checked" : ""} />
          <label class="form-check-label" for="u-compras">Puede registrar compras</label>
        </div>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" id="u-activo" ${p.activo ? "checked" : ""} ${yo ? "disabled" : ""} />
          <label class="form-check-label" for="u-activo">Cuenta activa</label>
          ${yo ? '<div class="form-text">No puedes desactivar tu propia cuenta.</div>' : ""}
        </div>
        <div class="text-danger small mt-2" id="u-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="u-guardar">Guardar cambios</button>`,
      onMount: (el, api) => {
        el.querySelector("#u-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#u-error");
          const rol = Number(el.querySelector("#u-rol").value);
          const activo = el.querySelector("#u-activo").checked;
          if (!yo && p.rol_id === 1 && rol === 2) {
            const quedan = S.filas.filter((x) => x.rol_id === 1 && x.activo && x.id !== id).length;
            if (quedan === 0) {
              return (err.textContent = "Debe existir al menos un administrador activo.");
            }
          }
          if (!yo && p.rol_id === 1 && !activo) {
            const quedan = S.filas.filter((x) => x.rol_id === 1 && x.activo && x.id !== id).length;
            if (quedan === 0) {
              return (err.textContent = "No puedes desactivar al último administrador.");
            }
          }
          const datos = {
            nombre_completo: el.querySelector("#u-nombre").value.trim() || p.email,
            puede_compras: el.querySelector("#u-compras").checked,
          };
          if (!yo) {
            datos.rol_id = rol;
            datos.activo = activo;
          }
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Guardando…");
          try {
            const { error } = await sb().from("perfiles").update(datos).eq("id", id);
            if (error) throw error;
            api.cerrar();
            UI.toast("Permisos actualizados");
            await cargar();
            if (esYo(id)) await window.BE.Auth.refrescarPerfil();
            pintar(S.cont);
          } catch (error) {
            UI.mensajeError(error, "usuarios");
            err.textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function restablecer(id) {
    const p = S.filas.find((x) => x.id === id);
    if (!p) return;
    const ok = await UI.confirmar({
      titulo: "Restablecer contraseña",
      mensaje: `Se enviará un enlace de recuperación a ${p.email}. El usuario deberá definir una contraseña nueva.`,
      textoOk: "Enviar enlace",
    });
    if (!ok) return;

    const disponible = await probarFuncion();
    if (disponible) {
      try {
        const { data, error } = await sb().functions.invoke("admin-usuarios", {
          body: { accion: "enlace", email: p.email },
        });
        if (error) throw error;
        if (data && data.enlace) {
          await copiarEnlace(data.enlace, p.email);
          return;
        }
      } catch (error) {
        console.warn("Edge Function no disponible, se usa el correo de recuperación", error);
      }
    }

    try {
      const { error } = await sb().auth.resetPasswordForEmail(p.email, {
        redirectTo: `${location.origin}${location.pathname}`,
      });
      if (error) throw error;
      UI.toast("Enlace de recuperación enviado", "info", 5000);
    } catch (error) {
      UI.mensajeError(error, "recuperar usuario");
    }
  }

  function copiarEnlace(enlace, email) {
    return new Promise((resolve) => {
      UI.modal({
        titulo: "Enlace generado",
        contenido: `
          <p class="small text-secondary">Comparte este enlace de un solo uso con <strong>${esc(email)}</strong>.
          Caduca en 24 horas.</p>
          <textarea class="form-control mono" rows="3" readonly>${esc(enlace)}</textarea>`,
        footer: `
          <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cerrar</button>
          <button class="btn btn-primary" id="btn-copiar-enlace">Copiar enlace</button>`,
        onMount: (el, api) => {
          el.querySelector("#btn-copiar-enlace").addEventListener("click", async () => {
            try {
              await navigator.clipboard.writeText(enlace);
              UI.toast("Enlace copiado");
            } catch (_) {
              UI.toast("Selecciona y copia el texto manualmente", "warning");
            }
          });
          el.addEventListener("hidden.bs.modal", () => resolve());
        },
      });
    });
  }

  function nuevo() {
    UI.modal({
      titulo: "Nuevo usuario",
      contenido: `
        <div class="row g-3">
          <div class="col-12">
            <label class="form-label" for="nu-nombre">Nombre completo *</label>
            <input class="form-control" id="nu-nombre" maxlength="120" autocomplete="off" />
          </div>
          <div class="col-12">
            <label class="form-label" for="nu-email">Correo electrónico *</label>
            <input type="email" class="form-control" id="nu-email" maxlength="120" autocomplete="off" />
          </div>
          <div class="col-md-6">
            <label class="form-label" for="nu-rol">Rol *</label>
            <select class="form-select" id="nu-rol">
              <option value="2" selected>Encargado del bar</option>
              <option value="1">Administrador</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label" for="nu-clave">Contraseña temporal *</label>
            <input type="password" class="form-control" id="nu-clave" minlength="8" autocomplete="new-password" />
          </div>
          <div class="col-12 form-check form-switch ms-1">
            <input class="form-check-input" type="checkbox" id="nu-compras" />
            <label class="form-check-label" for="nu-compras">Puede registrar compras</label>
          </div>
          <div class="col-12"><div class="text-danger small" id="nu-error"></div></div>
        </div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="nu-guardar">Crear usuario</button>`,
      onMount: (el, api) => {
        el.querySelector("#nu-guardar").addEventListener("click", async (ev) => {
          const err = el.querySelector("#nu-error");
          err.textContent = "";
          const nombre = el.querySelector("#nu-nombre").value.trim();
          const email = el.querySelector("#nu-email").value.trim();
          const clave = el.querySelector("#nu-clave").value;
          if (!nombre) return (err.textContent = "El nombre es obligatorio.");
          if (!email) return (err.textContent = "El correo es obligatorio.");
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return (err.textContent = "El correo no es válido.");
          if (clave.length < 8) return (err.textContent = "La contraseña debe tener al menos 8 caracteres.");

          const boton = ev.currentTarget;
          UI.botonCargando(boton, true, "Creando…");
          try {
            const disponible = await probarFuncion();
            if (!disponible) {
              throw new Error(
                "La función admin-usuarios no está desplegada. Revisa docs/aplicacion-escritorio.md."
              );
            }
            const { data, error } = await sb().functions.invoke("admin-usuarios", {
              body: {
                accion: "crear",
                nombre_completo: nombre,
                email,
                password: clave,
                rol_id: Number(el.querySelector("#nu-rol").value),
                puede_compras: el.querySelector("#nu-compras").checked,
              },
            });
            if (error) throw error;
            if (!data || data.ok !== true) throw new Error((data && data.error) || "No se pudo crear el usuario");
            api.cerrar();
            UI.toast("Usuario creado correctamente");
            await cargar();
            pintar(S.cont);
          } catch (error) {
            err.textContent = error.message || "No se pudo crear el usuario.";
          } finally {
            UI.botonCargando(boton, false);
          }
        });
      },
    });
  }

  window.Pages = window.Pages || {};
  window.Pages.usuarios = {
    titulo: "Usuarios",
    async render(cont) {
      S.cont = cont;
      await cargar();
      S.pagina = 1;
      pintar(cont);
    },
  };
})();
