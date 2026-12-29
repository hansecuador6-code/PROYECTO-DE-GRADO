# Publicación

Cómo publicar la versión web, el instalador de Windows y la base de datos. Incluye
las limitaciones reales de GitHub Pages con repositorio privado.

---

## 1. Resumen de canales

| Canal | Qué se publica | Requisito |
| --- | --- | --- |
| GitHub Pages | Cliente web estático | Repositorio público **o** plan Pro |
| GitHub Releases | Instalador `.exe` | Repositorio (público o privado con acceso) |
| Supabase | Base de datos, Auth, Storage, Edge Function | Proyecto activo |

---

## 2. Publicar la web en GitHub Pages

### 2.1 Si el repositorio es público

1. GitHub → repositorio → **Settings → Pages**.
2. **Source**: *Deploy from a branch*.
3. **Branch**: `main`, carpeta `/ (root)`.
4. **Save**.
5. Espera 1–2 minutos. La URL será:

```
https://hansecuador6-code.github.io/PROYECTO-DE-GRADO/
```

Como `index.html` está en la raíz, no hace falta configuración extra. El router usa
hash (`#/ventas`), así que no hay problemas de rutas 404.

### 2.2 Si el repositorio es privado

GitHub Pages **no publica** repositorios privados en el plan gratuito. Opciones:

| Opción | Costo | Nota |
| --- | --- | --- |
| GitHub Pro | pago mensual | Pages en privado |
| Hacer público el repositorio | gratis | Revisa que no haya secretos (no los hay: solo publishable key) |
| Netlify / Vercel / Cloudflare Pages | gratis | Conecta el repo privado y publica estático |
| Servidor propio | variable | Copia los archivos estáticos |

El repositorio no contiene secretos: la publishable key es pública por diseño y la
`service_role` nunca se versiona. Aun así, revisa antes de hacerlo público:

```bash
git grep -n "service_role"
git grep -n "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"   # JWT de servicio
```

Si ambos no devuelven nada, es seguro.

### 2.3 Verificación

1. Abre la URL en una ventana privada.
2. Debe aparecer el login.
3. Inicia sesión con el administrador.
4. Revisa la consola: sin errores 404 de scripts.
5. La CSP debe permitir Supabase; está declarada en `index.html`.

---

## 3. Publicar el instalador

### 3.1 Compilar

```bash
npm install
npm run icono
npm run dist
```

Salida esperada en `dist/`:

```
Bar Escolar Setup 1.0.2.exe
Bar Escolar Setup 1.0.2.exe.blockmap
Bar Escolar 1.0.2.exe        (portable, si usas dist:portable)
latest.yml
```

`npm run dist` también actualiza `version.json` y `js/version.js` con la versión
de `package.json`; súbelos en el mismo push para que la web avise.

### 3.2 Crear el Release

1. GitHub → **Releases → Draft a new release**.
2. Tag: `v1.0.2`, título: `Bar Escolar 1.0.2`.
3. Describe los cambios.
4. Adjunta **tres** archivos: el `.exe`, su `.blockmap` y `latest.yml`.
5. **Publish release**.

Desde la terminal, con `gh` autenticado en la cuenta correcta:

```bash
gh release create v1.0.2 \
  "dist/Bar Escolar Setup 1.0.2.exe" \
  "dist/Bar Escolar Setup 1.0.2.exe.blockmap" \
  "dist/latest.yml" \
  --title "Bar Escolar 1.0.2" \
  --notes "Aviso y actualización automática de versiones"
```

> El `latest.yml` es obligatorio: es el índice que consulta electron-updater.
> Sin él, el escritorio no detecta la versión nueva.

### 3.3 Verificar la descarga

1. Descarga el `.exe` desde otro equipo.
2. Ejecuta el instalador.
3. Abre la app y comprueba que conecta a Supabase.
4. Desinstala y confirma que no quedan datos de usuario en `AppData` (la app no los
   crea salvo la preferencia de tamaño de ventana).

### 3.4 Releases publicados

**v1.0.7 (actual)**

| Dato | Valor |
| --- | --- |
| Página | <https://github.com/hansecuador6-code/PROYECTO-DE-GRADO/releases/tag/v1.0.7> |
| Archivo | `Bar-Escolar-Setup-1.0.7.exe` |
| Tamaño | 104 282 161 bytes |
| SHA-256 | `f60374ef44b4a5458866493c6a76d16cba71b02b912767ebb133c7e510c1b052` |
| Actualizador | `latest.yml` y `.blockmap` adjuntos |

**v1.0.6**, **v1.0.5**, **v1.0.4**, **v1.0.3**, **v1.0.2**, **v1.0.1** y **v1.0.0** quedan como históricas. Las instalaciones
con 1.0.2 o posterior reciben esta actualización desde la propia app.

Para comprobar el archivo en Windows:

```powershell
Get-FileHash "Bar-Escolar-Setup-1.0.7.exe" -Algorithm SHA256
```

El instalador no está firmado con certificado de código; SmartScreen puede advertir.
La firma requiere un certificado de una autoridad reconocida y no es un requisito
para uso interno.

---

## 4. Aplicar la base de datos en producción

1. Guarda un respaldo si ya hay datos.
2. SQL Editor → pega `supabase/aplicar-todo.sql` → **Run**.
3. Crea el administrador y asígnale `rol_id = 1`.
4. Despliega la Edge Function:

```bash
supabase functions deploy admin-usuarios
```

5. Verifica RLS:

```sql
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;
-- rowsecurity debe ser true en todas
```

6. Deshabilita el registro público si no lo usas:
   **Authentication → Providers → Email → Disable signups**.

---

## 5. Checklist de publicación

### Antes

- [ ] `npm test` en verde.
- [ ] `npm run test:e2e` en verde.
- [ ] `js/config.js` apunta al proyecto correcto.
- [ ] Sin `service_role` en el repositorio.
- [ ] `.gitignore` cubre `node_modules`, `dist`, `test-results`, `.env`.
- [ ] Versión actualizada en `package.json` (y `version.json` sincronizado).
- [ ] `latest.yml` adjunto al Release (solo si hay actualizador).
- [ ] Datos demo retirados (`limpiar_demo.sql`) si es producción.

### Web

- [ ] Pages configurado en la rama y carpeta correctas.
- [ ] URL abre en ventana privada.
- [ ] Login y navegación funcionan.
- [ ] Sin errores de consola.
- [ ] Responsive en móvil.

### Escritorio

- [ ] Instalador compilado y firmado (si hay certificado).
- [ ] Release con el `.exe`, el `.blockmap` y `latest.yml` adjuntos.
- [ ] Instalación probada en equipo limpio.
- [ ] Desinstalación limpia.

### Backend

- [ ] Esquema aplicado.
- [ ] Administrador creado.
- [ ] Edge Function desplegada.
- [ ] RLS activo en todas las tablas.
- [ ] Respaldos configurados y restauración probada.

---

## 6. Actualizaciones posteriores

1. Cambia código y/o migraciones.
2. Si cambió el esquema: crea `008_...sql` y ejecuta `npm run sql`.
3. Aplica el SQL en Supabase.
4. Sube `version` en `package.json`.
5. Ejecuta `npm run dist`: actualiza `version.json`, `js/version.js` y genera el
   instalador con su `.blockmap` y `latest.yml`.
6. Publica el Release con el `.exe`, el `.blockmap` y `latest.yml`.
7. Haz push a `main`: Pages publica la web con el `version.json` nuevo y las
   instalaciones anteriores empiezan a detectar la actualización.
8. Comprueba en una instalación anterior que aparece la píldora de actualización.

No edites migraciones ya aplicadas en producción: agrega una nueva. Así el
historial es reproducible.

---

## 7. Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Pages da 404 | Rama/carpeta mal elegida | Settings → Pages → `main` / root |
| Pages no aparece en privado | Plan gratuito | Hacer público o usar Netlify/Vercel |
| Pantalla en blanco en Pages | Ruta de script con mayúsculas o falta un archivo | Revisa la consola y el `git status` |
| El `.exe` no conecta | `js/config.js` con URL vieja | Corrige y recompila |
| SmartScreen advierte | Instalador sin firma | "Más información → Ejecutar" o firma el binario |
| Se pierde la sesión al recargar | Almacenamiento bloqueado | Revisa que no estés en modo incógnito estricto |

---

## 8. Dominio propio (opcional)

En GitHub Pages → **Custom domain**, escribe tu dominio y crea el registro `CNAME`
en tu proveedor DNS. Espera la propagación y activa **Enforce HTTPS**. GitHub crea
un archivo `CNAME` en la raíz; si usas la interfaz, no lo borres.
