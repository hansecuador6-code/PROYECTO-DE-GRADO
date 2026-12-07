/* Autenticación y perfil del usuario. */
(function (root) {
  const sb = () => root.supabaseClient;

  const Auth = {
    sesion: null,
    perfil: null,

    get usuario() {
      return this.sesion ? this.sesion.user : null;
    },

    esAdmin() {
      return this.perfil && this.perfil.rol_id === 1;
    },

    puedeCompras() {
      return this.perfil && (this.perfil.rol_id === 1 || this.perfil.puede_compras === true);
    },

    rol() {
      return this.esAdmin() ? "administrador" : "encargado";
    },

    async cargarPerfil() {
      if (!this.usuario) {
        this.perfil = null;
        return null;
      }
      const { data, error } = await sb()
        .from("perfiles")
        .select("id, nombre_completo, email, rol_id, activo, puede_compras")
        .eq("id", this.usuario.id)
        .maybeSingle();
      if (error) throw error;
      this.perfil = data;
      return data;
    },

    async restaurarSesion() {
      const { data } = await sb().auth.getSession();
      this.sesion = data && data.session ? data.session : null;
      if (this.sesion) {
        await this.cargarPerfil();
        if (this.perfil && this.perfil.activo === false) {
          throw new Error("Tu usuario está desactivado. Contacta al administrador.");
        }
      }
      return this.sesion;
    },

    async entrar(email, password) {
      const { data, error } = await sb().auth.signInWithPassword({ email, password });
      if (error) throw error;
      this.sesion = data.session;
      await this.cargarPerfil();
      if (!this.perfil) throw new Error("Tu usuario no tiene perfil asignado. Contacta al administrador.");
      if (this.perfil.activo === false) {
        await this.salir();
        throw new Error("Tu usuario está desactivado. Contacta al administrador.");
      }
      return this.perfil;
    },

    async salir() {
      await sb().auth.signOut();
      this.sesion = null;
      this.perfil = null;
    },

    async recuperar(email) {
      const { error } = await sb().auth.resetPasswordForEmail(email, {
        redirectTo: `${location.origin}${location.pathname}`,
      });
      if (error) throw error;
    },

    async cambiarClave(nueva) {
      const { error } = await sb().auth.updateUser({ password: nueva });
      if (error) throw error;
    },

    async refrescarPerfil() {
      await this.cargarPerfil();
      return this.perfil;
    },
  };

  root.BE = root.BE || {};
  root.BE.Auth = Auth;
})(typeof window !== "undefined" ? window : globalThis);
