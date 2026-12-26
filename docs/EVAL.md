# EVAL.md — ¿acierta el consejo?

Protocolo escrito el 2026-12-25 **antes** de calcular ningún veredicto histórico. El
commit que añade este fichero es anterior al que añade los resultados: el orden queda
en el historial de git. Los resultados van al final, en «Resultados».

## Qué se mide y qué no

La web da cada día un consejo (PLAYA, MONTAÑA o «buen día para ambas») con la previsión
de Open-Meteo. Se mide si ese consejo **sobrevive al tiempo que hizo de verdad**: se
recalcula el consejo con el mismo motor, cambiando la previsión por lo observado en las
estaciones de MeteoGalicia, y se comparan los dos.

No se mide si el día salió bien para quien fue. Para eso haría falta que alguien lo
apuntase. Tampoco se mide si los pesos del motor son los correctos.

## Unidad y periodo

- Un caso = un día por una base preset (Santiago, Esteiro, Sanxenxo).
- Días: todos los que tienen resumen de previsión (`data/forecast-summary/`), del 2026-06-25 al
  2026-12-24. El 25-12 queda fuera: su observación diaria no está cerrada.
- Preferencias por defecto (`defaultPrefs()`): modo automático, 90 min de viaje máximo,
  pesos por defecto, ruta ideal de 10 km y 400 m.
- Motor: el código real (`plan()` de `src/lib/planner`), no una copia. Fecha del cálculo:
  las 09:00 de Madrid de ese día.
- Catálogo: el de hoy (`public/data/catalog`). El de cada día no se conserva.

## Los dos brazos

1. **Consejo emitido**: `plan()` con la previsión archivada de ese día.
2. **Consejo de referencia**: `plan()` con la misma previsión, sustituyendo lo que se
   puede observar:
   - `tempMaxC` ← temperatura máxima de la estación (`TA_MAX_1.5m`), redondeada como
     hace la ingesta.
   - `precipProb` ← 100 si llovió 1 mm o más (`PP_SUM_1.5m`); 0 si llovió menos.
   - `nubosidad` ← 100 − insolación (%) si la estación da insolación diaria en
     porcentaje; si no la da, se deja la de la previsión.
   - `vientoKmh`, `tempAguaC`, oleaje, UV, horas de sol y tiempo de viaje: **iguales en
     los dos brazos**. El viento de las estaciones (media diaria o racha) no es
     comparable con el de Open-Meteo (máximo de las medias horarias a 10 m), y las
     estaciones de tierra no miden el agua.

Solo se usan observaciones con código de validación 1 o 5 y valor distinto de −9999.

## Estaciones

- Playas: la previsión es una por concello (punto = primera playa del concello en el
  catálogo). Estación = la más cercana a ese punto, a 15 km o menos y a 200 m de
  altitud o menos.
- Rutas: estación más cercana al inicio de la ruta, a 15 km o menos, sin filtro de
  altitud (el catálogo no guarda la altitud del inicio).
- Un destino entra en un día solo si ese día tiene previsión archivada **y** su
  estación tiene temperatura y lluvia válidas. Los dos brazos usan exactamente el mismo
  conjunto de destinos. Los destinos que no entran se quitan del catálogo en los dos
  brazos, para que ninguno puntúe con clima neutro.
- Un caso entra si, con ese conjunto, quedan al menos una playa y una ruta a 90 min o
  menos de la base.

Como comprobación, se calcula también el consejo emitido con **todos** los destinos que
tenían previsión ese día (lo más parecido a lo que enseñó la web) y se cuenta cuántos
casos difieren del consejo emitido con el conjunto reducido.

## Qué es acertar

- **Acierto estricto (medida principal)**: el consejo emitido es igual al de referencia,
  con tres clases: playa, montaña, ambas.
- **Acierto útil (secundaria)**: no hay contradicción. Falla solo si uno dice playa y el
  otro montaña; «ambas» frente a playa o montaña cuenta como acierto.
- **Destino (descriptiva)**: el destino recomendado en el consejo emitido (el primero
  de la clase ganadora; en «ambas», la mejor playa) sigue entre los cinco primeros de
  su lista con lo observado.

## Reglas simples con las que se compara

Todas predicen el consejo de referencia del día D y se puntúan con las mismas dos
medidas. Solo usan lo que se sabía la mañana de D.

- **Ayer**: el consejo de referencia de D−1, misma base.
- **Mes**: el consejo de referencia más frecuente en los 30 días anteriores a D, misma
  base (empate: el más reciente).
- **Siempre lo mismo** (cota optimista, usa todo el periodo, también días futuros): la
  clase más frecuente de todo el periodo, misma base. Favorece a la regla; se da para
  saber cuánto se acierta sin mirar el tiempo.

La comparación se hace sobre los casos en los que las reglas «ayer» y «mes» tienen
valor (D−1 con caso válido y al menos 7 días previos). El motor se da también sobre
todos los casos.

## Cómo se decide

- El motor **aporta** si su acierto estricto supera al de la mejor regla simple y el
  intervalo del 95 % de la diferencia no incluye el cero.
- Intervalo: bootstrap por bloques de 7 días consecutivos (2.000 remuestreos, semilla
  fija 20261225). Se remuestrean días, no casos: las tres bases del mismo día van
  juntas, porque comparten el tiempo.
- Si el intervalo incluye el cero, se escribe «no demostrado». Si el motor queda por
  debajo, se escribe así.

## Qué se entrega

- Recuento por clase de cada brazo y matriz de confusión (emitido frente a referencia).
- Acierto estricto y útil del motor y de cada regla, con la diferencia y su intervalo.
- Lo mismo separado por base, por periodo (25-06 a 30-09; 01-10 a 24-12) y por hora de
  generación de la previsión (hasta las 08 UTC; desde las 12 UTC; la hora es la del
  commit que añadió el fichero).
- Número de casos, días, destinos y estaciones que entran, y cuántos quedan fuera.

## Límites conocidos de antemano

- La referencia no es la verdad: es el mismo motor con otra entrada. Mide estabilidad
  del consejo frente al error de la previsión.
- La estación no está en la playa ni en el monte. La distancia y la altitud añaden
  diferencia que no es error de la previsión; el acierto medido es una cota baja.
- Lluvia observada (sí o no) y probabilidad prevista (0 a 100) no son la misma
  magnitud: el brazo de referencia es más extremo en ese factor.
- Viento y agua no se observan: los errores de esos factores no se ven.
- Una previsión generada a mediodía ya conoce la mañana. Por eso se separa por hora.
- Un solo semestre, días correlacionados: pocos puntos de diferencia no prueban nada.
- Si una clase domina, acertar es fácil. Por eso se dan las reglas simples.

## Cómo repetirlo

```
python scripts/eval/fetch_observations.py     # baja estaciones y diarios (sin clave)
npx tsx scripts/eval/verdict_history.ts       # consejo emitido y de referencia por caso
python scripts/eval/score.py                  # tablas e intervalos
```

## Resultados

Calculados el 2026-12-25 con el protocolo de arriba, sin cambiarlo. Cifras completas en
`data/eval/results.json`; casos uno a uno en `data/eval/cases.json`.

### Qué entra

- 179 días con fichero (faltan el 18-11, el 01-12, el 02-12 y el 15-12) por 3 bases:
  **537 casos**, todos válidos. 507 son comparables con las reglas simples.
- 1.133 de 1.168 destinos (919 de 954 playas y las 214 rutas) y 98 estaciones. Las 35
  playas que faltan no tienen estación a 15 km o menos y 200 m o menos de altitud.
- El 21 % de los destinos-día no tiene insolación: ahí la nubosidad es la prevista en
  los dos brazos.
- El consejo con el conjunto reducido es igual al de «la web» en 536 de 537 casos.

### Resultado principal

| Sobre los 507 casos comparables | Acierto estricto | Acierto útil |
| ------------------------------- | ---------------- | ------------ |
| **Consejo de la web**           | **91,5 %**       | 100 %        |
| Regla «ayer»                    | 85,0 %           | 100 %        |
| Regla «mes»                     | 79,1 %           | 99,2 %       |
| Regla «siempre lo mismo»        | 48,5 %           | 86,2 %       |

- Diferencia con la mejor regla («ayer»): **+6,5 puntos, intervalo del 95 % de 3,3 a
  10,3**. No incluye el cero: según el criterio fijado, el motor **aporta**.
- Sobre los 537 casos, el acierto estricto del consejo es del 91,1 %.
- En ningún caso el consejo dijo playa y lo observado montaña, ni al revés. Todos los
  fallos son de un escalón: playa o montaña frente a «ambas». Por eso el acierto útil
  es del 100 % y no distingue al motor de la regla «ayer».
- El destino recomendado sigue entre los cinco primeros con lo observado en el 87,9 %
  de los casos.

Matriz de confusión, 537 casos (filas: consejo emitido; columnas: con lo observado):

|             | Playa | Montaña | Ambas | Total |
| ----------- | ----- | ------- | ----- | ----- |
| **Playa**   | 60    | 0       | 4     | 64    |
| **Montaña** | 0     | 249     | 21    | 270   |
| **Ambas**   | 17    | 6       | 180   | 203   |
| Total       | 77    | 255     | 205   | 537   |

El consejo se queda corto con la playa: en 17 casos dijo «ambas» y con lo observado
habría dicho playa, frente a 4 al revés. Cuadra con la previsión de temperatura máxima, que
sale 0,4 °C baja en el piloto del 2026-12-25.

### Desgloses

Acierto estricto sobre los casos comparables de cada grupo. «Mejor regla» es la que más
acierta en ese grupo.

| Grupo                     | Casos | Consejo | Mejor regla        | Diferencia (IC 95 %) | Lectura       |
| ------------------------- | ----- | ------- | ------------------ | -------------------- | ------------- |
| 25-06 a 30-09             | 273   | 87,2 %  | ayer, 77,3 %       | +9,9 (4,9 a 15,6)    | aporta        |
| 01-10 a 24-12             | 234   | 96,6 %  | ayer, 94,0 %       | +2,6 (0,0 a 6,4)     | no demostrado |
| Base Santiago             | 169   | 89,3 %  | mes, 82,8 %        | +6,5 (0,0 a 14,5)    | no demostrado |
| Base Esteiro              | 169   | 94,7 %  | ayer, 89,9 %       | +4,7 (1,1 a 9,2)     | aporta        |
| Base Sanxenxo             | 169   | 90,5 %  | ayer, 84,6 %       | +5,9 (−0,6 a 13,7)   | no demostrado |
| Generada hasta las 08 UTC | 168   | 87,5 %  | mes, 80,4 %        | +7,1 (−1,1 a 17,5)   | no demostrado |
| Generada de 09 a 11 UTC   | 201   | 91,5 %  | ayer, 84,1 %       | +7,5 (0,0 a 14,7)    | no demostrado |
| Generada desde las 12 UTC | 138   | 96,4 %  | ayer y mes, 92,8 % | +3,6 (0,0 a 12,2)    | no demostrado |

### Cómo leerlo

- **Con la previsión, el consejo coincide con el del tiempo real en 9 de cada 10
  casos** (un caso es un día para una base) y nunca se equivoca de polo. Mejora a repetir el consejo de ayer en 6,5 puntos.
- **La ventaja está en verano.** De julio a septiembre el consejo cambia de un día a
  otro y la previsión ayuda (+9,9). De octubre a diciembre casi siempre toca montaña:
  repetir lo de ayer acierta el 94 % y la ventaja del motor no se puede demostrar.
- **Por grupos pequeños no se puede afirmar casi nada.** En seis de los ocho desgloses
  el intervalo toca el cero.
- **La hora no se puede separar de la estación.** 45 de los 47 días generados desde las
  12 UTC son de otoño y 60 de los 63 generados hasta las 08 UTC son de verano. El 96 %
  de la tarde no prueba que una previsión tardía acierte más.
- **El listón es bajo por construcción.** Viaje, agua, horas de sol y la desventaja de
  invierno son iguales en los dos brazos, así que buena parte del consejo no depende
  de la previsión. La medida dice que el error de la previsión rara vez cambia el
  consejo. No dice que el consejo sea bueno para quien va.
- Del 25-06 al 01-07 solo 5 rutas tenían previsión: esos 21 casos comparan pocas rutas.
- Los ficheros del 25-06, el 02-07 y el 16-12 se modificaron después de su alta; se usa
  la versión guardada.

### Qué falta para saber si el consejo es bueno

1. Guardar el consejo que se da cada día. Hecho desde este cambio:
   `data/eval/verdict-log.jsonl` (hoy y mañana, con la hora de generación; una línea
   por base y por ejecución de la ingesta, así que un día puede tener varias).
2. Repetir esta medición con un año entero: un semestre no cubre la primavera.
3. Apuntar algunos días si el plan salió bien. Es lo único que mide el acierto de
   verdad, y no se puede automatizar.
