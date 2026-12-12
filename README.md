# Battle City Web

Prototipo nativo en TypeScript, Canvas y Three.js. Requiere Node 22.12+ y un navegador con WebGL 2 para explorar en primera persona.

## Uso local

```sh
npm ci
npm run extract -- "/ruta/BattleCity _Japan_.nes"
ROM="/ruta/BattleCity _Japan_.nes" node test.mjs
npm run dev
```

Con la extracción ya hecha, `npm run offline` genera `dist/BattleCity.html` para abrir directamente en el navegador. El HTML incluye mapas y texturas derivados de tu copia. Mantén la ROM, public y dist fuera del repositorio y evita redistribuirlos sin autorización.

## Controles

La portada, el editor y la pausa se dibujan en el juego. Pulsa **F** o elige **Pantalla completa** en el menú. El navegador requiere una interacción para ocultar sus barras.

- **Portada** — Usa el ratón, W/S o las flechas verticales. Cambia de nivel con las flechas horizontales y confirma con Enter.
- **Exploración** — WASD para moverte. Arrastra el ratón o pulsa las flechas horizontales para girar. Pulsa P o el icono de pausa para abrir el menú sin salir de pantalla completa. Esc también puede salir de pantalla completa según el navegador.
- **Editor** — Pinta con el botón izquierdo y borra con el derecho. Con teclado, mueve el cursor con las flechas, selecciona con Q/E, pinta con Espacio y borra con Supr. Usa Av Pág/Re Pág para cambiar de mapa, Mayús+R para restaurar, Enter para explorar y Esc para volver a la portada. Las ediciones se conservan hasta recargar la página.

La fuente Press Start 2P se incluye localmente bajo la licencia SIL OFL 1.1.

## Análisis del cartucho

La versión admitida se identifica por SHA-256 en extract.mjs. Cabecera NES 2.0 de 16 bytes, mapper 0, PRG de 16 KiB y CHR de 8 KiB. Los desplazamientos de archivo incluyen la cabecera.

- La rutina en $F000 toma la dirección $F07A (archivo 0x308A) y avanza $5B bytes por nivel. Se leen 35 niveles de campaña. Cada una de las 13 filas contiene siete bytes, con la primera celda en los cuatro bits altos. Se descartan los cuatro bits bajos del último byte.
- La rutina de dibujo en $D80B consulta $DABB para la paleta y $DACB (archivo 0x1ADB) para los cuatro patrones de cada pieza. El fondo comienza en 0x5010. Cada patrón ocupa dos planos de ocho bytes.
- Los índices 0 a 4 son ladrillos y 5 a 9 son acero. En cada grupo aparecen las mitades derecha, inferior, izquierda, superior y la pieza completa. Siguen agua, bosque, hielo y vacío.

## Alcance

La paleta RGB es aproximada. El recorrido usa volúmenes simples, colisión con muros y agua y cámara libre en el plano horizontal. El editor muestra la capa de terreno. Faltan la base y su protección, entidades, físicas de juego, destrucción, IA, sonido y red. La ingeniería inversa cubre la carga del terreno y sus gráficos.
