# Ajustes

Todo sale del panel de la extensión. Un interruptor maestro, **Protección**, enciende o apaga el resto sin borrar lo que habías elegido. Los valores viven en la clave `youtubeClean` del almacenamiento sincronizado del navegador.

La columna «Por defecto» es el estado de una instalación nueva.

## Protección

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Protección | Encendida | Aplica Anuncios, Patrocinios, Shorts y Enfoque. Apagada, YouTube queda como está y los demás interruptores se conservan. |

## Anuncios

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Bloquear anuncios de video | Encendido | Si el reproductor está en un anuncio, lo silencia, acelera el anuncio y pulsa el botón de saltar en cuanto existe. Al terminar, devuelve el volumen y la velocidad que tenías. |
| Ocultar anuncios de página | Encendido | Oculta banners, masthead, anuncios del feed y bloques promocionales de la página. |

El bloqueo de video no pide permiso de red. Mira el reproductor que ya está en la pestaña.

## Patrocinios

Los tiempos los marca la gente en [SponsorBlock](https://github.com/ajayyy/SponsorBlock). Corte solo los lee. Al instalar, el único interruptor encendido de esta sección es el de patrocinadores. Si los apagas todos, no hay petición.

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Saltar patrocinadores | Encendido | Salta el tramo de publicidad del propio creador. |
| Saltar autopromo | Apagado | Salta la promo de otro video, canal o tienda del creador. |
| Saltar avisos | Apagado | Salta el recordatorio de suscribirse, dar like o pulsar la campana. |
| Saltar intros | Apagado | Salta la introducción y el interludio. |
| Saltar créditos | Apagado | Salta los créditos y la despedida. |
| Saltar resúmenes | Apagado | Salta el avance o el resumen de lo ya visto. |
| Saltar relleno | Apagado | Salta el relleno que no aporta al tema. |
| Saltar música ajena | Apagado | Salta la música que no forma parte del video. |

En la barra del reproductor se ve el tramo. Al saltarlo, aparece el nombre un momento: Patrocinio, Intro, Créditos, y así. Si el tramo es de silencio, el video sigue y solo se quita el audio. Rebobinar dentro del tramo lo deja reproducirse.

La petición manda los primeros 4 caracteres del SHA-256 del id del video, las categorías encendidas y si el tramo es de salto o de silencio. El detalle está en [Privacidad](privacidad.md).

## Shorts

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Abrir Shorts en el reproductor normal | Encendido | Una URL `/shorts/ID` pasa a `/watch?v=ID`. |
| Ocultar pestaña de Shorts | Apagado | Oculta la entrada Shorts de la barra. |
| Ocultar Shorts del feed | Encendido | Quita estantes y tarjetas de Shorts del inicio y de las parrillas. |

Si la redirección está apagada y sigues dentro de un Short, aparece un botón **Reproductor** para abrirlo en una pestaña normal.

## Dislikes

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Mostrar el contador | Encendido | Escribe el número de dislikes junto al botón, en un video normal y en un Short. |

La idea de volver a mostrar ese número en Shorts viene de [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-), de Kirakiller1547. El conteo lo publica [Return YouTube Dislike](https://returnyoutubedislike.com). Con el interruptor encendido, la extensión manda el id completo del video a `returnyoutubedislikeapi.com`. Apagado, esa petición no se hace. El detalle está en [Privacidad](privacidad.md).

## Descargar

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Botón en el reproductor | Encendido | Añade **Descargar** junto a los botones del video. Guarda el archivo directo que YouTube ya entregó al reproductor, con audio y video juntos. |

Si el video solo llega partido en pistas separadas, el botón avisa «Sin archivo directo» y no guarda nada. El archivo se queda en tu equipo. La idea sale de [Super Video Downloader](https://github.com/alexch33/super-video-downloader), una app de Android. El código de Plano es propio.

## El aviso del bloqueador

YouTube puede mostrar «El reproductor de vídeo se bloqueará después de 3 vídeos» cuando nota que se saltan anuncios. Con **Saltar los del video** encendido, Plano quita ese aviso y sigue el video. También vacía los anuncios que vienen en la respuesta del reproductor antes de pintarlos.

## Enfoque · Inicio

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Ocultar feed | Apagado | Oculta el inicio de YouTube. |
| Ocultar recomendados | Apagado | Oculta las secciones tituladas Recommended, Recomendados o equivalentes. |
| Ocultar tendencias | Apagado | Oculta el acceso a Tendencias de la guía. |
| Ocultar barra de suscripciones | Apagado | Oculta la guía lateral y la mini guía. |
| Ocultar campana | Apagado | Oculta la campana de notificaciones y quita el contador del título de la pestaña, por ejemplo `(3)`. |

## Enfoque · Reproducción

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Ocultar relacionados | Encendido | Oculta la pantalla final de videos sugeridos y las tarjetas que se superponen al reproductor. |
| Ocultar comentarios | Apagado | Oculta el hilo de comentarios. |
| Ocultar chat en vivo | Apagado | Oculta el chat de un directo. |
| Ocultar merchandising | Apagado | Oculta la estantería de productos bajo el video. |
| Desactivar reproducción automática | Encendido | Apaga el avance automático al siguiente video. |
| Desactivar listas de reproducción | Apagado | Quita `list` e `index` de los enlaces, para que un video no arrastre la cola de una playlist. |

## Enfoque · Diseño

| Ajuste | Por defecto | Qué hace |
|---|---|---|
| Ocultar barra lateral | Apagado | Oculta la columna de videos relacionados al ver un video. |
| Mostrar solo biblioteca | Apagado | En la guía, deja a la vista el primer bloque y oculta el resto. |

«Ocultar relacionados» y «Ocultar barra lateral» no son lo mismo. El primero limpia el reproductor. El segundo quita la columna de la derecha.

## Qué no hace

- No inicia sesión, no lee tu cuenta y no envía tramos nuevos a SponsorBlock.
- Con Patrocinios encendido, manda un prefijo del hash a `sponsor.ajay.app`, no el id completo. Con esa sección apagada, esa petición no se hace.
- Con Dislikes encendido, manda el id completo del video a `returnyoutubedislikeapi.com` para leer el contador. Apagado, esa petición no se hace.
- No modifica YouTube fuera de `*.youtube.com`.
- No bloquea la red de anuncios en otros sitios. Solo actúa dentro de la página de YouTube.
