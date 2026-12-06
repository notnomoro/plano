# Arquitectura

Youtube Clean es una extensión Manifest V3 sin build. Hay dos copias, `chrome/` y `firefox/`, porque el almacenamiento no se llama igual. El resto del comportamiento es el mismo.

```
chrome/ o firefox/
├── manifest.json          nombre, versión, permisos, content scripts
├── background.js          pide los tramos a SponsorBlock
├── shared/defaults.js     valores por defecto y fusión con lo guardado
├── popup/                 panel de ajustes
├── content/content.js     lógica dentro de YouTube
├── content/youtube.css    ocultación según clases en <html>
├── assets/                iconos del panel
└── fonts/                 Inter, Barlow Semi Condensed y JetBrains Mono
```

## Permisos

El manifiesto pide `storage` y permiso de host para `https://sponsor.ajay.app/*` y `https://returnyoutubedislikeapi.com/*`. El content script corre en `*://*.youtube.com/*` desde `document_start`, antes de que YouTube pinte la página. `background.js` solo habla con esas dos APIs. En Chromium es un service worker. En Firefox es un script de fondo (`background.scripts`), porque Zen y algunas builds traen `background.service_worker` desactivado. No hay código remoto.

## Cómo viaja un ajuste

1. El popup lee y escribe el objeto `youtubeClean` en `storage.sync`.
2. El content script lo lee al arrancar y escucha `storage.onChanged`.
3. `youtubeCleanMerge` completa cualquier campo que falte con el valor por defecto. Un ajuste nuevo no deja la configuración antigua a medias.
4. `apply()` pone clases en `<html>` (`yc-hide-feed`, `yc-block-video-ads`, …) y lanza solo el trabajo que hace falta: observador del DOM, temporizador de anuncios o redirección de Shorts.

El CSS hace la ocultación. El JavaScript marca estantes de Shorts y secciones de recomendados, porque YouTube los inserta después de cargar y no siempre traen una clase estable.

## Chromium y Firefox

| | Chromium | Firefox |
|---|---|---|
| Carpeta | `chrome/` | `firefox/` |
| Almacenamiento | `chrome.storage` | `browser.storage`, con `chrome.storage` como respaldo |
| Manifiesto | Manifest V3 | Manifest V3 más `browser_specific_settings.gecko` |
| Id | El que asigna la tienda o el navegador | `youtube-clean@extension.local` |
| Firefox mínimo | — | 121 |

`shared/defaults.js` de Firefox define `youtubeCleanStorage` para elegir la API. En Chromium el popup y el content script llaman a `chrome.storage` directamente.

## Anuncios de video

Cada 200 ms, si el reproductor tiene la clase de anuncio, el script guarda volumen, silencio y velocidad, silencia el video, sube la velocidad y busca el botón de saltar. Cuando el anuncio desaparece, restaura esos tres valores.

## Shorts

`/shorts/<id>` se traduce a `https://www.youtube.com/watch?v=<id>`. La redirección escucha la carga inicial y los eventos `yt-navigate-start` y `state-navigatestart`, que YouTube dispara al cambiar de video sin recargar.

## Patrocinios

Con algún interruptor de esa sección encendido, el content script lee el id en la URL, calcula el SHA-256 y se queda con los primeros 4 caracteres. El service worker pide `GET /api/skipSegments/{prefijo}` a `https://sponsor.ajay.app`, con las categorías activas y los tipos `skip` y `mute`. La respuesta trae varios videos. El content script conserva el id de la pestaña y descarta el resto.

Un tramo `skip` adelanta el video hasta el final de ese tramo. Un tramo `mute` quita el sonido solo ahí y luego devuelve el volumen. Si rebobinas y caes dentro de un tramo, ese tramo no se salta hasta que sales de él. La barra de progreso pinta cada tramo con el color de su categoría.

Esos tiempos son de la base de SponsorBlock, bajo CC BY-NC-SA 4.0, de Ajay Ramachandran. Corte no envía tramos nuevos ni votos. Un tramo se ignora si la duración grabada se aleja de la del reproductor más de 4 segundos, o más del 1 % del video si eso es mayor. Mientras suena un anuncio la duración del reproductor es la del anuncio, y esos tramos se quedan en espera.

## Dislikes

Con **Mostrar el contador** encendido, el content script lee el id de la URL y el service worker pide `GET /votes?videoId=` a `https://returnyoutubedislikeapi.com`. La respuesta trae un número. Se pinta junto al botón de dislike o, en un Short que no tiene ese botón, junto al like. No se envía un voto.

Esa pieza en Shorts sigue a [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-), de Kirakiller1547. El conteo es de Return YouTube Dislike. El código de esta extensión no copia ese userscript.

## Descargar

Con el botón encendido, en `/watch` aparece **Descargar**. Al pulsarlo se lee la respuesta del reproductor y, si hay un formato con audio y video en una sola URL de `googlevideo.com`, el navegador lo guarda. No se sube el archivo a ningún servidor de este proyecto.

## El aviso del bloqueador

Un script en la página vacía `adPlacements` de la respuesta del reproductor y, si el texto del bloqueo menciona un bloqueador de anuncios, deja el video en estado reproducible. El content script quita el cartel y el fondo oscuro, y reanuda el video si no hay un anuncio en curso.

## Fuentes

El panel usa tres familias, incluidas en `fonts/` y bajo la [SIL Open Font License 1.1](https://openfontlicense.org/):

| Familia | Origen |
|---|---|
| Inter | [rsms/inter](https://github.com/rsms/inter) |
| Barlow Semi Condensed | [google/fonts](https://github.com/google/fonts), familia Barlow |
| JetBrains Mono | [JetBrains/JetBrainsMono](https://github.com/JetBrains/JetBrainsMono) |
