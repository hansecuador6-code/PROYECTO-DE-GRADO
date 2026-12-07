// Venta completa desde la interfaz real contra Supabase, con verificación del
// stock y anulación posterior. Sin credenciales en el código: se leen del entorno.
//
// Uso (PowerShell):
//   $env:E2E_EMAIL    = "admin@ejemplo.com"
//   $env:E2E_PASSWORD = "..."
//   node scripts/e2e-venta.mjs
import { chromium } from "playwright";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.log("Sin E2E_EMAIL / E2E_PASSWORD: no se ejecuta la prueba real.");
  process.exit(0);
}

const cfg = readFileSync(join(RAIZ, "js", "config.js"), "utf8");
const URL_SB = cfg.match(/url:\s*"([^"]+)"/)[1];
const KEY = cfg.match(/anonKey:\s*"([^"]+)"/)[1];

async function api(ruta, opciones = {}) {
  const r = await fetch(`${URL_SB}${ruta}`, {
    ...opciones,
    headers: { apikey: KEY, Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json", ...(opciones.headers || {}) },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${ruta} -> HTTP ${r.status}: ${texto.slice(0, 200)}`);
  return texto ? JSON.parse(texto) : null;
}

const sesion = await (await fetch(`${URL_SB}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: KEY, "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
})).json();
if (!sesion.access_token) throw new Error("Login por API falló: " + JSON.stringify(sesion).slice(0, 200));
const TOKEN = sesion.access_token;

const [producto] = await api(`/rest/v1/productos?select=id,codigo,nombre,stock,precio_venta&stock=gt.0&order=nombre&limit=1`);
const stockAntes = Number(producto.stock);
console.log(`Producto: ${producto.nombre} (${producto.codigo}) · stock ${stockAntes}`);

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, locale: "es-EC" });
let numeroVenta = null;

try {
  await pagina.goto(`file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}`, { waitUntil: "domcontentloaded" });
  await pagina.waitForSelector("#form-login", { state: "visible" });
  await pagina.fill("#login-email", EMAIL);
  await pagina.fill("#login-password", PASSWORD);
  await pagina.click("#btn-entrar");
  await pagina.waitForSelector("#vista-app:not(.d-none)", { timeout: 20000 });

  await pagina.goto(`file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}#/ventas`, { waitUntil: "domcontentloaded" });
  await pagina.waitForSelector("#catalogo [data-producto]", { timeout: 20000 });

  // Filtra por código para asegurar que el producto está visible y hace clic.
  await pagina.fill("#buscar-pos", producto.codigo);
  await pagina.waitForTimeout(400);
  await pagina.click(`[data-producto="${producto.id}"]`);
  await pagina.waitForSelector("#btn-cobrar:not([disabled])", { timeout: 10000 });
  const total = (await pagina.textContent("#btn-cobrar")).replace(/\s+/g, " ").trim();
  console.log("Carrito:", total);

  const nombreCliente = `Cliente Prueba ${Date.now().toString().slice(-4)}`;
  await pagina.fill("#v-cliente-nombre", nombreCliente);

  await pagina.click("#btn-cobrar");
  await pagina.waitForSelector(".modal.show [data-ok]", { timeout: 10000 });
  await pagina.click(".modal.show [data-ok]");

  await pagina.waitForSelector("#comprobante", { timeout: 20000 });
  const texto = (await pagina.textContent("#comprobante")).replace(/\s+/g, " ");
  numeroVenta = (texto.match(/\bV-\d{6}\b/) || [])[0] || null;
  console.log("Comprobante generado:", numeroVenta || "(número no detectado)");
  if (!texto.includes(nombreCliente)) throw new Error("El comprobante no muestra el nombre del cliente");

  const [venta] = await api(`/rest/v1/ventas?select=id,numero,total,subtotal,impuesto,estado,cliente_nombre&order=creado_en.desc&limit=1`);
  console.log("Venta en la base:", JSON.stringify(venta));
  if (!venta || Number(venta.total) <= 0) throw new Error("La venta no quedó registrada con total válido");
  if (venta.cliente_nombre !== nombreCliente) throw new Error("El nombre del cliente no se guardó en la venta");
  numeroVenta = venta.numero;

  const [despues] = await api(`/rest/v1/productos?select=stock&id=eq.${producto.id}`);
  const stockDespues = Number(despues.stock);
  console.log(`Stock después de la venta: ${stockDespues}`);
  if (stockDespues !== stockAntes - 1) {
    throw new Error(`El stock no bajó 1: antes ${stockAntes}, después ${stockDespues}`);
  }

  const [detalle] = await api(`/rest/v1/detalle_ventas?select=producto_id,cantidad,precio_unitario,subtotal&venta_id=eq.${venta.id}`);
  console.log("Detalle:", JSON.stringify(detalle));
  if (!detalle || Number(detalle.cantidad) !== 1) throw new Error("El detalle de la venta no es correcto");

  // Anulación: debe devolver el stock y marcar la venta como anulada.
  await api(`/rest/v1/rpc/anular_venta`, {
    method: "POST",
    body: JSON.stringify({ p_venta_id: venta.id, p_motivo: "Prueba automatizada E2E" }),
  });
  const [anulada] = await api(`/rest/v1/ventas?select=estado&id=eq.${venta.id}`);
  const [restaurado] = await api(`/rest/v1/productos?select=stock&id=eq.${producto.id}`);
  console.log("Estado tras anular:", anulada.estado, "· stock:", Number(restaurado.stock));
  if (anulada.estado !== "anulada") throw new Error("La venta no quedó anulada");
  if (Number(restaurado.stock) !== stockAntes) throw new Error("El stock no se restauró al anular");

  await pagina.screenshot({ path: join(RAIZ, "docs", "capturas", "e2e-venta.png") });
  console.log("\nResultado: venta registrada, stock descontado y anulación con reposición, todo correcto.");
} catch (e) {
  console.error("\nFALLA:", e.message);
  await pagina.screenshot({ path: join(RAIZ, "docs", "capturas", "e2e-venta-fallo.png") }).catch(() => {});
  process.exitCode = 1;
} finally {
  await navegador.close();
}
