// Concatena las migraciones en supabase/aplicar-todo.sql para pegarlo de una
// sola vez en el SQL Editor de Supabase. Las migraciones siguen siendo la
// fuente de verdad: este archivo es generado.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = dirname(fileURLToPath(import.meta.url));
const SUPABASE = join(AQUI, "..", "supabase");
const MIGRACIONES = join(SUPABASE, "migrations");

const archivos = readdirSync(MIGRACIONES)
  .filter((f) => /^\d{3}_.*\.sql$/i.test(f))
  .sort();

if (!archivos.length) {
  console.error("No se encontraron migraciones en supabase/migrations");
  process.exit(1);
}

const partes = [
  "-- ============================================================",
  "-- BAR ESCOLAR · SCRIPT COMPLETO DE BASE DE DATOS",
  "-- ============================================================",
  "-- Generado por scripts/generar-sql.mjs a partir de supabase/migrations.",
  "-- No editar a mano: edita la migración y vuelve a ejecutar `npm run sql`.",
  "--",
  "-- Cómo aplicar:",
  "--   1. Supabase → SQL Editor → New query",
  "--   2. Pega TODO este archivo y pulsa Run.",
  "--   3. Verifica en Table Editor que existan las 19 tablas.",
  "--   4. Crea el primer usuario en Authentication → Users.",
  "--   5. Ejecuta: update public.perfiles set rol_id = 1",
  "--      where email = 'tu-correo@ejemplo.com';",
  "--",
  "-- El script es idempotente: puede ejecutarse más de una vez sin borrar datos.",
  "-- ============================================================",
  "",
];

for (const archivo of archivos) {
  const contenido = readFileSync(join(MIGRACIONES, archivo), "utf8").trim();
  partes.push(
    "",
    "-- ============================================================",
    `-- ARCHIVO: supabase/migrations/${archivo}`,
    "-- ============================================================",
    "",
    contenido,
    ""
  );
}

const destino = join(SUPABASE, "aplicar-todo.sql");
writeFileSync(destino, partes.join("\n"), "utf8");
console.log(`Generado ${destino} (${archivos.length} migraciones)`);
