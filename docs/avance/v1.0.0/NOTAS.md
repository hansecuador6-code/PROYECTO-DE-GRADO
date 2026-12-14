# Versión 1.0.0 · 7 de diciembre de 2026

**Commit de referencia:** `5dafafb` · **Instalador:** `Bar Escolar Setup 1.0.0.exe`
· 102 741 555 bytes · SHA-256 `d1c68364f47a12b1262dafd23127e74b5c735227bafc08b0a819dadc5812db4b`

## Qué incluía

- Interfaz completa: dashboard, punto de venta, caja, inventario, compras, gastos,
  productos, categorías, proveedores, clientes, reportes, usuarios, configuración,
  auditoría y facturación interna.
- Base de datos en Supabase con 19 tablas, 17 funciones y 5 vistas, y reglas de
  acceso por rol (RLS).
- Programa de Windows con Electron y electron-builder.
- Verificador de conexión y de esquema (`npm run verificar`).

## Qué encontramos al probar con una cuenta real

- **El encargado veía casi ningún módulo.** En la captura `encargado-menu-inicio.png`
  solo aparece "Compras". La regla de menú revisaba primero si era administrador
  y no contemplaba al encargado. Se corrige en la versión 1.0.1.
- Las consultas fallaban con `permission denied` porque faltaban los permisos de
  tabla. Se corrige con la migración 007.

## Pruebas

- 25 unitarias en verde.
- 8 de navegador (Chromium y Pixel 7) en verde.

## Capturas

- `inicio-sesion.png`: pantalla de entrada.
- `encargado-menu-inicio.png`: menú del encargado (con el fallo).
- `ventas.png` y `productos.png`: pantallas del encargado en esa versión.
