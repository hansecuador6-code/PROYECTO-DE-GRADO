// ============================================================
// Supabase Edge Function: admin-usuarios
// ------------------------------------------------------------
// Crea cuentas y genera enlaces de recuperación SIN exponer la
// clave service_role al navegador. Solo responde a administradores
// autenticados (perfiles.rol_id = 1).
//
// Despliegue:
//   supabase functions deploy admin-usuarios
//   supabase secrets set SERVICE_ROLE_KEY=...   (o usa la variable
//   automática SUPABASE_SERVICE_ROLE_KEY del entorno de funciones)
//
// Variables disponibles por defecto en Edge Functions:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const URL_PROYECTO = Deno.env.get("SUPABASE_URL") ?? "";
const ANON = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const SERVICIO = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" },
  });

Deno.serve(async (peticion) => {
  if (peticion.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (peticion.method !== "POST") return json({ ok: false, error: "Método no permitido" }, 405);

  const autorizacion = peticion.headers.get("Authorization") ?? "";
  if (!autorizacion.startsWith("Bearer ")) {
    return json({ ok: false, error: "Falta el token de sesión" }, 401);
  }

  const clienteUsuario = createClient(URL_PROYECTO, ANON, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });

  const { data: sesion, error: errorSesion } = await clienteUsuario.auth.getUser();
  if (errorSesion || !sesion?.user) {
    return json({ ok: false, error: "Sesión inválida" }, 401);
  }

  const { data: perfil, error: errorPerfil } = await clienteUsuario
    .from("perfiles")
    .select("rol_id, activo")
    .eq("id", sesion.user.id)
    .maybeSingle();

  if (errorPerfil || !perfil || !perfil.activo || perfil.rol_id !== 1) {
    return json({ ok: false, error: "Solo un administrador puede gestionar usuarios" }, 403);
  }

  let cuerpo: Record<string, unknown> = {};
  try {
    cuerpo = await peticion.json();
  } catch {
    return json({ ok: false, error: "Cuerpo JSON inválido" }, 400);
  }

  const accion = String(cuerpo.accion ?? "");

  if (accion === "ping") return json({ ok: true, funcion: "admin-usuarios" });

  if (!SERVICIO) {
    return json({ ok: false, error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor" }, 500);
  }

  const admin = createClient(URL_PROYECTO, SERVICIO, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (accion === "crear") {
    const email = String(cuerpo.email ?? "").trim().toLowerCase();
    const password = String(cuerpo.password ?? "");
    const nombre = String(cuerpo.nombre_completo ?? "").trim();
    const rol = Number(cuerpo.rol_id ?? 2);
    const puedeCompras = Boolean(cuerpo.puede_compras);

    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return json({ ok: false, error: "Correo inválido" }, 400);
    }
    if (password.length < 8) {
      return json({ ok: false, error: "La contraseña debe tener al menos 8 caracteres" }, 400);
    }
    if (![1, 2].includes(rol)) return json({ ok: false, error: "Rol inválido" }, 400);

    const { data: creado, error: errorCrear } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { nombre_completo: nombre || email },
    });

    if (errorCrear || !creado?.user) {
      return json({ ok: false, error: errorCrear?.message ?? "No se pudo crear la cuenta" }, 400);
    }

    const { error: errorPerfilNuevo } = await admin
      .from("perfiles")
      .upsert({
        id: creado.user.id,
        nombre_completo: nombre || email,
        email,
        rol_id: rol,
        activo: true,
        puede_compras: puedeCompras,
      }, { onConflict: "id" });

    if (errorPerfilNuevo) {
      await admin.auth.admin.deleteUser(creado.user.id);
      return json({ ok: false, error: errorPerfilNuevo.message }, 400);
    }

    return json({ ok: true, id: creado.user.id, email });
  }

  if (accion === "enlace") {
    const email = String(cuerpo.email ?? "").trim().toLowerCase();
    if (!email) return json({ ok: false, error: "Correo requerido" }, 400);

    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo: String(cuerpo.redirect_to ?? "") || undefined },
    });

    if (error) return json({ ok: false, error: error.message }, 400);
    return json({ ok: true, enlace: data?.properties?.action_link ?? null });
  }

  return json({ ok: false, error: "Acción no reconocida" }, 400);
});
