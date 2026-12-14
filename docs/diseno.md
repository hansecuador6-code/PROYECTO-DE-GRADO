# Sistema visual de Bar Escolar

Este documento explica la identidad visual de Bar Escolar y cómo mantenerla. El
rediseño cambia la apariencia, no el comportamiento: ninguna regla de negocio,
consulta, permiso ni cálculo se modificó.

---

## 1. Dirección

Bar Escolar es una herramienta de trabajo diaria. La prioridad es que se lea
rápido y que cada acción sea clara. La identidad aparece en detalles pequeños:
el menú, el logo, la banda de tejido bajo la barra superior y el panel de inicio
de sesión. No hay decoración en las pantallas de trabajo.

Inspiración: marimba, bombo y cununo, tejidos geométricos, palmeras y colores de
la tierra y el Pacífico de Esmeraldas. Son referencias generales; no se usan
símbolos sagrados ni diseños de una comunidad concreta. Conviene que una persona
de la cultura afroesmeraldeña revise los elementos antes de presentarlos como
oficiales.

---

## 2. Paleta

| Nombre | Código | Uso |
| --- | --- | --- |
| Verde selva | `#173F35` | Menú lateral, logo, color institucional |
| Amarillo marimba | `#E9A23B` | Botón principal, selección de menú, acentos |
| Rojo tierra | `#A83D32` | Errores, alertas y acciones peligrosas |
| Azul profundo | `#172C46` | Enlaces, gráficos y elementos complementarios |
| Crema natural | `#F4E8D0` | Fondo de la aplicación |
| Negro madera | `#292522` | Texto principal |

Variaciones: `--selva-700`, `--marimba-600`, `--tierra-600`, `--crema-claro`,
`--superficie` (#FFFCF5, para tarjetas) y `--borde` (#E2D3B8).

### Contraste medido

| Combinación | Relación | Norma |
| --- | --- | --- |
| Texto principal sobre crema | 12,5 : 1 | Texto normal ≥ 4,5 : 1 |
| Texto secundario sobre crema | 6,0 : 1 | Texto normal ≥ 4,5 : 1 |
| Texto sobre botón amarillo | 7,0 : 1 | Texto normal ≥ 4,5 : 1 |
| Blanco sobre verde selva | 11,7 : 1 | Texto normal ≥ 4,5 : 1 |
| Rojo tierra sobre blanco | 6,2 : 1 | Texto normal ≥ 4,5 : 1 |
| Texto de ayuda (placeholder) | 4,6 : 1 | Texto normal ≥ 4,5 : 1 |

---

### Colores de referencia (ilustraciones de la carpeta `fotosr`)

| Color | Código | Uso |
| --- | --- | --- |
| Amarillo sol | `#F4C430` | Botón principal, selección del menú, avatar |
| Turquesa | `#1FC7B8` | Íconos informativos, alertas de información, gráficos |
| Coral | `#E9A0A0` | Íconos secundarios, gráficos |
| Naranja tierra | `#9C3D30` | Gráficos (variante de rojo tierra) |
| Cacao | `#6B3A1E` | Íconos de advertencia y avatares suaves |

Todos los pares texto-fondo se han comprobado por encima de 4,5 : 1 (texto
madera sobre amarillo sol: 9,3 : 1; cacao sobre superficie: 9,1 : 1;
turquesa oscuro sobre superficie: 5,1 : 1).

## 3. Tipografía

| Uso | Fuente | Licencia |
| --- | --- | --- |
| Títulos y cifras destacadas | Young Serif | SIL Open Font License |
| Texto, tablas y botones | Manrope | SIL Open Font License |

Los archivos están en `css/fonts/` con sus licencias. La aplicación no descarga
fuentes de Internet, así que funciona sin conexión. `font-synthesis` está
desactivado: Young Serif tiene un solo peso y no se engrosa artificialmente.

---

## 4. Recursos culturales

La investigación de fuentes, símbolos descartados y licencias está en
[cultura-afroesmeraldena.md](cultura-afroesmeraldena.md).

Fotografías de referencia (Wikimedia Commons, CC BY-SA 3.0, autor Jen), en
ssets/referencias/: marimba (fondo del inicio de sesión), bombo, instrumentos
y cestería (ventana «Identidad afroesmeraldeña», en el menú del usuario).

Íconos Lucide (ISC) incrustados en el CSS: bombo, olas, palmera y selva.

Todos son SVG vectoriales, creados para este proyecto, y están en `assets/cultura/`:

| Archivo | Dónde aparece |
| --- | --- |
| `tejido-rombos.svg` | Fondo del menú lateral y del panel de inicio de sesión |
| `tejido-banda.svg` | Franja bajo la barra superior |
| `marimba.svg` | Ilustración discreta en el panel de inicio de sesión |
| `palmera.svg` | Reservado para pantallas vacías y portadas |
| `../logo.svg` | Logo: cinco teclas de marimba sobre verde selva |

No se usan imágenes decorativas en las pantallas de trabajo.

---

## 5. Sistema de componentes

Todo se controla desde las variables de `css/styles.css` (sección `:root`). Los
nombres antiguos (`--navy`, `--azul`, `--verde`…) siguen existiendo como alias
para que ningún módulo pierda sus colores.

- **Botones:** principal amarillo con texto oscuro; secundario con borde;
  peligro en rojo tierra. Al pulsar se reducen un 3 % (`scale(.97)`) con una
  curva de salida rápida (`cubic-bezier(.23, 1, .32, 1)`).
- **Campos:** borde madera claro; al enfocarse, borde verde selva con halo suave.
- **Tarjetas:** superficie clara, borde cálido y sombra mínima. Sin bordes de
  color laterales.
- **Tablas:** encabezado crema, filas con resaltado suave al pasar el cursor.
- **Estados:** chips verde (correcto), ámbar (atención), rojo (error) y azul
  (información). Siempre con texto, nunca solo color.
- **Alertas y avisos:** fondos suaves con texto oscuro del mismo tono.
- **Enfoque de teclado:** contorno verde selva de 2 px. Es visible sobre todos los fondos.
- **Selección de texto y barras de desplazamiento:** tomadas de la paleta.

---

## 6. Movimiento

- Solo animaciones de color, opacidad y transformación.
- Duraciones entre 140 y 240 ms en controles; el menú lateral se desliza en 240 ms.
- Sin animaciones al usar el teclado.
- Con `prefers-reduced-motion` se desactivan los desplazamientos y las transiciones.

---

## 7. Responsive

- **Escritorio (≥ 992 px):** menú fijo a la izquierda y tablas completas.
- **Tablet (< 992 px):** menú deslizable con botón de hamburguesa y el punto de
  venta en una columna.
- **Celular (< 576 px):** tarjetas en cuadrícula de 2 columnas, botones de ancho
  completo en el inicio de sesión y textos reducidos en la barra superior.

Capturas de referencia en `docs/capturas/rediseno/` (escritorio y celular, con
datos reales del proyecto Supabase).

---

## 8. Cómo mantenerlo

1. Cambia colores en `:root`, nunca con valores fijos en cada componente.
2. Los gráficos de Chart.js usan colores fijos en `js/pages/dashboard.js`:
   si cambias la paleta, actualízalos también.
3. Vuelve a generar las capturas con `npm run capturas:diseno` (requiere un
   usuario de prueba en `E2E_EMAIL` y `E2E_PASSWORD`).
4. Comprueba contraste al añadir colores nuevos.
