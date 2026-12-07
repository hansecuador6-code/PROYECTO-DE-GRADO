// Sincroniza la versión desde package.json hacia js/version.js y version.json.
// version.json es lo que consulta la web para avisar de una versión nueva.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const paquete = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
const version = String(paquete.version || "").trim();

if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`Versión inválida en package.json: "${version}"`);
  process.exit(1);
}

const archivoVersion = join(RAIZ, "version.json");
let notas = "Mejoras y correcciones de la aplicación.";
if (existsSync(archivoVersion)) {
  try {
    const anterior = JSON.parse(readFileSync(archivoVersion, "utf8"));
    if (anterior.version === version && anterior.notas) notas = anterior.notas;
  } catch (_) { /* se regenera */ }
}

const datos = {
  version,
  url: `https://github.com/hansecuador6-code/PROYECTO-DE-GRADO/releases/tag/v${version}`,
  notas,
};

writeFileSync(archivoVersion, `${JSON.stringify(datos, null, 2)}\n`, "utf8");
writeFileSync(
  join(RAIZ, "js", "version.js"),
  `// Versión de la aplicación.\n// La genera scripts/generar-version.mjs a partir de package.json.\n// No la edites a mano: cambia la versión en package.json y ejecuta \`npm run version:sync\`.\nwindow.BAR_ESCOLAR_VERSION = "${version}";\n`,
  "utf8"
);

console.log(`Versión sincronizada: ${version}`);
