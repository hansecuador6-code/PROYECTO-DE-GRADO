// Captura las pantallas principales con el diseño actual, en escritorio y celular.
// Usa un usuario real de Supabase (variables de entorno, nunca en el repositorio).
// Uso (PowerShell):
//   $env:E2E_EMAIL = "admin@ejemplo.com"; $env:E2E_PASSWORD = "..."
//   node scripts/capturas-rediseno.mjs
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SALIDA = join(RAIZ, "docs", "capturas", process.env.CAPTURAS_CARPETA || "rediseno");
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
if (!EMAIL || !PASSWORD) {
  console.error("Define E2E_EMAIL y E2E_PASSWORD.");
  process.exit(1);
}
mkdirSync(SALIDA, { recursive: true });

const indice = `file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}`;
const ESCRITORIO = { width: 1440, height: 900 };
const MOVIL = { width: 390, height: 844 };
const RUTAS = process.env.CAPTURAS_RUTAS
  ? process.env.CAPTURAS_RUTAS.split(",")
  : ["dashboard", "ventas", "productos", "inventario", "caja", "reportes", "usuarios", "configuracion"];

const navegador = await chromium.launch();
const errores = [];

async function nuevaPagina(vista) {
  const pagina = await navegador.newPage({ viewport: vista, locale: "es-EC", deviceScaleFactor: 1 });
  pagina.on("pageerror", (e) => errores.push(e.message));
  pagina.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
  return pagina;
}

try {
  const login = await nuevaPagina(ESCRITORIO);
  await login.goto(indice, { waitUntil: "domcontentloaded" });
  await login.waitForSelector("#vista-login:not(.d-none)", { timeout: 20000 });
  await login.waitForTimeout(400);
  await login.screenshot({ path: join(SALIDA, "login-escritorio.png") });
  await login.close();

  const movil = await nuevaPagina(MOVIL);
  await movil.goto(indice, { waitUntil: "domcontentloaded" });
  await movil.waitForSelector("#vista-login:not(.d-none)", { timeout: 20000 });
  await movil.waitForTimeout(400);
  await movil.screenshot({ path: join(SALIDA, "login-movil.png") });
  await movil.close();

  for (const vista of [ESCRITORIO, MOVIL]) {
    const nombre = vista === ESCRITORIO ? "escritorio" : "movil";
    const pagina = await nuevaPagina(vista);
    await pagina.goto(indice, { waitUntil: "domcontentloaded" });
    await pagina.waitForSelector("#btn-entrar", { timeout: 20000 });
    await pagina.fill("#login-email", EMAIL);
    await pagina.fill("#login-password", PASSWORD);
    await pagina.click("#btn-entrar");
    await pagina.waitForSelector("#vista-app:not(.d-none)", { timeout: 25000 });

    if (vista === ESCRITORIO) {
      await pagina.goto(`${indice}#/dashboard`, { waitUntil: "domcontentloaded" });
      await pagina.waitForSelector("#btn-identidad", { state: "attached", timeout: 20000 });
      await pagina.click("[aria-label='Menú de usuario']");
      await pagina.click("#btn-identidad");
      await pagina.waitForSelector(".modal.show .cultura-grid img", { timeout: 10000 });
      await pagina.waitForTimeout(700);
      await pagina.screenshot({ path: join(SALIDA, "identidad-escritorio.png") });
      console.log("OK · ventana identidad (escritorio)");
      await pagina.keyboard.press("Escape");
      await pagina.waitForTimeout(400);
    }

    for (const ruta of RUTAS) {
      await pagina.goto(`${indice}#/${ruta}`, { waitUntil: "domcontentloaded" });
      await pagina.waitForFunction(() => !document.querySelector("#contenido .spinner-border"), null, { timeout: 25000 }).catch(() => {});
      await pagina.waitForTimeout(900);
      await pagina.screenshot({ path: join(SALIDA, `${ruta}-${nombre}.png`), fullPage: false });
      console.log(`OK · ${ruta} (${nombre})`);
    }
    await pagina.close();
  }
} finally {
  await navegador.close();
}

const unicos = [...new Set(errores)];
console.log(unicos.length ? `Errores en consola/página: ${unicos.length}` : "Sin errores de página ni de consola.");
if (unicos.length) console.log(unicos.slice(0, 8).join("\n"));
