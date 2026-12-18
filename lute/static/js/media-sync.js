/**
 * Lute Sidecar Media Sync Controller (V2.1)
 * Synchronizes YouTube / Local Video / Local Audio with Lute's rendered <p> lines
 * without touching Lute's legacy database schema or word-clicking logic.
 */
(function () {
  var bookIdEl = document.getElementById('book_id');
  var pageNumEl = document.getElementById('page_num');
  if (!bookIdEl || !pageNumEl) return;

  var bookId = bookIdEl.value;
  var pageNum = pageNumEl.value;
  if (!bookId || !pageNum) return;

  var dock = document.getElementById('media-sync-dock');
  var stage = document.getElementById('media-player-stage');
  var badge = document.getElementById('media-sync-badge');
  var timeEl = document.getElementById('media-sync-time');
  var pillEl = document.getElementById('media-toolbar-pill');
  var pillTimeEl = document.getElementById('media-pill-time');
  var wakeZone = document.getElementById('media-pill-wake-zone');
  var toolbarCloseBtn = document.getElementById('media-toolbar-close-btn');
  var loopBtn = document.getElementById('media-loop-btn');
  var autoScrollBtn = document.getElementById('media-autoscroll-btn');
  var rateSelect = document.getElementById('media-rate-select');
  var collapseBtn = document.getElementById('media-collapse-btn');

  var leftSlot = document.getElementById('media-left-slot');
  var rightSlot = document.getElementById('media-right-slot');
  var tabsSlot = document.getElementById('media-tabs-slot');
  var leftPane = document.getElementById('read_pane_left');
  var rightPane = document.getElementById('read_pane_right');
  var rightBody = document.getElementById('read_pane_right_body');
  var splitHandle = document.getElementById('media-split-col-handle');
  var menuSection = document.getElementById('media-menu-section');

  if (!dock || !stage) return;

  var mobileMQ = window.matchMedia('(max-width: 980px)');

  function readPref(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writePref(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (e) {}
  }

  var clampedHeight = Math.max(150, Math.min(360, parseInt(readPref('lute_media_video_height', '220'), 10) || 220));
  var clampedSplitCol = Math.max(28, Math.min(72, parseFloat(readPref('lute_media_split_col_pct', '54')) || 54));
  var clampedGap = Math.max(2, Math.min(24, parseInt(readPref('lute_media_cue_gap', '10'), 10) || 10));
  var clampedOffset = Math.max(0, Math.min(240, parseInt(readPref('lute_media_text_offset', '0'), 10) || 0));

  var prefs = {
    videoPos: readPref('lute_media_video_pos', 'right'),
    panelMode: readPref('lute_media_panel_mode', 'split'),
    splitColPct: clampedSplitCol,
    splitSwapped: readPref('lute_media_split_swapped', '0') === '1',
    toolbarOpen: readPref('lute_media_toolbar_open', '0') === '1',
    videoHeight: clampedHeight,
    tsMode: readPref('lute_media_ts_mode', 'column'),
    flowMode: readPref('lute_media_flow_mode', 'lines'),
    textWidth: readPref('lute_media_text_width', 'full'),
    textAlign: readPref('lute_media_text_align', 'left'),
    textOffset: clampedOffset,
    cueGap: clampedGap
  };

  var state = {
    mediaInfo: null,
    allCuesByPage: null,
    cues: [],
    loadedPageNum: String(pageNum),
    activeIdx: -1,
    loop: false,
    autoScroll: true,
    collapsed: false,
    ytPlayer: null,
    htmlMedia: null,
    pollTimer: null,
    pillHideTimer: null,
    lastLocalSaveMs: 0,
    lastBackendSaveMs: 0,
    lastSavedSec: -1,
    mounted: false
  };

  function isMobileViewport() {
    return mobileMQ.matches;
  }

  function formatSec(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function getCurrentTime() {
    if (state.htmlMedia) return state.htmlMedia.currentTime || 0;
    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      return state.ytPlayer.getCurrentTime() || 0;
    }
    return 0;
  }

  function isPlaying() {
    if (state.htmlMedia) return !state.htmlMedia.paused && !state.htmlMedia.ended;
    if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === 'function') {
      return state.ytPlayer.getPlayerState() === 1;
    }
    return false;
  }

  function seekTo(sec, shouldPlay) {
    if (state.htmlMedia) {
      state.htmlMedia.currentTime = sec;
      if (shouldPlay) state.htmlMedia.play().catch(function () {});
    } else if (state.ytPlayer && typeof state.ytPlayer.seekTo === 'function') {
      state.ytPlayer.seekTo(sec, true);
      if (shouldPlay && typeof state.ytPlayer.playVideo === 'function') {
        state.ytPlayer.playVideo();
      }
    }
    persistProgress(true, sec);
  }

  function wakePill(autoHideMs) {
    if (state.pillHideTimer) {
      clearTimeout(state.pillHideTimer);
      state.pillHideTimer = null;
    }
    dock.classList.remove('pill-autohidden');
    if (prefs.toolbarOpen || state.collapsed) return;
    var delay = typeof autoHideMs === 'number' ? autoHideMs : 3000;
    if (delay > 0) {
      state.pillHideTimer = setTimeout(function () {
        if (!prefs.toolbarOpen && !state.collapsed) {
          dock.classList.add('pill-autohidden');
        }
      }, delay);
    }
  }

  function readSavedProgress(info) {
    var localSec = parseFloat(readPref('lute_media_progress_' + bookId, '0')) || 0;
    var dbSec = (info && typeof info.last_position_sec === 'number') ? info.last_position_sec : 0;
    return dbSec > 0 ? dbSec : Math.max(localSec, 0);
  }

  function persistProgress(forceBackend, explicitSec) {
    var t = typeof explicitSec === 'number' ? explicitSec : getCurrentTime();
    if (typeof t !== 'number' || isNaN(t) || t < 0) return;
    var now = Date.now();
    var rounded = Math.floor(t);

    if (forceBackend || now - state.lastLocalSaveMs >= 2000) {
      state.lastLocalSaveMs = now;
      writePref('lute_media_progress_' + bookId, String(rounded));
    }

    if (forceBackend || (now - state.lastBackendSaveMs >= 5000 && Math.abs(rounded - state.lastSavedSec) >= 2)) {
      state.lastBackendSaveMs = now;
      state.lastSavedSec = rounded;
      try {
        fetch('/media/api/book/' + encodeURIComponent(bookId) + '/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ time: rounded }),
          keepalive: true
        }).catch(function () {});
      } catch (e) {}
    }
  }

  function pauseMedia() {
    if (state.htmlMedia && !state.htmlMedia.paused) {
      state.htmlMedia.pause();
    } else if (state.ytPlayer && typeof state.ytPlayer.pauseVideo === 'function') {
      state.ytPlayer.pauseVideo();
    }
  }

  function setRate(rate) {
    var r = parseFloat(rate) || 1.0;
    if (state.htmlMedia) {
      state.htmlMedia.playbackRate = r;
    } else if (state.ytPlayer && typeof state.ytPlayer.setPlaybackRate === 'function') {
      state.ytPlayer.setPlaybackRate(r);
    }
  }

  function updateMobileLayoutMetrics() {
    var hdr = document.getElementById('reading-header');
    if (isMobileViewport()) {
      var hdrH = hdr ? Math.ceil(hdr.getBoundingClientRect().height) : 68;
      var dockH = leftSlot ? Math.ceil(leftSlot.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty('--mobile-header-h', hdrH + 'px');
      document.documentElement.style.setProperty('--mobile-top-stack-h', (hdrH + dockH) + 'px');
      if (leftPane) leftPane.style.setProperty('--mobile-header-h', hdrH + 'px');
    } else {
      document.documentElement.style.removeProperty('--mobile-header-h');
      document.documentElement.style.removeProperty('--mobile-top-stack-h');
      if (leftPane) leftPane.style.removeProperty('--mobile-header-h');
    }
  }

  function getModeIconSVG(mode, mobile) {
    if (mode === 'split') {
      if (mobile) {
        return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
      }
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="3" x2="12" y2="21"/></svg>';
    }
    if (mode === 'term') {
      return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    }
    return '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>';
  }

  function getModeTooltip(mode, mobile) {
    if (mode === 'split') {
      return mobile
        ? 'View: Split (Top/Bottom) — Click for Term Form only'
        : 'View: Side-by-Side Split — Click for Term Form only';
    }
    if (mode === 'term') {
      return 'View: Term Form only — Click for Dictionary only';
    }
    return mobile
      ? 'View: Dictionary only — Click for Split (Top/Bottom)'
      : 'View: Dictionary only — Click for Side-by-Side Split';
  }

  function updateLayoutToggleBtn() {
    var btn = document.getElementById('media-layout-toggle-btn');
    if (!btn) return;
    var mobile = isMobileViewport();
    btn.innerHTML = getModeIconSVG(prefs.panelMode, mobile);
    btn.title = getModeTooltip(prefs.panelMode, mobile);
    btn.classList.toggle('is-active', prefs.panelMode === 'split' || prefs.panelMode === 'term');
  }

  function mountTabsSlotAndButtons() {
    var dictTabs = document.getElementById('dicttabs');
    if (tabsSlot && dictTabs && dictTabs.parentNode !== tabsSlot) {
      tabsSlot.appendChild(dictTabs);
      tabsSlot.style.display = 'block';
    }

    var staticTabs = document.getElementById('dicttabsstatic');
    if (!staticTabs) return;

    if (!document.getElementById('media-layout-toggle-btn')) {
      var toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.id = 'media-layout-toggle-btn';
      toggleBtn.className = 'dict-btn media-layout-toggle-btn';
      toggleBtn.setAttribute('aria-label', 'Switch layout mode (Split / Term Form / Dictionary)');
      toggleBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var order = ['split', 'term', 'dict'];
        var next = order[(order.indexOf(prefs.panelMode) + 1) % order.length];
        applyPanelMode(next);
      });

      var aiBtn = document.getElementById('dict-ai-btn') || staticTabs.querySelector('.dict-ai-btn');
      if (aiBtn) {
        staticTabs.insertBefore(toggleBtn, aiBtn);
      } else {
        staticTabs.appendChild(toggleBtn);
      }
    }

    if (!document.getElementById('media-mobile-close-btn')) {
      var closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.id = 'media-mobile-close-btn';
      closeBtn.className = 'dict-btn media-mobile-close-btn';
      closeBtn.title = 'Close and return to text';
      closeBtn.setAttribute('aria-label', 'Close dictionary');
      closeBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
      closeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.closeRightPane === 'function') {
          window.closeRightPane();
        }
      });
      staticTabs.appendChild(closeBtn);
    }

    if (dictTabs && !dictTabs.getAttribute('data-media-smart-jump')) {
      dictTabs.setAttribute('data-media-smart-jump', '1');
      dictTabs.addEventListener('click', function (e) {
        var clickedBtn = e.target.closest('.dict-btn');
        if (!clickedBtn) return;
        if (clickedBtn.id === 'media-layout-toggle-btn' || clickedBtn.id === 'media-mobile-close-btn') return;
        if (prefs.panelMode === 'term') {
          applyPanelMode('dict');
        }
      });
    }

    updateLayoutToggleBtn();
  }

  function placeDock(isInitial) {
    if (!leftSlot || !rightSlot) return;
    var targetIsRight = !isMobileViewport() && prefs.videoPos === 'right';
    var targetContainer = targetIsRight ? rightSlot : leftSlot;
    var alreadyInTarget = dock.parentNode === targetContainer;

    if (targetIsRight) {
      rightSlot.style.display = 'block';
      if (rightPane) rightPane.classList.add('has-media-right');
    } else {
      rightSlot.style.display = 'none';
      if (rightPane) rightPane.classList.remove('has-media-right');
    }

    if (!alreadyInTarget) {
      if (isInitial || !state.mounted || !state.mediaInfo) {
        targetContainer.appendChild(dock);
      } else {
        var savedTime = getCurrentTime();
        var wasPlaying = isPlaying();
        var savedRate = rateSelect ? rateSelect.value : '1';

        if (state.mediaInfo.media_type === 'youtube') {
          if (state.ytPlayer && typeof state.ytPlayer.destroy === 'function') {
            try { state.ytPlayer.destroy(); } catch (e) {}
            state.ytPlayer = null;
          }
          stage.innerHTML = '<div id="media-yt-mount"></div>';
          targetContainer.appendChild(dock);
          if (window.YT && window.YT.Player) {
            initYTPlayer(state.mediaInfo.source_ref, savedTime, wasPlaying, savedRate);
          }
        } else {
          targetContainer.appendChild(dock);
          if (state.htmlMedia) {
            try {
              state.htmlMedia.currentTime = savedTime;
              state.htmlMedia.playbackRate = parseFloat(savedRate) || 1.0;
              if (wasPlaying) state.htmlMedia.play().catch(function () {});
            } catch (e) {}
          }
        }
      }
    }

    updateMobileLayoutMetrics();
    updateLayoutToggleBtn();
  }

  function applyPanelMode(mode) {
    if (!mode || (mode !== 'split' && mode !== 'term' && mode !== 'dict')) {
      mode = 'split';
    }
    prefs.panelMode = mode;
    writePref('lute_media_panel_mode', mode);

    if (rightBody) {
      rightBody.classList.remove('panel-mode-split', 'panel-mode-term', 'panel-mode-dict');
      rightBody.classList.add('panel-mode-' + mode);
      rightBody.classList.toggle('split-swapped', prefs.splitSwapped);
      rightBody.style.setProperty('--media-split-col', prefs.splitColPct + '%');
    }

    updateLayoutToggleBtn();

    if (typeof window.refreshActiveDictFrame === 'function') {
      setTimeout(window.refreshActiveDictFrame, 80);
    }
  }

  function applyToolbarState() {
    dock.classList.toggle('toolbar-open', prefs.toolbarOpen);
    if (pillEl) {
      pillEl.classList.toggle('is-loop-active', state.loop);
    }
    updateMobileLayoutMetrics();
  }

  function applyCustomization() {
    if (!state.mediaInfo || !state.mediaInfo.has_media || !document.body.classList.contains('has-media-book')) {
      return;
    }
    dock.style.setProperty('--media-video-height', prefs.videoHeight + 'px');

    var heightRange = document.getElementById('media-height-range');
    var heightVal = document.getElementById('media-height-val');
    if (heightRange) heightRange.value = String(prefs.videoHeight);
    if (heightVal) heightVal.textContent = prefs.videoHeight + 'px';

    var gapRange = document.getElementById('media-gap-range');
    var gapVal = document.getElementById('media-gap-val');
    if (gapRange) gapRange.value = String(prefs.cueGap);
    if (gapVal) gapVal.textContent = prefs.cueGap + 'px';

    var offsetRange = document.getElementById('media-offset-range');
    var offsetVal = document.getElementById('media-offset-val');
    if (offsetRange) offsetRange.value = String(prefs.textOffset);
    if (offsetVal) offsetVal.textContent = prefs.textOffset + 'px';

    var theText = document.getElementById('thetext');
    if (theText) {
      theText.classList.remove('media-ts-column', 'media-ts-inline', 'media-ts-hidden');
      theText.classList.add('media-ts-' + prefs.tsMode);

      theText.classList.remove('media-flow-lines', 'media-flow-paragraphs');
      theText.classList.add('media-flow-' + prefs.flowMode);

      theText.classList.toggle('media-text-compact', prefs.textWidth === 'compact');
      theText.classList.remove('media-text-align-left', 'media-text-align-center', 'media-text-align-right');
      theText.classList.add('media-text-align-' + prefs.textAlign);
      theText.style.setProperty('--media-cue-gap', prefs.cueGap + 'px');
      theText.style.setProperty('--media-text-offset', prefs.textOffset + 'px');
    }

    if (menuSection) {
      var syncGroup = function (attr, currentVal) {
        var pills = menuSection.querySelectorAll('[' + attr + ']');
        for (var i = 0; i < pills.length; i++) {
          pills[i].classList.toggle('is-active', pills[i].getAttribute(attr) === currentVal);
        }
      };
      syncGroup('data-media-pos', prefs.videoPos);
      syncGroup('data-media-ts', prefs.tsMode);
      syncGroup('data-media-flow', prefs.flowMode);
      syncGroup('data-media-width', prefs.textWidth);
      syncGroup('data-media-align', prefs.textAlign);
    }

    updateMobileLayoutMetrics();
  }

  function highlightCue(idx) {
    var theText = document.getElementById('thetext');
    if (!theText) return;
    var paragraphs = theText.querySelectorAll('p');
    if (state.activeIdx === idx) return;

    if (state.activeIdx >= 0 && paragraphs[state.activeIdx]) {
      paragraphs[state.activeIdx].classList.remove('media-cue-active');
    }
    state.activeIdx = idx;
    if (idx >= 0 && paragraphs[idx]) {
      paragraphs[idx].classList.add('media-cue-active');
      if (state.autoScroll && isPlaying()) {
        paragraphs[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function syncTick() {
    if (!state.cues.length) return;
    var t = getCurrentTime();
    if (t > 0 || !state.mounted) {
      var formatted = formatSec(t);
      if (timeEl) timeEl.textContent = formatted;
      if (pillTimeEl) pillTimeEl.textContent = formatted;
    }

    if (isPlaying()) {
      persistProgress(false, t);
    }

    if (state.loop && state.activeIdx >= 0 && state.cues[state.activeIdx]) {
      var activeCue = state.cues[state.activeIdx];
      if (t >= activeCue.end_sec && isPlaying()) {
        seekTo(activeCue.start_sec, true);
        return;
      }
    }

    var foundIdx = -1;
    for (var i = 0; i < state.cues.length; i++) {
      var c = state.cues[i];
      if (t >= c.start_sec && t < c.end_sec) {
        foundIdx = c.para_index;
        break;
      }
    }
    if (foundIdx !== -1) {
      highlightCue(foundIdx);
    }
  }

  function decorateParagraphs() {
    if (!state.mediaInfo || !state.mediaInfo.has_media) return;
    var theText = document.getElementById('thetext');
    if (!theText) return;

    applyCustomization();

    if (!state.cues.length) return;
    var paragraphs = theText.querySelectorAll('p');
    if (!paragraphs.length) return;

    state.cues.forEach(function (cue) {
      var p = paragraphs[cue.para_index];
      if (!p || p.getAttribute('data-media-decorated') === '1') return;
      p.setAttribute('data-media-decorated', '1');
      p.setAttribute('data-cue-start', cue.start_sec);
      p.setAttribute('data-cue-end', cue.end_sec);

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'media-ts-pill';
      btn.textContent = formatSec(cue.start_sec);
      btn.title = 'Jump to ' + formatSec(cue.start_sec);
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        highlightCue(cue.para_index);
        seekTo(cue.start_sec, true);
      });
      btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      btn.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
      p.insertBefore(btn, p.firstChild);
    });
  }

  function decorateForPage(pNum) {
    if (!state.mediaInfo || !state.mediaInfo.has_media) return;
    var key = String(pNum);
    state.loadedPageNum = key;
    state.activeIdx = -1;

    if (state.allCuesByPage && Object.prototype.hasOwnProperty.call(state.allCuesByPage, key)) {
      state.cues = state.allCuesByPage[key] || [];
      decorateParagraphs();
      return;
    }

    // Fallback single-page fetch if preloaded cache wasn't ready yet
    fetch('/media/api/book/' + encodeURIComponent(bookId) + '/page/' + encodeURIComponent(key) + '/cues')
      .then(function (r2) { return r2.json(); })
      .then(function (cueData) {
        state.cues = (cueData && cueData.cues) || [];
        if (state.allCuesByPage) state.allCuesByPage[key] = state.cues;
        decorateParagraphs();
      })
      .catch(function (err) {
        console.debug('Media cues notice:', err);
      });
  }

  function wireSplitDividerDrag() {
    if (!splitHandle || !rightBody) return;
    splitHandle.title = 'Drag to resize · Double-click to swap sides';

    var dragging = false;

    splitHandle.addEventListener('dblclick', function (e) {
      if (isMobileViewport()) return;
      e.preventDefault();
      e.stopPropagation();
      prefs.splitSwapped = !prefs.splitSwapped;
      writePref('lute_media_split_swapped', prefs.splitSwapped ? '1' : '0');
      rightBody.classList.toggle('split-swapped', prefs.splitSwapped);
      if (typeof window.refreshActiveDictFrame === 'function') {
        setTimeout(window.refreshActiveDictFrame, 40);
      }
    });

    splitHandle.addEventListener('pointerdown', function (e) {
      if (isMobileViewport()) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      splitHandle.classList.add('is-dragging');
      if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('none');
      if (splitHandle.setPointerCapture) {
        try { splitHandle.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });

    var onMove = function (e) {
      if (!dragging) return;
      var rect = rightBody.getBoundingClientRect();
      if (rect.width <= 0) return;
      var pct = ((e.clientX - rect.left) / rect.width) * 100;
      prefs.splitColPct = Math.max(28, Math.min(72, pct));
      rightBody.style.setProperty('--media-split-col', prefs.splitColPct.toFixed(1) + '%');
    };

    var onEnd = function (e) {
      if (!dragging) return;
      dragging = false;
      splitHandle.classList.remove('is-dragging');
      if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('auto');
      writePref('lute_media_split_col_pct', prefs.splitColPct.toFixed(1));
      if (splitHandle.releasePointerCapture && e.pointerId !== undefined) {
        try { splitHandle.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      if (typeof window.refreshActiveDictFrame === 'function') {
        window.refreshActiveDictFrame();
      }
    };

    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerup', onEnd);
    document.addEventListener('pointercancel', onEnd);
  }

  function mountPlayer(info) {
    document.body.classList.add('has-media-book');
    if (rightPane) rightPane.classList.add('has-media-panel');

    placeDock(true);
    dock.style.display = 'block';
    if (menuSection) menuSection.style.display = 'block';
    if (leftPane) leftPane.classList.add('has-media-sync');

    mountTabsSlotAndButtons();
    var staticTabs = document.getElementById('dicttabsstatic');
    if (staticTabs && window.MutationObserver) {
      var tabsObs = new MutationObserver(function () {
        mountTabsSlotAndButtons();
      });
      tabsObs.observe(staticTabs, { childList: true });
    }

    applyToolbarState();
    applyPanelMode(prefs.panelMode);
    applyCustomization();

    var initialSec = readSavedProgress(info);
    if (initialSec > 0) {
      var initialFmt = formatSec(initialSec);
      if (timeEl) timeEl.textContent = initialFmt;
      if (pillTimeEl) pillTimeEl.textContent = initialFmt;
    }

    if (info.media_type === 'youtube') {
      badge.textContent = 'YouTube';
      if (window.YT && window.YT.Player) {
        initYTPlayer(info.source_ref, initialSec, false, null);
      } else {
        window.onYouTubeIframeAPIReady = function () {
          initYTPlayer(info.source_ref, initialSec, false, null);
        };
        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    } else if (info.media_type === 'local_video') {
      badge.textContent = 'Local Video';
      stage.innerHTML = '';
      var vid = document.createElement('video');
      vid.id = 'media-html5-el';
      vid.controls = true;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.src = '/media/stream/' + bookId;
      if (initialSec > 0) {
        vid.addEventListener('loadedmetadata', function () {
          try { vid.currentTime = initialSec; } catch (e) {}
        }, { once: true });
      }
      vid.addEventListener('timeupdate', syncTick);
      vid.addEventListener('pause', function () { persistProgress(true); wakePill(3000); });
      vid.addEventListener('play', function () { wakePill(3000); });
      stage.appendChild(vid);
      state.htmlMedia = vid;
    } else {
      badge.textContent = 'Local Audio';
      stage.innerHTML = '';
      var aud = document.createElement('audio');
      aud.id = 'media-html5-el';
      aud.controls = true;
      aud.preload = 'metadata';
      aud.src = '/media/stream/' + bookId;
      if (initialSec > 0) {
        aud.addEventListener('loadedmetadata', function () {
          try { aud.currentTime = initialSec; } catch (e) {}
        }, { once: true });
      }
      aud.addEventListener('timeupdate', syncTick);
      aud.addEventListener('pause', function () { persistProgress(true); wakePill(3000); });
      aud.addEventListener('play', function () { wakePill(3000); });
      stage.appendChild(aud);
      state.htmlMedia = aud;
    }

    state.mounted = true;
    wakePill(3000);
    setTimeout(updateMobileLayoutMetrics, 60);

    if (!state.pollTimer) {
      state.pollTimer = setInterval(syncTick, 200);
    }
  }

  function initYTPlayer(videoId, startSec, autoPlay, playbackRate) {
    var pVars = {
      rel: 0,
      modestbranding: 1,
      playsinline: 1
    };
    if (typeof startSec === 'number' && startSec >= 1) {
      pVars.start = Math.floor(startSec);
    }
    state.ytPlayer = new window.YT.Player('media-yt-mount', {
      videoId: videoId,
      width: '100%',
      height: '100%',
      playerVars: pVars,
      events: {
        onReady: function (ev) {
          if (typeof startSec === 'number' && startSec > 0 && autoPlay) {
            ev.target.seekTo(startSec, true);
          }
          if (playbackRate) {
            ev.target.setPlaybackRate(parseFloat(playbackRate) || 1.0);
          }
          if (autoPlay) {
            ev.target.playVideo();
          }
          updateMobileLayoutMetrics();
        },
        onStateChange: function (ev) {
          wakePill(3000);
          if (ev && ev.data === 2) {
            persistProgress(true);
          }
        }
      }
    });
  }

  function wireControls() {
    if (pillEl) {
      pillEl.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.toolbarOpen = true;
        writePref('lute_media_toolbar_open', '1');
        applyToolbarState();
        wakePill(0);
      });
    }
    if (toolbarCloseBtn) {
      toolbarCloseBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.toolbarOpen = false;
        writePref('lute_media_toolbar_open', '0');
        applyToolbarState();
        wakePill(3000);
      });
    }
    if (dock) {
      dock.addEventListener('mouseenter', function () {
        wakePill(3500);
      });
      dock.addEventListener('mouseleave', function () {
        wakePill(2500);
      });
    }
    if (rightSlot) {
      rightSlot.addEventListener('mouseenter', function () {
        wakePill(3500);
      });
      rightSlot.addEventListener('mouseleave', function () {
        wakePill(2500);
      });
    }
    if (wakeZone) {
      wakeZone.addEventListener('mouseenter', function () {
        wakePill(3500);
      });
      wakeZone.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        wakePill(3500);
      });
      wakeZone.addEventListener('touchstart', function (e) {
        e.stopPropagation();
        wakePill(3500);
      }, { passive: true });
    }
    var sendUnloadProgress = function () {
      var t = getCurrentTime();
      if (!t || t < 0.5) return;
      var rounded = Math.floor(t);
      writePref('lute_media_progress_' + bookId, String(rounded));
      if (navigator.sendBeacon) {
        try {
          var blob = new Blob([JSON.stringify({ time: rounded })], { type: 'application/json' });
          navigator.sendBeacon('/media/api/book/' + encodeURIComponent(bookId) + '/progress', blob);
        } catch (e) {}
      }
    };
    window.addEventListener('pagehide', sendUnloadProgress);
    window.addEventListener('beforeunload', sendUnloadProgress);
    if (loopBtn) {
      loopBtn.addEventListener('click', function () {
        state.loop = !state.loop;
        loopBtn.classList.toggle('is-active', state.loop);
        applyToolbarState();
      });
    }
    if (autoScrollBtn) {
      autoScrollBtn.addEventListener('click', function () {
        state.autoScroll = !state.autoScroll;
        autoScrollBtn.classList.toggle('is-active', state.autoScroll);
      });
    }
    if (rateSelect) {
      rateSelect.addEventListener('change', function () {
        setRate(rateSelect.value);
      });
    }
    if (collapseBtn) {
      collapseBtn.addEventListener('click', function () {
        state.collapsed = !state.collapsed;
        dock.classList.toggle('is-collapsed', state.collapsed);
        collapseBtn.textContent = state.collapsed ? '▸ Show' : 'Hide';
        updateMobileLayoutMetrics();
      });
    }

    wireSplitDividerDrag();

    if (menuSection) {
      menuSection.addEventListener('click', function (e) {
        var posBtn = e.target.closest('[data-media-pos]');
        if (posBtn) {
          prefs.videoPos = posBtn.getAttribute('data-media-pos');
          writePref('lute_media_video_pos', prefs.videoPos);
          applyCustomization();
          placeDock(false);
          return;
        }
        var tsBtn = e.target.closest('[data-media-ts]');
        if (tsBtn) {
          prefs.tsMode = tsBtn.getAttribute('data-media-ts');
          writePref('lute_media_ts_mode', prefs.tsMode);
          applyCustomization();
          return;
        }
        var flowBtn = e.target.closest('[data-media-flow]');
        if (flowBtn) {
          prefs.flowMode = flowBtn.getAttribute('data-media-flow');
          writePref('lute_media_flow_mode', prefs.flowMode);
          applyCustomization();
          return;
        }
        var widthBtn = e.target.closest('[data-media-width]');
        if (widthBtn) {
          prefs.textWidth = widthBtn.getAttribute('data-media-width');
          writePref('lute_media_text_width', prefs.textWidth);
          applyCustomization();
          return;
        }
        var alignBtn = e.target.closest('[data-media-align]');
        if (alignBtn) {
          prefs.textAlign = alignBtn.getAttribute('data-media-align');
          writePref('lute_media_text_align', prefs.textAlign);
          applyCustomization();
        }
      });

      var heightRange = document.getElementById('media-height-range');
      if (heightRange) {
        heightRange.addEventListener('input', function () {
          prefs.videoHeight = Math.max(150, Math.min(360, parseInt(heightRange.value, 10) || 220));
          writePref('lute_media_video_height', prefs.videoHeight);
          applyCustomization();
        });
      }

      var gapRange = document.getElementById('media-gap-range');
      if (gapRange) {
        gapRange.addEventListener('input', function () {
          prefs.cueGap = Math.max(2, Math.min(24, parseInt(gapRange.value, 10) || 10));
          writePref('lute_media_cue_gap', prefs.cueGap);
          applyCustomization();
        });
      }

      var offsetRange = document.getElementById('media-offset-range');
      if (offsetRange) {
        offsetRange.addEventListener('input', function () {
          prefs.textOffset = Math.max(0, Math.min(240, parseInt(offsetRange.value, 10) || 0));
          writePref('lute_media_text_offset', prefs.textOffset);
          applyCustomization();
        });
      }
    }

    if (mobileMQ.addEventListener) {
      mobileMQ.addEventListener('change', function () {
        if (!isMobileViewport()) {
          document.body.classList.remove('media-mobile-lookup-open');
        }
        placeDock(false);
        applyPanelMode(prefs.panelMode);
      });
    }
    window.addEventListener('resize', updateMobileLayoutMetrics);

    if (leftSlot && window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        if (isMobileViewport()) updateMobileLayoutMetrics();
      });
      ro.observe(leftSlot);
    }

    if (typeof LUTE_USER_SETTINGS !== 'undefined' && LUTE_USER_SETTINGS.stop_audio_on_term_form_open) {
      document.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('span.word')) {
          pauseMedia();
        }
      });
    }
  }

  window.LuteMediaSync = {
    setPanelMode: applyPanelMode,
    updateMobileLayoutMetrics: updateMobileLayoutMetrics,
    decorateForPage: decorateForPage
  };

  function boot() {
    fetch('/media/api/book/' + encodeURIComponent(bookId) + '/info')
      .then(function (r) { return r.json(); })
      .then(function (info) {
        if (!info || !info.has_media) return;
        state.mediaInfo = info;
        wireControls();
        mountPlayer(info);

        return fetch('/media/api/book/' + encodeURIComponent(bookId) + '/cues')
          .then(function (r2) { return r2.json(); })
          .then(function (allData) {
            state.allCuesByPage = (allData && allData.pages) || {};
            decorateForPage(pageNumEl.value || state.loadedPageNum);

            var theText = document.getElementById('thetext');
            if (theText && window.MutationObserver) {
              var obs = new MutationObserver(function () {
                var curPage = String(pageNumEl.value || state.loadedPageNum);
                if (curPage !== state.loadedPageNum) {
                  decorateForPage(curPage);
                } else {
                  decorateParagraphs();
                }
              });
              obs.observe(theText, { childList: true, subtree: true });
            }
          });
      })
      .catch(function (err) {
        console.debug('Media sync notice:', err);
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
