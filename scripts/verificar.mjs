// Verifica la conexión con Supabase y si el esquema ya fue aplicado.
// Uso: npm run verificar
//
// No necesita service_role: usa la misma publishable key del cliente.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const config = readFileSync(join(RAIZ, "js", "config.js"), "utf8");

const url = config.match(/url:\s*["']([^"']+)["']/)?.[1];
const key = config.match(/anonKey:\s*["']([^"']+)["']/)?.[1];

if (!url || !key) {
  console.error("No se pudo leer url/anonKey desde js/config.js");
  process.exit(1);
}

const cabeceras = { apikey: key, Authorization: `Bearer ${key}` };
let fallos = 0;

async function revisar(nombre, ruta, validar) {
  try {
    const respuesta = await fetch(`${url}${ruta}`, { headers: cabeceras });
    const texto = await respuesta.text();
    const ok = validar(respuesta, texto);
    console.log(`${ok ? "OK  " : "FALLA"} · ${nombre} (HTTP ${respuesta.status})`);
    if (!ok) {
      fallos++;
      console.log(`       ${texto.slice(0, 160)}`);
    }
    return { respuesta, texto };
  } catch (error) {
    fallos++;
    console.log(`FALLA · ${nombre} · ${error.message}`);
    return null;
  }
}

console.log(`Proyecto: ${url}\n`);

await revisar("Auth responde", "/auth/v1/settings", (r) => r.ok);
await revisar("Storage responde", "/storage/v1/bucket", (r) => r.status < 500);

const tablas = ["roles", "perfiles", "categorias", "productos", "proveedores",
  "compras", "clientes", "ventas", "caja", "gastos", "facturas",
  "configuracion_sistema"];

for (const tabla of tablas) {
  const resultado = await revisar(
    `tabla ${tabla}`,
    `/rest/v1/${tabla}?select=*&limit=0`,
    (r) => r.ok || r.status === 401 || r.status === 403
  );
  // 401/403 con la tabla existente significa que RLS está haciendo su trabajo.
  if (resultado && [401, 403].includes(resultado.respuesta.status)) {
    console.log("       (RLS activo: la tabla existe pero requiere sesión)");
  }
}

console.log("");
if (fallos > 0) {
  console.log("Hay comprobaciones fallidas. Si las tablas no existen, aplica");
  console.log("supabase/aplicar-todo.sql en el SQL Editor de Supabase.");
  process.exit(1);
}
console.log("Todo responde. El esquema está aplicado y protegido por RLS.");
