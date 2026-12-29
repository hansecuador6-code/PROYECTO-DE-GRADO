# Versión 1.0.7 · 29 de diciembre de 2026

**Etiqueta:** `v1.0.7` · **Instalador:** `Bar-Escolar-Setup-1.0.7.exe`
· 104 282 161 bytes · SHA-256 `f60374ef44b4a5458866493c6a76d16cba71b02b912767ebb133c7e510c1b052`

## Qué cambió

- **Imagen de producto hasta 8 MB por imagen** (antes 2 MB). Se mantienen los
  formatos PNG, JPG y WebP. La migración `009_imagen_8mb.sql` amplía el bucket
  `productos` sin borrar archivos ni datos.
- **Arrastrar y soltar:** el formulario de producto (nuevo o edición) acepta la
  imagen soltándola sobre el recuadro, que se resalta mientras se arrastra.
- **Pegar imagen:** botón «Pegar imagen» para tomar la imagen del portapapeles y
  también Ctrl + V con el formulario abierto. En la app de escritorio la lectura
  del portapapeles es nativa (Electron); en la web usa la API del navegador.
- Vista previa con nombre, origen y tamaño del archivo; se conserva «Quitar
  imagen» y el borrado de la foto anterior al reemplazarla.

## Pruebas

- 35 unitarias en verde (incluye migración 009, arrastrar/pegar y puente de
  portapapeles de escritorio).
- 12 de navegador en verde (Chromium + Pixel 7).
- `npm run sql:validar`: 9 migraciones OK; bucket `productos` = 8 388 608 bytes.
- Prueba manual en la interfaz real: 15/15 comprobaciones (soltar, Ctrl+V, botón
  «Pegar imagen», rechazo de archivo no válido, rechazo de más de 8 MB y edición
  de un producto con foto existente).
- Una instalación 1.0.6 detecta la 1.0.7 desde el lector de GitHub.

## Capturas

- `producto-nuevo-arrastrar.png`: formulario de nuevo producto con la imagen
  soltada en el recuadro.
- `producto-editar-imagen.png`: edición de un producto con foto actual y las
  opciones para reemplazarla.
