// Prueba mínima de conexión + autenticación con Supabase.

const estado = document.getElementById("estadoConexion");
const mensaje = document.getElementById("mensaje");
const form = document.getElementById("formAuth");

function mostrar(texto, tipo = "info") {
  mensaje.className = `mt-3 small text-${tipo}`;
  mensaje.textContent = texto;
}

async function comprobarConexion() {
  const supabase = window.supabaseClient;

  if (!supabase) {
    estado.className = "alert alert-warning";
    estado.textContent =
      "Sin configurar: abre js/config.js y pega la URL y la anon key de tu proyecto.";
    return;
  }

  // Una consulta barata a la API confirma que la URL y la clave son válidas.
  const { error } = await supabase.auth.getSession();

  if (error) {
    estado.className = "alert alert-danger";
    estado.textContent = `Error de conexión: ${error.message}`;
  } else {
    estado.className = "alert alert-success";
    estado.textContent = "Conectado a Supabase ✅";
  }
}

async function pintarSesion() {
  const supabase = window.supabaseClient;
  if (!supabase) return;

  const { data } = await supabase.auth.getSession();
  const user = data?.session?.user;

  if (user) {
    mostrar(`Sesión iniciada como ${user.email}`, "success");
    estado.className = "alert alert-success";
    estado.textContent = `Conectado a Supabase ✅ — ${user.email}`;
  } else {
    mostrar("Sin sesión activa.", "secondary");
  }
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const supabase = window.supabaseClient;
  if (!supabase) return mostrar("Configura js/config.js primero.", "danger");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return mostrar(error.message, "danger");

  mostrar("Sesión iniciada.", "success");
  await pintarSesion();
});

document.getElementById("btnRegistro").addEventListener("click", async () => {
  const supabase = window.supabaseClient;
  if (!supabase) return mostrar("Configura js/config.js primero.", "danger");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { error } = await supabase.auth.signUp({ email, password });
  if (error) return mostrar(error.message, "danger");

  mostrar("Cuenta creada. Revisa tu correo para confirmarla.", "success");
});

document.getElementById("btnSalir").addEventListener("click", async () => {
  const supabase = window.supabaseClient;
  if (!supabase) return;

  await supabase.auth.signOut();
  mostrar("Sesión cerrada.", "secondary");
});

comprobarConexion();
pintarSesion();
