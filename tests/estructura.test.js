const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, existsSync, readdirSync } = require("node:fs");
const { join, resolve } = require("node:path");

const RAIZ = resolve(__dirname, "..");
const leer = (ruta) => readFileSync(join(RAIZ, ruta), "utf8");

test("index.html referencia scripts existentes y carga las páginas", () => {
  const html = leer("index.html");
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(scripts.length >= 20, "debe cargar todos los módulos");
  for (const ruta of scripts) {
    assert.ok(existsSync(join(RAIZ, ruta)), `falta ${ruta}`);
  }
  for (const pagina of ["dashboard", "ventas", "caja", "inventario", "productos",
    "categorias", "proveedores", "clientes", "compras", "gastos", "reportes",
    "usuarios", "configuracion", "auditoria", "facturacion"]) {
    assert.ok(scripts.includes(`js/pages/${pagina}.js`), `falta la página ${pagina}`);
  }
});

test("index.html define una CSP sin eval y con Supabase permitido", () => {
  const html = leer("index.html");
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /connect-src 'self' https:\/\/\*\.supabase\.co/);
  assert.doesNotMatch(html, /unsafe-eval/);
});

test("el cliente nunca contiene service_role ni claves secretas", () => {
  const sospechosas = [];
  const recorrer = (dir) => {
    for (const entrada of readdirSync(dir, { withFileTypes: true })) {
      if (entrada.name === "vendor" || entrada.name === "node_modules") continue;
      const ruta = join(dir, entrada.name);
      if (entrada.isDirectory()) recorrer(ruta);
      else if (/\.(js|html|sql|json|md)$/i.test(entrada.name)) {
        const texto = readFileSync(ruta, "utf8");
        if (/service_role\s*[:=]|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9/.test(texto)) {
          sospechosas.push(ruta);
        }
      }
    }
  };
  recorrer(join(RAIZ, "js"));
  const html = leer("index.html");
  assert.doesNotMatch(html, /service_role\s*[:=]/);
  assert.deepEqual(sospechosas, []);
});

test("las migraciones y el script consolidado existen", () => {
  const migraciones = readdirSync(join(RAIZ, "supabase", "migrations")).filter((f) => f.endsWith(".sql"));
  assert.deepEqual(migraciones.sort(), [
    "001_esquema.sql", "002_funciones.sql", "003_rls.sql",
    "004_vistas.sql", "005_storage.sql", "006_ajustes.sql",
    "007_permisos.sql", "008_imagen_y_cliente.sql", "009_imagen_8mb.sql",
  ]);
  const todo = leer("supabase/aplicar-todo.sql");
  for (const rpc of ["confirmar_venta", "confirmar_compra", "abrir_caja", "cerrar_caja",
    "registrar_gasto", "anular_venta", "ajustar_inventario", "resumen_dashboard"]) {
    assert.ok(todo.includes(`function public.${rpc}`), `falta ${rpc} en aplicar-todo.sql`);
  }
  assert.ok(todo.includes("enable row level security"), "faltan políticas RLS");
});

test("la migración 008 añade imagen de producto y nombre de cliente sin borrar datos", () => {
  const sql = leer("supabase/migrations/008_imagen_y_cliente.sql");
  assert.match(sql, /add column if not exists imagen_url/);
  assert.match(sql, /add column if not exists cliente_nombre/);
  assert.match(sql, /'productos', 'productos', true, 2097152/);
  assert.match(sql, /p_cliente_nombre text default null/);
  assert.match(sql, /for update/);
  assert.doesNotMatch(sql, /\bdelete\s+from\b|\btruncate\b|drop table/i);
  assert.doesNotMatch(sql, /double precision|float8|real\b/i);
});

test("el cliente sube imágenes solo con validación de tipo y tamaño", () => {
  const js = leer("js/pages/productos.js");
  assert.match(js, /image\/webp/);
  assert.match(js, /MAX_IMAGEN_BYTES = 8 \* 1024 \* 1024/);
  assert.match(js, /storage\.from\(BUCKET_IMAGENES\)\.upload/);
  assert.match(js, /addEventListener\("drop"/);
  assert.match(js, /addEventListener\("paste"/);
  assert.match(js, /Pegar imagen/);
  assert.match(js, /Arrastra y suelta la imagen aquí/);
  assert.match(js, /navigator\.clipboard\.read\(\)/);
  assert.match(js, /leerImagenPortapapeles/);
});

test("la migración 009 amplía a 8 MB la imagen de producto sin borrar datos", () => {
  const sql = leer("supabase/migrations/009_imagen_8mb.sql");
  assert.match(sql, /'productos', 'productos', true, 8388608/);
  assert.match(sql, /on conflict \(id\) do update/);
  assert.doesNotMatch(sql, /\bdelete\s+from\b|\btruncate\b|drop table/i);
  assert.ok(leer("supabase/aplicar-todo.sql").includes("8388608"), "aplicar-todo.sql debe incluir la migración 009");
});

test("la app de escritorio permite pegar imágenes del portapapeles", () => {
  assert.match(leer("preload.js"), /leerImagenPortapapeles/);
  assert.match(leer("main.js"), /clipboard\.readImage\(\)/);
  assert.match(leer("main.js"), /portapapeles:leer-imagen/);
});

test("las funciones transaccionales bloquean filas antes de descontar stock", () => {
  const sql = leer("supabase/migrations/002_funciones.sql");
  assert.match(sql, /for update/);
  assert.match(sql, /stock insuficiente/i);
  assert.doesNotMatch(sql, /double precision|float8|real\b/i);
});

test("los recursos visuales y culturales existen en el proyecto", () => {
  const esperados = [
    "assets/logo.svg",
    "assets/cultura/tejido-rombos.svg",
    "assets/cultura/tejido-banda.svg",
    "assets/referencias/marimba-esmeraldas.jpg",
    "assets/referencias/bombo-esmeraldas.jpg",
    "assets/referencias/instrumentos-esmeraldas.jpg",
    "assets/referencias/tejido-esmeraldas.jpg",
    "assets/iconos/LICENCIA-lucide-ISC.txt",
    "css/fonts/Manrope.ttf",
    "css/fonts/YoungSerif.ttf",
    "docs/cultura-afroesmeraldena.md",
  ];
  for (const ruta of esperados) {
    assert.ok(existsSync(join(RAIZ, ruta)), `falta ${ruta}`);
  }
  const usados = leer("css/styles.css").match(/assets\/[^"')]+\.(?:jpg|svg)/g) || [];
  assert.ok(usados.length >= 4, "el CSS debe usar los recursos culturales");
  for (const ruta of new Set(usados)) {
    assert.ok(existsSync(join(RAIZ, ruta.replace(/^\.\.\//, ""))), `CSS usa ${ruta} y no existe`);
  }
});

test("cada sección del sistema tiene su foto de fondo", () => {
  const secciones = ["dashboard", "ventas", "caja", "inventario", "clientes", "productos",
    "categorias", "proveedores", "compras", "gastos", "reportes", "facturacion",
    "usuarios", "configuracion", "auditoria"];
  const rutasNav = [...leer("js/app.js").matchAll(/ruta: "([a-z]+)"/g)].map((m) => m[1]);
  const app = leer("js/app.js");
  for (const s of secciones) {
    assert.ok(rutasNav.includes(s), `la sección ${s} no está en el menú`);
    const asignada = app.match(new RegExp(`${s}: "([^"]+\\.jpg)"`));
    assert.ok(asignada, `la sección ${s} no tiene imagen asignada`);
    assert.ok(existsSync(join(RAIZ, "assets", "fondos", asignada[1])), `falta ${asignada[1]}`);
  }
  assert.match(leer("index.html"), /id="banda-seccion"/);
  assert.match(leer("js/app.js"), /assets\/fondos\/\$\{imagen\}/);
});

test("la ventana de identidad y su botón están conectados", () => {
  assert.match(leer("index.html"), /id="btn-identidad"/);
  assert.match(leer("js/app.js"), /btn-identidad"\)\.addEventListener/);
  assert.match(leer("js/app.js"), /function abrirIdentidad/);
});

test("la facturación no simula autorización del SRI", () => {
  const pagina = leer("js/pages/facturacion.js");
  assert.match(pagina, /No autorizado por el SRI/);
  assert.match(pagina, /no simula/i);
  assert.doesNotMatch(pagina, /estado:\s*["']autorizada["']/);
});
