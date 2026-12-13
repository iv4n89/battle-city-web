# Auditoría de fidelidad de Battle City

La referencia es la copia japonesa identificada en `extract.mjs`. Las comparaciones se hacen sobre el modo clásico de un jugador. El navegador ejecuta TypeScript. Python y py65 se usan fuera del juego para contrastar rutinas del cartucho.

## Qué se ha comprobado

| Área | Comprobación reproducible | Límite |
| --- | --- | --- |
| Campaña | En las 70 fases se comparan el índice del mapa, el contador de dificultad, los 20 tipos de la oleada y la fase siguiente con $F000, $C391, $E42B, $E3B8 y $C259. | No se han completado 70 partidas en paralelo. |
| Puntos | Siete puntuaciones entre 19.500 y 100.000 contrastadas con $D138, incluida la vida única a los 20.000. | Falta comprobar el desbordamiento del marcador y el récord al terminar. |
| Apariciones | 700 entradas de la primera vuelta, incluidas posición, clase, portador y blindaje. | Falta contrastar el fotograma inicial y las salidas ocupadas en partidas completas. |
| Contacto | 2.304 movimientos de un píxel entre dos tanques en campo libre, en cuatro direcciones, con $E181 y $DC97. | Los cruces múltiples se miden por separado. |
| Cruces | 544 situaciones con cuatro enemigos rápidos convergiendo sobre el jugador. Se comparan posición, estado, fase de oruga y consumo de números aleatorios. Otros 84 casos comprueban qué enemigo recibe el impacto entre dos blindados. | Falta combinar varios impactos en una misma imagen y tipos de enemigo distintos. |
| Terreno | 5.184 casos contra $E604. Se combinan las 16 máscaras de ladrillo, acero y agua a ambos lados, cuatro direcciones, dos profundidades y dos potencias. Se comprueban los bloques restantes, el impacto y las dos señales de sonido. | La prueba aísla un disparo cada vez. |
| Proyectiles | 416 posiciones en vuelo libre y 529 posiciones de impacto alrededor del jugador. | Queda contrastar el orden de resolución con múltiples proyectiles simultáneos. |
| Destrucción | 768 imágenes de 4 tipos por 4 huecos durante 48 imágenes. Se compara si el hueco sigue ocupado, el gráfico de puntos y cuándo se libera. | No se compara cada píxel de la explosión ni la destrucción por granada. |
| Reaparición | 17.216 imágenes de estrella, control y escudo en 64 fases del reloj. | Se omite la escritura de terreno en $E3AD. |
| Bonificaciones | 1.536 combinaciones de los seis objetos, cuatro grados de mejora y 64 fases de reloj con $E972. Se comprueban puntos, vidas, mejoras, temporizadores y efectos sobre un enemigo activo y otro en aparición. | No cubre todas las interacciones con disparos simultáneos. |
| Enemigos | 9.010 decisiones con las mismas entradas y bytes aleatorios. | Las rutas de una partida real dependen también del orden de actualización y de la RAM. |
| Imagen | Los dos rótulos de ladrillo coinciden en sus 960 celdas cada uno. Los patrones, atributos y tres bancos de color del terreno salen del cartucho. | La conversión RGB, los indicadores, el recuento y la pausa tienen diferencias. |
| Audio | 2.800 pasos de las 28 secuencias antes de la mezcla. | Faltan la comparación de la señal de salida y la sincronización de música y efectos simultáneos. |

## Comparación sin inyectar memoria

Con `--native` el motor lee su propio estado. El programa de referencia solo proporciona los datos para comprobar el resultado. Ambas ejecuciones empiezan con los registros del generador a cero. La comparación cubre una espera y un avance con disparos en cada uno de los 35 mapas. Coinciden los 120 primeros fotogramas de cada escenario, 8.400 en total, con 5.491 extracciones aleatorias. En la fase 1 ambos recorridos coinciden hasta el fotograma 256. La primera diferencia aparece al consultar $00 en los fotogramas 257 y 258 respectivamente.

```sh
for caso in idle fire
do
  python replay.py "$ROM" --native --case "$caso" --limit 120 --sweep
  python replay.py "$ROM" --native --case "$caso" --limit 256
done
```

El recuento utiliza la cuadrícula de 256 × 240 y la tipografía del cartucho. En cinco combinaciones de bajas, `verify.py` compara con $CCD4 las cifras por clase, el total, los instantes de solicitud de sonido y la duración. La prueba omite la configuración de vídeo y la mezcla de audio. Los accesos rápidos siguen disponibles bajo el total.

## Comparación continua con operandos de referencia

Con py65 1.2.0 y Node 24, define `ROM` con la ruta de la copia admitida y ejecuta estos escenarios desde la raíz.

```sh
python replay.py "$ROM"
python replay.py "$ROM" --case fire --sweep
python replay.py "$ROM" --case idle --stage 35
python replay.py "$ROM" --case defeat
for fase in 1 17 24 28 32 35
do
  python replay.py "$ROM" --case turns --stage "$fase"
  python replay.py "$ROM" --case crossing --stage "$fase"
done
```

| Escenario | Fase | Imágenes | Final observado |
| --- | --- | ---: | --- |
| patrol | 1 | 547 | Movimiento de ida y vuelta, giro y destrucción de la base |
| fire | 1 a 35 | 28.000 | 800 imágenes de avance y disparo en cada mapa |
| idle | 35 | 1.000 | Fin de la espera |
| defeat | 1 | 2.657 | Pérdida de la última vida sin pulsar botones |
| turns | 1, 17, 24, 28, 32, 35 | 4.680 | Cambios de sentido, giros y frenadas |
| crossing | 1, 17, 24, 28, 32, 35 | 8.640 | Avance y fuego en varias direcciones. En 32 y 35 se pierde la base |

Son 50 secuencias con 45.524 imágenes. Las fases 17, 24, 28 y 32 contienen hielo. Se compara también el contador de deslizamiento y la fase de las orugas del jugador activo, incluso después de perder una vida.

Para otra secuencia usa `--inputs mando.json` con una lista de enteros, uno por fotograma. Suma 128 para derecha, 64 para izquierda, 32 para abajo, 16 para arriba y 1 o 2 para los botones de disparo. Un disparo se solicita al pulsar. Para repetirlo intercala un fotograma sin ese botón. Start y Select quedan fuera de la simulación. La opción `--trace prueba.trace.json` guarda una traza local nueva que Git ignora.

El programa original inicializa el mapa y ejecuta $C2E6 con un reloj controlado. Se sustituye la espera de vídeo y se registran el índice de memoria, el operando leído en $D45E y el resultado de $D44D. El motor nativo recibe las mismas entradas y el operando de RAM. Calcula por su cuenta el índice y el resultado de cada extracción y se comparan ambos. El resultado original solo se usa como referencia. Se comprueban posición y orientación del jugador, vidas, protección, mejora, puntos, reservas, posiciones y estados de enemigos, proyectiles en vuelo, bloques sólidos, base, objeto, consumo de aleatoriedad y desenlace. La primera discrepancia de cada campo se imprime con el fotograma y ambos valores. El proceso termina con error si detecta diferencias.

La prueba empieza al entrar en la fase y termina al decidirse el resultado o agotarse los mandos. No incluye el arranque completo de la consola, vídeo, señal sonora, menús ni recuento final. La RAM de partida se inicializa de forma controlada. Las coincidencias solo se aplican a los escenarios y campos medidos.

## Pendientes para cerrar la comparación

1. **Memoria de trabajo.** Durante la partida el motor calcula $D44D con el reloj y una representación parcial de la página cero. Falta completar los registros temporales, los efectos y el estado de los proyectiles para extender las comparaciones independientes a partidas completas.
2. **Partidas completas.** Probar recorridos con giros y frenadas sobre hielo, interacciones con agua y bosque, recogidas encadenadas, la transición 35–36 y el reinicio 70–1. Verificar los últimos segundos de actividad durante la transición final. El port congela parte de la simulación.
3. **Presentación y sonido.** Comparar capturas nativas de 256 × 240, cambios de paleta, pantalla de récord, demostración automática, editor original, pausa y recuento. Comparar también los instantes de inicio y corte de cada canal de sonido.
4. **Segundo jugador.** La opción cooperativa original, sus reglas compartidas y el modo en línea siguen pendientes. La segunda fila del menú abre actualmente la vista 3D.

La cámara libre, la geometría de los enemigos, los controles táctiles, la pantalla completa y los accesos rápidos son adaptaciones intencionadas. Su comportamiento se prueba por separado.

## Cómo repetir la auditoría

Tras instalar las dependencias del README y py65 1.2.0, define `ROM` con la ruta de la copia admitida y ejecuta desde la raíz del proyecto los comandos siguientes.

```sh
npm run extract -- "$ROM"
ROM="$ROM" npm test
python verify.py "$ROM"
npm run offline
```

Las pruebas de Node requieren la variable `ROM` para incluir los casos de extracción. El verificador compara el archivo local recién generado con el programa original. Ni el archivo de datos ni el HTML autónomo se guardan en Git.
