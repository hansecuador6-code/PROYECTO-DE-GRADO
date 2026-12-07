// Servidor estático mínimo para probar la versión web (sin dependencias).
// Uso: npm run serve  →  http://localhost:8080
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const RAIZ = resolve(process.cwd());
const PUERTO = Number(process.env.PORT) || 8080;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".map": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
};

function dentroDeRaiz(ruta) {
  const absoluta = resolve(ruta);
  return absoluta === RAIZ || absoluta.startsWith(RAIZ + sep);
}

const servidor = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://localhost:${PUERTO}`);
    let ruta = decodeURIComponent(url.pathname);
    if (ruta.endsWith("/")) ruta += "index.html";
    const archivo = normalize(join(RAIZ, ruta));

    if (!dentroDeRaiz(archivo)) {
      res.writeHead(403).end("Prohibido");
      return;
    }

    const info = await stat(archivo);
    if (!info.isFile()) throw new Error("no es archivo");

    const contenido = await readFile(archivo);
    res.writeHead(200, {
      "Content-Type": MIME[extname(archivo).toLowerCase()] || "application/octet-stream",
      "Content-Length": contenido.length,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    res.end(contenido);
  } catch (_) {
    try {
      const contenido = await readFile(join(RAIZ, "index.html"));
      res.writeHead(200, { "Content-Type": MIME[".html"] });
      res.end(contenido);
    } catch {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("No encontrado");
    }
  }
});

servidor.listen(PUERTO, () => {
  console.log(`Bar Escolar disponible en http://localhost:${PUERTO}`);
});
