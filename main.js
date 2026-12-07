const { app, BrowserWindow, shell, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

const ES_DEV = !app.isPackaged;
let ventanaPrincipal = null;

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

  crearVentana();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
