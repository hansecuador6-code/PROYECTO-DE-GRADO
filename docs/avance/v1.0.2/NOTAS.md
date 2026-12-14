# Versión 1.0.2 · 7 de diciembre de 2026

**Etiqueta:** `v1.0.2` · **Instalador:** `Bar Escolar Setup 1.0.2.exe`
· 102 943 992 bytes · SHA-256 `b2348cf8ec747b04b543a321a5009217fc34ebb1ed2d705b272961ab24c0587d`

## Qué cambió

- **Aviso de versión nueva en la web.** Compara la versión local con `version.json`
  del mismo sitio. Aparece una píldora en la barra superior.
- **Actualización automática en Windows** con `electron-updater`: avisa, descarga
  con barra de progreso y ofrece reiniciar para instalar. Nunca instala sin que el
  usuario lo acepte.
- **Botón "Buscar actualizaciones"** en el menú del usuario.
- **Archivos de actualización publicados:** `latest.yml` y `.blockmap` junto al
  instalador.
- **Verificación real:** el lector de GitHub detecta la versión publicada desde
  una instalación 1.0.1.

## Pruebas

- 28 unitarias en verde.
- 12 de navegador en verde (incluye el aviso con una versión simulada 99.0.0).

## Capturas

- `inicio-sesion.png`, `encargado-menu-inicio.png`, `ventas.png`, `productos.png`.
  El inicio de sesión es el diseño anterior al rediseño visual.
