# Instalación

Guía para dejar el sistema funcionando desde cero: requisitos, base de datos,
cliente, primer administrador y verificación.

---

## 1. Requisitos

| Herramienta | Versión mínima | Para qué |
| --- | --- | --- |
| Node.js | 20 LTS (probado con 24) | Servidor local, pruebas, instalador |
| npm | 10 | Dependencias |
| Git | 2.40 | Clonar y versionar |
| Cuenta Supabase | gratis | Base de datos, Auth, Storage |
| Navegador moderno | Chrome/Edge/Firefox reciente | Cliente web |

Opcional para escritorio: Windows 10/11 x64.

---

## 2. Clonar e instalar

```bash
git clone https://github.com/hansecuador6-code/PROYECTO-DE-GRADO.git
cd PROYECTO-DE-GRADO
npm install
```

`npm install` descarga Electron y electron-builder. Si el postinstall de Electron
falla por el PATH, ejecuta:

```bash
node node_modules/electron/install.js
```

---

## 3. Crear el proyecto en Supabase

1. Entra a <https://supabase.com/dashboard> y crea un proyecto.
2. Anota la **URL** y la **publishable key** (Project Settings → API). Si tu panel
   muestra "anon key", esa también sirve: es la clave pública.
3. **No copies la `service_role` al cliente.** Solo se usa dentro de una Edge
   Function.

---

## 4. Aplicar el esquema

### Opción A · SQL Editor (recomendada)

1. Abre **SQL Editor → New query**.
2. Pega el contenido completo de `supabase/aplicar-todo.sql`.
3. Pulsa **Run**. Deben aparecer 19 tablas, 5 vistas y las funciones.
4. Verifica en **Table Editor** que existan `productos`, `ventas`, `caja`, etc.

El script es idempotente: puedes ejecutarlo otra vez sin borrar datos.

#### Si el script completo da error

1. Copia el contenido desde la versión **raw** para evitar caracteres que agrega
   el visor de GitHub:

   <https://raw.githubusercontent.com/hansecuador6-code/PROYECTO-DE-GRADO/main/supabase/aplicar-todo.sql>

2. Si sigue fallando, ejecuta los archivos **uno por uno** en este orden, pegando
   cada uno en una consulta nueva:

   ```
   001_esquema.sql
   002_funciones.sql
   003_rls.sql
   004_vistas.sql
   005_storage.sql
   006_ajustes.sql
   007_permisos.sql
   ```

   Anota en cuál falla y el mensaje exacto. Los dos puntos más sensibles son el
   disparador sobre `auth.users` (002) y las políticas de `storage.objects` (005):
   si el error menciona `must be owner` o `permission denied`, indícalo para dar la
   alternativa desde el panel.

3. Antes o después, ejecuta `supabase/diagnostico.sql`: no modifica nada y muestra
   qué tablas, funciones, vistas, permisos y buckets existen realmente.

4. Verifica desde la terminal:

   ```bash
   npm run verificar
   ```

### Opción B · CLI de Supabase

Si tienes la CLI y la contraseña de la base:

```bash
supabase link --project-ref TU_REF
supabase db push
```

### Opción C · psql

```bash
psql "postgresql://postgres:CLAVE@db.TU_REF.supabase.co:5432/postgres" \
  -f supabase/aplicar-todo.sql
```

### Cerrar el registro público (obligatorio)

La clave publicable permite llamar a `POST /auth/v1/signup`. Si el registro está
abierto, cualquiera puede crearse una cuenta y el disparador le asigna un perfil de
encargado. Desactívalo:

- **Panel**: Authentication → Sign In / Providers → desactiva *Allow new users to
  sign up*.
- **API de administración**:

  ```bash
  curl -X PATCH "https://api.supabase.com/v1/projects/TU_REF/config/auth" \
    -H "Authorization: Bearer sbp_TU_TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"disable_signup": true}'
  ```

Las cuentas se crean desde **Usuarios** en la app (Edge Function) o desde
Authentication → Users en el panel. Comprueba que `signup` responde
`422 signup_disabled`; el login y la recuperación de contraseña no se ven afectados.

---

## 5. Configurar el cliente

Edita `js/config.js`:

```js
window.SUPABASE_CONFIG = {
  url: "https://TU_REF.supabase.co",
  anonKey: "sb_publishable_...",
};
```

Guarda. La clave pública puede ir al repositorio; RLS protege los datos.

---

## 6. Crear el primer administrador

El registro público crea perfiles con rol **encargado**. Para el primer
administrador:

1. **Authentication → Users → Add user**: correo y contraseña, marca "Auto
   Confirm".
2. En **SQL Editor** ejecuta:

```sql
update public.perfiles
   set rol_id = 1, nombre_completo = 'Administrador'
 where email = 'tu-correo@ejemplo.com';
```

3. Inicia sesión en la aplicación con ese correo.

> Si el perfil no aparece, revisa que el disparador `tr_auth_nuevo_usuario` se haya
> creado (lo hace `001_esquema.sql`). Como respaldo:
> `insert into public.perfiles (id, email, rol_id) select id, email, 1 from auth.users where email = '...';`

---

## 7. Datos de demostración (opcional)

```sql
-- después de tener un administrador
-- pegar supabase/seed_demo.sql
```

Todo queda marcado con `es_demo = true`. Para retirarlo:

```sql
-- pegar supabase/limpiar_demo.sql
```

Si un producto demo ya tiene ventas, se desactiva en lugar de borrarse.

---

## 8. Ejecutar

### Web local

```bash
npm run serve
# http://localhost:8080
```

### Escritorio

```bash
npm start
```

### Instalador

```bash
npm run icono   # solo si cambiaste el logo
npm run dist
# resultado en dist/
```

Detalle en [aplicacion-escritorio.md](aplicacion-escritorio.md).

---

## 9. Configurar el negocio

Dentro de la aplicación, como administrador:

1. **Configuración**: nombre del negocio, RUC, dirección, teléfono, correo, IVA,
   moneda, zona horaria y umbral de stock bajo.
2. **Categorías**: crea las categorías reales.
3. **Productos**: carga el catálogo con precios y stock inicial.
4. **Proveedores**: registra a quién le compras.
5. **Usuarios**: crea las cuentas del personal (requiere la Edge Function
   desplegada o invitación por correo).

---

## 10. Desplegar la Edge Function (para crear usuarios desde la app)

```bash
supabase functions deploy admin-usuarios
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` ya existen en el
entorno de funciones. No hace falta configurarlas a mano.

> En este proyecto la función ya está desplegada y probada. Si no tienes la CLI,
> puedes desplegarla con la API de administración y un Personal Access Token:
>
> ```bash
> curl -X POST "https://api.supabase.com/v1/projects/TU-REF/functions/deploy?slug=admin-usuarios" \
>   -H "Authorization: Bearer sbp_TU_TOKEN" \
>   -F "file=@supabase/functions/admin-usuarios/index.ts;type=application/typescript" \
>   -F "metadata={\"entrypoint_path\":\"index.ts\",\"name\":\"admin-usuarios\",\"verify_jwt\":true};type=application/json"
> ```
>
> El token se usa solo para el despliegue y conviene revocarlo al terminar. Nunca
> debe llegar al cliente ni al repositorio.

Si no la despliegas, la pantalla de Usuarios usa el correo de recuperación como
alternativa y muestra el aviso correspondiente.

---

## 11. Verificación final

| Comprobación | Resultado esperado |
| --- | --- |
| `npm test` | 25 pruebas en verde |
| `npm run test:e2e` | 8 pruebas en verde |
| Login con el administrador | Entra al dashboard |
| Crear categoría y producto | Aparecen en el catálogo |
| Abrir caja y vender | Stock baja y la venta aparece en el historial |
| Cerrar caja | Muestra saldo esperado, contado y diferencia |
| Registrar compra | Stock sube y costo se actualiza |
| Reportes → PDF | Descarga un PDF con datos reales |
| Cerrar sesión | Vuelve al login y no queda sesión activa |

---

## 12. Problemas frecuentes

| Síntoma | Causa probable | Solución |
| --- | --- | --- |
| "Invalid API key" | URL o clave mal copiada | Revisa `js/config.js` |
| Login correcto pero sin menú | Perfil sin rol o inactivo | Ejecuta el `update` del paso 6 |
| "new row violates row-level security" | Intento de escritura directa | Usa la interfaz o la RPC correspondiente |
| No se crean usuarios | Edge Function no desplegada | Despliega o usa el correo de recuperación |
| Pantalla en blanco en Electron | Script faltante o error de consola | `npm start` en modo dev y revisa DevTools |
| GitHub Pages 404 | Repositorio privado sin Pro | Ver [publicacion.md](publicacion.md) |

---

## 13. Actualizar el sistema

```bash
git pull
npm install          # si cambiaron dependencias
npm run sql          # si cambiaron migraciones
```

Vuelve a pegar `supabase/aplicar-todo.sql` en el SQL Editor. Es idempotente y no
borra datos. Para cambios de estructura posteriores, agrega una migración nueva
(`007_...sql`) en lugar de editar las anteriores.
