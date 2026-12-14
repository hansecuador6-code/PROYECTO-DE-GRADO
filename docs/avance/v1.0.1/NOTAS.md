# Versión 1.0.1 · 7 de diciembre de 2026

**Etiqueta:** `v1.0.1` · **Instalador:** `Bar Escolar Setup 1.0.1.exe`
· 102 741 585 bytes · SHA-256 `1c3f7679e7f78e1a24e7b50350196d042905ff3d953eba72761bf12f8b601a52`

## Qué cambió

- **Menú del encargado corregido.** La regla de navegación ahora reconoce los
  roles compartidos. Ver `encargado-menu-inicio.png`: aparecen Dashboard, Ventas,
  Caja, Inventario, Clientes, Productos y Compras.
- **Registro público cerrado.** La clave pública ya no permite crear cuentas: el
  alta de usuarios queda en el administrador (respuesta `422 signup_disabled`).
- **Permisos de tabla** (migración 007) para el rol autenticado y la función de
  creación de usuarios.
- **Pruebas reales contra Supabase:** inicio de sesión, menú por rol, dashboard,
  una venta completa con descuento de stock y anulación, y verificación de RLS.

## Pruebas

- 25 unitarias en verde.
- 8 de navegador en verde.
- Prueba real: venta `V-000001` de $0,60 con stock de 40 a 39; anulación con
  restauración a 40.

## Capturas

- `inicio-sesion.png`, `encargado-menu-inicio.png`, `ventas.png`, `productos.png`.
