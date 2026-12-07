/* Caja: apertura, movimientos y cierre. */
(function () {
  const UI = window.BE.ui;
  const { esc, money, num, fechaHora, fecha } = window.BE.fmt;
  const sb = () => window.supabaseClient;
  const S = { caja: null, movimientos: [], historial: [], cont: null };

  async function cargar() {
    const uid = window.BE.Auth.usuario.id;
    const { data: cajas, error } = await sb()
      .from("caja")
      .select("*")
      .eq("usuario_id", uid)
      .eq("estado", "abierta")
      .order("abierta_en", { ascending: false })
      .limit(1);
    if (error) throw error;
    S.caja = cajas && cajas.length ? cajas[0] : null;

    if (S.caja) {
      const { data: movs, error: e2 } = await sb()
        .from("movimientos_caja")
        .select("id, tipo, monto, descripcion, creado_en")
        .eq("caja_id", S.caja.id)
        .order("creado_en", { ascending: false });
      if (e2) throw e2;
      S.movimientos = movs || [];
    } else {
      S.movimientos = [];
    }

    const { data: hist, error: e3 } = await sb()
      .from("v_caja_resumen")
      .select("*")
      .order("abierta_en", { ascending: false })
      .limit(30);
    if (e3) throw e3;
    S.historial = hist || [];
  }

  function totales() {
    if (!S.caja) return { ingresos: 0, egresos: 0, ventas: 0, gastos: 0, esperado: 0 };
    let ingresos = 0, egresos = 0, ventas = 0, gastos = 0;
    S.movimientos.forEach((m) => {
      if (m.tipo === "ingreso") ingresos += Number(m.monto);
      if (m.tipo === "egreso") egresos += Number(m.monto);
      if (m.tipo === "venta") ventas += Number(m.monto);
      if (m.tipo === "gasto") gastos += Number(m.monto);
    });
    return {
      ingresos, egresos, ventas, gastos,
      esperado: Number(S.caja.monto_inicial) + ingresos + ventas - egresos - gastos,
    };
  }

  function pintar(cont) {
    const t = totales();
    const abierta = !!S.caja;

    cont.innerHTML = `
      <div class="row g-3 mb-3">
        ${abierta ? `
          <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
            <div class="icono"><i class="bi bi-safe"></i></div>
            <div><div class="etiqueta">Monto inicial</div><div class="valor">${money(S.caja.monto_inicial)}</div><div class="nota">${fechaHora(S.caja.abierta_en)}</div></div>
          </div></div>
          <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
            <div class="icono verde"><i class="bi bi-cart-check"></i></div>
            <div><div class="etiqueta">Ventas en efectivo</div><div class="valor">${money(t.ventas)}</div></div>
          </div></div>
          <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
            <div class="icono ambar"><i class="bi bi-arrow-left-right"></i></div>
            <div><div class="etiqueta">Ingresos / egresos</div><div class="valor">${money(t.ingresos)} / ${money(t.egresos + t.gastos)}</div></div>
          </div></div>
          <div class="col-6 col-xl-3"><div class="card tarjeta-stat">
            <div class="icono verde"><i class="bi bi-cash-coin"></i></div>
            <div><div class="etiqueta">Saldo esperado</div><div class="valor">${money(t.esperado)}</div><div class="nota">Inicial + ingresos − egresos</div></div>
          </div></div>` : `
          <div class="col-12"><div class="card"><div class="card-body d-flex flex-wrap align-items-center gap-3">
            <div class="icono" style="width:48px;height:48px;border-radius:12px;display:grid;place-items:center;background:#FBEFD6;color:#9A5F12;font-size:1.4rem">
              <i class="bi bi-safe"></i>
            </div>
            <div>
              <h2 class="h5 mb-1">No tienes una caja abierta</h2>
              <p class="text-secondary small mb-0">Ábrela con el monto inicial para controlar el efectivo del turno.</p>
            </div>
            <button class="btn btn-primary ms-auto" id="btn-abrir-caja"><i class="bi bi-unlock me-1"></i>Abrir caja</button>
          </div></div></div>`}
      </div>

      ${abierta ? `
        <div class="card mb-3">
          <div class="card-header">
            <h2>Movimientos de la caja abierta</h2>
            <div class="ms-auto d-flex gap-2">
              <button class="btn btn-sm btn-outline-secondary" id="btn-ingreso"><i class="bi bi-plus-lg me-1"></i>Ingreso</button>
              <button class="btn btn-sm btn-outline-secondary" id="btn-egreso"><i class="bi bi-dash-lg me-1"></i>Egreso</button>
              <button class="btn btn-sm btn-primary" id="btn-cerrar-caja"><i class="bi bi-lock me-1"></i>Cerrar caja</button>
            </div>
          </div>
          ${S.movimientos.length ? `
            <div class="table-responsive"><table class="table tabla-app mb-0">
              <thead><tr><th>Tipo</th><th>Descripción</th><th>Fecha</th><th class="num">Monto</th></tr></thead>
              <tbody>${S.movimientos.map((m) => `
                <tr>
                  <td>${etiquetaTipo(m.tipo)}</td>
                  <td class="texto-tenue">${esc(m.descripcion || "—")}</td>
                  <td class="texto-tenue">${fechaHora(m.creado_en)}</td>
                  <td class="num ${["egreso","gasto"].includes(m.tipo) ? "text-danger" : "text-success"}">
                    ${["egreso","gasto"].includes(m.tipo) ? "−" : "+"}${money(m.monto)}
                  </td>
                </tr>`).join("")}</tbody>
            </table></div>` : `<div class="card-body">${UI.vacio({ icono: "bi-arrow-left-right", titulo: "Sin movimientos", texto: "Las ventas en efectivo se registran automáticamente." })}</div>`}
        </div>` : ""}

      <div class="card">
        <div class="card-header"><h2>Historial de cajas</h2></div>
        ${S.historial.length ? `
          <div class="table-responsive"><table class="table tabla-app mb-0">
            <thead><tr><th>Turno</th><th>Usuario</th><th>Apertura</th><th>Cierre</th><th class="num">Inicial</th><th class="num">Esperado</th><th class="num">Contado</th><th class="num">Diferencia</th><th>Estado</th></tr></thead>
            <tbody>${S.historial.map((c) => `
              <tr>
                <td class="mono">${esc(c.id.slice(0, 8))}</td>
                <td>${esc(c.usuario || "—")}</td>
                <td class="texto-tenue">${fechaHora(c.abierta_en)}</td>
                <td class="texto-tenue">${c.cerrada_en ? fechaHora(c.cerrada_en) : "—"}</td>
                <td class="num">${money(c.monto_inicial)}</td>
                <td class="num">${c.saldo_esperado == null ? "—" : money(c.saldo_esperado)}</td>
                <td class="num">${c.monto_contado == null ? "—" : money(c.monto_contado)}</td>
                <td class="num">${c.diferencia == null ? "—" : `<span class="chip ${Number(c.diferencia) === 0 ? "verde" : Number(c.diferencia) > 0 ? "azul" : "rojo"}">${money(c.diferencia)}</span>`}</td>
                <td>${UI.chipEstado(c.estado)}</td>
              </tr>`).join("")}</tbody>
          </table></div>` : `<div class="card-body">${UI.vacio({ icono: "bi-safe", titulo: "Sin cajas registradas", texto: "El historial aparecerá al abrir y cerrar cajas." })}</div>`}
      </div>`;

    if (!abierta) {
      const btn = cont.querySelector("#btn-abrir-caja");
      if (btn) btn.addEventListener("click", () => abrir());
    } else {
      cont.querySelector("#btn-ingreso").addEventListener("click", () => movimiento("ingreso"));
      cont.querySelector("#btn-egreso").addEventListener("click", () => movimiento("egreso"));
      cont.querySelector("#btn-cerrar-caja").addEventListener("click", () => cerrar());
    }
  }

  function etiquetaTipo(tipo) {
    const mapa = {
      apertura: '<span class="chip azul">Apertura</span>',
      ingreso: '<span class="chip verde">Ingreso</span>',
      egreso: '<span class="chip rojo">Egreso</span>',
      venta: '<span class="chip verde">Venta</span>',
      gasto: '<span class="chip ambar">Gasto</span>',
      cierre: '<span class="chip">Cierre</span>',
      devolucion: '<span class="chip ambar">Devolución</span>',
    };
    return mapa[tipo] || `<span class="chip">${esc(tipo)}</span>`;
  }

  function abrir() {
    UI.modal({
      titulo: "Apertura de caja",
      contenido: `
        <div class="mb-3">
          <label class="form-label" for="ca-monto">Monto inicial en efectivo *</label>
          <div class="input-group"><span class="input-group-text">$</span>
            <input type="number" class="form-control" id="ca-monto" min="0" step="0.01" value="0.00" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label" for="ca-obs">Observación</label>
          <input class="form-control" id="ca-obs" maxlength="200" placeholder="Opcional" />
        </div>
        <div class="text-danger small" id="ca-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="ca-guardar">Abrir caja</button>`,
      onMount: (el, api) => {
        el.querySelector("#ca-guardar").addEventListener("click", async (ev) => {
          const monto = Number(el.querySelector("#ca-monto").value);
          if (!(monto >= 0)) return (el.querySelector("#ca-error").textContent = "Monto inválido.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Abriendo…");
          try {
            const { error } = await sb().rpc("abrir_caja", {
              p_monto_inicial: monto,
              p_observacion: el.querySelector("#ca-obs").value.trim() || null,
            });
            if (error) throw error;
            api.cerrar();
            UI.toast("Caja abierta");
            await recargar();
          } catch (error) {
            UI.mensajeError(error, "abrir caja");
            el.querySelector("#ca-error").textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  function movimiento(tipo) {
    UI.modal({
      titulo: tipo === "ingreso" ? "Registrar ingreso" : "Registrar egreso",
      contenido: `
        <div class="mb-3">
          <label class="form-label" for="cm-monto">Monto *</label>
          <div class="input-group"><span class="input-group-text">$</span>
            <input type="number" class="form-control" id="cm-monto" min="0.01" step="0.01" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label" for="cm-desc">Descripción *</label>
          <input class="form-control" id="cm-desc" maxlength="150" placeholder="${tipo === "ingreso" ? "Ej. cambio de denominación, aporte" : "Ej. retiro para compras, pago de servicio"}" />
        </div>
        <div class="text-danger small" id="cm-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn ${tipo === "ingreso" ? "btn-primary" : "btn-danger"}" id="cm-guardar">Registrar</button>`,
      onMount: (el, api) => {
        el.querySelector("#cm-guardar").addEventListener("click", async (ev) => {
          const monto = Number(el.querySelector("#cm-monto").value);
          const desc = el.querySelector("#cm-desc").value.trim();
          if (!(monto > 0)) return (el.querySelector("#cm-error").textContent = "Monto inválido.");
          if (!desc) return (el.querySelector("#cm-error").textContent = "La descripción es obligatoria.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Registrando…");
          try {
            const { error } = await sb().rpc("registrar_movimiento_caja", {
              p_caja_id: S.caja.id, p_tipo: tipo, p_monto: monto, p_descripcion: desc,
            });
            if (error) throw error;
            api.cerrar();
            UI.toast(tipo === "ingreso" ? "Ingreso registrado" : "Egreso registrado");
            await recargar();
          } catch (error) {
            UI.mensajeError(error, "movimiento caja");
            el.querySelector("#cm-error").textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  function cerrar() {
    const t = totales();
    UI.modal({
      titulo: "Cierre de caja",
      contenido: `
        <div class="alert alert-light border">
          <div class="resumen-linea"><span>Monto inicial</span><span>${money(S.caja.monto_inicial)}</span></div>
          <div class="resumen-linea"><span>Ventas en efectivo</span><span>${money(t.ventas)}</span></div>
          <div class="resumen-linea"><span>Ingresos</span><span>${money(t.ingresos)}</span></div>
          <div class="resumen-linea"><span>Egresos y gastos</span><span>−${money(t.egresos + t.gastos)}</span></div>
          <div class="resumen-linea total"><span>Saldo esperado</span><span>${money(t.esperado)}</span></div>
        </div>
        <div class="mb-3">
          <label class="form-label" for="cc-contado">Efectivo contado *</label>
          <div class="input-group"><span class="input-group-text">$</span>
            <input type="number" class="form-control" id="cc-contado" min="0" step="0.01" value="${t.esperado.toFixed(2)}" />
          </div>
        </div>
        <div class="mb-2">
          <label class="form-label" for="cc-obs">Observación</label>
          <input class="form-control" id="cc-obs" maxlength="200" placeholder="Opcional" />
        </div>
        <div class="text-danger small" id="cc-error"></div>`,
      footer: `
        <button class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancelar</button>
        <button class="btn btn-primary" id="cc-guardar">Cerrar caja</button>`,
      onMount: (el, api) => {
        el.querySelector("#cc-guardar").addEventListener("click", async (ev) => {
          const contado = Number(el.querySelector("#cc-contado").value);
          if (!(contado >= 0)) return (el.querySelector("#cc-error").textContent = "Monto inválido.");
          const btn = ev.currentTarget;
          UI.botonCargando(btn, true, "Cerrando…");
          try {
            const { data, error } = await sb().rpc("cerrar_caja", {
              p_caja_id: S.caja.id,
              p_monto_contado: contado,
              p_observacion: el.querySelector("#cc-obs").value.trim() || null,
            });
            if (error) throw error;
            api.cerrar();
            const dif = Number(data.diferencia);
            UI.toast(
              dif === 0 ? "Caja cerrada sin diferencias" : `Caja cerrada con diferencia de ${money(dif)}`,
              dif === 0 ? "success" : "warning", 6000
            );
            await recargar();
          } catch (error) {
            UI.mensajeError(error, "cerrar caja");
            el.querySelector("#cc-error").textContent = error.message || "";
            UI.botonCargando(btn, false);
          }
        });
      },
    });
  }

  async function recargar() {
    await cargar();
    pintar(S.cont);
  }

  window.Pages = window.Pages || {};
  window.Pages.caja = {
    titulo: "Caja",
    async render(cont) {
      S.cont = cont;
      await cargar();
      pintar(cont);
    },
  };
})();
