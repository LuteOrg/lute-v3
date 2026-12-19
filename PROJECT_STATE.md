# PROJECT_STATE.md — Mapa vivo del proyecto (`feat/media-sync-prototype`)

## 1. Mapa de módulos y archivos clave

| Archivo | Responsabilidad principal |
|---|---|
| `lute/static/js/media-sync.js` | Motor del reproductor unificado (YouTube `YT.Player` + `<video>`/`<audio>` local), barra superpuesta, Modo Podcast (arriba/abajo), Loop 3 estados (`Off`/`3×`/`∞`), Auto-pause por cue, Native YouTube, Pantalla Completa con rotación Android, subtítulos interactivos (clic + multi-palabra + hover), aviso/automatización de fin de página, salto entre páginas por seek, tecla `F` / doble clic en video (PC), ventana optimista `pendingPlayUntil` + caché de scrubber y `MutationObserver` con `rAF`. |
| `lute/templates/media/_video_player.html` | Markup del dock `#media-sync-dock`: `#media-player-viewport`, `#media-click-shield`, `#media-center-play-btn`, feedback de doble toque, `#media-fs-subtitle-layer`, `#media-fs-page-prompt`, `#media-overlay-bar`, `#media-podcast-bar` y `#media-settings-popover` (2 vistas + controles solo-PC: *Pause on tooltip hover* y *Tooltip size*). |
| `lute/templates/read/index.html` | Controladores globales de lectura: `window.LuteGlassPopup` (atributos `data-fs-glass`/`data-fs-mobile`/`data-fs-layout`, `wireAiHeader`, tirador táctil de `#translation`, `#lute-open-tap-shield`, gating por `opacity` de `#wordframeid`/`#dictframes`), `window.LuteQuickTooltip` (hover PC interactivo con scroll, auto-pausa opcional y escala `--lute-tip-scale`; 1.º/2.º toque en móvil), backdrop/cierre de `#reading_menu` y métricas de `#reading-header`. |
| `lute/templates/read/term_form_base.html` | Script inline pre-pintado (`<head>` + `<style id="lute-prepaint-bg">`) que aplica síncronamente `data-color-scheme`, `data-fs-glass`, `data-fs-mobile`, `data-fs-layout` y fondo inicial antes de `styles.css` para eliminar parpadeo blanco. |
| `lute/themes/css/Mantine_Dark.css` | Hoja maestra (Claro/Oscuro): reproductor unificado, Modo Podcast, Fullscreen y popup glossy, tarjeta móvil global, bloque fusionado 4 campos, píldoras segmentadas, 3 niveles adaptativos PC, `#reading_menu` frosted glass + acordeones, `#reading-header` móvil, `LuteQuickTooltip` (y escala PC), alivio GPU Android y gating `.lute-frame-loading`. |
| `lute/static/js/dict-tabs.js` | Pestañas de diccionarios con claves estables (`ai`, `sentences`, `images`, `dict:<id>`), persistencia en `localStorage` (`lute_active_dict_tab`), **Diccionario IA (`ai`) por defecto** y supresión de `do_lookup()` inicial sin término abierto. |
| `lute/static/js/lute.js` | Selección multi-palabra entre líneas de subtítulos (inserta `" "` al cambiar `data-paragraph-id`, respetando puntuación/CJK) y hooks de `.lute-frame-loading` en `_show_wordframe_url` / `_hide_term_edit_form`. |
| `lute/templates/read/reading_menu.html` | Menú lateral `#reading_menu` con sección *Video & Subtitles*, selector de tema, acordeones verticales en PC y móvil, y controles tipográficos. |
| `lute/templates/media/import.html` + `lute/media/routes.py` + `lute/media/service.py` | Importador YouTube / archivo local con widget nativo Tagify de Tags (vacío por defecto, sin tags automáticos), `Words per page` (default `250`, sin partir cues) y API `/media/api/book/<id>/(info\|cues\|progress)` + `/media/stream/<id>`. |
| `lute/book/routes.py` + `lute/templates/book/edit.html` | Guard de `Edit book` para libros con `get_book_media(bookid)`: oculta `Audio file` (muestra *"Managed by Media Sync"*) e ignora subidas en `POST`, evitando doble reproductor. |

## 2. Claves principales en `localStorage`
- **Reproductor:** `lute_media_speed`, `lute_media_skip_sec`, `lute_media_overlay_hide_ms`, `lute_media_autopause`, `lute_media_podcast_mode`, `lute_media_podcast_pos`, `lute_media_cc_enabled`, `lute_media_autoscroll`, `lute_media_autoscroll_pause_ms`, `lute_media_video_pos`, `lute_media_panel_mode`, `lute_media_ts_mode`, `lute_media_flow_mode`, `lute_media_progress_<bookId>`.
- **Fullscreen y popups:** `lute_media_fs_sub_size`, `lute_media_fs_sub_pos`, `lute_media_fs_hide_colors`, `lute_media_fs_page_mode`, `lute_media_fs_lookup_rect` (PC), `lute_media_fs_lookup_mobile_w` (móvil), `lute_mobile_fs_translation_h` (alto `#translation` compacto).
- **PC Tooltip y Diccionario:** `lute_media_hover_autopause`, `lute_quick_tooltip_scale`, `lute_active_dict_tab`.

## 3. Bugs críticos ya resueltos (no regresar)
- **PC Pantalla Completa en blanco:** `body.media-dock-right` mantiene `#read_pane_right` visible (`z-index: 10050`) porque `#media-sync-dock` vive dentro de `#media-right-slot`.
- **Popover ⚙ muerto en PC Fullscreen:** `.media-settings-popover` lleva `pointer-events: auto !important;` explícito para no heredar `pointer-events: none` de `#read_pane_right`.
- **Tecla `F` / Focus mode ocultando reproductor:** `KeyF` alterna Fullscreen en libros de video en PC; `mountPlayer()` limpia `.focus-mode-active` con `videoPos === 'right'`; CSS blinda `#read_pane_right { display: flex !important }` en fullscreen.
- **Congelamiento y desincronización de YouTube en Android:** Eliminados `backdrop-filter` activos sobre/junto al iframe en móvil, `display: none` en overlays inactivos, cero reflow en `.media-cue-active`, ventana optimista `pendingPlayUntil` (1500 ms) + soporte `BUFFERING (3)` en `isPlaying()`/`syncTick()`, caché DOM del scrubber y `rAF` en `MutationObserver`.
- **Scroll congelado tras redimensionar bordes en móvil:** Cero mutación de `pointer-events` sobre `<iframe>`; limpieza idempotente en `lostpointercapture`/`pointercancel`/`blur` con `.media-fs-drag-shield`.
- **Tap-through / clic fantasma en `#delete` al abrir popup:** Defensa en 3 capas (`/read/empty` al cerrar + `preventDefault` en `touchend` + `#lute-open-tap-shield`).
- **Parpadeo blanco y término anterior al abrir popup:** Pre-pintado síncrono en `term_form_base.html` + gating por `opacity` (`.lute-frame-loading` con respaldo 650 ms).
- **Recuadro blanco roto (Merriam-Webster) al abrir libro:** `dict-tabs.js` persiste la pestaña activa, usa `ai` por defecto y no lanza `do_lookup()` sin término abierto.
- **Scroll roto en `#reading_menu`:** `height: 100dvh; overflow-y: auto; flex-shrink: 0` en hijos + submenús convertidos a acordeón vertical en PC y móvil.
- **Timestamps `Col` solapados sobre la 1.ª palabra:** `p[data-media-decorated="1"]` no pisa `padding-left` con shorthand; `Col` mantiene `padding-left: 58px` (PC) / `54px` (móvil).
- **Palabras pegadas en modo Flow / multi-palabra:** `::after { content: " "; }` en último `span.textitem` de cada `<p>` en Flow y espacio al cambiar `data-paragraph-id` en `lute.js`.
- **Mini tooltip PC cerrándose al intentar hacer scroll:** Gap reducido a `6px`, retardo `hideHoverTimer` (220 ms), `pointerenter`/`pointerleave`/`wheel` en `#lute-quick-tooltip` y respeto de `isPointerInside()` en `renderFsSubtitle()`.
