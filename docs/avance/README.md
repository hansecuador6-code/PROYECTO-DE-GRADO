# Avance del proyecto Bar Escolar

Esta carpeta reúne las capturas y los detalles del avance desde la versión 1.0.0
hasta la 1.0.7. Cada versión tiene su carpeta con capturas reales y un archivo
`NOTAS.md` con los cambios, las pruebas y la huella del instalador.

Las capturas de cada versión se tomaron desde el código de esa versión (tomado
de Git con su etiqueta o commit), entrando con el usuario encargado de prueba
contra la base de datos real del proyecto. Por eso el menú de cada versión se ve
como era entonces.

---

## Línea de tiempo

| Versión | Fecha | Qué cambió | Pruebas (unitarias / navegador) | Instalador |
| --- | --- | --- | --- | --- |
| [1.0.0](v1.0.0/NOTAS.md) | 7 dic 2026 | Primera versión completa: ventas, inventario, caja, compras, gastos, reportes, usuarios, auditoría y programa de Windows | 25 / 8 | 102 741 555 bytes |
| [1.0.1](v1.0.1/NOTAS.md) | 7 dic 2026 | Corrección del menú del encargado. Registro público cerrado. Pruebas reales contra Supabase | 25 / 8 | 102 741 585 bytes |
| [1.0.2](v1.0.2/NOTAS.md) | 7 dic 2026 | Aviso de versión nueva y actualización automática en Windows | 28 / 12 | 102 943 992 bytes |
| [1.0.3](v1.0.3/NOTAS.md) | 7 dic 2026 | Foto de producto y nombre del cliente en la venta | 30 / 12 | 102 944 753 bytes |
| [1.0.4](v1.0.4/NOTAS.md) | 8 dic 2026 | Nuevo diseño visual con identidad afroesmeraldeña | 32 / 12 | 103 702 090 bytes |
| [1.0.5](v1.0.5/NOTAS.md) | 14 dic 2026 | Ilustraciones de fondo por sección y colores de referencia | 33 / 12 | 104 279 952 bytes |
| [1.0.6](v1.0.6/NOTAS.md) | 14 dic 2026 | Ilustraciones de fondo más visibles | 33 / 12 | 104 279 935 bytes |
| [1.0.7](v1.0.7/NOTAS.md) | 29 dic 2026 | Imagen de producto hasta 8 MB: arrastrar y soltar, pegar y Ctrl + V | 35 / 12 | 104 282 161 bytes |

Las pruebas unitarias y de navegador se citan según los registros de cada
versión en `PROGRESS.md`.

---

## Qué mirar primero

- **Antes y después del acceso del encargado:** `v1.0.0/encargado-menu-inicio.png`
  muestra solo la opción "Compras". `v1.0.1/encargado-menu-inicio.png` muestra el
  menú completo. Ese fallo lo encontramos al usar el sistema con una cuenta real.
- **Del diseño sobrio al diseño con identidad:** compara `v1.0.2/inicio-sesion.png`
  con `v1.0.4/inicio-sesion.png` y `v1.0.5/login-escritorio.png`.
- **Fotos en el punto de venta:** `v1.0.3/ventas.png` muestra la foto de producto
  que se agregó en esa versión.
- **Fondos por sección:** `v1.0.5/fondos-todas-las-secciones.png` muestra las siete
  ilustraciones asignadas a las quince secciones.
- **Imagen de producto:** `v1.0.7/producto-nuevo-arrastrar.png` y
  `v1.0.7/producto-editar-imagen.png` muestran el recuadro para arrastrar, pegar
  o elegir la foto, con el límite de 8 MB.

---

## Estructura

```
docs/avance/
├─ README.md                 este índice
├─ v1.0.0/ … v1.0.7/         una carpeta por versión
│  ├─ NOTAS.md               cambios, pruebas e instalador
│  └─ *.png                  capturas reales de esa versión
```

## Nota sobre las capturas

- Las capturas son de la aplicación web, que es el mismo código que empaqueta
  el instalador de Windows.
- Se usaron datos de prueba del proyecto. No aparece ningún dato real de un bar.
- El usuario administrador no se pudo capturar en esta ronda porque su contraseña
  registrada ya no funciona. Las capturas de administración de versiones
  anteriores se conservan en `docs/capturas/`.
