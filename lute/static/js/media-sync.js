/**
 * Lute Sidecar Media Sync Controller (V3 - Unified Custom Player)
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
  var viewport = document.getElementById('media-player-viewport');
  var stage = document.getElementById('media-player-stage');
  var clickShield = document.getElementById('media-click-shield');
  var centerIndicator = document.getElementById('media-center-indicator');
  var exitNativeYtBtn = document.getElementById('media-exit-native-yt-btn');
  var overlayBar = document.getElementById('media-overlay-bar');

  // Overlay bar controls
  var overlayScrubber = document.getElementById('media-overlay-scrubber');
  var overlayFill = document.getElementById('media-overlay-fill');
  var overlayThumb = document.getElementById('media-overlay-thumb');
  var playBtn = document.getElementById('media-play-btn');
  var skipBackBtn = document.getElementById('media-skip-back-btn');
  var skipFwdBtn = document.getElementById('media-skip-fwd-btn');
  var muteBtn = document.getElementById('media-mute-btn');
  var volSlider = document.getElementById('media-vol-slider');
  var timeDisplay = document.getElementById('media-time-display');
  var ccBtn = document.getElementById('media-cc-btn');
  var loopBtn = document.getElementById('media-loop-btn');
  var podcastBtn = document.getElementById('media-podcast-btn');
  var settingsBtn = document.getElementById('media-settings-btn');
  var fsBtn = document.getElementById('media-fs-btn');

  // Podcast compact bar controls
  var podcastBar = document.getElementById('media-podcast-bar');
  var podcastScrubber = document.getElementById('media-podcast-scrubber');
  var podcastFill = document.getElementById('media-podcast-fill');
  var podcastThumb = document.getElementById('media-podcast-thumb');
  var podPlayBtn = document.getElementById('media-pod-play-btn');
  var podSkipBackBtn = document.getElementById('media-pod-skip-back-btn');
  var podSkipFwdBtn = document.getElementById('media-pod-skip-fwd-btn');
  var podMuteBtn = document.getElementById('media-pod-mute-btn');
  var podVolSlider = document.getElementById('media-pod-vol-slider');
  var podTimeDisplay = document.getElementById('media-pod-time-display');
  var podLoopBtn = document.getElementById('media-pod-loop-btn');
  var podSettingsBtn = document.getElementById('media-pod-settings-btn');
  var podShowBtn = document.getElementById('media-pod-show-btn');

  // Quick settings popover controls
  var settingsPopover = document.getElementById('media-settings-popover');
  var popSpeedGroup = document.getElementById('media-pop-speed');
  var popSkipGroup = document.getElementById('media-pop-skip');
  var popAutopause = document.getElementById('media-pop-autopause');
  var popNativeYtRow = document.getElementById('media-pop-native-yt-row');
  var popNativeYt = document.getElementById('media-pop-native-yt');

  // Reader slots & menu
  var leftSlot = document.getElementById('media-left-slot');
  var rightSlot = document.getElementById('media-right-slot');
  var tabsSlot = document.getElementById('media-tabs-slot');
  var leftPane = document.getElementById('read_pane_left');
  var rightPane = document.getElementById('read_pane_right');
  var rightBody = document.getElementById('read_pane_right_body');
  var splitHandle = document.getElementById('media-split-col-handle');
  var menuSection = document.getElementById('media-menu-section');
  var textScroll = document.getElementById('media-text-scroll');

  if (!dock || !stage) return;

  var mobileMQ = window.matchMedia('(max-width: 980px)');

  var ICONS = {
    play: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="6,4 20,12 6,20"/></svg>',
    pause: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    playLg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="6,4 20,12 6,20"/></svg>',
    pauseLg: '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    volOn: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volMute: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    loop: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    eyeOff: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    eye: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    gear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    fullscreen: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>'
  };

  function readPref(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      return v !== null ? v : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function writePref(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch (e) {}
  }

  var ALLOWED_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  var ALLOWED_SKIPS = [3, 5, 10];

  var parsedSpeed = parseFloat(readPref('lute_media_speed', '1'));
  if (ALLOWED_SPEEDS.indexOf(parsedSpeed) === -1) parsedSpeed = 1;

  var parsedSkip = parseInt(readPref('lute_media_skip_sec', '5'), 10);
  if (ALLOWED_SKIPS.indexOf(parsedSkip) === -1) parsedSkip = 5;

  var parsedVol = parseFloat(readPref('lute_media_volume', '1'));
  if (isNaN(parsedVol)) parsedVol = 1;
  parsedVol = Math.max(0, Math.min(1, parsedVol));

  var clampedHeight = Math.max(150, Math.min(360, parseInt(readPref('lute_media_video_height', '220'), 10) || 220));
  var clampedSplitCol = Math.max(28, Math.min(72, parseFloat(readPref('lute_media_split_col_pct', '54')) || 54));
  var clampedGap = Math.max(2, Math.min(24, parseInt(readPref('lute_media_cue_gap', '10'), 10) || 10));
  var clampedOffset = Math.max(0, Math.min(240, parseInt(readPref('lute_media_text_offset', '0'), 10) || 0));

  var prefs = {
    videoPos: readPref('lute_media_video_pos', 'right'),
    panelMode: readPref('lute_media_panel_mode', 'split'),
    splitColPct: clampedSplitCol,
    splitSwapped: readPref('lute_media_split_swapped', '0') === '1',
    videoHeight: clampedHeight,
    tsMode: readPref('lute_media_ts_mode', 'column'),
    flowMode: readPref('lute_media_flow_mode', 'lines'),
    textWidth: readPref('lute_media_text_width', 'full'),
    textAlign: readPref('lute_media_text_align', 'left'),
    textOffset: clampedOffset,
    cueGap: clampedGap,
    speed: parsedSpeed,
    skipSec: parsedSkip,
    autoPause: readPref('lute_media_autopause', '0') === '1',
    podcastMode: readPref('lute_media_podcast_mode', '0') === '1',
    ccEnabled: readPref('lute_media_cc_enabled', '1') !== '0',
    autoScroll: readPref('lute_media_autoscroll', '1') !== '0',
    volume: parsedVol,
    muted: readPref('lute_media_muted', '0') === '1'
  };

  var state = {
    mediaInfo: null,
    allCuesByPage: null,
    cues: [],
    loadedPageNum: String(pageNum),
    activeIdx: -1,
    loopMode: 'off', // 'off' | '3x' | 'inf'
    loopCue: null,
    loopPlaysDone: 0,
    lastAutoPausedCueKey: null,
    settingsOpen: false,
    nativeYtMode: false,
    scrubberDragging: false,
    pendingSeek: null,
    overlayHideTimer: null,
    centerFlashTimer: null,
    programmaticScrollUntil: 0,
    manualScrollPauseUntil: 0,
    isSwitchingPage: false,
    switchUnlockTimer: null,
    pendingJumpSec: null,
    pendingJumpManual: false,
    scrollToCueAfterPageLoad: false,
    fullscreenHandler: null,
    ytPlayer: null,
    htmlMedia: null,
    pollTimer: null,
    lastLocalSaveMs: 0,
    lastBackendSaveMs: 0,
    lastSavedSec: -1,
    uiPlaying: false,
    mounted: false
  };

  function isMobileViewport() {
    return mobileMQ.matches;
  }

  function isAudioOnly() {
    return Boolean(state.mediaInfo && state.mediaInfo.media_type === 'local_audio');
  }

  function formatSec(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    if (h > 0) {
      return h + ':' + (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
    }
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }

  function getCurrentTime() {
    if (state.htmlMedia) return state.htmlMedia.currentTime || 0;
    if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === 'function') {
      try {
        return state.ytPlayer.getCurrentTime() || 0;
      } catch (e) {}
    }
    return 0;
  }

  function getEffectiveTime() {
    var actual = getCurrentTime();
    if (state.pendingSeek) {
      if (
        Math.abs(actual - state.pendingSeek.targetSec) <= 1.5 ||
        Date.now() >= state.pendingSeek.expiresAt
      ) {
        state.pendingSeek = null;
        return actual;
      }
      return state.pendingSeek.targetSec;
    }
    return actual;
  }

  function getDuration() {
    if (state.htmlMedia && isFinite(state.htmlMedia.duration) && state.htmlMedia.duration > 0) {
      return state.htmlMedia.duration;
    }
    if (state.ytPlayer && typeof state.ytPlayer.getDuration === 'function') {
      try {
        var ytDur = state.ytPlayer.getDuration();
        if (ytDur && isFinite(ytDur) && ytDur > 0) return ytDur;
      } catch (e) {}
    }
    if (state.mediaInfo && state.mediaInfo.duration_sec > 0) {
      return state.mediaInfo.duration_sec;
    }
    if (state.allCuesByPage) {
      var keys = Object.keys(state.allCuesByPage);
      var maxEnd = 0;
      for (var i = 0; i < keys.length; i++) {
        var arr = state.allCuesByPage[keys[i]];
        if (arr && arr.length) {
          var lastEnd = arr[arr.length - 1].end_sec || 0;
          if (lastEnd > maxEnd) maxEnd = lastEnd;
        }
      }
      if (maxEnd > 0) return maxEnd;
    }
    return 0;
  }

  function isPlaying() {
    if (state.htmlMedia) return !state.htmlMedia.paused && !state.htmlMedia.ended;
    if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === 'function') {
      try {
        return state.ytPlayer.getPlayerState() === 1;
      } catch (e) {}
    }
    return false;
  }

  function playMedia() {
    if (state.htmlMedia) {
      state.htmlMedia.play().catch(function () {});
    } else if (state.ytPlayer && typeof state.ytPlayer.playVideo === 'function') {
      try { state.ytPlayer.playVideo(); } catch (e) {}
    }
    state.uiPlaying = true;
    updatePlayPauseUI();
    showOverlayBar(true);
  }

  function pauseMedia() {
    if (state.htmlMedia && !state.htmlMedia.paused) {
      state.htmlMedia.pause();
    } else if (state.ytPlayer && typeof state.ytPlayer.pauseVideo === 'function') {
      try { state.ytPlayer.pauseVideo(); } catch (e) {}
    }
    state.uiPlaying = false;
    updatePlayPauseUI();
    showOverlayBar(false);
  }

  function togglePlayPause(flashCenter) {
    if (isPlaying()) {
      pauseMedia();
      if (flashCenter) flashCenterIcon(false);
    } else {
      playMedia();
      if (flashCenter) flashCenterIcon(true);
    }
  }

  function flashCenterIcon(nowPlaying) {
    if (!centerIndicator) return;
    if (state.centerFlashTimer) {
      clearTimeout(state.centerFlashTimer);
      state.centerFlashTimer = null;
    }
    centerIndicator.innerHTML = nowPlaying ? ICONS.playLg : ICONS.pauseLg;
    centerIndicator.classList.remove('is-visible');
    void centerIndicator.offsetWidth;
    centerIndicator.classList.add('is-visible');
    state.centerFlashTimer = setTimeout(function () {
      centerIndicator.classList.remove('is-visible');
    }, 450);
  }

  function applySpeedToPlayer() {
    if (state.htmlMedia) {
      state.htmlMedia.playbackRate = prefs.speed;
    } else if (state.ytPlayer && typeof state.ytPlayer.setPlaybackRate === 'function') {
      try { state.ytPlayer.setPlaybackRate(prefs.speed); } catch (e) {}
    }
  }

  function applyVolumeToPlayer() {
    if (state.htmlMedia) {
      state.htmlMedia.volume = prefs.volume;
      state.htmlMedia.muted = prefs.muted;
    } else if (state.ytPlayer) {
      try {
        if (typeof state.ytPlayer.setVolume === 'function') {
          state.ytPlayer.setVolume(Math.round(prefs.volume * 100));
        }
        if (prefs.muted && typeof state.ytPlayer.mute === 'function') {
          state.ytPlayer.mute();
        } else if (!prefs.muted && typeof state.ytPlayer.unMute === 'function') {
          state.ytPlayer.unMute();
        }
      } catch (e) {}
    }
  }

  function seekTo(sec, playOpt, opts) {
    var options = opts || {};
    var dur = getDuration();
    var target = Math.max(0, typeof sec === 'number' && !isNaN(sec) ? sec : 0);
    if (dur > 0 && target > dur) target = dur;

    if (!options.keepLoop) {
      state.lastAutoPausedCueKey = null;
      if (state.loopMode !== 'off' && options.isManualSeek) {
        state.loopCue = null;
        state.loopPlaysDone = 0;
      }
    }

    state.pendingSeek = {
      targetSec: target,
      expiresAt: Date.now() + 1400
    };

    if (state.htmlMedia) {
      state.htmlMedia.currentTime = target;
      if (playOpt === true) {
        state.htmlMedia.play().catch(function () {});
        state.uiPlaying = true;
      }
    } else if (state.ytPlayer && typeof state.ytPlayer.seekTo === 'function') {
      try {
        state.ytPlayer.seekTo(target, true);
        if (playOpt === true && typeof state.ytPlayer.playVideo === 'function') {
          state.ytPlayer.playVideo();
          state.uiPlaying = true;
        }
      } catch (e) {}
    }

    updatePlayPauseUI();
    updateScrubberUI(target, dur);
    persistProgress(true, target);

    if (options.isManualSeek) {
      jumpToPageForTime(target, { isManualSeek: true });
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

  function showOverlayBar(shouldAutoHide) {
    if (!viewport) return;
    if (state.overlayHideTimer) {
      clearTimeout(state.overlayHideTimer);
      state.overlayHideTimer = null;
    }
    viewport.classList.remove('overlay-hidden');

    if (
      shouldAutoHide &&
      isPlaying() &&
      state.uiPlaying &&
      !state.settingsOpen &&
      !state.scrubberDragging &&
      !state.nativeYtMode &&
      !prefs.podcastMode &&
      !isAudioOnly()
    ) {
      state.overlayHideTimer = setTimeout(function () {
        if (
          isPlaying() &&
          state.uiPlaying &&
          !state.settingsOpen &&
          !state.scrubberDragging &&
          !state.nativeYtMode
        ) {
          viewport.classList.add('overlay-hidden');
        }
      }, 2500);
    }
  }

  function updatePlayPauseUI() {
    var playing = state.mounted ? isPlaying() : state.uiPlaying;
    var icon = playing ? ICONS.pause : ICONS.play;
    if (playBtn) {
      playBtn.innerHTML = icon;
      playBtn.title = playing ? 'Pause' : 'Play';
    }
    if (podPlayBtn) {
      podPlayBtn.innerHTML = icon;
      podPlayBtn.title = playing ? 'Pause' : 'Play';
    }
  }

  function updateSkipUI() {
    var backLabel = '-' + prefs.skipSec + 's';
    var fwdLabel = '+' + prefs.skipSec + 's';
    if (skipBackBtn) skipBackBtn.textContent = backLabel;
    if (skipFwdBtn) skipFwdBtn.textContent = fwdLabel;
    if (podSkipBackBtn) podSkipBackBtn.textContent = backLabel;
    if (podSkipFwdBtn) podSkipFwdBtn.textContent = fwdLabel;
  }

  function updateVolumeUI() {
    var isMuted = prefs.muted || prefs.volume <= 0.001;
    var icon = isMuted ? ICONS.volMute : ICONS.volOn;
    var effectiveVol = isMuted ? 0 : prefs.volume;
    var sliderVal = String(effectiveVol);
    var pctStr = Math.round(effectiveVol * 100) + '%';
    if (muteBtn) muteBtn.innerHTML = icon;
    if (podMuteBtn) podMuteBtn.innerHTML = icon;
    if (volSlider) {
      volSlider.value = sliderVal;
      volSlider.style.setProperty('--vol-pct', pctStr);
    }
    if (podVolSlider) {
      podVolSlider.value = sliderVal;
      podVolSlider.style.setProperty('--vol-pct', pctStr);
    }
  }

  function updateScrubberUI(currentSec, durationSec) {
    var cur = Math.max(0, currentSec || 0);
    var dur = Math.max(0, durationSec || 0);
    var pct = dur > 0 ? Math.max(0, Math.min(100, (cur / dur) * 100)) : 0;
    var pctStr = pct.toFixed(3) + '%';
    var label = formatSec(cur) + ' / ' + formatSec(dur);

    if (timeDisplay) timeDisplay.textContent = label;
    if (podTimeDisplay) podTimeDisplay.textContent = label;

    if (overlayFill) overlayFill.style.width = pctStr;
    if (overlayThumb) overlayThumb.style.left = pctStr;
    if (podcastFill) podcastFill.style.width = pctStr;
    if (podcastThumb) podcastThumb.style.left = pctStr;

    if (!state.scrubberDragging) {
      if (overlayScrubber) {
        overlayScrubber.max = dur > 0 ? String(dur) : '100';
        overlayScrubber.value = dur > 0 ? String(cur) : '0';
      }
      if (podcastScrubber) {
        podcastScrubber.max = dur > 0 ? String(dur) : '100';
        podcastScrubber.value = dur > 0 ? String(cur) : '0';
      }
    }
  }

  function updateLoopUI() {
    var btns = [loopBtn, podLoopBtn];
    var title = 'Loop cue: Off';
    var badgeHtml = '';
    if (state.loopMode === '3x') {
      title = 'Loop cue: 3×';
      badgeHtml = '<span class="media-loop-badge">3×</span>';
    } else if (state.loopMode === 'inf') {
      title = 'Loop cue: ∞';
      badgeHtml = '<span class="media-loop-badge">∞</span>';
    }
    btns.forEach(function (b) {
      if (!b) return;
      b.innerHTML = ICONS.loop + badgeHtml;
      b.title = title;
      b.classList.toggle('is-active', state.loopMode !== 'off');
      b.setAttribute('data-loop-mode', state.loopMode);
    });
  }

  function setLoopMode(nextMode) {
    state.loopMode = nextMode;
    state.loopPlaysDone = 0;
    if (nextMode === 'off') {
      state.loopCue = null;
    } else {
      state.loopCue = findCurrentCueObj();
    }
    updateLoopUI();
  }

  function cycleLoopMode() {
    var order = ['off', '3x', 'inf'];
    var next = order[(order.indexOf(state.loopMode) + 1) % order.length];
    setLoopMode(next);
  }

  function applyCcState() {
    if (ccBtn) {
      ccBtn.classList.toggle('is-active', prefs.ccEnabled);
      ccBtn.setAttribute('aria-pressed', prefs.ccEnabled ? 'true' : 'false');
    }
    var theText = document.getElementById('thetext');
    if (theText) {
      theText.classList.toggle('media-cc-dimmed', !prefs.ccEnabled);
    }
    try {
      window.dispatchEvent(new CustomEvent('lute-media-cc-changed', {
        detail: { enabled: prefs.ccEnabled }
      }));
    } catch (e) {}
  }

  function applyPodcastMode() {
    var audioOnly = isAudioOnly();
    var podcastActive = audioOnly || prefs.podcastMode;
    dock.classList.toggle('is-podcast', podcastActive);
    dock.classList.toggle('is-audio-only', audioOnly);
    if (podcastBar) {
      podcastBar.style.display = podcastActive ? 'block' : 'none';
    }
    if (podShowBtn) {
      podShowBtn.style.display = audioOnly ? 'none' : '';
    }
    if (podcastActive && state.nativeYtMode) {
      setNativeYtMode(false);
    }
    updateMobileLayoutMetrics();
  }

  function setSettingsOpen(open) {
    state.settingsOpen = Boolean(open);
    if (settingsPopover) {
      settingsPopover.style.display = state.settingsOpen ? 'block' : 'none';
    }
    if (settingsBtn) settingsBtn.classList.toggle('is-active', state.settingsOpen);
    if (podSettingsBtn) podSettingsBtn.classList.toggle('is-active', state.settingsOpen);

    if (state.settingsOpen) {
      syncSettingsPopoverUI();
      showOverlayBar(false);
    } else {
      showOverlayBar(true);
    }
  }

  function syncSettingsPopoverUI() {
    if (popSpeedGroup) {
      var spBtns = popSpeedGroup.querySelectorAll('[data-speed]');
      for (var i = 0; i < spBtns.length; i++) {
        var v = parseFloat(spBtns[i].getAttribute('data-speed'));
        spBtns[i].classList.toggle('is-active', Math.abs(v - prefs.speed) < 0.01);
      }
    }
    if (popSkipGroup) {
      var skBtns = popSkipGroup.querySelectorAll('[data-skip]');
      for (var j = 0; j < skBtns.length; j++) {
        var s = parseInt(skBtns[j].getAttribute('data-skip'), 10);
        skBtns[j].classList.toggle('is-active', s === prefs.skipSec);
      }
    }
    if (popAutopause) {
      popAutopause.checked = prefs.autoPause;
    }
    if (popNativeYtRow) {
      var isYt = Boolean(state.mediaInfo && state.mediaInfo.media_type === 'youtube');
      popNativeYtRow.style.display = isYt ? 'flex' : 'none';
    }
    if (popNativeYt) {
      popNativeYt.checked = state.nativeYtMode;
    }
  }

  function setNativeYtMode(enabled) {
    var next = Boolean(enabled) && Boolean(state.mediaInfo && state.mediaInfo.media_type === 'youtube');
    if (state.nativeYtMode === next) return;
    state.nativeYtMode = next;
    dock.classList.toggle('is-native-yt', next);
    if (popNativeYt) popNativeYt.checked = next;
    if (next) {
      setSettingsOpen(false);
    }
    if (state.mounted && state.mediaInfo && state.mediaInfo.media_type === 'youtube') {
      rebuildYTPlayer(next);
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

  function rebuildYTPlayer(useNativeControls) {
    if (!state.mediaInfo || state.mediaInfo.media_type !== 'youtube') return;
    var savedTime = getCurrentTime();
    var wasPlaying = isPlaying();
    if (state.ytPlayer && typeof state.ytPlayer.destroy === 'function') {
      try { state.ytPlayer.destroy(); } catch (e) {}
      state.ytPlayer = null;
    }
    stage.innerHTML = '<div id="media-yt-mount"></div>';
    if (window.YT && window.YT.Player) {
      initYTPlayer(state.mediaInfo.source_ref, savedTime, wasPlaying, prefs.speed, useNativeControls);
    }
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

        if (state.mediaInfo.media_type === 'youtube') {
          if (state.ytPlayer && typeof state.ytPlayer.destroy === 'function') {
            try { state.ytPlayer.destroy(); } catch (e) {}
            state.ytPlayer = null;
          }
          stage.innerHTML = '<div id="media-yt-mount"></div>';
          targetContainer.appendChild(dock);
          if (window.YT && window.YT.Player) {
            initYTPlayer(state.mediaInfo.source_ref, savedTime, wasPlaying, prefs.speed, state.nativeYtMode);
          }
        } else {
          targetContainer.appendChild(dock);
          if (state.htmlMedia) {
            try {
              state.htmlMedia.currentTime = savedTime;
              state.htmlMedia.playbackRate = prefs.speed;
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

    applyCcState();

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
      syncGroup('data-media-autoscroll', prefs.autoScroll ? '1' : '0');
      syncGroup('data-media-width', prefs.textWidth);
      syncGroup('data-media-align', prefs.textAlign);
    }

    updateMobileLayoutMetrics();
  }

  /* ================================================================
     PAGE LOOKUP & SMART JUMP (reusable in Phase 2 Fullscreen)
     ================================================================ */

  function findPageForTime(sec) {
    if (!state.allCuesByPage) return null;
    var t = Math.max(0, typeof sec === 'number' && !isNaN(sec) ? sec : 0);
    var pageNums = Object.keys(state.allCuesByPage)
      .map(function (k) { return parseInt(k, 10); })
      .filter(function (n) { return !isNaN(n); })
      .sort(function (a, b) { return a - b; });

    if (!pageNums.length) return null;

    var ranges = [];
    for (var i = 0; i < pageNums.length; i++) {
      var pNum = pageNums[i];
      var cues = state.allCuesByPage[String(pNum)] || [];
      if (!cues.length) continue;
      for (var j = 0; j < cues.length; j++) {
        var c = cues[j];
        if (t >= c.start_sec && t < c.end_sec) {
          return pNum;
        }
      }
      ranges.push({
        pageNum: pNum,
        firstStart: cues[0].start_sec,
        lastEnd: cues[cues.length - 1].end_sec
      });
    }

    if (!ranges.length) return pageNums[0];
    if (t < ranges[0].firstStart) return ranges[0].pageNum;

    for (var r = 0; r < ranges.length; r++) {
      if (t >= ranges[r].firstStart && t <= ranges[r].lastEnd) {
        return ranges[r].pageNum;
      }
      if (r + 1 < ranges.length && t > ranges[r].lastEnd && t < ranges[r + 1].firstStart) {
        return ranges[r].pageNum;
      }
    }

    return ranges[ranges.length - 1].pageNum;
  }

  function findCueIndexOnCurrentPage(sec) {
    var t = Math.max(0, typeof sec === 'number' && !isNaN(sec) ? sec : 0);
    for (var i = 0; i < state.cues.length; i++) {
      var c = state.cues[i];
      if (t >= c.start_sec && t < c.end_sec) {
        return c.para_index;
      }
    }
    return -1;
  }

  function findCurrentCueObj() {
    if (state.activeIdx >= 0) {
      for (var i = 0; i < state.cues.length; i++) {
        if (state.cues[i].para_index === state.activeIdx) {
          return state.cues[i];
        }
      }
    }
    var idx = findCueIndexOnCurrentPage(getEffectiveTime());
    if (idx >= 0) {
      for (var j = 0; j < state.cues.length; j++) {
        if (state.cues[j].para_index === idx) {
          return state.cues[j];
        }
      }
    }
    return null;
  }

  function jumpToPageForTime(sec, options) {
    var opts = options || {};
    var isManualSeek = Boolean(opts.isManualSeek);
    var force = Boolean(opts.force);

    var targetPage = findPageForTime(sec);
    if (!targetPage) return false;

    var currentPage = parseInt(pageNumEl.value || state.loadedPageNum, 10) || 1;

    if (targetPage === currentPage) {
      if (isManualSeek) {
        state.manualScrollPauseUntil = 0;
        var cueIdx = findCueIndexOnCurrentPage(sec);
        if (cueIdx >= 0) {
          highlightCue(cueIdx, true);
        }
      }
      return false;
    }

    if (!force && !prefs.autoScroll) {
      return false;
    }

    if (!isManualSeek && !force && Date.now() < state.manualScrollPauseUntil) {
      return false;
    }

    if (state.isSwitchingPage) {
      state.pendingJumpSec = sec;
      state.pendingJumpManual = isManualSeek;
      return false;
    }

    if (typeof window.goto_relative_page !== 'function') {
      return false;
    }

    if (isManualSeek) {
      state.manualScrollPauseUntil = 0;
    }

    state.isSwitchingPage = true;
    state.pendingJumpSec = null;
    state.scrollToCueAfterPageLoad = true;

    if (state.switchUnlockTimer) {
      clearTimeout(state.switchUnlockTimer);
    }
    state.switchUnlockTimer = setTimeout(function () {
      state.isSwitchingPage = false;
      state.switchUnlockTimer = null;
    }, 4000);

    window.goto_relative_page(targetPage - currentPage);
    return true;
  }

  function markManualScroll() {
    if (Date.now() <= state.programmaticScrollUntil) return;
    if (prefs.autoScroll) {
      state.manualScrollPauseUntil = Date.now() + 7000;
    }
  }

  function wireManualScrollDetection() {
    var onWheelOrTouch = function (e) {
      if (e.target && e.target.closest && e.target.closest('#media-sync-dock')) return;
      markManualScroll();
    };
    window.addEventListener('wheel', onWheelOrTouch, { passive: true });
    window.addEventListener('scroll', markManualScroll, { passive: true });
    if (textScroll) {
      textScroll.addEventListener('wheel', onWheelOrTouch, { passive: true });
      textScroll.addEventListener('touchmove', onWheelOrTouch, { passive: true });
      textScroll.addEventListener('scroll', markManualScroll, { passive: true });
    }
  }

  function highlightCue(idx, forceScroll) {
    var theText = document.getElementById('thetext');
    if (!theText) return;
    var paragraphs = theText.querySelectorAll('p');

    var changed = state.activeIdx !== idx;
    if (!changed && !forceScroll) return;

    if (changed && state.activeIdx >= 0 && paragraphs[state.activeIdx]) {
      paragraphs[state.activeIdx].classList.remove('media-cue-active');
    }
    state.activeIdx = idx;

    if (idx >= 0 && paragraphs[idx]) {
      paragraphs[idx].classList.add('media-cue-active');

      var canAutoScroll = prefs.autoScroll && (
        forceScroll ||
        (isPlaying() && Date.now() >= state.manualScrollPauseUntil)
      );
      if (canAutoScroll) {
        state.programmaticScrollUntil = Date.now() + 750;
        paragraphs[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }

  function syncTick() {
    var t = getEffectiveTime();
    var dur = getDuration();

    if (!state.scrubberDragging && (t > 0 || dur > 0 || !state.mounted)) {
      updateScrubberUI(t, dur);
    }

    var playing = isPlaying();
    if (playing !== state.uiPlaying) {
      state.uiPlaying = playing;
      updatePlayPauseUI();
    }

    if (!playing && viewport && viewport.classList.contains('overlay-hidden')) {
      showOverlayBar(false);
    }

    if (playing) {
      persistProgress(false, t);
    }

    // 3-state Loop handling (Off / 3x / Infinite)
    if (state.loopMode !== 'off' && playing) {
      if (!state.loopCue) {
        state.loopCue = findCurrentCueObj();
      }
      if (state.loopCue && t >= state.loopCue.end_sec - 0.06) {
        if (state.loopMode === 'inf') {
          seekTo(state.loopCue.start_sec, true, { isManualSeek: false, keepLoop: true });
          return;
        }
        if (state.loopMode === '3x') {
          state.loopPlaysDone += 1;
          if (state.loopPlaysDone < 3) {
            seekTo(state.loopCue.start_sec, true, { isManualSeek: false, keepLoop: true });
            return;
          }
          setLoopMode('off');
        }
      }
    }

    // Auto-pause per cue (yields to active Loop)
    if (prefs.autoPause && state.loopMode === 'off' && playing && state.activeIdx >= 0) {
      var activeCue = findCurrentCueObj();
      if (activeCue) {
        var cueKey = state.loadedPageNum + ':' + activeCue.para_index;
        if (t >= activeCue.end_sec - 0.08 && state.lastAutoPausedCueKey !== cueKey) {
          state.lastAutoPausedCueKey = cueKey;
          pauseMedia();
          return;
        }
      }
    }

    // Cross-page jump during continuous playback
    if (playing && state.allCuesByPage) {
      if (jumpToPageForTime(t, { isManualSeek: false })) {
        return;
      }
    }

    if (!state.cues.length) return;
    var foundIdx = findCueIndexOnCurrentPage(t);
    if (foundIdx !== -1) {
      highlightCue(foundIdx, false);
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
        state.lastAutoPausedCueKey = null;
        if (state.loopMode !== 'off') {
          state.loopCue = cue;
          state.loopPlaysDone = 0;
        }
        highlightCue(cue.para_index, false);
        seekTo(cue.start_sec, true, { isManualSeek: false, keepLoop: true });
      });
      btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      btn.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
      p.insertBefore(btn, p.firstChild);
    });
  }

  function finishPageDecoration() {
    decorateParagraphs();

    var shouldScroll = state.scrollToCueAfterPageLoad;
    state.scrollToCueAfterPageLoad = false;

    var curIdx = findCueIndexOnCurrentPage(getEffectiveTime());
    if (curIdx >= 0) {
      highlightCue(curIdx, shouldScroll);
    }

    state.isSwitchingPage = false;
    if (state.switchUnlockTimer) {
      clearTimeout(state.switchUnlockTimer);
      state.switchUnlockTimer = null;
    }

    if (state.pendingJumpSec !== null) {
      var nextSec = state.pendingJumpSec;
      var nextManual = state.pendingJumpManual;
      state.pendingJumpSec = null;
      state.pendingJumpManual = false;
      setTimeout(function () {
        jumpToPageForTime(nextSec, { isManualSeek: nextManual });
      }, 80);
    }
  }

  function decorateForPage(pNum) {
    if (!state.mediaInfo || !state.mediaInfo.has_media) return;
    var key = String(pNum);
    state.loadedPageNum = key;
    state.activeIdx = -1;

    if (state.allCuesByPage && Object.prototype.hasOwnProperty.call(state.allCuesByPage, key)) {
      state.cues = state.allCuesByPage[key] || [];
      finishPageDecoration();
      return;
    }

    fetch('/media/api/book/' + encodeURIComponent(bookId) + '/page/' + encodeURIComponent(key) + '/cues')
      .then(function (r2) { return r2.json(); })
      .then(function (cueData) {
        state.cues = (cueData && cueData.cues) || [];
        if (state.allCuesByPage) state.allCuesByPage[key] = state.cues;
        finishPageDecoration();
      })
      .catch(function (err) {
        state.isSwitchingPage = false;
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

  function initStaticIcons() {
    if (podcastBtn) podcastBtn.innerHTML = ICONS.eyeOff;
    if (settingsBtn) settingsBtn.innerHTML = ICONS.gear;
    if (podSettingsBtn) podSettingsBtn.innerHTML = ICONS.gear;
    if (fsBtn) fsBtn.innerHTML = ICONS.fullscreen;
    if (podShowBtn) {
      podShowBtn.innerHTML = ICONS.eye + '<span class="media-show-video-label">Show video</span>';
    }
    updatePlayPauseUI();
    updateSkipUI();
    updateVolumeUI();
    updateLoopUI();
    applyCcState();
  }

  function mountPlayer(info) {
    document.body.classList.add('has-media-book');
    if (rightPane) rightPane.classList.add('has-media-panel');

    initStaticIcons();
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

    applyPanelMode(prefs.panelMode);
    applyCustomization();
    applyPodcastMode();
    syncSettingsPopoverUI();

    var initialSec = readSavedProgress(info);
    updateScrubberUI(initialSec, info.duration_sec || 0);

    if (info.media_type === 'youtube') {
      if (window.YT && window.YT.Player) {
        initYTPlayer(info.source_ref, initialSec, false, prefs.speed, state.nativeYtMode);
      } else {
        window.onYouTubeIframeAPIReady = function () {
          initYTPlayer(info.source_ref, initialSec, false, prefs.speed, state.nativeYtMode);
        };
        var tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        document.head.appendChild(tag);
      }
    } else if (info.media_type === 'local_video') {
      stage.innerHTML = '';
      var vid = document.createElement('video');
      vid.id = 'media-html5-el';
      vid.controls = false;
      vid.playsInline = true;
      vid.preload = 'metadata';
      vid.src = '/media/stream/' + bookId;
      vid.volume = prefs.volume;
      vid.muted = prefs.muted;
      vid.playbackRate = prefs.speed;
      vid.addEventListener('loadedmetadata', function () {
        vid.playbackRate = prefs.speed;
        vid.volume = prefs.volume;
        vid.muted = prefs.muted;
        if (initialSec > 0) {
          try { vid.currentTime = initialSec; } catch (e) {}
        }
        updateScrubberUI(vid.currentTime || initialSec, getDuration());
      }, { once: true });
      vid.addEventListener('durationchange', function () {
        updateScrubberUI(getCurrentTime(), getDuration());
      });
      vid.addEventListener('timeupdate', syncTick);
      vid.addEventListener('play', function () {
        state.uiPlaying = true;
        updatePlayPauseUI();
        showOverlayBar(true);
      });
      vid.addEventListener('pause', function () {
        state.uiPlaying = false;
        updatePlayPauseUI();
        persistProgress(true);
        showOverlayBar(false);
      });
      vid.addEventListener('ended', function () {
        state.uiPlaying = false;
        updatePlayPauseUI();
        showOverlayBar(false);
      });
      stage.appendChild(vid);
      state.htmlMedia = vid;
    } else {
      stage.innerHTML = '';
      var aud = document.createElement('audio');
      aud.id = 'media-html5-el';
      aud.controls = false;
      aud.preload = 'metadata';
      aud.src = '/media/stream/' + bookId;
      aud.volume = prefs.volume;
      aud.muted = prefs.muted;
      aud.playbackRate = prefs.speed;
      aud.addEventListener('loadedmetadata', function () {
        aud.playbackRate = prefs.speed;
        aud.volume = prefs.volume;
        aud.muted = prefs.muted;
        if (initialSec > 0) {
          try { aud.currentTime = initialSec; } catch (e) {}
        }
        updateScrubberUI(aud.currentTime || initialSec, getDuration());
      }, { once: true });
      aud.addEventListener('durationchange', function () {
        updateScrubberUI(getCurrentTime(), getDuration());
      });
      aud.addEventListener('timeupdate', syncTick);
      aud.addEventListener('play', function () {
        state.uiPlaying = true;
        updatePlayPauseUI();
      });
      aud.addEventListener('pause', function () {
        state.uiPlaying = false;
        updatePlayPauseUI();
        persistProgress(true);
      });
      aud.addEventListener('ended', function () {
        state.uiPlaying = false;
        updatePlayPauseUI();
      });
      stage.appendChild(aud);
      state.htmlMedia = aud;
    }

    state.mounted = true;
    showOverlayBar(false);
    setTimeout(updateMobileLayoutMetrics, 60);

    if (!state.pollTimer) {
      state.pollTimer = setInterval(syncTick, 200);
    }
  }

  function initYTPlayer(videoId, startSec, autoPlay, playbackRate, useNativeControls) {
    var nativeMode = Boolean(useNativeControls);
    var pVars = {
      controls: nativeMode ? 1 : 0,
      fs: nativeMode ? 1 : 0,
      rel: 0,
      modestbranding: 1,
      playsinline: 1,
      disablekb: nativeMode ? 0 : 1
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
          applyVolumeToPlayer();
          try {
            ev.target.setPlaybackRate(playbackRate || prefs.speed || 1);
          } catch (e) {}
          if (typeof startSec === 'number' && startSec > 0 && autoPlay) {
            ev.target.seekTo(startSec, true);
          }
          if (autoPlay) {
            ev.target.playVideo();
          }
          updateScrubberUI(getCurrentTime() || startSec || 0, getDuration());
          updatePlayPauseUI();
          updateMobileLayoutMetrics();
        },
        onStateChange: function (ev) {
          if (!ev) return;
          updateScrubberUI(getEffectiveTime(), getDuration());
          if (ev.data === 1) {
            state.uiPlaying = true;
            updatePlayPauseUI();
            showOverlayBar(true);
          } else if (ev.data === 2 || ev.data === 0) {
            state.uiPlaying = false;
            updatePlayPauseUI();
            if (ev.data === 2) persistProgress(true);
            showOverlayBar(false);
          }
        }
      }
    });
  }

  function wireScrubber(inputEl) {
    if (!inputEl) return;
    var wrapEl = inputEl.closest('.media-scrubber-wrap');
    var startDrag = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      var dur = getDuration();
      if (dur > 0) inputEl.max = String(dur);
      state.scrubberDragging = true;
      if (wrapEl) wrapEl.classList.add('is-dragging');
      showOverlayBar(false);
    };
    inputEl.addEventListener('mousedown', startDrag);
    inputEl.addEventListener('pointerdown', startDrag);
    inputEl.addEventListener('touchstart', startDrag, { passive: true });

    inputEl.addEventListener('input', function () {
      state.scrubberDragging = true;
      if (wrapEl) wrapEl.classList.add('is-dragging');
      var val = parseFloat(inputEl.value) || 0;
      updateScrubberUI(val, getDuration());
    });

    var commitSeek = function () {
      if (!state.scrubberDragging) return;
      var val = parseFloat(inputEl.value) || 0;
      state.scrubberDragging = false;
      if (wrapEl) wrapEl.classList.remove('is-dragging');
      seekTo(val, false, { isManualSeek: true });
      showOverlayBar(true);
    };

    inputEl.addEventListener('change', commitSeek);
    inputEl.addEventListener('pointerup', commitSeek);
    inputEl.addEventListener('touchend', commitSeek);
  }

  function wireVolume(muteEl, sliderEl) {
    if (muteEl) {
      muteEl.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.muted = !prefs.muted;
        if (!prefs.muted && prefs.volume <= 0.001) {
          prefs.volume = 0.8;
          writePref('lute_media_volume', prefs.volume.toFixed(2));
        }
        writePref('lute_media_muted', prefs.muted ? '1' : '0');
        applyVolumeToPlayer();
        updateVolumeUI();
        showOverlayBar(true);
      });
    }
    if (sliderEl) {
      sliderEl.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      sliderEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      sliderEl.addEventListener('input', function () {
        var v = Math.max(0, Math.min(1, parseFloat(sliderEl.value) || 0));
        prefs.volume = v;
        prefs.muted = v <= 0.001;
        writePref('lute_media_volume', prefs.volume.toFixed(2));
        writePref('lute_media_muted', prefs.muted ? '1' : '0');
        applyVolumeToPlayer();
        updateVolumeUI();
        showOverlayBar(true);
      });
    }
  }

  function wireControls() {
    dock.addEventListener('mousedown', function (e) {
      e.stopPropagation();
    });
    if (clickShield) {
      clickShield.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (state.settingsOpen) {
          setSettingsOpen(false);
          return;
        }
        togglePlayPause(true);
      });
    }

    if (viewport) {
      viewport.addEventListener('mousemove', function () {
        if (!state.nativeYtMode) showOverlayBar(true);
      });
      viewport.addEventListener('mouseleave', function () {
        if (isPlaying() && !state.settingsOpen && !state.scrubberDragging && !state.nativeYtMode) {
          if (state.overlayHideTimer) clearTimeout(state.overlayHideTimer);
          state.overlayHideTimer = setTimeout(function () {
            if (isPlaying() && !state.settingsOpen && !state.scrubberDragging) {
              viewport.classList.add('overlay-hidden');
            }
          }, 700);
        }
      });
    }

    if (overlayBar) {
      overlayBar.addEventListener('click', function (e) {
        e.stopPropagation();
        showOverlayBar(true);
      });
    }

    var onPlayClick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      togglePlayPause(false);
    };
    if (playBtn) playBtn.addEventListener('click', onPlayClick);
    if (podPlayBtn) podPlayBtn.addEventListener('click', onPlayClick);

    var onSkip = function (dir) {
      return function (e) {
        e.preventDefault();
        e.stopPropagation();
        var nextSec = getEffectiveTime() + dir * prefs.skipSec;
        seekTo(nextSec, false, { isManualSeek: true });
        showOverlayBar(true);
      };
    };
    if (skipBackBtn) skipBackBtn.addEventListener('click', onSkip(-1));
    if (skipFwdBtn) skipFwdBtn.addEventListener('click', onSkip(1));
    if (podSkipBackBtn) podSkipBackBtn.addEventListener('click', onSkip(-1));
    if (podSkipFwdBtn) podSkipFwdBtn.addEventListener('click', onSkip(1));

    wireScrubber(overlayScrubber);
    wireScrubber(podcastScrubber);
    wireVolume(muteBtn, volSlider);
    wireVolume(podMuteBtn, podVolSlider);

    if (ccBtn) {
      ccBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.ccEnabled = !prefs.ccEnabled;
        writePref('lute_media_cc_enabled', prefs.ccEnabled ? '1' : '0');
        applyCcState();
        showOverlayBar(true);
      });
    }

    var onLoopClick = function (e) {
      e.preventDefault();
      e.stopPropagation();
      cycleLoopMode();
      showOverlayBar(true);
    };
    if (loopBtn) loopBtn.addEventListener('click', onLoopClick);
    if (podLoopBtn) podLoopBtn.addEventListener('click', onLoopClick);

    if (podcastBtn) {
      podcastBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.podcastMode = true;
        writePref('lute_media_podcast_mode', '1');
        setSettingsOpen(false);
        applyPodcastMode();
      });
    }

    if (podShowBtn) {
      podShowBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.podcastMode = false;
        writePref('lute_media_podcast_mode', '0');
        setSettingsOpen(false);
        applyPodcastMode();
        showOverlayBar(true);
      });
    }

    var onSettingsToggle = function (e) {
      e.preventDefault();
      e.stopPropagation();
      setSettingsOpen(!state.settingsOpen);
    };
    if (settingsBtn) settingsBtn.addEventListener('click', onSettingsToggle);
    if (podSettingsBtn) podSettingsBtn.addEventListener('click', onSettingsToggle);

    if (fsBtn) {
      fsBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof state.fullscreenHandler === 'function') {
          state.fullscreenHandler();
        }
      });
    }

    if (exitNativeYtBtn) {
      exitNativeYtBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setNativeYtMode(false);
      });
    }

    if (settingsPopover) {
      settingsPopover.addEventListener('click', function (e) {
        e.stopPropagation();
        var spBtn = e.target.closest('[data-speed]');
        if (spBtn) {
          var sp = parseFloat(spBtn.getAttribute('data-speed'));
          if (ALLOWED_SPEEDS.indexOf(sp) !== -1) {
            prefs.speed = sp;
            writePref('lute_media_speed', String(sp));
            applySpeedToPlayer();
            syncSettingsPopoverUI();
          }
          return;
        }
        var skBtn = e.target.closest('[data-skip]');
        if (skBtn) {
          var sk = parseInt(skBtn.getAttribute('data-skip'), 10);
          if (ALLOWED_SKIPS.indexOf(sk) !== -1) {
            prefs.skipSec = sk;
            writePref('lute_media_skip_sec', String(sk));
            updateSkipUI();
            syncSettingsPopoverUI();
          }
        }
      });
    }

    if (popAutopause) {
      popAutopause.addEventListener('change', function () {
        prefs.autoPause = Boolean(popAutopause.checked);
        writePref('lute_media_autopause', prefs.autoPause ? '1' : '0');
        state.lastAutoPausedCueKey = null;
      });
    }

    if (popNativeYt) {
      popNativeYt.addEventListener('change', function () {
        setNativeYtMode(Boolean(popNativeYt.checked));
      });
    }

    document.addEventListener('click', function (e) {
      if (!state.settingsOpen) return;
      if (e.target && e.target.closest && (
        e.target.closest('#media-settings-popover') ||
        e.target.closest('#media-settings-btn') ||
        e.target.closest('#media-pod-settings-btn')
      )) {
        return;
      }
      setSettingsOpen(false);
    });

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

    wireSplitDividerDrag();
    wireManualScrollDetection();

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
        var autoBtn = e.target.closest('[data-media-autoscroll]');
        if (autoBtn) {
          prefs.autoScroll = autoBtn.getAttribute('data-media-autoscroll') === '1';
          writePref('lute_media_autoscroll', prefs.autoScroll ? '1' : '0');
          state.manualScrollPauseUntil = 0;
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
    decorateForPage: decorateForPage,
    findPageForTime: findPageForTime,
    jumpToPageForTime: jumpToPageForTime,
    getState: function () { return state; },
    getPrefs: function () { return prefs; },
    setFullscreenHandler: function (fn) { state.fullscreenHandler = fn; }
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
