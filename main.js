const { app, BrowserWindow, shell, session, ipcMain, clipboard } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

let autoUpdater = null;
try {
  autoUpdater = require("electron-updater").autoUpdater;
} catch (error) {
  console.warn("electron-updater no está disponible:", error.message);
}

const ES_DEV = !app.isPackaged;
const INTERVALO_ACTUALIZACION = 6 * 60 * 60 * 1000;
let ventanaPrincipal = null;
let estadoActualizacion = { fase: "inactivo" };
let actualizacionesConfiguradas = false;

// Una sola instancia evita cajas abiertas en dos procesos distintos.
const bloqueo = app.requestSingleInstanceLock();
if (!bloqueo) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!ventanaPrincipal) return;
    if (ventanaPrincipal.isMinimized()) ventanaPrincipal.restore();
    ventanaPrincipal.focus();
  });
}

function archivoEstado() {
  try {
    return path.join(app.getPath("userData"), "ventana.json");
  } catch (_) {
    return null;
  }
}

function leerEstado() {
  const archivo = archivoEstado();
  try {
    if (!archivo || !fs.existsSync(archivo)) return null;
    const datos = JSON.parse(fs.readFileSync(archivo, "utf8"));
    if (!datos || typeof datos !== "object") return null;
    return datos;
  } catch (_) {
    return null;
  }
}

function guardarEstado(ventana) {
  const archivo = archivoEstado();
  if (!archivo || ventana.isDestroyed()) return;
  try {
    const bounds = ventana.getNormalBounds();
    fs.writeFileSync(archivo, JSON.stringify({ ...bounds, maximizada: ventana.isMaximized() }));
  } catch (_) { /* no crítico */ }
}

function esUrlInterna(url) {
  return url.startsWith("file://") || url.startsWith("about:blank");
}

/* ---------- Actualizaciones ---------- */

function puedeActualizar() {
  return Boolean(autoUpdater) && (app.isPackaged || process.env.BE_DEV_UPDATE === "1");
}

function mensajeActualizacion(error) {
  const texto = String((error && error.message) || error || "");
  if (/net::|ENOTFOUND|ETIMEDOUT|ECONN|network|internet/i.test(texto)) {
    return "No hay conexión para comprobar la actualización.";
  }
  if (/404|latest\.ya?ml|app-update/i.test(texto)) {
    return "No se encontró el archivo de actualización en la última versión publicada.";
  }
  return "No se pudo comprobar la actualización.";
}

function enviarEstadoActualizacion(nuevo) {
  estadoActualizacion = nuevo;
  if (ventanaPrincipal && !ventanaPrincipal.isDestroyed()) {
    ventanaPrincipal.webContents.send("actualizacion:estado", nuevo);
  }
}

function configurarActualizaciones() {
  if (!puedeActualizar() || actualizacionesConfiguradas) return;
  actualizacionesConfiguradas = true;

  if (process.env.BE_DEV_UPDATE === "1") autoUpdater.forceDevUpdateConfig = true;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;

  autoUpdater.on("checking-for-update", () => {
    enviarEstadoActualizacion({ fase: "comprobando" });
  });

  autoUpdater.on("update-available", (info) => {
    enviarEstadoActualizacion({
      fase: "disponible",
      version: info && info.version ? String(info.version) : "",
      notas: info && info.releaseNotes ? info.releaseNotes : "",
    });
  });

  autoUpdater.on("update-not-available", () => {
    enviarEstadoActualizacion({ fase: "al-dia", version: app.getVersion() });
  });

  autoUpdater.on("download-progress", (progreso) => {
    enviarEstadoActualizacion({
      fase: "descargando",
      porcentaje: Math.max(0, Math.min(100, Number(progreso && progreso.percent) || 0)),
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    enviarEstadoActualizacion({
      fase: "lista",
      version: info && info.version ? String(info.version) : app.getVersion(),
    });
  });

  autoUpdater.on("error", (error) => {
    console.warn("Actualización:", (error && error.message) || error);
    enviarEstadoActualizacion({
      fase: "error",
      visible: false,
      mensaje: mensajeActualizacion(error),
    });
  });

  const revisar = () => {
    autoUpdater.checkForUpdates().catch(() => { /* el evento error ya informa */ });
  };
  setTimeout(revisar, 7000);
  setInterval(revisar, INTERVALO_ACTUALIZACION);
}

function registrarIPC() {
  ipcMain.handle("app:version", () => app.getVersion());

  // Imagen del portapapeles para el formulario de productos (botón «Pegar imagen»).
  ipcMain.handle("portapapeles:leer-imagen", () => {
    try {
      const imagen = clipboard.readImage();
      if (!imagen || imagen.isEmpty()) return null;
      return imagen.toPNG().toString("base64");
    } catch (_) {
      return null;
    }
  });

  ipcMain.handle("actualizacion:estado", () => estadoActualizacion);

  ipcMain.handle("actualizacion:comprobar", async () => {
    if (!puedeActualizar()) return { fase: "no-disponible" };
    try {
      await autoUpdater.checkForUpdates();
    } catch (error) {
      enviarEstadoActualizacion({
        fase: "error",
        visible: true,
        mensaje: mensajeActualizacion(error),
      });
    }
    return estadoActualizacion;
  });

  ipcMain.handle("actualizacion:descargar", async () => {
    if (!puedeActualizar()) return { fase: "no-disponible" };
    try {
      await autoUpdater.downloadUpdate();
    } catch (error) {
      enviarEstadoActualizacion({
        fase: "error",
        visible: true,
        mensaje: mensajeActualizacion(error),
      });
    }
    return estadoActualizacion;
  });

  ipcMain.handle("actualizacion:instalar", () => {
    if (!puedeActualizar()) return false;
    setImmediate(() => autoUpdater.quitAndInstall(false, true));
    return true;
  });
}

function crearVentana() {
  const estado = leerEstado();

  ventanaPrincipal = new BrowserWindow({
    width: estado && estado.width ? estado.width : 1280,
    height: estado && estado.height ? estado.height : 820,
    x: estado && Number.isFinite(estado.x) ? estado.x : undefined,
    y: estado && Number.isFinite(estado.y) ? estado.y : undefined,
    minWidth: 480,
    minHeight: 560,
    show: false,
    backgroundColor: "#F3F4F6",
    title: "Bar Escolar",
    icon: path.join(__dirname, "assets", "icon.ico"),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      devTools: ES_DEV,
    },
  });

  ventanaPrincipal.setMenuBarVisibility(false);

  // Solo se permite navegar dentro de la aplicación; los enlaces externos
  // se abren en el navegador del sistema.
  ventanaPrincipal.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  ventanaPrincipal.webContents.on("will-navigate", (evento, url) => {
    if (!esUrlInterna(url)) {
      evento.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });

  ventanaPrincipal.webContents.on("will-attach-webview", (evento) => {
    evento.preventDefault();
  });

  ventanaPrincipal.once("ready-to-show", () => {
    ventanaPrincipal.show();
    if (estado && estado.maximizada) ventanaPrincipal.maximize();
  });

  ventanaPrincipal.on("close", () => guardarEstado(ventanaPrincipal));
  ventanaPrincipal.on("closed", () => { ventanaPrincipal = null; });

  ventanaPrincipal.loadFile(path.join(__dirname, "index.html"));
}

app.whenReady().then(() => {
  if (process.platform === "win32") app.setAppUserModelId("com.hans.bar-escolar");

  // Bloquea permisos que la aplicación no necesita.
  session.defaultSession.setPermissionRequestHandler((_wc, permiso, callback) => {
    callback(["clipboard-sanitized-write", "fullscreen"].includes(permiso));
  });

  registrarIPC();
  crearVentana();
  configurarActualizaciones();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
