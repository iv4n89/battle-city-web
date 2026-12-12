# Battle City Web

Prototipo nativo en TypeScript, Canvas y Three.js. Requiere Node 22.12+ y un navegador con WebGL 2 para explorar en primera persona.

## Uso local

```sh
npm ci
npm run extract -- "/ruta/BattleCity _Japan_.nes"
ROM="/ruta/BattleCity _Japan_.nes" npm test
npm run dev
```

Con la extracción ya hecha, `npm run offline` genera `dist/BattleCity.html` para abrir directamente en el navegador. El HTML incluye mapas y texturas derivados de tu copia. Mantén la ROM, public y dist fuera del repositorio y evita redistribuirlos sin autorización.

## Primera partida

Selecciona **Jugar**. Defiende la base dorada al sur del mapa y elimina 20 enemigos con tres vidas. El minimapa marca tu posición en turquesa y los rivales en rojo. Los disparos de ambos bandos pueden romper ladrillos y destruir la base. El acero detiene los proyectiles y el agua permite que pasen.

Cada partida reserva espacio para la base, sus defensas y los puntos de aparición. Los cambios se aplican sobre una copia del nivel. Desde el editor, **Explorar 3D** permite recorrer el terreno sin combate.

## Controles

La portada, el editor y la pausa se dibujan en el juego. Pulsa **F** o elige **Pantalla completa** en el menú. El navegador requiere una interacción para ocultar sus barras.

- **Portada** — Usa el ratón, W/S o las flechas verticales. Cambia de nivel con las flechas horizontales y confirma con Enter.
- **Móvil** — Usa el disco izquierdo para moverte, desliza en la zona libre para girar y pulsa o mantén el botón amarillo para disparar. Para jugar en el teléfono se recomienda abrir el juego servido por HTTPS en horizontal.
- **Disparo** — Clic izquierdo o barra espaciadora. Puedes mantenerlos pulsados.
- **Movimiento** — WASD para moverte. Arrastra el ratón o pulsa las flechas horizontales para girar. Pulsa P o el icono de pausa para abrir el menú sin salir de pantalla completa. Esc también puede salir de pantalla completa según el navegador.
- **Editor** — Pinta con el botón izquierdo y borra con el derecho. Con teclado, mueve el cursor con las flechas, selecciona con Q/E, pinta con Espacio y borra con Supr. Usa Av Pág/Re Pág para cambiar de mapa, Mayús+R para restaurar, Enter para explorar y Esc para volver a la portada. Las ediciones se conservan hasta recargar la página.

La fuente Press Start 2P se incluye localmente bajo la licencia SIL OFL 1.1.

## Análisis del cartucho

La versión admitida se identifica por SHA-256 en extract.mjs. Cabecera NES 2.0 de 16 bytes, mapper 0, PRG de 16 KiB y CHR de 8 KiB. Los desplazamientos de archivo incluyen la cabecera.

- La rutina en $F000 toma la dirección $F07A (archivo 0x308A) y avanza $5B bytes por nivel. Se leen 35 niveles de campaña. Cada una de las 13 filas contiene siete bytes, con la primera celda en los cuatro bits altos. Se descartan los cuatro bits bajos del último byte.
- La rutina de dibujo en $D80B consulta $DABB para la paleta y $DACB (archivo 0x1ADB) para los cuatro patrones de cada pieza. El fondo comienza en 0x5010. Cada patrón ocupa dos planos de ocho bytes.
- Los índices 0 a 4 son ladrillos y 5 a 9 son acero. En cada grupo aparecen las mitades derecha, inferior, izquierda, superior y la pieza completa. Siguen agua, bosque, hielo y vacío.

- El dibujo de la base inicial en $D37D usa los patrones $C8 y $CA arriba, $C9 y $CB abajo. La rutina que los coloca pone a cero el atributo $23F3. La paleta de fondo 0 en $D565 contiene $0F, $17, $06 y $00. El editor muestra el águila de 16 × 16 con una conversión aproximada a RGB. La celda central inferior está reservada. En 3D se usa el mismo dibujo recoloreado en dorado y repetido sobre el muro para localizar la base.

Si ya habías generado los recursos, vuelve a ejecutar `npm run extract` con tu archivo antes de compilar para incluir el águila.

## Alcance

La partida usa una IA básica y una oleada común a los 35 mapas. La paleta, los tiempos y el comportamiento de los enemigos son aproximados. La ingeniería inversa cubre los mapas, las piezas de terreno y el águila de la base. El movimiento, las colisiones, el combate y los modelos 3D son implementaciones propias. Quedan pendientes los tipos de enemigo, bonificaciones, sonido y multijugador. Los niveles personalizados pueden dejar zonas inaccesibles.
