# Battle City Web

Prototipo nativo en TypeScript, Canvas y Three.js. Requiere Node 22.12+ y un navegador con WebGL 2 para explorar en primera persona.

[Auditoría de fidelidad, pruebas y diferencias pendientes](FIDELIDAD.md)

## GitHub Pages

Cada envío a `main` ejecuta las pruebas sin ROM y compila con `npm run pages`. El flujo de GitHub Actions publica solo `pages-dist`, con rutas relativas y la copia de `public` deshabilitada. Como configuración inicial hay que elegir **GitHub Actions** en **Settings → Pages → Source**. El flujo también permite un despliegue manual desde Actions.

[Jugar directamente en GitHub Pages](https://iv4n89.github.io/battle-city-web/). El juego carga los 35 niveles sin pedir cuenta ni archivos. Cualquier visitante puede descargar los recursos de `game.json`, incluidos mapas, gráficos, oleadas, reglas y pistas de sonido. La ROM completa queda fuera del repositorio y del despliegue.

La web del grupo puede enlazar a Pages o integrarlo en un iframe con permiso de pantalla completa. El lanzador anterior `Grupo.html` sigue funcionando y tiene prioridad si entrega los datos al iniciar. El acceso restringido de la web del grupo solo protege esa web. Para jugar sin depender de Pages, utiliza el HTML autónomo.

## Uso local

```sh
npm ci
npm run extract -- "/ruta/BattleCity _Japan_.nes"
ROM="/ruta/BattleCity _Japan_.nes" npm test
npm run dev
```

Con la extracción ya hecha, `npm run offline` genera `dist/BattleCity.html` para abrir directamente en el navegador. El HTML incluye mapas y texturas derivados de tu copia. Mantén la ROM, public y dist fuera del repositorio y evita redistribuirlos sin autorización.

## Primera partida

Pulsa una tecla o toca la pantalla para saltar la entrada. Selecciona **1 PLAYER** para jugar en el tablero de 208 × 208 píxeles, **2 PLAYER** para compartir ese tablero en el mismo dispositivo o **1 PLAYER 3D** para la vista en primera persona. Elige la fase con las flechas y pulsa **START** o Enter. **CONSTRUCTION** abre el editor. Defiende el águila al sur del mapa y elimina los 20 enemigos. Empiezas con tres vidas. Los disparos de ambos bandos pueden destruir la base. El agua deja pasar los proyectiles. El acero requiere la mejora máxima.

Los enemigos que parpadean sueltan un objeto al recibir el primer impacto. El casco protege, el reloj congela, la pala refuerza la base, la estrella mejora tu tanque, la granada elimina a los rivales activos y el tanque da una vida. Al alcanzar 20.000 puntos ganas una vida extra una vez por partida. Tras eliminar la oleada quedan 128 fotogramas durante los que los proyectiles en vuelo todavía pueden alcanzar al jugador o destruir la base. Al pasar de nivel conservas vidas, puntos y mejoras permanentes. Tras la fase 35 vuelven los mapas desde el primero con las oleadas y el ritmo de la fase 35. Después de la fase 70 se reinicia el ciclo.

En **CONSTRUCTION** empiezas con un campo vacío y el recinto de ladrillo del águila. Pulsa **START** o Intro para volver a la portada. Elige 1 PLAYER, 2 PLAYER o 1 PLAYER 3D y confirma CONSTRUCTION en el selector de fase. El mapa usa la primera oleada y conserva tus cambios en la defensa. Al ganar pasas a la fase 2. Usa la flecha derecha del selector para jugar la campaña normal.

En el editor, las flechas de la cabecera recorren el diseño libre y los 35 mapas de campaña. **VER 3D** abre una vista sin combate. Cada partida usa una copia del diseño y despeja las salidas cuando aparecen los tanques.

## Cooperativo online en 2D y 3D

1. Ambos eligen **2 PLAYER → ONLINE**. El anfitrión selecciona la fase antes de entrar en ONLINE. **START LOCAL** mantiene la partida clásica en un dispositivo.
2. En **MI VISTA**, pulsa izquierda o derecha, V o toca el selector. Cada jugador elige 2D o 3D de forma independiente antes de conectar. Usad la misma versión del juego.
3. El anfitrión elige **CREAR SALA** y comparte el código de ocho cifras. El invitado elige **UNIRSE CON CÓDIGO**, escribe las cifras y confirma con OK o Intro. La partida empieza al conectar.
4. El anfitrión lleva el tanque amarillo (I) y el invitado el verde (II). Cada uno usa los controles de su vista. En 3D la cámara sigue al compañero si te quedas sin vidas. La pausa es compartida y salir de la partida cierra la sala.

Esta versión admite los mapas de campaña. Para jugar en línea se usa PeerJS Cloud como servicio de señalización y STUN de Google para buscar una ruta directa WebRTC. El anfitrión recibe las pulsaciones y envía a ambos motores la misma pareja de mandos por fotograma. La conexión puede revelar la IP a tu compañero. Comparte el código solo con alguien de confianza. Si la red impide la conexión directa, prueba otra red. Aún faltan un servidor de retransmisión TURN y la reconexión a partidas interrumpidas.

## Controles

Tras unos 11 segundos de inactividad en la portada ya desplegada aparece la demostración de dos tanques. Toca la pantalla o pulsa Intro para volver. El navegador dibuja la secuencia de `demo.json` a 60 fotogramas por segundo. Para regenerarla desde tu copia, instala py65 1.2.0 y ejecuta `python attract.py juego.nes`.

Al terminar la partida, si superas el récord de la sesión (inicialmente 20.000 puntos), verás HISCORE después de GAME OVER. La opción de movimiento reducido del sistema deja fijo el color del rótulo.

La portada, el editor y la pausa se dibujan en el juego. Pulsa **F** o elige **Pantalla completa** en el menú. El navegador requiere una interacción para ocultar sus barras.

- **Sonido** — Pulsa M o usa la opción de sonido en pausa. Web Audio se activa al iniciar una partida.
- **Portada** — Usa el ratón, W/S o las flechas verticales. Cambia de nivel con las flechas horizontales y confirma con Enter.
- **Móvil** — Pulsa una de las cuatro flechas para moverte en 2D o en 3D. Puedes pasar de una flecha a otra sin levantar el dedo y disparar al mismo tiempo con el botón amarillo. Para jugar en el teléfono se recomienda abrir el juego servido por HTTPS en horizontal.
- **Disparo** — Clic izquierdo o barra espaciadora. En 2D se dispara al pulsar y X equivale al segundo botón del mando. En 3D puedes mantener pulsado para repetir el disparo. El tanque dispara en la dirección en la que mira.
- **Clásico 2D** — Flechas o WASD para moverte en cuatro direcciones. En móvil usa la cruceta y el botón de disparo. Pulsa P o toca el icono de pausa para congelar la partida. Para reanudar, toca el tablero o pulsa P o Intro. Para abrir las opciones, toca MENÚ o usa las flechas arriba o abajo.
- **2 PLAYER** — El tanque amarillo usa WASD y Espacio o X. El verde usa las flechas e Intro o Mayús derecha. En pantalla táctil cada jugador tiene una cruceta y un botón de disparo en su lado. Ambos defienden la misma base y conservan vidas, mejoras y puntos por separado. Un disparo del compañero inmoviliza temporalmente al tanque sin escudo, que aún puede disparar. Si uno se queda sin vidas, el otro puede continuar. Al superar la fase, el jugador con más bajas recibe 1.000 puntos si sigue vivo. En caso de empate nadie recibe el premio.
- **Primera persona** — W o ↑ avanza hacia donde miras. S o ↓ da marcha atrás sin cambiar la orientación. Cada toque de A o ← gira 90° a la izquierda y D o → gira 90° a la derecha. Mantener pulsado el giro solo produce un cuarto de vuelta. Puedes mantener el avance durante el giro para salir en la nueva dirección. En móvil usa las flechas curvas para girar. La brújula indica el rumbo junto al minimapa. El ratón sirve para disparar con el botón izquierdo. Pulsa P o el icono de pausa para abrir el menú sin salir de pantalla completa. Esc también puede salir de pantalla completa según el navegador.
- **Editor** — Pinta con el botón izquierdo y borra con el derecho. Mueve el tanque con las flechas. A o B coloca la pieza y las siguientes pulsaciones en la misma casilla avanzan o retroceden en la lista. Mantén A o B mientras te mueves para pintar. También puedes tocar la paleta y arrastrar sobre el tablero, seleccionar con Q/E, pintar con Espacio y borrar con Supr. Usa Av Pág/Re Pág para cambiar de mapa, Mayús+R para restaurar, Intro para preparar la partida y Esc para salir. Las ediciones se conservan hasta recargar la página.

La fuente Press Start 2P se incluye localmente bajo la licencia SIL OFL 1.1.

## Análisis del cartucho

La versión admitida se identifica por SHA-256 en extract.mjs. Cabecera NES 2.0 de 16 bytes, mapper 0, PRG de 16 KiB y CHR de 8 KiB. Los desplazamientos de archivo incluyen la cabecera.

- La rutina en $F000 toma la dirección $F07A (archivo 0x308A) y avanza $5B bytes por nivel. Se leen 35 niveles de campaña. Cada una de las 13 filas contiene siete bytes, con la primera celda en los cuatro bits altos. Se descartan los cuatro bits bajos del último byte.
- La rutina de dibujo en $D80B consulta $DABB para la paleta y $DACB (archivo 0x1ADB) para los cuatro patrones de cada pieza. El fondo comienza en 0x5010. Cada patrón ocupa dos planos de ocho bytes.
- Los índices 0 a 4 son ladrillos y 5 a 9 son acero. En cada grupo aparecen las mitades derecha, inferior, izquierda, superior y la pieza completa. Siguen agua, bosque, hielo y vacío.

- El dibujo de la base inicial en $D37D usa los patrones $C8 y $CA arriba, $C9 y $CB abajo. La rutina que los coloca pone a cero el atributo $23F3. La paleta de fondo 0 en $D565 contiene $0F, $17, $06 y $00. El editor muestra el águila de 16 × 16 con una conversión aproximada a RGB. En el diseño libre se puede pintar encima del águila. Al confirmar se recupera el emblema. En 3D se usa el mismo dibujo recoloreado en dorado y repetido sobre el muro para localizar la base.

Si ya habías generado los recursos, vuelve a ejecutar `npm run extract` con tu archivo antes de compilar para incluir las oleadas, los sprites, las tablas de dirección y la música.

## Comparación con el cartucho

Las siguientes direcciones son de CPU. En esta copia, el desplazamiento de archivo se obtiene restando 0xC000 y sumando 16.

| Rutinas o tablas | Qué se ha trasladado |
| --- | --- |
| $E42B, $E578, $E3CB, $E4EC | Cuatro cantidades y cuatro tipos por nivel, consumidos en orden. Los grupos pueden repetir tipo o tener longitud cero. |
| $E363, $E474, $E477 | Salidas centro, derecha e izquierda. Portadores en las posiciones 4, 11 y 18. |
| $C39C, $DB48 | En solitario, el contador se carga con 190 menos cuatro veces el nivel. Al llegar a cero se intenta crear el siguiente tanque en un hueco libre. |
| $DA73, $DA7B, $DFB6, $E003 | Parejas de sprites de 8 × 16, dirección, orugas y selección de paleta. |
| $E7D1, $E8BA, $E8FA, $E9E2 | Daño al blindaje, puntos, tabla de objetos y efectos. |
| $D725, $D743, $E604, $E910 | Máscaras de cuatro fragmentos de ladrillo, muestreo a ambos lados de la trayectoria y anulación de proyectiles. |
| $DC18, $DC52, $DC7C, $DD11 | Avance por ranura, esperas, giros al chocar y comprobación de cruce cada ocho píxeles. |
| $DE72, $DDA2, $E486 | Selección de objetivo y dos tablas de dirección relativas al destino. |
| $DB94, $DBB4, $E1AE | Movimiento sobre hielo en la vista clásica. |
| $E27C, $E2A9, $DBFA | Fase del reloj de 64 imágenes para escudo, fortificación y congelación. |
| $ECFE, $EB4F, $ECE6 | Punteros de las 28 secuencias de audio, lector de notas y periodos. |
| $CCD4, $CD10, $CDD8 | Recuento de bajas por tipo con sprites, pausas y efectos de sonido. |

En solitario, el contador de tiempo avanza cada 64 imágenes. El valor base es 190 menos cuatro veces el nivel. Cuando el contador supera un octavo de ese valor, el enemigo puede elegir al jugador como destino. Al superar un cuarto, el objetivo pasa a ser la base. El cambio se evalúa cuando corresponde tomar una decisión. En el primer nivel esos umbrales se cruzan en los pulsos 24 y 47, y en el último, en los pulsos 7 y 13.

Para contrastar datos tras la extracción, instala py65 1.2.0 en un entorno de desarrollo y ejecuta `python verify.py "/ruta/BattleCity _Japan_.nes"` desde la raíz. El script ejecuta fragmentos aislados del PRG y compara el contador inicial, las coordenadas, el tipo, la marca de objeto y los bits de blindaje de 700 entradas con la extracción. Se omiten las escrituras de vídeo. Las pruebas de Node contrastan las tablas con el motor nativo. El juego distribuido funciona sin Python, py65 ni procesador emulado.

El mismo script contrasta 8.960 combinaciones de nivel y reloj, 18 elecciones de dirección y 32 respuestas al choque. Para aislar la decisión se usa la misma entrada aleatoria en ambas implementaciones. También se comparan los parámetros de canal y el tiempo restante en 2.812 pasos de las 28 secuencias de audio, incluidos el arranque y la repetición de cada bucle de motor. Otros 1.410 pasos comprueban las órdenes de los cuatro canales con sonidos simultáneos.

## Presentación

El extractor lee las letras del cartucho y reproduce la ampliación en cuartos de ladrillo de $D8D2 y $D85E. El verificador compara las 960 posiciones de cada rótulo con la salida de la rutina original antes de añadir textos, marcadores y cursor. La segunda opción da acceso al modo 3D en lugar del segundo jugador.

La entrada se desplaza durante 240 fotogramas. Una cortina gris separa el menú, la selección de fase y el tablero. Las explosiones usan gráficos de 16 × 16 y 32 × 32 de la ROM. Al perder, el aviso sube sobre el tablero y da paso al recuento. Puedes reintentar durante el recuento o esperar al rótulo final y al regreso automático a la portada.

## Movimiento, impactos y reaparición

El verificador compara el motor con el programa de NES en 529 posiciones alrededor del jugador ($E70C). El impacto requiere menos de diez píxeles de separación en cada eje. También comprueba 416 posiciones de proyectiles en espacio libre, con las cuatro direcciones y ocho variantes ($E08C y $E051). En ambos modos de combate el proyectil aparece a ocho píxeles del centro y empieza a moverse en la imagen siguiente. Se usan las cuatro direcciones de $E08C.

En combate, las dos vistas comparten los pasos de movimiento, la alineación al girar, el deslizamiento en hielo y las colisiones. En terreno libre el tanque recorre 45 píxeles del tablero por segundo. La cámara tarda 13 fotogramas de simulación en girar. La mira reaparece al completar el giro y, si pulsaste disparo, se intenta disparar entonces. En hielo se conserva la inercia previa. La exploración del editor usa los mismos controles relativos.

Para la reaparición se comparan 269 imágenes por cada una de las 64 fases posibles del reloj, desde el impacto hasta que vence la protección. Se comprueba cuándo aparece la estrella, cuándo se recupera el control y cuándo termina el escudo. Se omite la escritura de los bloques del punto de aparición en $E3AD.

En las partidas 3D, el minimapa muestra el tablero clásico en directo a 104 × 104 píxeles. Mantiene el norte arriba y el tanque indica la dirección de disparo. Los dos dibujos comparten el estado de la misma partida.

## Enemigos en primera persona

Cada uno de los cuatro modelos se genera a partir del patrón frontal de 16 × 16 y sus dos fases de oruga. Cada píxel opaco determina una columna. Se conservan el contorno cenital, los colores superiores, el giro del enemigo y los cambios de paleta. La altura, el relieve y los detalles laterales son adaptaciones para la cámara 3D. Las mallas se reutilizan por tipo, paleta y fase.

## Límites de la comparación

El motor usa pasos de 1/60 s. La comparación cubre rutinas aisladas y secuencias de juego con entradas controladas. Consulta FIDELIDAD.md para reproducirlas. Ambas vistas empiezan con los dos registros del generador a cero, igual que la prueba controlada, y conservan el estado entre fases. Cada extracción usa la rutina $D44D trasladada a TypeScript, incluidos el acarreo y el índice circular de memoria. El motor reproduce parte de la RAM con sus propios datos de juego. Los valores temporales pendientes se leen como cero y pueden cambiar las trayectorias respecto a la NES. La aparición inicial, los encuentros con varios tanques, los impactos simultáneos y algunas animaciones siguen pendientes de comparación en partidas completas.

El lector musical se ejecuta durante la extracción. Web Audio sintetiza pulso, triángulo y ruido a partir de las secuencias. El navegador reproduce cada pista completa con el reloj de Web Audio. Las tres voces de la entrada comparten un inicio y duran 264 pasos a 60 Hz (4,4 segundos). Si se retrasa el dibujo, el mezclador recupera la posición de las pistas sin alargar las notas. El controlador da prioridad a las pistas en el orden de $EA7E y mantiene el ritmo de las que quedan tapadas. Los filtros, el timbre, el volumen y la sincronización con los eventos siguen siendo aproximados. Se han extraído las 28 pistas, pero hay escenas del original aún sin incorporar. Los gráficos usan una conversión aproximada de color. El tablero clásico y los indicadores se componen a 256 × 240 antes de escalar. Las opciones de pausa, los controles táctiles y la vista en primera persona son propios.
