const { contextBridge, ipcRenderer } = require("electron");

// Superficie mínima para que la interfaz consulte y aplique actualizaciones.
// No se expone ipcRenderer ni Node al contenido de la ventana.
contextBridge.exposeInMainWorld("BE_ESCRITORIO", {
  esEscritorio: true,
  version: () => ipcRenderer.invoke("app:version"),
  leerImagenPortapapeles: () => ipcRenderer.invoke("portapapeles:leer-imagen"),
  estado: () => ipcRenderer.invoke("actualizacion:estado"),
  comprobar: () => ipcRenderer.invoke("actualizacion:comprobar"),
  descargar: () => ipcRenderer.invoke("actualizacion:descargar"),
  instalar: () => ipcRenderer.invoke("actualizacion:instalar"),
  alCambiarEstado: (callback) => {
    if (typeof callback !== "function") return () => {};
    const oyente = (_evento, datos) => callback(datos);
    ipcRenderer.on("actualizacion:estado", oyente);
    return () => ipcRenderer.removeListener("actualizacion:estado", oyente);
  },
});
