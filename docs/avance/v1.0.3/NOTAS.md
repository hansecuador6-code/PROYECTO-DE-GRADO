# Versión 1.0.3 · 7 de diciembre de 2026

**Etiqueta:** `v1.0.3` · **Instalador:** `Bar-Escolar-Setup-1.0.3.exe`
· 102 944 753 bytes · SHA-256 `a433b259aaa996a72fa4af6b94919e1435be893179c01b63bfa6958d7fcd6788`

## Qué cambió

- **Foto para cada producto.** Se sube desde el formulario de productos (PNG, JPG
  o WebP, máximo 2 MB) con vista previa. Se guarda en el bucket `productos` de
  Supabase. Al cambiarla o quitarla, la foto anterior se borra.
- **Miniaturas** en la tabla de productos y **tarjetas con foto** en el punto de
  venta. Ver `ventas.png`.
- **Nombre del cliente al vender.** Campo libre bajo el selector de cliente. Aparece
  en el comprobante y en el historial, sin necesidad de registrar al cliente.
- **Migración 008**, no destructiva: añade columnas y el bucket, y vuelve a crear
  `confirmar_venta` con el nuevo parámetro opcional.

## Pruebas

- 30 unitarias en verde.
- 12 de navegador en verde.
- Prueba real de imagen desde la interfaz: subir, vista previa, verificar en
  Supabase, miniatura y quitar. Todo en verde.
- Venta con nombre desde la interfaz: `V-000005`, nombre guardado, stock 40 a 39,
  y anulación de vuelta a 40.

## Capturas

- `ventas.png`: tarjetas con foto del producto (agua y papipollo).
- `productos.png`, `inicio-sesion.png`, `encargado-menu-inicio.png`.
