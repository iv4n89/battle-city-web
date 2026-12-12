# Auditoría de fidelidad de Battle City

La referencia es la copia japonesa identificada en `extract.mjs`. Las comparaciones se hacen sobre el modo clásico de un jugador. El navegador ejecuta TypeScript. Python y py65 se usan fuera del juego para contrastar rutinas del cartucho.

## Qué se ha comprobado

| Área | Comprobación reproducible | Límite |
| --- | --- | --- |
| Campaña | En las 70 fases se comparan el índice del mapa, el contador de dificultad, los 20 tipos de la oleada y la fase siguiente con $F000, $C391, $E42B, $E3B8 y $C259. | No se han completado 70 partidas en paralelo. |
| Puntos | Siete puntuaciones entre 19.500 y 100.000 contrastadas con $D138, incluida la vida única a los 20.000. | Falta comprobar el desbordamiento del marcador y el récord al terminar. |
| Apariciones | 700 entradas de la primera vuelta, incluidas posición, clase, portador y blindaje. | Falta contrastar el fotograma inicial y las salidas ocupadas en partidas completas. |
| Contacto | 2.304 movimientos de un píxel entre dos tanques en campo libre, en cuatro direcciones, con $E181 y $DC97. | Quedan cruces de tres o más tanques, giros junto a obstáculos y transiciones del hielo. |
| Proyectiles | 416 posiciones en vuelo libre y 529 posiciones de impacto alrededor del jugador. | El orden de resolución de choques simultáneos, el muestreo alterno de paredes de $E604 y los impactos de esquina requieren trazas. |
| Destrucción | 768 imágenes de 4 tipos por 4 huecos durante 48 imágenes. Se compara si el hueco sigue ocupado, el gráfico de puntos y cuándo se libera. | No se compara cada píxel de la explosión ni la destrucción por granada. |
| Reaparición | 17.216 imágenes de estrella, control y escudo en 64 fases del reloj. | Se omite la escritura de terreno en $E3AD. |
| Enemigos | 9.010 decisiones con las mismas entradas y bytes aleatorios. | Las rutas de una partida real dependen también del orden de actualización y de la RAM. |
| Imagen | Los dos rótulos de ladrillo coinciden en sus 960 celdas cada uno. Los patrones, atributos y tres bancos de color del terreno salen del cartucho. | La conversión RGB, los indicadores, el recuento y la pausa tienen diferencias. |
| Audio | 2.800 pasos de las 28 secuencias antes de la mezcla. | Faltan la comparación de la señal de salida y la sincronización de música y efectos simultáneos. |

## Pendientes para cerrar la comparación

1. **Repetición determinista.** Registrar desde el inicio de fase las entradas de mando y los bytes devueltos por $D44D. Comparar por imagen posiciones, estados, objetos, disparos, terreno, temporizadores, vidas y puntos. Localizar la primera diferencia antes de comparar el resto. El generador del navegador sigue usando `Math.random`.
2. **Partidas completas.** Cubrir en esas trazas el primer mapa, agua, hielo, bosque, base destruida, derrota por vidas, las seis mejoras, la transición 35–36 y el reinicio 70–1. Verificar los últimos segundos de actividad durante la transición final. El port congela parte de la simulación.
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
