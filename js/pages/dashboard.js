/* Dashboard operativo y administrativo. */
(function () {
  const UI = window.BE.ui;
  const { money, num, fecha, esc } = window.BE.fmt;
  let graficoLinea = null;
  let graficoTop = null;

  async function resumen() {
    const { data, error } = await window.supabaseClient.rpc("resumen_dashboard");
    if (error) throw error;
    return data || {};
  }

  function tarjeta({ icono, color, etiqueta, valor, nota }) {
    return `
      <div class="col-6 col-xl-3">
        <div class="card tarjeta-stat">
          <div class="icono ${color}"><i class="bi ${icono}"></i></div>
          <div class="min-w-0">
            <div class="etiqueta">${esc(etiqueta)}</div>
            <div class="valor">${valor}</div>
            ${nota ? `<div class="nota">${esc(nota)}</div>` : ""}
          </div>
        </div>
      </div>`;
  }

  function render(cont, r) {
    const top = r.top_productos || [];
    const bajo = r.productos_bajo || [];
    const ultimas = r.ultimas_ventas || [];

    cont.innerHTML = `
      ${r.caja_abierta ? `
        <div class="alert d-flex align-items-center gap-2 border-0 shadow-sm mb-3" style="background:#EFF6FF;color:#1E40AF">
          <i class="bi bi-cash-stack fs-5"></i>
          <div class="small"><strong>Caja abierta.</strong> Recuerda registrar los movimientos y cerrarla al final del turno.</div>
          <a class="btn btn-sm btn-primary ms-auto" href="#/caja">Ir a caja</a>
        </div>` : `
        <div class="alert d-flex align-items-center gap-2 border-0 shadow-sm mb-3" style="background:#FFFBEB;color:#92400E">
          <i class="bi bi-exclamation-triangle fs-5"></i>
          <div class="small"><strong>No tienes caja abierta.</strong> Ábrela antes de registrar ventas para que se contabilicen.</div>
          <a class="btn btn-sm btn-outline-primary ms-auto" href="#/caja">Abrir caja</a>
        </div>`}

      <div class="row g-3 mb-1">
        ${tarjeta({ icono: "bi-graph-up-arrow", color: "verde", etiqueta: "Ventas de hoy", valor: money(r.ventas_hoy), nota: `${num(r.cantidad_ventas_hoy)} venta(s)` })}
        ${tarjeta({ icono: "bi-calendar3", color: "", etiqueta: "Ventas del mes", valor: money(r.ventas_mes), nota: `${num(r.cantidad_ventas_mes)} venta(s)` })}
        ${tarjeta({ icono: "bi-wallet2", color: "ambar", etiqueta: "Utilidad estimada (mes)", valor: money(r.utilidad_mes), nota: `Gastos: ${money(r.gastos_mes)}` })}
        ${tarjeta({ icono: "bi-box-seam", color: "gris", etiqueta: "Productos activos", valor: num(r.productos_total), nota: `Compras del mes: ${money(r.compras_mes)}` })}
      </div>

      <div class="row g-3 mt-1">
        <div class="col-12 col-xl-8">
          <div class="card h-100">
            <div class="card-header">
              <h2>Ventas de los últimos 14 días</h2>
              <span class="chip azul ms-auto">${money(r.ventas_mes)} este mes</span>
            </div>
            <div class="card-body">
              <div class="grafico-wrap"><canvas id="grafico-ventas" aria-label="Gráfico de ventas por día" role="img"></canvas></div>
            </div>
          </div>
        </div>
        <div class="col-12 col-xl-4">
          <div class="card h-100">
            <div class="card-header"><h2>Más vendidos del mes</h2></div>
            <div class="card-body">
              ${top.length
                ? `<div class="grafico-wrap"><canvas id="grafico-top" aria-label="Productos más vendidos" role="img"></canvas></div>`
                : UI.vacio({ icono: "bi-pie-chart", titulo: "Aún no hay ventas", texto: "Cuando registres ventas verás aquí los productos más vendidos." })}
            </div>
          </div>
        </div>
      </div>

      <div class="row g-3 mt-1">
        <div class="col-12 col-xl-6">
          <div class="card h-100">
            <div class="card-header">
              <h2>Stock bajo</h2>
              <a href="#/inventario" class="btn btn-sm btn-outline-primary ms-auto">Ver inventario</a>
            </div>
            ${bajo.length ? `
              <div class="table-responsive">
                <table class="table tabla-app mb-0">
                  <thead><tr><th>Producto</th><th class="num">Stock</th><th class="num">Mínimo</th></tr></thead>
                  <tbody>
                    ${bajo.map((p) => `
                      <tr>
                        <td><strong>${esc(p.nombre)}</strong></td>
                        <td class="num"><span class="chip ${Number(p.stock) <= 0 ? "rojo" : "ambar"}">${num(p.stock)}</span></td>
                        <td class="num texto-tenue">${num(p.stock_minimo)}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>` : `<div class="card-body">${UI.vacio({ icono: "bi-check2-circle", titulo: "Todo el stock está en orden", texto: "Ningún producto está por debajo de su mínimo." })}</div>`}
          </div>
        </div>
        <div class="col-12 col-xl-6">
          <div class="card h-100">
            <div class="card-header">
              <h2>Últimas transacciones</h2>
              <a href="#/ventas" class="btn btn-sm btn-outline-primary ms-auto">Ver ventas</a>
            </div>
            ${ultimas.length ? `
              <div class="table-responsive">
                <table class="table tabla-app mb-0">
                  <thead><tr><th>Comprobante</th><th>Fecha</th><th class="num">Total</th><th>Estado</th></tr></thead>
                  <tbody>
                    ${ultimas.map((v) => `
                      <tr>
                        <td class="mono">${esc(v.numero)}</td>
                        <td class="texto-tenue">${fecha(v.fecha)}</td>
                        <td class="num">${money(v.total)}</td>
                        <td>${UI.chipEstado(v.estado)}</td>
                      </tr>`).join("")}
                  </tbody>
                </table>
              </div>` : `<div class="card-body">${UI.vacio({ icono: "bi-receipt", titulo: "Sin ventas registradas", texto: "Las ventas del día aparecerán aquí." })}</div>`}
          </div>
        </div>
      </div>`;

    pintarGraficos(r);
  }

  function pintarGraficos(r) {
    if (typeof Chart === "undefined") return;

    destrozar();

    const serie = (r.ventas_por_dia || []).map((d) => ({ dia: d.dia, total: Number(d.total) }));
    const lienzo = document.getElementById("grafico-ventas");
    if (lienzo) {
      graficoLinea = new Chart(lienzo, {
        type: "line",
        data: {
          labels: serie.map((d) => {
            const [a, m, dd] = String(d.dia).split("-");
            return `${dd}/${m}`;
          }),
          datasets: [{
            label: "Ventas",
            data: serie.map((d) => d.total),
            borderColor: "#2563EB",
            backgroundColor: "rgba(37, 99, 235, .10)",
            fill: true,
            tension: .35,
            borderWidth: 2,
            pointRadius: 2.5,
            pointBackgroundColor: "#2563EB",
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: (c) => ` ${money(c.parsed.y)}` },
            },
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { callback: (v) => `$${v}` },
              grid: { color: "#F1F2F4" },
              border: { display: false },
            },
            x: { grid: { display: false }, border: { display: false } },
          },
        },
      });
    }

    const top = r.top_productos || [];
    const lienzoTop = document.getElementById("grafico-top");
    if (lienzoTop && top.length) {
      graficoTop = new Chart(lienzoTop, {
        type: "doughnut",
        data: {
          labels: top.map((t) => t.nombre),
          datasets: [{
            data: top.map((t) => Number(t.cantidad)),
            backgroundColor: ["#2563EB", "#16A34A", "#16324F", "#60A5FA", "#34D399"],
            borderWidth: 0,
            hoverOffset: 4,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "62%",
          plugins: {
            legend: { position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } },
          },
        },
      });
    }
  }

  function destrozar() {
    if (graficoLinea) { graficoLinea.destroy(); graficoLinea = null; }
    if (graficoTop) { graficoTop.destroy(); graficoTop = null; }
  }

  window.Pages = window.Pages || {};
  window.Pages.dashboard = {
    titulo: "Dashboard",
    async render(cont) {
      let r;
      try {
        r = await resumen();
      } catch (error) {
        cont.innerHTML = `<div class="card"><div class="card-body">${UI.vacio({
          icono: "bi-database-x",
          titulo: "La base de datos aún no está configurada",
          texto: "Ejecuta supabase/aplicar-todo.sql en el SQL Editor de Supabase y recarga. Detalle: " + (error.message || ""),
        })}</div></div>`;
        return;
      }
      render(cont, r);
    },
    destruir() {
      destrozar();
    },
  };
})();
