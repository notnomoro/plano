# Privacidad

Plano no tiene cuenta, no tiene servidor propio y no tiene analítica.

## Qué se guarda

Los interruptores del panel. Nada más. El navegador los guarda en su almacenamiento sincronizado, en la clave `plano`. Si el navegador tiene la sincronización de extensiones activada, ese objeto viaja con el resto de datos de la cuenta del navegador, no con un servicio de este proyecto.

Los tramos de un video se recuerdan en memoria mientras la pestaña sigue abierta. No se escriben en disco.

## Qué sale de tu equipo

Con la protección encendida y al menos un interruptor de Patrocinios activo, al abrir un video el service worker pide los tramos a `https://sponsor.ajay.app`.

Esa petición lleva:

- los primeros 4 caracteres del SHA-256 del id del video, no el id ni la URL
- las categorías que dejaste encendidas
- los tipos `skip` y `mute`
- el nombre `Plano` y la versión, en la cabecera `x-client-name`

El servidor devuelve los tramos de todos los videos que comparten ese prefijo. La extensión se queda con el video de la pestaña y tira el resto. SponsorBlock no recibe el id completo. Si apagas todos los interruptores de Patrocinios, o apagas la protección, esa petición no se hace.

Con la protección encendida y **Mostrar el contador** activo, al abrir un video o un Short el service worker pide el número de dislikes a `https://returnyoutubedislikeapi.com/votes`. Esa petición lleva el id completo del video, porque la API lo exige. No manda tu cuenta ni un voto. Si apagas el interruptor, o apagas la protección, esa petición no se hace. El número lo estima [Return YouTube Dislike](https://returnyoutubedislike.com). Mostrarlo en Shorts sigue la idea de [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-), de Kirakiller1547. El código de esta extensión es propio.

Los tiempos pertenecen a la base de [SponsorBlock](https://github.com/ajayyy/SponsorBlock), CC BY-NC-SA 4.0, © Ajay Ramachandran. Plano no sube segmentos ni votos.

Si pulsas **Guardar video**, el archivo se baja desde `googlevideo.com` a tu equipo. Plano no recibe una copia. Sin ese clic, esa descarga no ocurre.

La misma explicación está publicada en [notnomoro.github.io/plano/privacidad](https://notnomoro.github.io/plano/privacidad).

## Qué no se lee

- Historial, pestañas ajenas a YouTube, cookies, contraseñas o texto de la página fuera de lo necesario para ocultar un bloque o saltar un tramo.
- No hay analítica. Las únicas peticiones son la de SponsorBlock y, si el contador está encendido, la de Return YouTube Dislike.

## Dónde corre

El content script solo en páginas de `youtube.com`. Fuera de YouTube no se inyecta nada. El service worker solo habla con `sponsor.ajay.app` y, si el contador está encendido, con `returnyoutubedislikeapi.com`.

## Permisos

`storage`, para leer y guardar los ajustes. `https://sponsor.ajay.app/*`, para pedir los tramos. `https://returnyoutubedislikeapi.com/*`, para pedir el contador de dislikes. Firefox declara `data_collection_permissions.required: ["websiteActivity"]` porque esas peticiones salen del video que estás viendo.
