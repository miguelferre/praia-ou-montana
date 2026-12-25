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
- Días: todos los que tienen fichero en el archivo de previsiones, del 2026-06-25 al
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

Pendiente: se rellenan en un commit posterior.
