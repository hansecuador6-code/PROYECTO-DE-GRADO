// Aplica supabase/aplicar-todo.sql al proyecto de Supabase usando la API de
// administración. Requiere un Personal Access Token (PAT) con permisos sobre el
// proyecto. El token NUNCA se guarda en el repositorio: se pasa por variable de
// entorno.
//
// Uso (PowerShell):
//   $env:SUPABASE_ACCESS_TOKEN = "sbp_..."
//   $env:SUPABASE_PROJECT_REF  = "gmphfzgmdmkoslalkpwp"
//   node scripts/aplicar-supabase.mjs
//
// Para verificar únicamente:
//   node scripts/aplicar-supabase.mjs --solo-verificar
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;
const REF = process.env.SUPABASE_PROJECT_REF || "gmphfzgmdmkoslalkpwp";
const SOLO_VERIFICAR = process.argv.includes("--solo-verificar");

if (!TOKEN) {
  console.error("Falta SUPABASE_ACCESS_TOKEN (Personal Access Token de Supabase).");
  process.exit(1);
}

const cabeceras = {
  Authorization: `Bearer ${TOKEN}`,
  "Content-Type": "application/json",
};

async function consultar(sql) {
  const respuesta = await fetch(
    `https://api.supabase.com/v1/projects/${REF}/database/query`,
    { method: "POST", headers: cabeceras, body: JSON.stringify({ query: sql }) }
  );
  const texto = await respuesta.text();
  let datos;
  try {
    datos = JSON.parse(texto);
  } catch {
    datos = texto;
  }
  if (!respuesta.ok) {
    const detalle = typeof datos === "object" ? JSON.stringify(datos) : datos;
    throw new Error(`HTTP ${respuesta.status}: ${detalle}`);
  }
  return datos;
}

async function main() {
  console.log(`Proyecto: ${REF}`);

  if (!SOLO_VERIFICAR) {
    const sql = readFileSync(join(RAIZ, "supabase", "aplicar-todo.sql"), "utf8");
    console.log(`Aplicando aplicar-todo.sql (${sql.length} caracteres)...`);
    await consultar(sql);
    console.log("Script aplicado sin errores.");
  }

  const tablas = await consultar(`
    select table_name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE'
     order by table_name
  `);
  const funciones = await consultar(`
    select p.proname from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' order by 1
  `);
  const vistas = await consultar(`
    select table_name from information_schema.views
     where table_schema = 'public' order by 1
  `);
  const rls = await consultar(`
    select count(*)::int as total,
           count(*) filter (where rowsecurity)::int as con_rls
      from pg_tables where schemaname = 'public'
  `);

  const lista = (r) => (Array.isArray(r) ? r.map((x) => Object.values(x)[0]) : []);
  console.log("\nTablas:", lista(tablas).length);
  console.log(lista(tablas).join(", "));
  console.log("\nFunciones:", lista(funciones).length);
  console.log("\nVistas:", lista(vistas).length);
  console.log("\nRLS:", JSON.stringify(rls));

  const faltantes = ["roles", "perfiles", "productos", "ventas", "caja", "gastos"]
    .filter((t) => !lista(tablas).includes(t));
  if (faltantes.length) {
    console.error("\nFaltan tablas:", faltantes.join(", "));
    process.exit(1);
  }
  console.log("\nVerificación correcta: el esquema está aplicado.");
}

main().catch((error) => {
  console.error("\nError:", error.message);
  process.exit(1);
});
