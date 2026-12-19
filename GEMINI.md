# GEMINI.md — Reglas fijas del proyecto (`lute-v3-experimental`)

## 1. Entorno y límites estrictos
- **Repositorio activo:** `/home/axm/lute-v3-experimental` · Rama: `feat/media-sync-prototype` · Servidor local: `http://localhost:5003`.
- **No tocar jamás:**
  - `/home/axm/Downloads/lute` (instancia de producción en puerto 5001).
  - Esquemas de bases de datos (`lute.db` y `media_sync.db`) ni archivos `.db`.
  - `lute/templates/ai/lookup.html` (su arreglo de scroll y estructura base son intocables; cualquier estilo o layout de la cabecera IA se aplica externamente desde `Mantine_Dark.css` e `index.html`).
- **Aislamiento de libros normales:** Ningún estilo ni script de Media Sync debe fugarse hacia libros normales de texto en escritorio (`> 980px`).
- **Verificación:** No abrir el navegador ni ejecutar pruebas automáticas tras editar; el usuario prueba manualmente en PC y Android (Redmi 10C) recargando con caché limpia. Indicar siempre si un cambio en Python requiere reiniciar Flask en el puerto 5003.

## 2. Invariantes técnicas obligatorias (no romper)
1. **Cero reparenting de iframes:** Nunca mover `#wordframeid`, `#dictframes` ni `#media-sync-dock` de contenedor padre al alternar Pantalla Completa o popups (evita recargar `YT.Player` y los iframes).
2. **Nunca modificar `pointer-events` en `<iframe>`:** En Chromium/Android mutar `pointer-events` en `#wordframeid` o `#dictframes` deja el scroll congelado tras gestos táctiles. Usar overlays escudo externos (`.media-fs-drag-shield`, `.lute-open-tap-shield`) y gating visual solo por `opacity`.
3. **Rendimiento GPU en móvil Android (`<= 980px` / `pointer: coarse`):**
   - No reintroducir `backdrop-filter` sobre ni junto al `<iframe>` de YouTube en móvil (`#reading-header`, `.media-center-play-btn`, `.media-seek-feedback`, `.media-fs-subtitle-box`).
   - `#reading_menu:not(.open-menu)` debe mantener `backdrop-filter: none; visibility: hidden; pointer-events: none;` en reposo.
   - Controles inactivos sobre el video (`.media-center-play-btn` oculto, `.media-seek-feedback:not(.is-visible)`) deben quedar en `display: none`.
   - Mantener padding/borde constantes en `p[data-media-decorated="1"]` (cero reflow al activar `.media-cue-active`).
4. **Defensa anti-tap-through en 3 capas (móvil):**
   - Vaciar `#wordframeid` a `/read/empty` al cerrar (`closeFsLookup` / `_hide_term_edit_form`).
   - Suprimir click sintético en `touchend` (`{ passive: false }`) sobre `#media-fs-subtitle-box`.
   - Escudo temporal `#lute-open-tap-shield` (~350 ms) al abrir el popup en móvil/táctil (sin tocar `pointer-events` de iframes).
5. **Controles exclusivos de escritorio:** Ocultar siempre en móvil con `.media-desktop-only` / `.media-menu-desktop-only` (cubre `max-width: 980px` y `(hover: none) and (pointer: coarse)`).

## 3. Guía de diseño vigente (Claro y Oscuro)
- **Estética base:** Frosted glass sobrio de alto contraste en ambos temas (`html[data-color-scheme="dark" | "light"]`), bordes finos de `1px`, tipografía `Poppins`, cero adornos innecesarios.
- **Píldoras segmentadas unificadas:** Botones unidos con `gap: 0; margin-left: -1px`, esquinas exteriores `6px` (`6px 0 0 6px` / `0 6px 6px 0`), interiores `0`, y `z-index: 2` en estado activo/hover:
  - Estados `[1|2|3|4|5]`, `[✓|⊘]`, acciones `[🗑|💾]` (mismo tamaño cuadrado que `[✓|⊘]`).
  - Cabecera Diccionario IA: `.ai-badges` unificadas + `[✦|↻|⚙]` a la misma altura (`28px` PC / `30px` móvil).
- **Cabecera del Diccionario IA (PC y móvil):** Flujo inteligente en 1 línea si cabe todo, o 2 líneas (`.ai-header-stacked`: línea 1 solo término + audio; línea 2 `.ai-badges` izquierda + `[✦|↻|⚙]` derecha), gestionado por `wireAiHeader` en `index.html`.
- **Term Form en móvil (`data-fs-mobile="1"`):**
  - 4 campos (`#text`, `Parents` Tagify, `#romanization`, `#translation`) fusionados en un único bloque rectangular (`border-radius: 8px` solo en extremos, divisores horizontales `1px`).
  - Dos variantes: `data-fs-layout="compact"` (Fullscreen móvil, con tirador táctil persistente en `#translation`) y `data-fs-layout="vertical"` (tarjeta flotante glossy global).
  - Pestañas `#dicttabs`: diccionarios externos a la izquierda; píldora `[Sentences | (Split) | IA | Imágenes]` a la derecha.
- **Term Form en PC (`html:not([data-fs-mobile="1"])`):** 3 niveles adaptativos según ancho del iframe `#wordframeid`:
  - Estrecho (`<= 299px`), Medio (`300px–440px`), Ancho (`>= 441px`).
- **Reproductor de video:** Barra inferior siempre oscura monocromática (`#media-overlay-bar`), iconos curvos `↺`/`↻` (sin texto `-5s`/`+5s`), popover `#media-settings-popover` de 2 vistas (`Main` y `‹ Subtitles`), Modo Podcast High-Contrast (arriba/abajo) y doble clic / tecla `F` para Pantalla Completa en PC.
## 4. Flujo automático de Git (gestionado por el agente)
- **Rama base estable:** `feat/media-sync-prototype`.
- **Antes de editar código en cualquier tarea nueva:** Verifica `git status`. Si el árbol está limpio y estamos en la rama base, crea y cambia automáticamente a una rama temporal descriptiva (ej. `feat/nombre-corto` o `fix/nombre-corto`) antes de modificar archivos.
- **Cierre cuando el usuario aprueba la prueba:** Haz commit claro, actualiza `PROJECT_STATE.md` de forma breve, fusiona la rama temporal en `feat/media-sync-prototype` y elimina la rama temporal local.
- **Si el usuario pide descartar o revertir:** Descarta los cambios locales, regresa a `feat/media-sync-prototype` y borra la rama temporal.
- **Límites estrictos:** Nunca ejecutes `git push`, `git push --force`, ni borres tags o commits previos sin orden explícita del usuario. Nunca incluyas archivos `.db`, `.sqlite` ni credenciales en un commit.
