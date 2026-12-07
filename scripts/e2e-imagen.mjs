// Prueba real de imagen de producto: sube una foto desde la interfaz, verifica
// la URL en Supabase y la quita. No cambia precios ni stock.
// Uso (PowerShell):
//   $env:E2E_EMAIL = "admin@ejemplo.com"; $env:E2E_PASSWORD = "..."
//   npm run e2e:imagen
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error("Define E2E_EMAIL y E2E_PASSWORD (usuario administrador).");
  process.exit(1);
}

const cfg = readFileSync(join(RAIZ, "js", "config.js"), "utf8");
const URL_SB = cfg.match(/url:\s*"([^"]+)"/)[1];
const KEY = cfg.match(/anonKey:\s*"([^"]+)"/)[1];

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64"
);

let fallos = 0;
const ok = (msg) => console.log(`OK   · ${msg}`);
const falla = (msg) => { fallos++; console.log(`FALLA · ${msg}`); };

async function api(ruta, token, opciones = {}) {
  const r = await fetch(`${URL_SB}${ruta}`, {
    ...opciones,
    headers: { apikey: KEY, Authorization: `Bearer ${token || KEY}`, "Content-Type": "application/json", ...(opciones.headers || {}) },
  });
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}

const sesion = await (await fetch(`${URL_SB}/auth/v1/token?grant_type=password`, {
  method: "POST",
  headers: { apikey: KEY, "Content-Type": "application/json" },
  body: JSON.stringify({ email: EMAIL, password: PASSWORD }),
})).json();
if (!sesion.access_token) {
  console.error("No se pudo iniciar sesión con las credenciales dadas.");
  process.exit(1);
}
const TOKEN = sesion.access_token;

const [producto] = await api(`/rest/v1/productos?select=id,nombre,imagen_url&order=nombre&limit=1`, TOKEN);
const imagenInicial = producto.imagen_url;

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 900 }, locale: "es-EC" });
const errores = [];
pagina.on("pageerror", (e) => errores.push(e.message));

try {
  await pagina.goto(`file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}`, { waitUntil: "domcontentloaded" });
  await pagina.waitForSelector("#btn-entrar", { timeout: 20000 });
  await pagina.fill("#login-email", EMAIL);
  await pagina.fill("#login-password", PASSWORD);
  await pagina.click("#btn-entrar");
  await pagina.waitForSelector("#vista-app:not(.d-none)", { timeout: 20000 });
  ok("Sesión de administrador iniciada");

  await pagina.goto(`file:///${join(RAIZ, "index.html").replace(/\\/g, "/")}#/productos`, { waitUntil: "domcontentloaded" });
  await pagina.waitForSelector(`[data-editar="${producto.id}"]`, { timeout: 20000 });

  await pagina.click(`[data-editar="${producto.id}"]`);
  await pagina.waitForSelector(".modal.show #p-imagen", { timeout: 10000 });
  await pagina.waitForTimeout(600);
  await pagina.setInputFiles(".modal.show #p-imagen", { name: "prueba.png", mimeType: "image/png", buffer: PNG });
  await pagina.waitForSelector(".modal.show #p-imagen-preview img", { timeout: 5000 });
  ok("Vista previa de la imagen en el formulario");
  await pagina.click(".modal.show #p-guardar");
  await pagina.waitForSelector(".modal.show", { state: "detached", timeout: 20000 }).catch(() => {});
  await pagina.waitForSelector(`[data-editar="${producto.id}"]`, { timeout: 10000 });

  const [conImagen] = await api(`/rest/v1/productos?select=imagen_url&id=eq.${producto.id}`, TOKEN);
  if (conImagen.imagen_url && conImagen.imagen_url.includes("/storage/v1/object/public/productos/")) {
    ok("imagen_url guardada en Supabase");
  } else {
    falla(`imagen_url no se guardó: ${conImagen.imagen_url}`);
  }

  const respuesta = await fetch(conImagen.imagen_url);
  if (respuesta.status === 200 && (respuesta.headers.get("content-type") || "").startsWith("image/")) {
    ok("La imagen pública responde 200 sin sesión");
  } else {
    falla(`imagen pública responde ${respuesta.status}`);
  }

  const miniatura = await pagina.locator(`tr:has([data-editar="${producto.id}"]) img.miniatura-producto`).count();
  if (miniatura === 1) ok("Miniatura visible en la tabla de productos");
  else falla("La miniatura no aparece en la tabla");

  await pagina.click(`[data-editar="${producto.id}"]`);
  await pagina.waitForSelector(".modal.show #p-imagen-quitar:not(.d-none)", { timeout: 10000 });
  await pagina.click(".modal.show #p-imagen-quitar");
  await pagina.click(".modal.show #p-guardar");
  await pagina.waitForSelector(".modal.show", { state: "detached", timeout: 20000 }).catch(() => {});

  const [sinImagen] = await api(`/rest/v1/productos?select=imagen_url&id=eq.${producto.id}`, TOKEN);
  if (sinImagen.imagen_url === null) ok("Imagen quitada: imagen_url vuelve a null");
  else falla(`imagen_url sigue presente: ${sinImagen.imagen_url}`);

  if (errores.length) falla(`errores de página: ${errores.join(" | ")}`);
  else ok("Sin errores de página");
} catch (error) {
  falla(error.message);
} finally {
  await navegador.close();
  if (imagenInicial !== undefined) {
    await api(`/rest/v1/productos?id=eq.${producto.id}`, TOKEN, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ imagen_url: imagenInicial }),
    });
  }
}

console.log("");
if (fallos > 0) {
  console.log(`${fallos} comprobación(es) fallaron.`);
  process.exit(1);
}
console.log("Imagen de producto verificada en la interfaz real.");

