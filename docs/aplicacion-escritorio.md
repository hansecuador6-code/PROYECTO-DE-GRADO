# Aplicación de escritorio

Bar Escolar se distribuye como aplicación de Windows mediante Electron y
electron-builder. Es el mismo cliente web, empaquetado con un proceso principal
endurecido.

---

## 1. Por qué Electron

| Alternativa | Problema |
| --- | --- |
| Solo web | Requiere navegador y URL; menos "instalable" para el bar |
| PWA | Instalación irregular en Windows; sin icono de escritorio garantizado |
| App nativa | Duplicaría la interfaz y el equipo no maneja ese stack |
| Electron | Reutiliza todo el frontend y genera un `.exe` |

El renderer no tiene acceso a Node: la app es esencialmente la web dentro de una
ventana, con la misma CSP.

---

## 2. Arquitectura de la aplicación

```
main.js                  proceso principal (Node)
├─ ventana única
├─ sandbox + contextIsolation
├─ bloqueo de navegación externa
├─ actualizaciones con electron-updater
└─ carga index.html con loadFile

preload.js               puente mínimo (contextBridge)
└─ versión, estado y acciones de actualización

index.html + js/ + css/  renderer (sin Node)
└─ habla con Supabase por HTTPS
```

`preload.js` no expone Node ni `ipcRenderer`: solo seis métodos acotados para
consultar la versión, revisar/descargar/instalar actualizaciones y escuchar su
estado. Todo lo demás sigue pasando por HTTP hacia Supabase. Esto mantiene la
superficie de ataque pequeña.

---

## 3. Comandos

```bash
npm start              # abre la app en modo desarrollo
npm run serve          # alternativa web en http://localhost:8080
npm run icono          # regenera assets/icon.png y assets/icon.ico
npm run dist           # instalador NSIS x64 en dist/
npm run dist:portable  # ejecutable portable sin instalación
npm run version:sync   # sincroniza package.json → js/version.js y version.json
npm run checksum       # dist/SHA256SUMS.txt con el hash del instalador
```

`npm start` usa el Electron local. En modo desarrollo, DevTools está disponible;
en producción se deshabilita.

---

## 4. Configuración de electron-builder

En `package.json`:

```json
{
  "build": {
    "appId": "com.hans.bar-escolar",
    "productName": "Bar Escolar",
    "asar": true,
    "directories": { "output": "dist", "buildResources": "assets" },
    "files": ["index.html", "main.js", "css/**/*", "js/**/*", "assets/**/*"],
    "win": {
      "icon": "assets/icon.ico",
      "target": [{ "target": "nsis", "arch": ["x64"] }]
    },
    "nsis": {
      "oneClick": false,
      "perMachine": false,
      "allowToChangeInstallationDirectory": true,
      "createDesktopShortcut": true,
      "createStartMenuShortcut": true
    }
  }
}
```

- `asar: true` empaqueta el código en un archivo, sin exponer la estructura.
- `oneClick: false` permite elegir carpeta de instalación.
- `perMachine: false` instala por usuario, sin pedir administrador.
- `files` excluye pruebas, Supabase y `node_modules` del paquete.

---

## 5. Compilar el instalador

```bash
npm run dist
```

Resultado típico:

```
dist/
├─ Bar Escolar Setup 1.0.2.exe
├─ Bar Escolar 1.0.2.exe
├─ latest.yml
└─ win-unpacked/
```

- **Setup**: instalador NSIS con accesos directos y desinstalador.
- **win-unpacked**: versión sin empaquetar para probar rápido.
- **latest.yml**: metadatos para actualizaciones automáticas (no configuradas aún).

### Si falla la descarga de artefactos

electron-builder descarga herramientas de NSIS y `winCodeSign` la primera vez.
Si hay proxy o firewall:

```bash
set ELECTRON_BUILDER_CACHE=C:\electron-cache
set ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/
npm run dist
```

### Firma de código (opcional)

Windows SmartScreen advierte sobre instaladores sin firma. Para firmar:

```bash
set CSC_LINK=C:\ruta\certificado.pfx
set CSC_KEY_PASSWORD=clave
npm run dist
```

Requiere un certificado de código de una autoridad reconocida. No es obligatorio
para uso interno; sí recomendable para distribución amplia.

---

## 6. Endurecimiento aplicado

`main.js` configura:

| Opción | Valor | Efecto |
| --- | --- | --- |
| `sandbox` | `true` | Renderer aislado del sistema |
| `contextIsolation` | `true` | Sin acceso compartido al contexto de Node |
| `nodeIntegration` | `false` | No hay `require` en el renderer |
| `preload` | `preload.js` | Puente acotado para actualizaciones |
| `webSecurity` | `true` | Same-origin y CSP activas |
| `devTools` | solo en dev | Producción sin inspector |
| Instancia única | `requestSingleInstanceLock` | Evita dos cajas en paralelo |
| `will-navigate` | bloquea fuera de `file://` | Enlaces externos al navegador |
| `setWindowOpenHandler` | deniega | Sin ventanas nuevas |
| `will-attach-webview` | bloquea | Sin `webview` |
| Permisos | portapapeles y fullscreen | Nada más |

El tamaño y la posición de la ventana se guardan en
`%APPDATA%/Bar Escolar/ventana.json` y se restauran al abrir.

---

## 7. Datos y versiones

- La app **no guarda datos locales** del negocio: todo vive en Supabase.
- Solo persiste la preferencia de ventana y, si se marca, el correo recordado.
- La versión se toma de `package.json`. `npm run dist` la copia a `js/version.js`,
  que es la que muestra la web.
- Si cambias la URL o la clave de Supabase, debes recompilar.

### 7.1 Actualizaciones automáticas

La app instalada (NSIS) revisa las releases de GitHub al abrir y cada 6 horas:

1. `electron-updater` consulta `latest.yml` de la última release.
2. Si hay una versión mayor, el proceso principal envía el estado al renderer y
   aparece la píldora **v1.0.x** en la barra superior.
3. Al pulsarla, el usuario puede descargar el instalador (con barra de progreso).
4. Al terminar, el botón cambia a **Reiniciar e instalar**; la app se cierra, se
   actualiza y vuelve a abrir.

Mientras descarga o después de descargar, la app sigue funcionando. Nunca se
instala nada sin que el usuario acepte. La comprobación manual está en el menú
del usuario → **Buscar actualizaciones**.

**Requisitos para publicar una versión que actualice a las anteriores:**

1. Cambia `version` en `package.json` (por ejemplo `1.0.3`).
2. Ejecuta `npm run dist`. Genera el `.exe`, el `.blockmap` y `latest.yml`.
3. Publica una release `v1.0.3` con **tres** archivos:
   - `Bar-Escolar-Setup-1.0.3.exe`
   - `Bar-Escolar-Setup-1.0.3.exe.blockmap`
   - `latest.yml`
4. Sube `version.json` actualizado (lo genera `npm run dist`) para que la web
   también avise.
5. No borres `latest.yml` de las releases: es el índice que consulta el
   actualizador.

La web no usa la API de GitHub: lee `/version.json` del mismo sitio (sin límite
de peticiones ni claves). Si `version.json` no se actualiza, la web no avisa,
aunque el escritorio sí lo detecte por `latest.yml`.

**Limitaciones conocidas:**

- Solo funciona con la versión **instalada**; el ejecutable portable no se
  actualiza solo.
- El `.exe` no está firmado; SmartScreen puede advertir igual que en la
  instalación inicial.
- Si una release no incluye `latest.yml`, la comprobación falla en silencio y la
  app sigue funcionando con la versión actual.

**Probar el flujo sin publicar:** con `BE_DEV_UPDATE=1` y un `dev-app-update.yml`
apuntando a un feed de prueba, `npm start` ejecuta la misma lógica en desarrollo.
Ese archivo no se versiona.

---

## 8. Pruebas en un equipo limpio

1. Copia el instalador a una máquina sin Node ni el proyecto.
2. Ejecuta el `.exe`. Si SmartScreen advierte, elige **Más información → Ejecutar**.
3. Instala en la carpeta por defecto o elige otra.
4. Abre **Bar Escolar** desde el escritorio.
5. Inicia sesión con el administrador.
6. Registra una venta de prueba y compruébala en el dashboard.
7. Cierra, reabre y verifica que el tamaño de ventana se conserva.
8. Desinstala desde **Configuración → Aplicaciones**.
9. Comprueba que no quedan accesos directos ni procesos abiertos.

---

## 9. Problemas frecuentes

| Síntoma | Causa | Solución |
| --- | --- | --- |
| Ventana en blanco | Falta un script o error de JS | `npm start`, abre DevTools |
| No conecta a Supabase | `js/config.js` incorrecto o sin internet | Revisa URL, clave y red |
| "No se puede acceder al archivo" | App instalada en carpeta protegida | Instala por usuario, no en `Program Files` a mano |
| SmartScreen bloquea | Sin firma de código | Ejecutar de todos modos o firmar |
| Dos ventanas | Se evita con instancia única; si pasa, hay dos versiones abiertas | Cierra la otra |
| El instalador no compila | Faltan permisos o caché corrupta | Borra `dist/` y `node_modules/.cache`, reintenta |

---

## 10. Distribución

1. Compila con `npm run dist`.
2. Publica el `.exe`, su `.blockmap` y `latest.yml` en GitHub Releases
   (ver [publicacion.md](publicacion.md)).
3. Entrega la URL del Release, no el archivo por correo.
4. Documenta la versión y los cambios.
5. Conserva el instalador anterior por si hay que revertir.

> El instalador no incluye credenciales: cada instalación se conecta al mismo
> Supabase con la publishable key incluida en `js/config.js`. Las cuentas y los
> datos son los del proyecto, no los del equipo.
