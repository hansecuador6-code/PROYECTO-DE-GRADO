// Genera assets/icon.ico y assets/icon.png a partir del logo vectorial.
// Sin dependencias: dibuja en un búfer RGBA, codifica PNG con zlib y lo
// envuelve en un contenedor ICO (entrada PNG de 256 px).
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SALIDA = join(AQUI, "..", "assets");
const ESCALA = 3;
const LADO = 256;
const N = LADO * ESCALA;

const hex = (h) => [
  parseInt(h.slice(1, 3), 16),
  parseInt(h.slice(3, 5), 16),
  parseInt(h.slice(5, 7), 16),
];

const NAVY = hex("#16324F");
const BLANCO = hex("#FFFFFF");
const AZUL = hex("#7FA6FF");
const VERDE = hex("#16A34A");

// Búfer RGBA con mezcla alfa.
const pixeles = new Uint8Array(N * N * 4);

function mezclar(x, y, [r, g, b], alpha = 1) {
  if (x < 0 || y < 0 || x >= N || y >= N || alpha <= 0) return;
  const i = (y * N + x) * 4;
  const a = Math.min(1, alpha);
  pixeles[i] = Math.round(pixeles[i] * (1 - a) + r * a);
  pixeles[i + 1] = Math.round(pixeles[i + 1] * (1 - a) + g * a);
  pixeles[i + 2] = Math.round(pixeles[i + 2] * (1 - a) + b * a);
  pixeles[i + 3] = Math.round(pixeles[i + 3] * (1 - a) + 255 * a);
}

const s = (v) => v * ESCALA;

function rectRedondeado(x0, y0, x1, y1, radio, color, alpha = 1) {
  const [ax, ay, bx, by, r] = [s(x0), s(y0), s(x1), s(y1), s(radio)];
  for (let y = Math.floor(ay); y < Math.ceil(by); y++) {
    for (let x = Math.floor(ax); x < Math.ceil(bx); x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      if (px < ax || py < ay || px > bx || py > by) continue;
      const cx = Math.min(Math.max(px, ax + r), bx - r);
      const cy = Math.min(Math.max(py, ay + r), by - r);
      const d = Math.hypot(px - cx, py - cy);
      if (d <= r) mezclar(x, y, color, alpha);
    }
  }
}

function poligono(puntos, color, alpha = 1) {
  const pts = puntos.map(([x, y]) => [s(x), s(y)]);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs));
  const x1 = Math.ceil(Math.max(...xs));
  const y0 = Math.floor(Math.min(...ys));
  const y1 = Math.ceil(Math.max(...ys));

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let dentro = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
          dentro = !dentro;
        }
      }
      if (dentro) mezclar(x, y, color, alpha);
    }
  }
}

function capsula(x0, y0, x1, y1, grosor, color) {
  const [ax, ay, bx, by] = [s(x0), s(y0), s(x1), s(y1)];
  const r = s(grosor) / 2;
  const x0i = Math.floor(Math.min(ax, bx) - r);
  const x1i = Math.ceil(Math.max(ax, bx) + r);
  const y0i = Math.floor(Math.min(ay, by) - r);
  const y1i = Math.ceil(Math.max(ay, by) + r);
  const dx = bx - ax;
  const dy = by - ay;
  const largo2 = dx * dx + dy * dy || 1;

  for (let y = y0i; y <= y1i; y++) {
    for (let x = x0i; x <= x1i; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      let t = ((px - ax) * dx + (py - ay) * dy) / largo2;
      t = Math.min(1, Math.max(0, t));
      const d = Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
      if (d <= r) mezclar(x, y, color, Math.min(1, r - d + 0.5));
    }
  }
}

// ---------- dibujo ----------
rectRedondeado(0, 0, 256, 256, 56, NAVY);

// sorbetes
capsula(86, 40, 92, 104, 8, AZUL);
capsula(128, 30, 132, 104, 8, AZUL);
capsula(166, 40, 160, 104, 8, AZUL);

// vaso
poligono([[74, 96], [182, 96], [166, 202], [90, 202]], BLANCO, 0.97);

// borde del vaso
rectRedondeado(56, 88, 200, 106, 9, BLANCO);

// banda verde
rectRedondeado(96, 138, 160, 172, 9, VERDE);

// ---------- downsample ----------
const final = new Uint8Array(LADO * LADO * 4);
for (let y = 0; y < LADO; y++) {
  for (let x = 0; x < LADO; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let dy = 0; dy < ESCALA; dy++) {
      for (let dx = 0; dx < ESCALA; dx++) {
        const i = ((y * ESCALA + dy) * N + (x * ESCALA + dx)) * 4;
        const al = pixeles[i + 3] / 255;
        r += pixeles[i] * al;
        g += pixeles[i + 1] * al;
        b += pixeles[i + 2] * al;
        a += pixeles[i + 3];
      }
    }
    const n = ESCALA * ESCALA;
    const alfa = a / n;
    const j = (y * LADO + x) * 4;
    if (alfa > 0) {
      const al = alfa / 255;
      final[j] = Math.round(r / n / al);
      final[j + 1] = Math.round(g / n / al);
      final[j + 2] = Math.round(b / n / al);
    }
    final[j + 3] = Math.round(alfa);
  }
}

// ---------- PNG ----------
const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = TABLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length, 0);
  const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo), 0);
  return Buffer.concat([largo, cuerpo, crc]);
}

function codificarPNG(rgba, ancho, alto) {
  const cabecera = Buffer.alloc(13);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  cabecera[8] = 8;   // profundidad
  cabecera[9] = 6;   // RGBA
  cabecera[10] = 0;
  cabecera[11] = 0;
  cabecera[12] = 0;

  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y++) {
    filas[y * (ancho * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * ancho * 4, ancho * 4)
      .copy(filas, y * (ancho * 4 + 1) + 1);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", cabecera),
    chunk("IDAT", deflateSync(filas, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function codificarICO(png, lado) {
  const cabecera = Buffer.alloc(6);
  cabecera.writeUInt16LE(0, 0);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(1, 4);

  const entrada = Buffer.alloc(16);
  entrada[0] = lado >= 256 ? 0 : lado;
  entrada[1] = lado >= 256 ? 0 : lado;
  entrada[2] = 0;
  entrada[3] = 0;
  entrada.writeUInt16LE(1, 4);
  entrada.writeUInt16LE(32, 6);
  entrada.writeUInt32LE(png.length, 8);
  entrada.writeUInt32LE(22, 12);

  return Buffer.concat([cabecera, entrada, png]);
}

mkdirSync(SALIDA, { recursive: true });
const png = codificarPNG(final, LADO, LADO);
writeFileSync(join(SALIDA, "icon.png"), png);
writeFileSync(join(SALIDA, "icon.ico"), codificarICO(png, LADO));
console.log("Iconos generados: assets/icon.png y assets/icon.ico");
