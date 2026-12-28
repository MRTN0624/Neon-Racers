<p align="center">
  <img src="src/img/Neon_Racers_Logo_Transparent.png" alt="Logotipo de Neon Racers" width="400">
</p>

# Neon Racers

**Juegos en Red · Grado en Diseño y Desarrollo de Videojuegos · URJC · Curso 2026/27**<br>
**Grupo J**

## Descripción de la temática

Neon Racers es un juego en 2D con vista cenital inspirado en el Tron clásico. Dos jugadores controlan sendas motos que dejan una estela a su paso. El objetivo es sobrevivir al rival evitando las estelas y los límites del escenario, y aprovechando los objetos especiales (power-ups).

## Jugar a Neon Racers

### Fase 2: demostración en GitHub Pages

[Demostración de Neon Racers (fase 2)](https://mrtn0624.github.io/Neon-Racers/Game/idx.html)

La fase 2 permite jugar en modo multijugador local sin servidor. Para conservar esta demostración, GitHub Pages debe publicar la versión estática de esa fase.

### Fase 3: versión cliente-servidor

La fase 3 necesita Node.js y Express para la API REST, el ranking y las conexiones. GitHub Pages solo aloja archivos estáticos y no ejecuta el servidor de la fase 3. Para jugar a la versión actual, seguir las instrucciones de [ejecución del servidor local](#ejecución-del-juego-en-un-servidor-local).

Para publicar la fase 3 en Internet será necesario alojar el servidor Node.js en un servicio compatible y configurar un almacenamiento persistente. El despliegue público queda pendiente; no es necesario para ejecutar la práctica en local.

## Equipo de desarrollo

| Nombre y apellidos | Correo URJC | GitHub |
| :--- | :--- | :--- |
| Javier Arcas Calvo | j.arcas.2024@alumnos.urjc.es | `https://github.com/nemsOmega` |
| Martín Carmona Espartero | m.carmona.2024@alumnos.urjc.es | `https://github.com/MRTN0624` |
| Adriel Nava De Santos | a.nava.2024@alumnos.urjc.es | `https://github.com/Multiestar` |
| Felipe Owen Zhu Zhang | fo.zhu.2023@alumnos.urjc.es | `https://github.com/FelipeOwenZZ` |

**Repositorio:** `https://github.com/MRTN0624/Neon-Racers`

**Licencia:** [Apache 2.0](LICENSE)

---

## Game Design Document

📄 El documento de diseño completo está en **[GDD.md](GDD.md)**.

Apartados principales:

- [Especificaciones básicas](GDD.md#2-especificaciones-básicas)
- [Jugabilidad](GDD.md#3-jugabilidad)
- [Narrativa](GDD.md#4-narrativa)
- [Imagen y diseño visual](GDD.md#5-imagen-y-diseño-visual)
- [Sonido](GDD.md#6-sonido)
- [Interfaz y diagrama de flujo](GDD.md#7-interfaz-y-diagrama-de-flujo)
- [Comunicación y marketing](GDD.md#8-comunicación-y-marketing)
- [Referencias](GDD.md#9-referencias)

---

## Funcionalidades implementadas en la fase 2

- Multijugador local para dos jugadores con un teclado compartido.
- Menú principal, pantalla de carga, ajustes, ayuda, créditos, pausa y fin de partida.
- Tres escenarios seleccionados aleatoriamente al iniciar cada partida.
- Cinco tipos de power-ups: velocidad, inmortalidad, eliminación de trazas, congelación y traza aumentada.
- Sistema de colisiones y marcador de victorias.
- Cinco pistas musicales, con música diferenciada para el menú, cada escenario y el fin de partida.
- Ajuste del volumen general y opción de silenciar el audio.
- Interacción con los menús mediante teclado y ratón.

La opción «JUGAR EN LÍNEA» aparece deshabilitada como «PRÓXIMAMENTE» hasta completar la comunicación en tiempo real mediante WebSockets en la fase 4. La API REST ya está disponible para usuarios, conexiones y puntuaciones.

## Sistema de audio original

Las cinco composiciones del menú, los tres escenarios y el fin de partida, así como los cuatro efectos, proceden de los scripts de síntesis de `src/Game/Audio/`. Se distribuyen ya renderizados en MP3 en `src/Sounds/`, de modo que Phaser los carga sin sintetizarlos al iniciar el juego.

El código de composición se conserva. Los MP3 son un render offline equivalente usando las mismas notas, ritmos, envolventes y parámetros de síntesis; el timbre puede diferir ligeramente del render nativo del navegador. Se pueden volver a exportar ejecutando `python tools/export-mp3.py` (requiere Node.js, NumPy, SciPy y FFmpeg). Para renderizar las composiciones directamente con Web Audio API y descargar el WAV, también se incluye `src/Game/Audio/ExportAudio.html`. Los ajustes de volumen y silencio de Phaser se mantienen.

## Fase 3: gestión de conexiones

El servidor Node.js/Express registra una conexión por pestaña del navegador. Los identificadores son independientes de los nombres de los jugadores locales.

- El cliente envía un heartbeat cada 2 segundos.
- El servidor revisa las conexiones cada 2 segundos y elimina las que llevan 10 segundos sin enviar latidos.
- En el menú se indica el número de clientes activos.
- Si el servidor deja de responder, se bloquea la interacción y se pausan las escenas activas. Al recuperar la conexión, el cliente se registra de nuevo y continúa.
- La falta de pulsaciones del teclado no afecta a la conexión.

### Endpoints de conexión

| Método | Ruta | Función |
| --- | --- | --- |
| POST | `/player` | Registra un cliente con el cuerpo JSON `{"ID":"identificador"}`. Devuelve 201 o 200 si ya existía. |
| PUT | `/player/:id` | Actualiza el último latido. Devuelve 200 o 404 si no existe. |
| GET | `/player/:id` | Consulta la conexión, clientes activos e instante del último latido. |
| GET | `/connected` | Consulta el total de clientes activos. |
| DELETE | `/player/:id` | Elimina esa conexión. Devuelve 204. |

Las peticiones POST y PUT correctas devuelven un JSON con el ID, el número de conexiones (`connected`) y la lista de identificadores (`clients`). El ranking continúa usando `/rankings` y persiste fuera de la carpeta pública.

### Usuarios y ranking

El formulario de nicknames realiza un login sin contraseña mediante REST. Se reutiliza el ID de un nickname existente sin distinguir mayúsculas de minúsculas. Cada ronda local se registra en el servidor antes de comenzar y se finaliza al terminar. Los empates no suman puntos.

| Método | Ruta | Función |
| --- | --- | --- |
| POST | `/users/login` | Registra o recupera dos jugadores. Cuerpo: `{"names":["Rojo","Azul"]}`. |
| GET | `/rankings` | Obtiene todos los registros del ranking. |
| GET | `/rankings/:id` | Consulta un jugador. |
| POST | `/rankings` | Crea un registro manual (solo localhost) con `{"name":"Rojo","score":0}`. Devuelve 201 o 409 si existe. |
| PUT | `/rankings/:id` | Sustituye el nombre y la puntuación (solo localhost) con el mismo formato JSON. |
| POST | `/rankings/:id/results` | Ruta de mantenimiento anterior (solo localhost). Las victorias del juego se registran mediante `PUT /matches/:id`. |
| DELETE | `/rankings` | Reinicia todas las puntuaciones a cero, conservando los nicknames (solo localhost). |

Los nicknames tienen entre 1 y 15 caracteres y las puntuaciones son números enteros no negativos. Las respuestas de error usan JSON y estados HTTP 400, 404, 409 o 500. Los datos se guardan automáticamente en `data/rankings.json` y se recuperan al reiniciar Node.js. Es un login por nickname para la práctica, no un sistema de autenticación con contraseña.

En la interfaz de Ranking, «BORRAR RANKING» permite reiniciar la clasificación previa confirmación. Los jugadores con cero victorias no aparecen en el Top 10. El servidor comprueba la dirección TCP real: las operaciones administrativas POST y PUT sobre el ranking y DELETE global solo se permiten en localhost/127.0.0.1 y desde el mismo origen cuando se usan en el navegador; otras peticiones reciben 403. Esto es una protección para el entorno local de la práctica, no un sistema de administración autenticado para producción. No debe exponerse directamente mediante un proxy público.

Se puede ejecutar `npm test` para comprobar la persistencia, la reutilización de nicknames, los resultados duplicados y la semántica de PUT.

### Gestión del estado de partidas

Antes de empezar cada ronda local, el servidor crea una partida con sus dos participantes, selecciona el mapa y guarda el estado `active`. Al terminar valida que el ganador sea uno de los participantes (o `null` en caso de empate) y guarda el resultado y la puntuación juntos en `data/rankings.json`. Un resultado repetido no incrementa de nuevo la puntuación. El reinicio o abandono cancela una ronda activa; una caída breve mantiene la partida durante la reconexión y una ausencia de más de cinco minutos la cancela.

| Método | Ruta | Función |
| --- | --- | --- |
| POST | `/matches` | Crea una ronda. Cuerpo: `{"id":"id-de-32-hex","token":"token-de-32-hex","clientID":"id-conectado","playerIDs":[1,2]}`. Devuelve 201 o 200 si se repite. |
| GET | `/matches` | Lista las partidas con sus estados, jugadores, mapa y resultado. |
| GET | `/matches/:id` | Consulta una partida concreta. |
| PUT | `/matches/:id` | Finaliza la ronda con `{"status":"finished","winnerID":1}` o `winnerID:null`. |
| DELETE | `/matches/:id` | Cancela una partida activa sin sumar puntos y conserva su historial. |

PUT y DELETE requieren el token privado de ronda en la cabecera `X-Match-Token`, que no se incluye en ninguna respuesta de consulta. Los IDs de participantes y estados se validan en el servidor. Las físicas y colisiones siguen ejecutándose localmente en Phaser; la sincronización multijugador y la autoridad completa del juego en red corresponden a la fase 4.

Para comprobar una partida, abrir `http://localhost:8080/matches`, iniciar una ronda, actualizar el JSON y verificar el estado activo; terminarla o reiniciarla y volver a consultar el estado. Las pruebas de `npm test` comprueban también la persistencia, la validación del ganador, los empates, las cancelaciones y el guardado único de resultados.

## Ejecución del juego en un servidor local

El juego está desarrollado con Phaser 3 y requiere Node.js para servir el cliente y la API REST.

1. Clonar o descomprimir el proyecto.
2. En la raíz, ejecutar `npm install`.
3. Ejecutar `node --watch src/Server/app.js` (o `npm start`).
4. Abrir [http://localhost:8080/Game/idx.html](http://localhost:8080/Game/idx.html).

Para comprobar las conexiones, abrir el juego en dos pestañas, cerrar una y comprobar que el contador baja. Detener Node.js con Ctrl+C y volver a ejecutar el servidor sin recargar la pestaña para comprobar el bloqueo y la reconexión. Durante una partida, dejar el teclado sin pulsar durante más de cinco segundos no debe abrir el menú de pausa.

La opción **SALIR** del menú principal detiene los sonidos y el heartbeat, desconecta al cliente y abandona el juego. La pantalla de salida no carga Phaser ni abre una conexión. Desde ella se puede cerrar la pestaña manualmente o volver a entrar en una sesión nueva. El servidor sigue disponible para otras pestañas.

## Controles

| Acción | Jugador 1 | Jugador 2 |
| :--- | :--- | :--- |
| Izquierda | A | ← |
| Derecha | D | → |
| Arriba | W | ↑ |
| Abajo | S | ↓ |
| Pausar / reanudar | Q | P |

Los objetos especiales se activan automáticamente al recogerlos.

---

## Fases del proyecto

| Fase | Contenido | Estado |
| :--- | :--- | :--- |
| Fase 1 | Equipo, temática y GDD | ✅ Entregada ([tag fase-1](https://github.com/MRTN0624/Neon-Racers/tree/fase-1)) |
| Fase 2 | Juego en local | ✅ Entregada ([tag fase-2](https://github.com/MRTN0624/Neon-Racers/tree/fase-2)) |
| Fase 3 | API REST | 🚧 En desarrollo |
| Fase 4 | WebSockets | ⏳ Pendiente |
