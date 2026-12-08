# Cultura afroesmeraldeña en Bar Escolar

Este documento recoge la investigación que sustenta la identidad visual, las
imágenes de referencia y los íconos de la aplicación, con sus fuentes y licencias.

---

## 1. Fuentes consultadas

| Fuente | Qué aporta |
| --- | --- |
| UNESCO, Patrimonio Cultural Inmaterial: [expediente 01099](https://ich.unesco.org/es/RL/musica-de-marimba-y-cantos-y-bailes-tradicionales-de-la-region-colombiana-del-pacifico-sur-y-de-la-provincia-ecuatoriana-de-esmeraldas-01099) | Inscripción de la música de marimba de Esmeraldas y del Pacífico Sur colombiano en la Lista Representativa (2015). |
| Instituto Nacional de Patrimonio Cultural (Ecuador): [La marimba y sus constituyentes](https://www.patrimoniocultural.gob.ec/la-marimba-y-sus-constituyentes/) y la publicación *La marimba, patrimonio cultural inmaterial* | Conjunto instrumental: marimba, bombo, cununo y guasá, y su papel social. |
| Relatos Esmeraldeños: [Marimba, bombo, cununo y guasá](https://relatosesmeraldenos.com/instrumentos-tradicionales-marimba-esmeraldas) | Descripción técnica de cada instrumento, con entrevistas a constructores y músicos. Cita a Carlos Jonathan Minota Rueda, *Enjambre Cultural* (2021). |
| Wikipedia, *Marimba esmeraldeña* | Contexto general; no se usó como fuente primaria. |

### Datos verificados que se usan en la aplicación

- **Inscripción:** 2 de diciembre de 2015, en la lista de patrimonio inmaterial de la UNESCO, junto con el Pacífico Sur colombiano.
- **Marimba:** teclas de chonta o pambil y resonadores de caña guadua; la afinación depende del tamaño de cada pieza y de la experiencia del constructor.
- **Bombo:** tambor cilíndrico con parches tensados; función macho (golpeador) y hembra (arrullador).
- **Cununo:** tambor de cuerpo de madera; la tensión se ajusta con cuñas.
- **Guasá:** caña de guadua con semillas en su interior; suena al sacudirlo.
- **Conjunto:** en los arrullos pueden estar presentes bombos, cununos, guasás y voces sin marimba.

---

## 2. Símbolos y motivos evaluados

| Motivo | Origen | Decisión |
| --- | --- | --- |
| Marimba, bombo, cununo y guasá | Esmeraldas (Ecuador) y Pacífico colombiano | **Usado**: ilustración y textos de la ventana de identidad. |
| Palmeras y vegetación tropical | Paisaje de la costa esmeraldeña | **Usado** como ícono (palmera, selva, olas). |
| Cestería y tejidos | Memoria artesanal de la provincia | **Usado** como fotografía de referencia. |
| Colores de la tierra y del Pacífico | Paleta solicitada para el proyecto | **Usado** en todo el sistema visual. |
| Adinkra (por ejemplo, Sankofa) | Pueblo akan de Ghana y Costa de Marfil | **No usado**. Son símbolos de África occidental; ponerlos en un sistema de Esmeraldas sería atribuir a esa comunidad un origen que no le corresponde. |
| Kente | Pueblos akan y ewe de Ghana | **No usado**, por la misma razón. |
| Banderas o colores panafricanos | Movimiento político del siglo XX | **No usado**: representan un movimiento político, no la identidad de Esmeraldas. |

**Criterio general:** solo se usa lo que se puede atribuir a una tradición concreta
de la provincia y que una fuente documenta. Un motivo popular de otra región de
África, aunque sea conocido, se trataría como un préstamo que la comunidad no
pidió.

---

## 3. Dónde aparece en la aplicación

| Elemento | Archivo | Uso |
| --- | --- | --- |
| Fotografía de la marimba | `assets/referencias/marimba-esmeraldas.jpg` | Fondo del panel de inicio de sesión, bajo una capa verde selva. |
| Fotografía del bombo | `assets/referencias/bombo-esmeraldas.jpg` | Ventana «Identidad afroesmeraldeña». |
| Fotografía de instrumentos | `assets/referencias/instrumentos-esmeraldas.jpg` | Ventana «Identidad afroesmeraldeña». |
| Fotografía de cestería | `assets/referencias/tejido-esmeraldas.jpg` | Ventana «Identidad afroesmeraldeña». |
| Íconos bombo, olas, palmera, selva | `assets/iconos/*.svg` (Lucide) | Bloque de identidad en el inicio de sesión. |
| Patrones y banda | `assets/cultura/*.svg` | Menú lateral, barra superior, inicio de sesión. |
| Logo | `assets/logo.svg` | Cinco teclas de marimba sobre verde selva. |

La ventana «Identidad afroesmeraldeña» se abre desde el menú del usuario, para
administrador y encargado. No modifica datos ni permisos.

---

## 4. Créditos y licencias

### Fotografías (Wikimedia Commons)

| Archivo | Autor | Licencia | Página original |
| --- | --- | --- | --- |
| `marimba-esmeraldas.jpg` | Jen | CC BY-SA 3.0 | [Esmeraldian (Afro-Ecuadorian) marimba](https://commons.wikimedia.org/wiki/File:Esmeraldian_(Afro-Ecuadorian)_marimba.jpg) |
| `bombo-esmeraldas.jpg` | Jen | CC BY-SA 3.0 | [Esmeraldian (Afro-Ecuadorian) drum](https://commons.wikimedia.org/wiki/File:Esmeraldian_(Afro-Ecuadorian)_drum.jpg) |
| `instrumentos-esmeraldas.jpg` | Jen | CC BY-SA 3.0 | [Esmeraldian (Afro-Ecuadorian) instruments](https://commons.wikimedia.org/wiki/File:Esmeraldian_(Afro-Ecuadorian)_instruments.JPG) |
| `tejido-esmeraldas.jpg` | Jen | CC BY-SA 3.0 | [Esmeraldian (Afro-Ecuadorian) basketry](https://commons.wikimedia.org/wiki/File:Esmeraldian_(Afro-Ecuadorian)_basketry.jpg) |

Las cuatro fotos fueron tomadas en el Museo del Banco Central de Cuenca, Ecuador,
según la página de cada archivo. Se usan en 960 px de ancho. Se revisaron
visualmente: no muestran personas identificables. La fotografía de instrumentos
muestra piezas expuestas en el museo; no se afirma que sean cununos ni guasás.

### Íconos (Lucide, licencia ISC)

`drum`, `waves`, `palmtree`, `trees`, `shell`, `sprout`. Texto de la licencia en
`assets/iconos/LICENCIA-lucide-ISC.txt`.

### Tipografías

Young Serif y Manrope, licencia SIL OFL. Ver `css/fonts/LICENCIA-*.txt`.

---

### Fotos de fondo por sección (`assets/fondos/`)

Cada módulo muestra una foto distinta en una franja superior. Todas son de Wikimedia
Commons con licencia CC BY-SA. Se eligieron objetos culturales (joyería, cestería,
bombo, flautas) y paisajes de Esmeraldas, evitando personas en primer plano. Se
descartaron fotos de actos oficiales con logotipos y de niños identificables.

| Sección | Archivo | Autor | Licencia |
| --- | --- | --- | --- |
| Dashboard | `dashboard.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Ventas | `ventas.jpg` | Jen | CC BY-SA 3.0 |
| Caja | `caja.jpg` | Jen | CC BY-SA 3.0 |
| Inventario | `inventario.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Clientes | `clientes.jpg` | Jen | CC BY-SA 3.0 |
| Productos | `productos.jpg` | Jen | CC BY-SA 3.0 |
| Categorías | `categorias.jpg` | Jen | CC BY-SA 3.0 |
| Proveedores | `proveedores.jpg` | KelvinLemos | CC BY-SA 3.0 |
| Compras | `compras.jpg` | KelvinLemos | CC BY-SA 3.0 |
| Gastos | `gastos.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Reportes | `reportes.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Facturación | `facturacion.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Usuarios | `usuarios.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Configuración | `configuracion.jpg` | Diego Tirira | CC BY-SA 2.0 |
| Auditoría | `auditoria.jpg` | Jusezam | CC BY-SA 3.0 |

Las fotos de Compras y Usuarios muestran personas lejanas o en silueta. Las fotos
se reducen a 1200 px de ancho y se comprimen en JPEG de calidad 78.

Vista de conjunto: `docs/capturas/fondos-todas-las-secciones.png`.

## 5. Obligaciones de las licencias

- **CC BY-SA:** hay que dar crédito al autor, enlazar la licencia y, si se
  adapta la obra, distribuirla bajo la misma licencia. Aquí las fotos se usan sin
  cambios en el archivo; el oscurecimiento del fondo se hace en CSS.
- **Punto abierto:** el código de Bar Escolar está marcado como `UNLICENSED` en
  `package.json`. La cláusula de compartir igual de CC BY-SA aplica a las fotos
  mismas. Debe confirmarse con el tutor si ese uso necesita una licencia
  distinta para el proyecto.
- **Créditos visibles:** en el inicio de sesión (enlace a este documento) y en la
  ventana de identidad.

---

## 6. Validación pendiente

Los elementos están inspirados en la tradición de Esmeraldas y tomados de fuentes
documentales. Antes de presentarlos como identidad oficial, conviene que una
persona de la comunidad afroesmeraldeña revise los textos y las imágenes.
