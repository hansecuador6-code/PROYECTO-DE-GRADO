// Genera dist/SHA256SUMS.txt con el hash de los instaladores compilados.
// Uso: npm run checksum   (después de npm run dist)
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(RAIZ, "dist");

let archivos;
try {
  archivos = readdirSync(DIST).filter((f) => f.endsWith(".exe"));
} catch {
  console.error("No existe dist/. Ejecuta primero: npm run dist");
  process.exit(1);
}

if (!archivos.length) {
  console.error("No hay instaladores .exe en dist/");
  process.exit(1);
}

const lineas = [];
for (const archivo of archivos) {
  const ruta = join(DIST, archivo);
  const hash = createHash("sha256").update(readFileSync(ruta)).digest("hex");
  const bytes = statSync(ruta).size;
  lineas.push(`${hash}  ${archivo}  (${bytes} bytes)`);
  console.log(`${hash}  ${archivo}`);
}

writeFileSync(join(DIST, "SHA256SUMS.txt"), lineas.join("\n") + "\n", "utf8");
console.log("\nGenerado dist/SHA256SUMS.txt");
