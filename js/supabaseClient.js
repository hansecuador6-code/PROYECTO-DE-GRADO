// Crea el cliente de Supabase una sola vez para toda la app.
// Funciona igual en el navegador (GitHub Pages) y dentro de Electron.

(function () {
  const cfg = window.SUPABASE_CONFIG || {};

  const sinConfigurar =
    !cfg.url ||
    !cfg.anonKey ||
    cfg.url.includes("TU-PROYECTO") ||
    cfg.anonKey.includes("TU_ANON_KEY");

  if (sinConfigurar) {
    console.warn(
      "[Supabase] Falta configurar js/config.js con la URL y la anon key del proyecto."
    );
    window.supabaseClient = null;
    return;
  }

  window.supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  console.info("[Supabase] Cliente creado:", cfg.url);
})();
