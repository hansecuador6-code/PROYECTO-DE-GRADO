// Prueba de humo contra el Supabase REAL y, opcionalmente, contra el sitio
// publicado en GitHub Pages. No contiene credenciales: se leen del entorno.
//
// Uso (PowerShell):
//   $env:E2E_EMAIL    = "admin@ejemplo.com"
//   $env:E2E_PASSWORD = "..."
//   $env:E2E_BASE_URL = "https://hansecuador6-code.github.io/PROYECTO-DE-GRADO/"  # opcional
//   node scripts/e2e-live.mjs
//
// Sin E2E_EMAIL/E2E_PASSWORD el script se detiene sin probar nada (código 0).
import { chromium } from "playwright";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const BASE = process.env.E2E_BASE_URL || "";

if (!EMAIL || !PASSWORD) {
  console.log("Sin E2E_EMAIL / E2E_PASSWORD: no se ejecuta la prueba real.");
  process.exit(0);
}

const pasos = [];
function ok(nombre, extra = "") {
  pasos.push(nombre);
  console.log(`OK   · ${nombre}${extra ? ` — ${extra}` : ""}`);
}
function fallo(nombre, error) {
  console.error(`FALLA · ${nombre}: ${error.message}`);
  process.exitCode = 1;
}

const navegador = await chromium.launch();
const contexto = await navegador.newContext({
  viewport: { width: 1440, height: 900 },
  locale: "es-EC",
  timezoneId: "America/Guayaquil",
});
const pagina = await contexto.newPage();
const erroresConsola = [];
pagina.on("console", (m) => {
  if (m.type() === "error") erroresConsola.push(m.text());
});
pagina.on("pageerror", (e) => erroresConsola.push(String(e)));

try {
  const url = BASE || `file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}`;
  const respuesta = await pagina.goto(url, { waitUntil: "domcontentloaded" });
  if (BASE && respuesta && !respuesta.ok()) {
    throw new Error(`HTTP ${respuesta.status()} al abrir ${url}`);
  }
  await pagina.waitForSelector("#form-login", { state: "visible", timeout: 20000 });
  ok("Login visible", url.startsWith("http") ? url : "archivo local");

  await pagina.fill("#login-email", EMAIL);
  await pagina.fill("#login-password", PASSWORD);
  await pagina.click("#btn-entrar");

  await pagina.waitForSelector("#vista-app:not(.d-none)", { timeout: 20000 });
  ok("Sesión iniciada");

  await pagina.waitForFunction(
    () => document.getElementById("nombre-user")?.textContent?.trim().length > 1,
    { timeout: 15000 }
  );
  const usuario = (await pagina.textContent("#nombre-user")).trim();
  const rol = (await pagina.textContent("#rol-user")).trim();
  ok("Perfil cargado", `${usuario} (${rol})`);

  await pagina.waitForSelector("#contenido .card, #contenido canvas, #contenido table", { timeout: 20000 });
  ok("Dashboard con contenido");

  const menu = await pagina.$$eval("#sidebar-nav a", (as) => as.map((a) => a.textContent.trim()));
  ok("Menú según rol", `${menu.length} entradas: ${menu.join(", ")}`);

  const esAdmin = /administrador/i.test(rol);
  if (esAdmin && menu.length !== 15) {
    throw new Error(`Se esperaban 15 entradas de administrador y hay ${menu.length}`);
  }
  if (!esAdmin) {
    const prohibidas = menu.filter((m) => /gastos|usuarios|auditor[ií]a|configuraci[oó]n/i.test(m));
    if (prohibidas.length) {
      throw new Error(`El encargado ve entradas restringidas: ${prohibidas.join(", ")}`);
    }
    ok("Sin entradas restringidas para encargado");
  }

  // Navegación a productos y lectura real de datos
  await pagina.goto(`${url.split("#")[0]}#/productos`, { waitUntil: "domcontentloaded" });
  await pagina.waitForSelector("#contenido table tbody tr, #contenido .card", { timeout: 20000 });
  await pagina.waitForTimeout(1500);
  const filas = await pagina.$$eval("#contenido table tbody tr", (trs) => trs.length).catch(() => 0);
  ok("Página de productos", `${filas} fila(s)`);

  // Comprobar que la sesión persiste tras recargar
  await pagina.reload({ waitUntil: "domcontentloaded" });
  await pagina.waitForSelector("#vista-app:not(.d-none)", { timeout: 20000 });
  ok("Sesión persiste al recargar");

  const erroresReales = erroresConsola.filter(
    (e) => !/favicon|net::ERR_INTERNET_DISCONNECTED|Failed to load resource: the server responded with a status of 40[01]/i.test(e)
  );
  if (erroresReales.length) {
    console.log("Avisos de consola:", erroresReales.slice(0, 5).join(" | "));
  }

  await pagina.screenshot({ path: join(RAIZ, "docs", "capturas", "e2e-live-dashboard.png"), fullPage: false });
  ok("Captura guardada", "docs/capturas/e2e-live-dashboard.png");
} catch (e) {
  fallo("flujo completo", e);
  await pagina.screenshot({ path: join(RAIZ, "docs", "capturas", "e2e-live-fallo.png") }).catch(() => {});
} finally {
  await navegador.close();
}

console.log(`\n${pasos.length} comprobación(es) correcta(s).`);
