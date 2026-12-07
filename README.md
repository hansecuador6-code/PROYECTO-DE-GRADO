# PROYECTO DE GRADO

Proyecto de grado 2026-2027.

Stack: HTML, CSS y JavaScript · Bootstrap 5 · Supabase · Electron · electron-builder · GitHub Pages · Playwright.

## Conectar con Supabase

1. Crea el proyecto en [supabase.com](https://supabase.com/dashboard) (el plan gratuito sirve).
2. En **Project Settings → API** copia **Project URL** y **anon public key**.
3. Pégalos en `js/config.js`:

```js
window.SUPABASE_CONFIG = {
  url: "https://xxxxx.supabase.co",
  anonKey: "eyJhbGciOi...",
};
```

La anon key es pública por diseño; lo que protege los datos son las políticas RLS (Row Level Security) de cada tabla. Nunca uses la `service_role` key en el cliente.

## Ejecutar

- Navegador: abre `index.html`, o `npm run serve` y visita <http://localhost:8080>.
- Escritorio: `npm install` y luego `npm start`.
- Instalador: `npm run dist` (genera el `.exe` en `dist/`).

## Estructura

```
index.html            Página principal (Bootstrap 5)
css/styles.css        Estilos propios
js/config.js          URL y anon key de Supabase
js/supabaseClient.js  Cliente de Supabase (se crea una sola vez)
js/app.js             Prueba de conexión y autenticación
js/vendor/supabase.js Librería @supabase/supabase-js (funciona offline en Electron)
main.js               Proceso principal de Electron
```
