const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const vm = require("node:vm");

const RAIZ = resolve(__dirname, "..");
const leer = (ruta) => readFileSync(join(RAIZ, ruta), "utf8");

function cargarModulo() {
  const contexto = {
    window: {
      localStorage: {
        getItem: () => null,
        setItem: () => {},
      },
      location: { protocol: "http:" },
      addEventListener: () => {},
      fetch: async () => ({ ok: false, status: 503 }),
    },
    document: {
      readyState: "loading",
      addEventListener: () => {},
      getElementById: () => null,
    },
    console,
  };
  vm.createContext(contexto);
  vm.runInContext(leer("js/actualizaciones.js"), contexto);
  return contexto.window.Actualizaciones;
}

test("compararVersiones entiende versiones con y sin prefijo v", () => {
  const { compararVersiones } = cargarModulo();
  assert.equal(compararVersiones("1.0.2", "1.0.2"), 0);
  assert.equal(compararVersiones("v1.0.2", "1.0.2"), 0);
  assert.equal(compararVersiones("1.0.10", "1.0.9"), 1);
  assert.equal(compararVersiones("1.0.9", "1.0.10"), -1);
  assert.equal(compararVersiones("2.0.0", "1.99.99"), 1);
  assert.equal(compararVersiones("1.1.0-beta", "1.1.0"), 0);
});

test("la versión está sincronizada en package.json, js/version.js y version.json", () => {
  const paquete = JSON.parse(leer("package.json"));
  const publicado = JSON.parse(leer("version.json"));
  const script = leer("js/version.js");
  const enJs = script.match(/BAR_ESCOLAR_VERSION\s*=\s*"([^"]+)"/);

  assert.ok(enJs, "js/version.js debe declarar BAR_ESCOLAR_VERSION");
  assert.equal(enJs[1], paquete.version);
  assert.equal(publicado.version, paquete.version);
  assert.match(publicado.url, new RegExp(`/releases/tag/v${paquete.version.replace(/\./g, "\\.")}$`));
});

test("la web y el escritorio tienen el aviso de actualización conectado", () => {
  const html = leer("index.html");
  assert.match(html, /js\/version\.js/);
  assert.match(html, /js\/actualizaciones\.js/);
  assert.match(html, /id="btn-actualizacion"/);
  assert.match(html, /id="btn-buscar-actualizacion"/);

  const paquete = JSON.parse(leer("package.json"));
  assert.ok(paquete.dependencies["electron-updater"], "falta electron-updater");
  assert.ok(paquete.build.files.includes("preload.js"), "preload.js debe empaquetarse");
  assert.equal(paquete.build.publish.provider, "github");
  assert.equal(paquete.build.publish.owner, "hansecuador6-code");

  const main = leer("main.js");
  assert.match(main, /checkForUpdates/);
  assert.match(main, /quitAndInstall/);
  assert.match(main, /preload\.js/);

  const preload = leer("preload.js");
  assert.match(preload, /contextBridge\.exposeInMainWorld/);
  assert.doesNotMatch(preload, /exposeInMainWorld\(\s*["']require["']/);
});
