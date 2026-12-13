# Auditoría de fidelidad de Battle City

La referencia es la copia japonesa identificada en `extract.mjs`. Las comparaciones se hacen sobre el modo clásico de un jugador, salvo donde se indica cooperativo. El navegador ejecuta TypeScript. Python y py65 se usan fuera del juego para contrastar rutinas del cartucho.

## Qué se ha comprobado

| Área | Comprobación reproducible | Límite |
| --- | --- | --- |
| Cooperativo local | Se contrastan las dos apariciones, el último hueco de enemigo, los 35 intervalos entre apariciones, 92 contactos entre compañeros y cinco recuentos con las rutinas de la ROM. | Falta comparar partidas completas con dos mandos. |
| Campaña | En las 70 fases se comparan el índice del mapa, el contador de dificultad, los 20 tipos de la oleada y la fase siguiente con $F000, $C391, $E42B, $E3B8 y $C259. | No se han completado 70 partidas en paralelo. |
| Puntos | Siete puntuaciones entre 19.500 y 100.000 contrastadas con $D138, incluida la vida única a los 20.000. | Falta comprobar el desbordamiento del marcador. |
| Apariciones | 700 entradas de la primera vuelta, incluidas posición, clase, portador y blindaje. | Falta contrastar el fotograma inicial y las salidas ocupadas en partidas completas. |
| Contacto | 2.304 movimientos de un píxel entre dos tanques en campo libre, en cuatro direcciones, con $E181 y $DC97. | Los cruces múltiples se miden por separado. |
| Cruces | 544 situaciones con cuatro enemigos rápidos convergiendo sobre el jugador. Se comparan posición, estado, fase de oruga y consumo de números aleatorios. Otros 84 casos comprueban qué enemigo recibe el impacto entre dos blindados. | Falta combinar varios impactos en una misma imagen y tipos de enemigo distintos. |
| Terreno | 5.184 casos contra $E604. Se combinan las 16 máscaras de ladrillo, acero y agua a ambos lados, cuatro direcciones, dos profundidades y dos potencias. Se comprueban los bloques restantes, el impacto y las dos señales de sonido. | La prueba aísla un disparo cada vez. |
| CONSTRUCTION | Se comprueban las 676 celdas de fondo de 8 × 8 y 444 fotogramas de movimiento, repetición, pintura, cambio de pieza y parpadeo con $C0EA. | La paleta táctil, la vista 3D y la selección de mapas son extensiones. |
| Combate 3D | En las 35 fases se comparan 800 pasos de avance y disparos por fase entre las dos vistas. Se comprueban posición del jugador, proyectiles, enemigos, daño en ladrillos, puntos y desenlace. También se prueban velocidad, pasos estrechos y deslizamiento en hielo. | Es una comparación entre vistas con entradas equivalentes. En 3D se puede mantener pulsado para repetir el disparo. |
| Dirección | Se contrastan las cuatro direcciones con $E08C y se prueban las 16 combinaciones de orientación anterior y dirección solicitada. | En 3D cada pulsación lateral gira 90° en 13 pasos. Solo la cámara pasa por ángulos intermedios. La marcha atrás conserva el rumbo y la dirección de disparo. El modo clásico mantiene sus controles absolutos. |
| Proyectiles | 416 posiciones en vuelo libre y 529 posiciones de impacto alrededor del jugador. | Queda contrastar el orden de resolución con múltiples proyectiles simultáneos. |
| Destrucción | 768 imágenes de 4 tipos por 4 huecos durante 48 imágenes. Se compara si el hueco sigue ocupado, el gráfico de puntos y cuándo se libera. | No se compara cada píxel de la explosión ni la destrucción por granada. |
| Reaparición | 17.216 imágenes de estrella, control y escudo en 64 fases del reloj. | Se omite la escritura de terreno en $E3AD. |
| Bonificaciones | 1.536 combinaciones de los seis objetos, cuatro grados de mejora y 64 fases de reloj con $E972. Se comprueban puntos, vidas, mejoras, temporizadores y efectos sobre un enemigo activo y otro en aparición. | No cubre todas las interacciones con disparos simultáneos. |
| Enemigos | 9.010 decisiones con las mismas entradas y bytes aleatorios. | Las rutas de una partida real dependen también del orden de actualización y de la RAM. |
| Imagen | Los dos rótulos de ladrillo coinciden en sus 960 celdas cada uno. Se comparan 4.542.720 índices de color de fondo con la tabla de nombres, los atributos y los gráficos del cartucho. Son 35 fases de 208 × 208 píxeles con tres paletas de agua y la primera salida enemiga ya despejada. | Se aísla el fondo inicial. Faltan los sprites, la conversión RGB y las capturas completas. |
| Indicadores | Se comparan las dos columnas de la derecha con las escrituras de $C7C8 a $C8C0 en 230 estados. Se prueban las 70 fases con 1, 3 y 11 vidas y el vaciado de la reserva. | Un jugador. |
| Pausa y derrota | Se contrastan las posiciones, patrones y atributos de los sprites durante 256 fotogramas de $C8F9 y otros 256 de $C972. | Se parte de una fase fija del reloj. Las opciones y los botones táctiles son añadidos. |
| Récord | Se verifican seis comparaciones de $D97D y las 960 celdas de cuatro puntuaciones con $C44B y $D951. | Queda medir la fase inicial del cambio de paleta y la mezcla de los tres canales. |
| Demostración | `python attract.py juego.nes --check` ejecuta la preparación de $C3B5 y reproduce las llamadas de $C41D. Compara los gráficos, los cambios de fondo y los sprites de 3.041 fotogramas con `demo.json`. | Se repite una ejecución controlada, sin sonido. Se omiten los límites de sprites por línea y las variaciones del reloj de la consola. |
| Audio | 2.812 pasos de las 28 secuencias y 1.410 pasos de $EA7E en seis escenas con prioridades, pausas, reinicios y cambios de motor. Se comparan los registros enviados, los silencios y las notas mantenidas en cada canal. | Se programan las mismas solicitudes en ambas pruebas. Falta comparar la señal de salida de Web Audio con la consola y los tiempos de solicitud en partidas completas. |

## Comparación sin inyectar memoria

La revisión anterior omitía las rutinas de dibujo de proyectiles y tanques del bucle de juego. Al incluirlas cambió la primera lectura aleatoria del recorrido de patrulla que depende del búfer de sprites, en el fotograma 67. Por eso las duraciones de algunos recorridos y sus huellas han cambiado. La referencia ejecuta ahora $E0D8 y $DEA6 tras $E23B. Prepara las entradas de la paleta con $D50E y el búfer de sprites con $DA93. Se fija una fase inicial reproducible con $0D a cero, $0E a 4 y $6E a 32. La fase tras recorrer los menús en una consola real puede ser distinta.

El modo clásico usa la misma lectura de mando en las pruebas y en el navegador. El botón mantenido se conserva en $06 y los flancos de pulsación en $08. La prueba de doble disparo comprueba que una segunda pulsación independiente traslada el proyectil anterior a la ranura 8.

La comparación independiente es la predeterminada. Se inicializan a cero los registros del generador en ambos motores. La primera vuelta del índice de memoria ya conserva los datos de las consultas al mapa, las orugas, las oleadas, los objetos y los proyectiles. El motor calcula estos valores durante la partida. El navegador no carga trazas de la NES.

En la fase 1, el recorrido sin pulsaciones coincide hasta la pérdida de la última vida en el fotograma 2.357, con 9.376 extracciones aleatorias. El recorrido de patrulla termina al perder la base en el fotograma 547. El de avance y disparo coincide hasta agotar sus 800 entradas.

El recuento utiliza la cuadrícula de 256 × 240 y la tipografía del cartucho. En cinco combinaciones de bajas, `verify.py` compara con $CCD4 las cifras por clase, el total, los instantes de solicitud de sonido y la duración. La prueba omite la configuración de vídeo y la mezcla de audio. Los accesos rápidos siguen disponibles bajo el total.

## Reproducción de las 50 secuencias independientes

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
| defeat | 1 | 2.357 | Pérdida de la última vida sin pulsar botones |
| turns | 1, 17, 24, 28, 32, 35 | 4.680 | Cambios de sentido, giros y frenadas |
| crossing | 1, 17, 24, 28, 32, 35 | 6.758 | Avance y fuego en varias direcciones. En 17, 28, 32 y 35 se pierde la base |

Coinciden los campos medidos en los 43.342 fotogramas de las 50 secuencias, incluidas 151.694 extracciones aleatorias. Seis recorridos llegan a un desenlace y 44 agotan sus entradas. Las fases 17, 24, 28 y 32 contienen hielo. Se compara también el contador de deslizamiento y la fase de las orugas del jugador activo, incluso después de perder una vida.

Para otra secuencia usa `--inputs mando.json` con una lista de enteros, uno por fotograma. Suma 128 para derecha, 64 para izquierda, 32 para abajo, 16 para arriba y 1 o 2 para los botones de disparo. Un disparo se solicita al pulsar. Para repetirlo intercala un fotograma sin ese botón. Start y Select quedan fuera de la simulación. La opción `--trace prueba.trace.json` guarda una traza local nueva que Git ignora.

El programa original inicializa el mapa y ejecuta $C2E6 con un reloj controlado. Se sustituye la espera de vídeo y se registran el índice de memoria, el operando leído en $D45E y el resultado de $D44D. El motor nativo recibe las pulsaciones y calcula por su cuenta el índice, el operando y el resultado de cada extracción. Se comparan el índice y el resultado con la referencia. Para aislar errores de lógica se puede usar `--assisted`, que entrega al motor el operando de la NES. Las cifras de esta sección se obtuvieron sin esa opción. Se comprueban posición y orientación del jugador, vidas, protección, mejora, puntos, reservas, posiciones y estados de enemigos, proyectiles en vuelo, bloques sólidos, base, objeto, consumo de aleatoriedad y desenlace. La primera discrepancia de cada campo se imprime con el fotograma y ambos valores. El proceso termina con error si detecta diferencias.

En GitHub Actions, `replay.test.mjs` reproduce los mismos mandos con `game.json` y verifica la duración y el desenlace. Para cada escenario compara una huella SHA-256 con la obtenida del cartucho. Se concatenan las fases en orden ascendente y, por cada fotograma, un byte con el número de extracciones seguido de sus resultados en orden. La comparación detallada de posiciones, terreno y demás campos se ejecuta localmente con `replay.py`.

La prueba empieza al entrar en la fase y termina al decidirse el resultado o agotarse los mandos. No incluye el arranque completo de la consola, vídeo, señal sonora, menús ni recuento final. La RAM de partida se inicializa de forma controlada. Las coincidencias solo se aplican a los escenarios y campos medidos.

## Finales y cambios de fase

En cuatro escenarios preparados justo después de eliminar la oleada, `verify.py` ejecuta la rutina de $C223 a $C253 con el mando en reposo. Se comprueban los 128 fotogramas de espera y el resultado final de vidas, base, potencia y puntos. Se incluye un final limpio, un impacto sobre el jugador, un impacto sobre la base y una estrella. El motor conserva la simulación durante esta espera y aplica el resultado al marcador antes del recuento.

Las pruebas de Node cubren el paso 35 a 36 y el reinicio 70 a 1 con cuatro estrellas y tres objetos temporales recogidos. Comprueban la mejora máxima, el umbral de vida extra, los puntos, la dificultad de la oleada y el reinicio de los efectos. Son pruebas de estado preparado. Ninguna de las 50 secuencias continuas completa una fase con victoria.

## Pendientes para cerrar la comparación

1. **Memoria de trabajo.** Durante la partida el motor calcula $D44D con el reloj y una representación parcial de la página cero. Queda ampliar las pruebas a otras semillas, varios objetos consecutivos, mejoras con dos disparos y estados que sobreviven al cambio de fase.
2. **Partidas completas.** Contrastar una victoria desde el inicio hasta la siguiente fase con los mismos mandos, incluyendo recogidas en movimiento. El port deja el mando en reposo durante los últimos 128 fotogramas tras eliminar la oleada. En la derrota aún congela parte de la simulación.
3. **Presentación y sonido.** Comparar capturas nativas de 256 × 240, cambios de paleta, sincronización de la demostración y el récord, transición del editor a la campaña, entrada y salida de pausa y recuento. Comparar también los instantes de inicio y corte de cada canal de sonido.
4. **Segundo jugador.** En 2 PLAYER se comparten el tablero y la base en un dispositivo. La selección de $CA74 permite seis enemigos y $C3A9 reduce el contador en 20 fotogramas. $DE8E reparte la persecución entre los dos tanques. Queda comparar secuencias largas con dos mandos, la sincronización de apariciones y las colisiones simultáneas. El cooperativo en línea comparte la simulación clásica entre vistas. Cada uno de los dos mandos indica si usa los controles absolutos (2D) o relativos (3D). Se comparan 1.200 pasos con entradas retrasadas y entregas en ráfagas por cada combinación de vistas, tanto iguales como mixtas. Estas pruebas comparan dos instancias del port.

La cámara en primera persona, el juego en red, la geometría de los enemigos, los controles táctiles, la pantalla completa y los accesos rápidos son adaptaciones intencionadas. Su comportamiento se prueba por separado.

## Cómo repetir la auditoría

Tras instalar las dependencias del README y py65 1.2.0, define `ROM` con la ruta de la copia admitida y ejecuta desde la raíz del proyecto los comandos siguientes.

```sh
npm run extract -- "$ROM"
ROM="$ROM" npm test
python verify.py "$ROM"
npm run offline
```

Las pruebas de Node requieren la variable `ROM` para incluir los casos de extracción. El verificador compara el archivo local recién generado con el programa original. La extracción local y el HTML autónomo quedan fuera de Git. El paquete público de Pages se guarda en `game.json`.
