<div align="center">
  <img src="chrome/assets/icon128.png" alt="Icono de Youtube Clean" width="96" height="96">

  # Youtube Clean

  **YouTube, solo el video. Anuncios, patrocinios, Shorts y el ruido de alrededor, fuera.**

  Chrome, Edge, Brave, Opera y Firefox. Un panel. Lo que marcas se queda. Recargas la pestaña y ya está.

  A Manifest V3 extension that skips ads and sponsor segments, opens Shorts as normal videos, brings the dislike count back, and hides what gets in the way.

  [![Chrome](https://img.shields.io/badge/Chrome-MV3-4285F4?logo=googlechrome&logoColor=white)](docs/instalacion.md)
  [![Edge](https://img.shields.io/badge/Edge-MV3-0078D4?logo=microsoftedge&logoColor=white)](docs/instalacion.md)
  [![Firefox](https://img.shields.io/badge/Firefox-121%2B-FF7139?logo=firefox&logoColor=white)](docs/instalacion.md)
  [![Manifest](https://img.shields.io/badge/Manifest-V3-1a73e8)](chrome/manifest.json)
  [![Versión](https://img.shields.io/badge/versión-1.3.0-orange)](CHANGELOG.md)
  [![Licencia](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)
  [![Hecho por](https://img.shields.io/badge/hecho%20por-notnomoro-111111)](https://github.com/notnomoro)

  [Descargar](https://github.com/notnomoro/youtube-clean/releases) · [Instalación](docs/instalacion.md) · [Reportar un problema](https://github.com/notnomoro/youtube-clean/issues) · [Web](https://notnomoro.github.io)

  <br>

  <img src="docs/screenshots/popup-inicio.png" alt="Panel principal de Youtube Clean" width="360">

</div>

---

## Qué es

Youtube Clean es el panel que le faltaba a YouTube: una sola extensión, sin cuenta y sin build, que quita lo que estorba y deja el video.

No es un bloqueador de red. No toca otras pestañas. Entra en `youtube.com` al cargar la página, pone clases en `<html>` y, donde hace falta, adelanta el reproductor. Chromium y Firefox viven en dos carpetas porque el almacenamiento no se llama igual. El comportamiento es el mismo.

Si el objetivo es ver un video, esto es el camino corto. Si quieres el detalle de cada interruptor, está en [Ajustes](docs/ajustes.md).

## Índice

- [Qué hace](#qué-hace)
- [Empezar](#empezar)
- [Cómo funciona](#cómo-funciona)
- [Dislikes](#dislikes)
- [Patrocinios](#patrocinios)
- [Capturas](#capturas)
- [Construido con](#construido-con)
- [Créditos](#créditos)
- [Redes](#redes)
- [Licencia](#licencia)

## Qué hace

- **Salta el anuncio del reproductor**, esconde los de la página y cierra el aviso de YouTube que bloquea el reproductor tras detectar un bloqueador.
- **Descarga el video** con un botón en el reproductor, cuando YouTube entrega un archivo directo. La idea viene de [Super Video Downloader](https://github.com/alexch33/super-video-downloader); el código es propio.
- **Salta patrocinios** con los tiempos de [SponsorBlock](https://github.com/ajayyy/SponsorBlock). El de pago viene encendido. Intro, créditos y el resto se eligen en el panel.
- **Abre los Shorts como un video normal.** También puede esconder la pestaña y las tarjetas del inicio.
- **Devuelve el contador de dislikes** en el video y en Shorts. La idea en Shorts es de [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-). El número lo da Return YouTube Dislike.
- **Quita distracciones:** inicio, recomendados, comentarios, chat, columna derecha y la reproducción automática.
- **Un interruptor maestro.** Apagado, YouTube vuelve a ser YouTube. Lo que habías marcado se conserva.

## Empezar

No hay que compilar nada.

```bash
git clone https://github.com/notnomoro/youtube-clean.git
cd youtube-clean
```

1. En Chrome, Edge, Brave u Opera, carga la carpeta `chrome/` como extensión descomprimida.
2. En Firefox 121+, carga `firefox/manifest.json` desde `about:debugging`.
3. Abre YouTube, o recarga la pestaña. Si la extensión ya estaba instalada, recárgala también: 1.2.0 pide acceso a `returnyoutubedislikeapi.com`.

En [Releases](https://github.com/notnomoro/youtube-clean/releases) hay dos zip: `youtube-clean-chrome.zip` y `youtube-clean-firefox.zip`. El paso a paso está en [Instalación](docs/instalacion.md).

```powershell
./scripts/package.ps1
```

## Cómo funciona

1. El panel guarda un objeto, `youtubeClean`, en `storage.sync`.
2. El content script entra en `document_start`, solo en `youtube.com`.
3. Las clases en `<html>` esconden feed, Shorts, comentarios y anuncios de página. El CSS no pide red.
4. El anuncio del reproductor se silencia y se salta en cuanto existe el botón. Al terminar, vuelven el volumen y la velocidad de antes.
5. `/shorts/ID` pasa a `/watch?v=ID` si esa opción está encendida.
6. Patrocinios y dislikes salen por el service worker. El primero manda un prefijo del hash. El segundo, el id del video, y solo si el contador está encendido.

Qué se guarda y qué sale del equipo: [Privacidad](docs/privacidad.md). Cómo encajan las piezas: [Arquitectura](docs/arquitectura.md).

## Dislikes

YouTube sigue teniendo el botón de dislike en un video normal, pero esconde el número. En Shorts ni siquiera pinta el botón.

Youtube Clean escribe el conteo al lado. En un Short, si no hay botón, lo coloca junto al like. No vota. No inicia sesión. Solo lee.

| | |
|---|---|
| De dónde sale la idea en Shorts | [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-), de [Kirakiller1547](https://github.com/Kirakiller1547) |
| De dónde sale el número | [Return YouTube Dislike](https://returnyoutubedislike.com), `returnyoutubedislikeapi.com/votes` |
| Cuándo se pide | Protección encendida y **Mostrar el contador** encendido |
| Qué se manda | El id del video. Nada más |
| Código | Propio. Ese repositorio no se copia aquí |

Apagas el interruptor y la petición no se hace.

## Patrocinios

Los tiempos los marca la gente en SponsorBlock. Youtube Clean los lee, no los envía.

Al abrir un video, con la protección encendida y algún interruptor de esa sección activo, la barra del reproductor muestra el tramo. Cuando la reproducción llega ahí, el video salta al final y aparece el nombre: Patrocinio, Intro, Créditos. Si el tramo es de silencio, el video sigue y solo se quita el audio.

| Interruptor | Al instalar | Qué salta |
|---|---|---|
| Saltar patrocinadores | Encendido | La publicidad del propio creador |
| Saltar autopromo | Apagado | La promo de otro video o del canal |
| Saltar avisos | Apagado | Suscríbete, like o campana |
| Saltar intros | Apagado | La introducción |
| Saltar créditos | Apagado | Los créditos y la despedida |
| Saltar resúmenes | Apagado | El avance o el resumen |
| Saltar relleno | Apagado | El relleno |
| Saltar música ajena | Apagado | La música que no es del video |

La petición no manda el enlace. Manda los primeros 4 caracteres del SHA-256 del id del video a `https://sponsor.ajay.app`. Rebobinar dentro de un tramo lo deja verse.

## Capturas

<div align="center">

<img src="docs/screenshots/popup-inicio.png" alt="Panel de Youtube Clean, con anuncios y el inicio de patrocinios" width="360">
<br><sub><b>Panel</b> · protección, anuncios y patrocinios</sub>

<br><br>

<img src="docs/screenshots/popup-patrocinios.png" alt="Interruptores de patrocinios de SponsorBlock" width="360">
<br><sub><b>Patrocinios</b> · solo el de patrocinadores viene encendido</sub>

</div>

## Construido con

| Área | Qué usa |
|---|---|
| Extensión | Manifest V3, sin empaquetador |
| Panel | HTML, CSS y JavaScript en `popup/` |
| YouTube | Content script en `document_start` y CSS por clases en `<html>` |
| Ajustes | `storage.sync`, clave `youtubeClean` |
| Patrocinios | API pública de SponsorBlock. Prefijo SHA-256, no el enlace |
| Dislikes | API pública de Return YouTube Dislike. El id del video, solo con el contador encendido |
| Chromium | Carpeta `chrome/` |
| Firefox | Carpeta `firefox/`, id `youtube-clean@extension.local` |

## Créditos

No salió de cero. Cada parte se apoya en alguien que ya hacía bien una cosa.

| Proyecto | Qué aporta aquí |
|---|---|
| [YouTube Shorts Dislike Returner](https://github.com/Kirakiller1547/Youtube-Shorts-Dislike-Returner-) | Volver a mostrar el contador de dislikes en Shorts. Kirakiller1547. El código de este repo es propio. |
| [Super Video Downloader](https://github.com/alexch33/super-video-downloader) | La idea del botón de descarga. Es una app de Android, GPL-3.0. Aquí no se copia: se guarda el archivo directo que el reproductor ya recibió. |
| [Return YouTube Dislike](https://returnyoutubedislike.com) | El número. La API pública `returnyoutubedislikeapi.com`. |
| [SponsorBlock](https://github.com/ajayyy/SponsorBlock) | Los tramos de patrocinio, intro, créditos y el resto. Los tiempos son de su base, CC BY-NC-SA 4.0, © Ajay Ramachandran. |
| [Youtube-shorts-block](https://github.com/doma-itachi/Youtube-shorts-block) | Abrir los Shorts en el reproductor normal. MIT, © 2022 土間いたち. |
| [distraction-free-youtube-chrome-extension](https://github.com/adrianbartnik/distraction-free-youtube-chrome-extension) | Esconder feed, comentarios, notificaciones y apagar la reproducción automática. El DF Tube de [calkuta](https://chromewebstore.google.com/detail/df-tube-distraction-free/mjdepdfccjgcndkmemponafgioodelna), en Manifest V3. |
| [Youtube-AdBlocker](https://github.com/kananinirav/Youtube-AdBlocker) | Saltar el anuncio del reproductor y esconder los de la página. MIT, © 2022 kananinirav. |

Hecho por [Ferrán Ortega](https://github.com/notnomoro).

## Redes

- [GitHub](https://github.com/notnomoro) · [notnomoro](https://github.com/notnomoro)
- [YouTube](https://www.youtube.com/@notnomoro) · [@notnomoro](https://www.youtube.com/@notnomoro)
- [X](https://x.com/nomorooo) · [@nomorooo](https://x.com/nomorooo)
- [Web](https://notnomoro.github.io)

Si algo falla, abre un [issue](https://github.com/notnomoro/youtube-clean/issues) y di el navegador y qué estabas viendo. Si vas a tocar el código, mira [Contribuir](CONTRIBUTING.md).

## Licencia

**MIT**. El texto está en [LICENSE](LICENSE).

Las fuentes del panel van con la [SIL Open Font License 1.1](https://openfontlicense.org/).

<div align="center">
<sub><a href="https://github.com/notnomoro">GitHub</a> · <a href="https://www.youtube.com/@notnomoro">YouTube</a> · <a href="https://x.com/nomorooo">X</a> · <a href="https://notnomoro.github.io">notnomoro.github.io</a></sub>
</div>
