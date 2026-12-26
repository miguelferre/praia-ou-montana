# Design

Refleja lo que hay implementado (`src/styles/tokens.css`, `scene.css` y `global.css`). Si cambias los tokens o el dibujo, actualiza esta ficha.

## Theme

Una ría gallega en un día cualquiera: mar, monte y el cielo que toque. La identidad la
cargan **el dibujo** de la cabecera y **la paleta del martín pescador** (picapeixe), que es
un ave de aquí: azules de agua, el naranja del pecho y el verde oliva del liquen.
**Tema claro único** (se usa de día, al aire libre, para decidir).

> Modo oscuro: **no implementado** (no hay `prefers-color-scheme` en el CSS). Es trabajo
> futuro; cuando se haga, debe ser una alternativa fiel, no un "look de herramienta".

## Color

La paleta es la del **martín pescador** de la colección de aves de Miguel
(`aves-paletas.json`, decisión D-028 de MIA), sobre la base fija de la colección. Los doce
colores llegan en hex y viven en `tokens.css`; todo lo demás se deriva de ellos con
`color-mix`. Aparte hay dos grises sin tinte, `--gris-luz` y `--gris-sombra`, solo para la
mitad apagada del dibujo. Los componentes nunca llevan un color suelto: usan un token.

| Rol                          | Token                               | Valor                |
| ---------------------------- | ----------------------------------- | -------------------- |
| Fondo (papel de la base)     | `--bg` / `--papel`                  | `#fbfaf6`            |
| Superficie                   | `--surface`                         | `#fff`               |
| Texto                        | `--ink` / `--tinta`                 | `#211f2b`            |
| Texto atenuado (6,2:1)       | `--muted` / `--secundario`          | `#5f5c6c`            |
| Borde                        | `--border` / `--linea`              | `#dedce2`            |
| Acción y selección (6,3:1)   | `--accent` / `--mp-ala`             | `#0960a0`            |
| Titular y azul profundo      | `--accent-deep` / `--mp-noche`      | `#023453`            |
| Mar                          | `--sea` / `--mp-claro`, `--mp-cian` | `#2d92fa`, `#5eceff` |
| Lo recomendado (solo marcas) | `--pick` / `--mp-naranja`           | `#da4200`            |
| Sol y arena                  | `--sun` / `--mp-melocoton`          | `#ffb068`            |
| Monte                        | `--mountain` / `--mp-liquen`        | `#847f10`            |

- **El naranja marca lo recomendado** y nada más: el aro del mejor marcador, el puesto 1
  de la lista y el halo de la nota del veredicto. En el dibujo solo aparece en la mitad que gana.
  Sobre papel da 4,2:1: no se usa como texto de cuerpo ni como fondo de texto blanco.
- **El papel de la base es un blanco cálido**, no un fondo arena. Viene con la paleta que
  pidió Miguel (2026-12-25) y sustituye al blanco frío anterior; la regla contra el
  fondo crema saturado sigue en pie.
- **Escalas del mapa y de la lista** (`src/lib/ui/format.ts`, en OKLCH):
  **puntuación**, de cian claro a azul noche (`scoreColor`; más intenso = mejor, anclada
  al rango real de notas ≈35–90, con un salto corto en el centro para que el texto de
  encima sea siempre tinta o blanco a más de 4,5:1, `scoreInk`); **agua**, una escala de azules
  normalizada sobre el rango del día, con el mismo salto (`waterColor`, `waterInk`); **ocaso**, del melocotón al naranja
  (`sunsetColor`); **viaje** usa la puntuación.
- El color nunca es el único portador: el veredicto se nombra y cada nota lleva su número.

## El dibujo

`src/components/Scene.tsx` es una escena en SVG partida en dos por un corte inclinado con
una línea de papel. A la izquierda, la playa: cabo con faro, islas, ría con velero y dos
bateas, arena, sombrilla y toalla. A la derecha, el monte: sierras, valle, árboles, sendero
punteado, piedras y banderín. Es el primer dibujo a mano sin el martín pescador, que
Miguel pidió quitar (2026-12-26). Es decorativa (`aria-hidden`); el consejo se lee en el
titular.

- **El consejo decide qué mitad lleva el color** (`data-tone` de cada mitad). La que gana
  va a todo color y tiene el sol. La que pierde va en gris sin tinte (`--gris-luz`,
  `--gris-sombra`), con poco contraste y sin velero, sombrilla, banderín ni olas. Con
  empate, las dos en color y el sol sobre el corte. Sin opciones cerca, las dos en gris y
  sin sol.
- **La previsión del destino recomendado decide el cielo** (`data-sky`, función pura
  `sceneSky` en `src/lib/ui/scene.ts`): claro, nubes (cubierto ≥ 60 % o lluvia ≥ 30 %) o
  lluvia (≥ 50 %). Nubes y lluvia se pintan en la mitad que gana. Con lluvia no hay sol
  ni sombrilla.
- **Recorte**: centrado (`xMidYMax slice`), para que el corte se vea siempre. Por debajo
  de 560 px cada paisaje se arrima al corte (`.s-shift`) y así faro y cima siguen a la
  vista. El cielo de arriba es prescindible.
- **Marca**: `Mark.tsx` y `public/favicon.svg` no cambian (sol, monte, mar, arena).
  `public/img/og.png` es la escena de empate en 1200×630 con el título. Se saca a mano
  con Playwright y no hay guion en el repo: si el dibujo cambia, hay que rehacerla.
- Colores y estados viven en `src/styles/scene.css`, siempre por token.

## Typography

Eje de contraste serif + sans (no dos sans parecidas):

- **Display**: `Newsreader` (serif variable) para el veredicto. `letter-spacing` negativo, `text-wrap: balance`.
- **Cuerpo/UI**: `Hanken Grotesk` + `system-ui`.
- Sin gradient-text. Énfasis por peso y tamaño, no por degradado.

## Components

- **Orden de la página**: cabecera (marca, título y conmutador ES/GL) → dibujo de borde a
  borde → hoja del consejo, montada sobre el borde inferior del dibujo → controles →
  ajustes plegados → mapa con su ficha y lista → metodología → pie.
- **Hoja del consejo**: a la izquierda la entradilla y el titular en Newsreader; a la
  derecha el destino recomendado (la nota en su color, el nombre y los datos del día) y
  las notas legibles: el margen y la desventaja estacional de la playa. Bajo el titular
  puede aparecer el aviso de previsión no actualizada o calculada el día anterior. El
  texto va siempre sobre superficie lisa, nunca sobre el dibujo.
- **Controles**: rejilla de tres columnas (base, modo, tiempo de viaje) a 40 px de alto.
  **En el móvil van plegados** en un `<details>` cuyo resumen dice lo elegido (base, modo
  y minutos): así el dibujo, el consejo y el mejor destino llenan la primera pantalla. Medido a
  390×844: el destino acaba a 433 px un día normal y a 655 px en el caso que más ocupa
  (empate, con aviso de previsión y en gallego). En
  pantalla ancha la barra va siempre abierta y el resumen no se pinta.
- **Ajustes plegados**: pesos y ruta ideal, en un `<details>` cerrado por defecto (se
  abre solo si el enlace trae ajustes propios). Metodología usa el mismo plegable.
- **Mapa y ficha**: las pestañas Playas/Rutas y la métrica del mapa van en una misma
  barra, encima del mapa. Debajo del mapa, la ficha del destino elegido. La base del mapa
  es gris (estilo Positron de OpenFreeMap): el color queda para los marcadores.
- **Jerarquía en el mapa**: solo los diez mejores llevan pastilla con su dato. El resto
  son puntos pequeños, grises con la nota y el viaje (ahí el color no distingue) y con
  la escala del día en agua y ocaso. Un punto se abre como pastilla al pasar por encima,
  con el foco o al elegirlo. Cada marcador se anuncia con el nombre del destino.
- **Marcadores**: pastilla con el dato elegido; fondo y texto, de la escala de esa
  métrica. El recomendado lleva aro naranja; el activo, borde de tinta. La base es una
  estrella sobre tinta. Cuando se pisan, el mejor puntuado queda encima.
- **Lista**: una sola superficie con divisores: puesto, nombre con sus datos y, a la
  derecha, la nota en su color. El primero lleva el puesto en naranja. En pantalla ancha
  la lista ocupa el alto del mapa y su ficha y se desplaza por dentro, así las tres cosas
  quedan a la vez en pantalla; en el móvil va entera, debajo.
- **Controles de peso**: escala 1–5 con círculos numerados (`RatingControl`), navegable
  por teclado, con una ⓘ que explica cada factor.
- **Etiquetas**: minúscula natural, pequeñas y `--muted`.

## Layout & Motion

- Métricas: `--radius 14px`, `--radius-lg 22px`, `--gap 18px`, `--maxw 1200px`.
- La página va a todo el ancho y el contenido en `.wrap`: el dibujo llega de borde a
  borde sin sacar nada de su caja (sin `100vw`, que desborda con barra de desplazamiento).
  Por encima de 1900 px de ancho el dibujo deja de crecer y queda centrado.
- Escala de z-index semántica (`--z-sticky/-overlay/-marker`), sin 999.
- Motion intencional y discreto (`--ease-out`). El dibujo no se mueve.
  Con `prefers-reduced-motion` no hay transición (`global.css`).

## Reglas duras (no romper)

Sin fondo arena o crema saturado · sin `border-left` de acento · sin eyebrows en
mayúsculas tracked · sin tarjetas anidadas · sin gradient-text · contraste de texto
≥ 4,5:1 · color siempre por token de la paleta · sin texto encima del dibujo.
