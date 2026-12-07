# Changelog

## [1.3.5] - 2026-12-07

### Cambiado

- El identificador de Firefox pasa a `plano-youtube@notnomoro.github.io`. El anterior ya estaba registrado en Firefox Add-ons y no dejaba crear el complemento de nuevo.

## [1.3.4] - 2026-12-07

### Cambiado

- El identificador de Firefox es `plano@notnomoro.github.io`, para poder publicarlo en Firefox Add-ons.
- La privacidad queda publicada en [notnomoro.github.io/plano/privacidad](https://notnomoro.github.io/plano/privacidad).

## [1.3.3] - 2026-12-07

### Añadido

- **Guardar video** pregunta la calidad de imagen y de audio antes de bajar el archivo.

### Corregido

- El botón **Guardar video** queda pegado a la fila de botones de YouTube, a la derecha.
- El anuncio del inicio se esconde en cuanto el reproductor entra en publicidad, también si YouTube lo pide por otra vía que no es `fetch`.
- Los textos que todavía decían Corte o Youtube Clean pasan a Plano.

### Corregido

- **Guardar video** vuelve a bajar el archivo cuando YouTube separa la imagen y el sonido. Junta las dos pistas en un MP4.

## [1.3.2] - 2026-12-07

### Corregido

- El botón **Guardar video** vuelve a quedar en la barra del video. YouTube lo borraba al meterlo dentro de la fila que ella misma reconstruye.
- El anuncio de la columna derecha (el de «Patrocinado») se esconde, también cuando ya no vive dentro de `#player-ads`.
- Guardar en una lista y el menú de los tres puntos abren otra vez. El aviso del bloqueador ya no se lleva por delante el contenedor de esos menús.

## [1.3.1] - 2026-12-06

### Corregido

- Pausar el video ya no lo vuelve a poner en marcha.
- El anuncio del reproductor y el aviso de producto se ocultan antes de que se vean.
- El número de «no me gusta» se escribe dentro del botón nuevo de YouTube.

## [1.3.0] - 2026-12-06

### Cambiado

- El panel de Chrome y Firefox pasa al diseño Plano: fondo oscuro, interruptores y modos Básico, Enfoque y Todo. El icono es el triángulo de play sobre negro.
- El nombre de la extensión y del repositorio es Plano.

### Añadido

- Se cierra el aviso de YouTube que bloquea el reproductor cuando detecta un bloqueador, y se limpian los anuncios que llegan en la respuesta del reproductor.
- **Guardar video**: un botón en el reproductor guarda el archivo directo del video.

## [1.2.0] - 2026-12-06

### Añadido

- **Dislikes**: el contador vuelve a verse en el video y en Shorts. Parte de [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-), de Kirakiller1547. El número lo da la API de Return YouTube Dislike, y solo sale si el interruptor está encendido.
- Créditos y redes en el panel: GitHub, YouTube, X y la web de notnomoro.

## [1.1.2] - 2026-12-06

### Corregido

- Firefox y Zen no cargaban el complemento: `background.service_worker` está desactivado ahí. El manifiesto de Firefox usa `background.scripts`.

## [1.1.1] - 2026-12-06

### Corregido

- Los tramos de SponsorBlock no llegaban al reproductor si la respuesta del service worker se perdía. Ahora la petición sale desde la página y, si esa falla, la repite el service worker.
- La barra no se borra mientras el reproductor está en un anuncio, porque en ese momento la duración es la del anuncio y no la del video.

## [1.1.0] - 2026-12-06

### Añadido

- **Patrocinios** en el panel: patrocinadores (encendido al instalar), autopromo, avisos, intros, créditos, resúmenes, relleno y música ajena.
- El reproductor adelanta esos tramos, o los silencia si el tramo es de silencio, y los pinta en la barra de progreso.
- Los tiempos se piden a la API de [SponsorBlock](https://github.com/ajayyy/SponsorBlock). Sale el prefijo de 4 caracteres del SHA-256 del video, no el id completo. Rebobinar dentro de un tramo lo deja verse.

## [1.0.0] - 2026-11-26

Primera versión que se puede instalar.

### Añadido

- **Panel** (`popup/`): Protección, y dentro Anuncios, Shorts y Enfoque. Cada interruptor se guarda al momento.
- **Anuncios** (`content/content.js`): si el reproductor está en un anuncio, lo silencia, lo acelera y pulsa saltar. Al acabar, devuelve el volumen y la velocidad de antes. Los banners y los anuncios del feed se esconden por CSS.
- **Shorts**: una URL `/shorts/ID` pasa a `/watch?v=ID`. Se puede ocultar la pestaña y las tarjetas del inicio. Si la redirección está apagada, queda un botón para abrir el reproductor normal.
- **Enfoque**: feed, recomendados, tendencias, guía, campana, comentarios, chat, merch, sugerencias del reproductor, columna de la derecha y reproducción automática. También se puede quitar la playlist de un enlace.
- **Dos carpetas**: `chrome/` para Chrome, Edge, Brave y Opera, y `firefox/` para Firefox 121 o posterior. Hacen lo mismo; cambia la API con la que guardan los ajustes.
- **Notas** en `docs/`: instalación, qué hace cada interruptor, cómo está armada y qué datos toca.

[1.1.2]: https://github.com/notnomoro/plano/releases/tag/v1.1.2
[1.1.1]: https://github.com/notnomoro/plano/releases/tag/v1.1.1
[1.1.0]: https://github.com/notnomoro/plano/releases/tag/v1.1.0
[1.0.0]: https://github.com/notnomoro/plano/releases/tag/v1.0.0
