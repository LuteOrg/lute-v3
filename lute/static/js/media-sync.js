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
  var centerPlayBtn = document.getElementById('media-center-play-btn');
  var seekFeedbackLeft = document.getElementById('media-seek-feedback-left');
  var seekFeedbackRight = document.getElementById('media-seek-feedback-right');
  var exitNativeYtBtn = document.getElementById('media-exit-native-yt-btn');
  var exitFsNativeBtn = document.getElementById('media-exit-fs-native-btn');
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
  var podPosBtn = document.getElementById('media-pod-pos-btn');
  var podShowBtn = document.getElementById('media-pod-show-btn');

  // Quick settings popover controls
  var settingsPopover = document.getElementById('media-settings-popover');
  var popViewMain = document.getElementById('media-pop-view-main');
  var popViewSubtitles = document.getElementById('media-pop-view-subtitles');
  var popOpenSubtitlesBtn = document.getElementById('media-pop-open-subtitles');
  var popBackMainBtn = document.getElementById('media-pop-back-main');
  var popSubtitlesSummary = document.getElementById('media-pop-subtitles-summary');
  var popSpeedSelect = document.getElementById('media-pop-speed');
  var popSkipSelect = document.getElementById('media-pop-skip');
  var popHideDelaySelect = document.getElementById('media-pop-hide-delay');
  var menuScrollPauseSelect = document.getElementById('media-scroll-pause-select');
  var popAutopause = document.getElementById('media-pop-autopause');
  var popHoverAutopause = document.getElementById('media-pop-hover-autopause');
  var popTipScale = document.getElementById('media-pop-tip-scale');
  var popTipScaleVal = document.getElementById('media-pop-tip-scale-val');
  var popNativeYtRow = document.getElementById('media-pop-native-yt-row');
  var popNativeYt = document.getElementById('media-pop-native-yt');
  var popFsSize = document.getElementById('media-pop-fs-size');
  var popFsSizeVal = document.getElementById('media-pop-fs-size-val');
  var popFsPos = document.getElementById('media-pop-fs-pos');
  var popFsPosVal = document.getElementById('media-pop-fs-pos-val');
  var popFsHideColors = document.getElementById('media-pop-fs-hide-colors');
  var popFsPageModeSelect = document.getElementById('media-pop-fs-page-mode');

  // Fullscreen subtitle layer, page-end prompt & lookup overlay
  var fsSubLayer = document.getElementById('media-fs-subtitle-layer');
  var fsSubBox = document.getElementById('media-fs-subtitle-box');
  var fsLookupBackdrop = document.getElementById('media-fs-lookup-backdrop');
  var fsLookupShell = document.getElementById('media-fs-lookup-shell');
  var fsLookupHeader = document.getElementById('media-fs-lookup-header');
  var fsLookupTitle = document.getElementById('media-fs-lookup-title');
  var fsLookupCloseBtn = document.getElementById('media-fs-lookup-close');
  var fsLookupMobileCloseBtn = document.getElementById('media-fs-lookup-mobile-close');
  var fsPagePrompt = document.getElementById('media-fs-page-prompt');
  var fsPromptTitle = document.getElementById('media-fs-prompt-title');
  var fsPromptClose = document.getElementById('media-fs-prompt-close');
  var fsPromptKnownBtn = document.getElementById('media-fs-prompt-known');
  var fsPromptKnownLabel = document.getElementById('media-fs-prompt-known-label');
  var fsPromptReadBtn = document.getElementById('media-fs-prompt-read');
  var fsPromptReadLabel = document.getElementById('media-fs-prompt-read-label');
  var fsPromptHint = document.getElementById('media-fs-prompt-hint');
  var pageCountEl = document.getElementById('page_count');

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
    skipBack: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    skipFwd: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>',
    volOn: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    volMute: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    loop: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    eyeOff: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>',
    eye: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    gear: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    fullscreen: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    fullscreenExit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
    dockBottom: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="4" x2="12" y2="16"/><polyline points="7 11 12 16 17 11"/><line x1="5" y1="20" x2="19" y2="20"/></svg>',
    dockTop: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="8"/><polyline points="7 13 12 8 17 13"/><line x1="5" y1="4" x2="19" y2="4"/></svg>'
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
  var ALLOWED_HIDE_DELAYS = [1000, 1500, 2500, 4000];
  var ALLOWED_SCROLL_PAUSES = [3000, 5000, 7000, 10000, 15000];
  var ALLOWED_FS_PAGE_MODES = ['ask', 'auto_read', 'auto_known', 'auto_next'];

  var parsedSpeed = parseFloat(readPref('lute_media_speed', '1'));
  if (ALLOWED_SPEEDS.indexOf(parsedSpeed) === -1) parsedSpeed = 1;

  var parsedSkip = parseInt(readPref('lute_media_skip_sec', '5'), 10);
  if (ALLOWED_SKIPS.indexOf(parsedSkip) === -1) parsedSkip = 5;

  var parsedHideDelay = parseInt(readPref('lute_media_overlay_hide_ms', '1000'), 10);
  if (ALLOWED_HIDE_DELAYS.indexOf(parsedHideDelay) === -1) parsedHideDelay = 1000;

  var parsedScrollPause = parseInt(readPref('lute_media_autoscroll_pause_ms', '7000'), 10);
  if (ALLOWED_SCROLL_PAUSES.indexOf(parsedScrollPause) === -1) parsedScrollPause = 7000;

  var parsedVol = parseFloat(readPref('lute_media_volume', '1'));
  if (isNaN(parsedVol)) parsedVol = 1;
  parsedVol = Math.max(0, Math.min(1, parsedVol));

  function readClampedIntPref(key, fallback, minVal, maxVal) {
    var raw = readPref(key, null);
    if (raw === null || raw === '') return fallback;
    var n = parseInt(raw, 10);
    if (isNaN(n)) return fallback;
    return Math.max(minVal, Math.min(maxVal, n));
  }

  var defaultFsSubSize = mobileMQ.matches ? 20 : 26;
  var parsedFsSubSize = readClampedIntPref('lute_media_fs_sub_size', defaultFsSubSize, 16, 44);
  var parsedFsSubPos = readClampedIntPref('lute_media_fs_sub_pos', 12, 6, 45);
  var parsedTipScale = readClampedIntPref('lute_quick_tooltip_scale', 100, 100, 160);

  var parsedFsPageMode = readPref('lute_media_fs_page_mode', 'ask');
  if (ALLOWED_FS_PAGE_MODES.indexOf(parsedFsPageMode) === -1) parsedFsPageMode = 'ask';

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
    overlayHideMs: parsedHideDelay,
    autoScrollPauseMs: parsedScrollPause,
    autoPause: readPref('lute_media_autopause', '0') === '1',
    hoverAutoPause: readPref('lute_media_hover_autopause', '0') === '1',
    tooltipScale: parsedTipScale,
    podcastMode: readPref('lute_media_podcast_mode', '0') === '1',
    podcastPos: readPref('lute_media_podcast_pos', 'top') === 'bottom' ? 'bottom' : 'top',
    ccEnabled: readPref('lute_media_cc_enabled', '1') !== '0',
    autoScroll: readPref('lute_media_autoscroll', '1') !== '0',
    volume: parsedVol,
    muted: readPref('lute_media_muted', '0') === '1',
    fsSubSize: parsedFsSubSize,
    fsSubPos: parsedFsSubPos,
    fsHideColors: readPref('lute_media_fs_hide_colors', '0') === '1',
    fsPageMode: parsedFsPageMode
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
    settingsView: 'main',
    nativeYtMode: false,
    isFullscreen: false,
    fsNativeActive: false,
    fsLookupOpen: false,
    fsLookupOpenedAt: 0,
    fsLookupCloseHandler: null,
    wasPlayingBeforeLookup: false,
    fsLookupRect: null,
    activeMobileResizeCleanup: null,
    theTextRefreshing: false,
    theTextRefreshTimer: null,
    pendingFsLookup: null,
    fsGlassDictObsWired: false,
    pageEndPromptShownForPage: null,
    pageEndDismissedForPage: null,
    resumeAfterPageLoad: false,
    scrubberDragging: false,
    pendingSeek: null,
    overlayHideTimer: null,
    centerFlashTimer: null,
    lastTouchTs: 0,
    touchTap: {
      singleTimer: null,
      lastTapSide: null,
      lastTapTime: 0,
      chainSide: null,
      chainDeltaSec: 0,
      chainResetTimer: null
    },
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
    pendingPlayUntil: 0,
    scrubberCache: {
      mode: null,
      label: '',
      pctStr: '',
      maxStr: '',
      valStr: ''
    },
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
        var ytState = state.ytPlayer.getPlayerState();
        if (ytState === 1) return true;
        if (ytState === 3 && state.uiPlaying) return true;
        if (ytState !== 0 && state.uiPlaying && Date.now() < state.pendingPlayUntil) return true;
        return false;
      } catch (e) {}
    }
    return false;
  }

  function playMedia() {
    state.pendingPlayUntil = Date.now() + 1500;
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
    state.pendingPlayUntil = 0;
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
      if (state.isFullscreen) {
        hideFsPagePrompt();
        var lastCueOnCur = state.cues.length ? state.cues[state.cues.length - 1] : null;
        if (!lastCueOnCur || target < lastCueOnCur.end_sec - 0.5) {
          state.pageEndPromptShownForPage = null;
          state.pageEndDismissedForPage = null;
        }
      }
      jumpToPageForTime(target, { isManualSeek: true });
    }
  }

  function adjustVolume(delta) {
    var base = prefs.muted ? 0 : prefs.volume;
    var next = Math.max(0, Math.min(1, Math.round((base + delta) * 100) / 100));
    prefs.volume = next;
    prefs.muted = next <= 0.001;
    writePref('lute_media_volume', prefs.volume.toFixed(2));
    writePref('lute_media_muted', prefs.muted ? '1' : '0');
    applyVolumeToPlayer();
    updateVolumeUI();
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
      }, prefs.overlayHideMs);
    }
  }

  function hideOverlayBarNow() {
    if (!viewport) return;
    if (state.overlayHideTimer) {
      clearTimeout(state.overlayHideTimer);
      state.overlayHideTimer = null;
    }
    viewport.classList.add('overlay-hidden');
  }

  function toggleTouchOverlayVisibility() {
    if (!viewport || state.nativeYtMode) return;
    if (viewport.classList.contains('overlay-hidden')) {
      showOverlayBar(true);
    } else {
      hideOverlayBarNow();
    }
  }

  function clearSeekFeedback() {
    if (seekFeedbackLeft) seekFeedbackLeft.classList.remove('is-visible');
    if (seekFeedbackRight) seekFeedbackRight.classList.remove('is-visible');
  }

  function showSeekFeedback(side, deltaSec) {
    var targetEl = side === 'left' ? seekFeedbackLeft : seekFeedbackRight;
    var otherEl = side === 'left' ? seekFeedbackRight : seekFeedbackLeft;
    if (otherEl) otherEl.classList.remove('is-visible');
    if (!targetEl) return;
    var icon = side === 'left' ? ICONS.skipBack : ICONS.skipFwd;
    var label = (deltaSec > 0 ? '+' : '') + deltaSec + 's';
    targetEl.innerHTML = icon + '<span>' + label + '</span>';
    targetEl.classList.remove('is-visible');
    void targetEl.offsetWidth;
    targetEl.classList.add('is-visible');
  }

  function handleTouchShieldTap(clientX) {
    if (state.nativeYtMode) return;
    if (state.settingsOpen) {
      setSettingsOpen(false);
      return;
    }

    var rect = viewport ? viewport.getBoundingClientRect() : null;
    var relX = (rect && rect.width > 0) ? ((clientX - rect.left) / rect.width) : 0.5;
    var zone = relX < 0.35 ? 'left' : (relX > 0.65 ? 'right' : 'center');
    var now = Date.now();
    var tt = state.touchTap;

    var triggerLateralSeek = function (side, isChainContinuation) {
      var dir = side === 'left' ? -1 : 1;
      if (tt.singleTimer) {
        clearTimeout(tt.singleTimer);
        tt.singleTimer = null;
      }
      if (tt.chainResetTimer) {
        clearTimeout(tt.chainResetTimer);
        tt.chainResetTimer = null;
      }
      tt.chainSide = side;
      tt.chainDeltaSec = isChainContinuation ? (tt.chainDeltaSec + dir * prefs.skipSec) : (dir * prefs.skipSec);
      tt.lastTapSide = side;
      tt.lastTapTime = now;

      seekTo(getEffectiveTime() + dir * prefs.skipSec, false, { isManualSeek: true });
      showSeekFeedback(side, tt.chainDeltaSec);

      tt.chainResetTimer = setTimeout(function () {
        tt.chainSide = null;
        tt.chainDeltaSec = 0;
        tt.lastTapSide = null;
        tt.chainResetTimer = null;
        clearSeekFeedback();
      }, 620);
    };

    // Chained rapid taps (3rd, 4th...) on the same side
    if ((zone === 'left' || zone === 'right') && tt.chainSide === zone && (now - tt.lastTapTime) <= 620) {
      triggerLateralSeek(zone, true);
      return;
    }

    // Double-tap on left or right third
    if ((zone === 'left' || zone === 'right') && tt.lastTapSide === zone && (now - tt.lastTapTime) <= 280) {
      triggerLateralSeek(zone, false);
      return;
    }

    // Center tap: immediate show/hide controls with zero delay
    if (zone === 'center') {
      if (tt.singleTimer) {
        clearTimeout(tt.singleTimer);
        tt.singleTimer = null;
      }
      tt.lastTapSide = null;
      tt.chainSide = null;
      tt.chainDeltaSec = 0;
      toggleTouchOverlayVisibility();
      return;
    }

    // First tap on left/right third: wait ~240ms to see if a double-tap follows
    if (tt.singleTimer) {
      clearTimeout(tt.singleTimer);
      tt.singleTimer = null;
    }
    tt.chainSide = null;
    tt.chainDeltaSec = 0;
    tt.lastTapSide = zone;
    tt.lastTapTime = now;
    tt.singleTimer = setTimeout(function () {
      tt.singleTimer = null;
      tt.lastTapSide = null;
      toggleTouchOverlayVisibility();
    }, 240);
  }

  function updatePlayPauseUI() {
    var playing = state.mounted ? isPlaying() : state.uiPlaying;
    var icon = playing ? ICONS.pause : ICONS.play;
    var label = playing ? 'Pause' : 'Play';
    if (playBtn) {
      playBtn.innerHTML = icon;
      playBtn.title = label;
    }
    if (podPlayBtn) {
      podPlayBtn.innerHTML = icon;
      podPlayBtn.title = label;
    }
    if (centerPlayBtn) {
      centerPlayBtn.innerHTML = playing ? ICONS.pauseLg : ICONS.playLg;
      centerPlayBtn.title = label;
      centerPlayBtn.setAttribute('aria-label', label);
    }
  }

  function updateSkipUI() {
    var backTitle = 'Rewind ' + prefs.skipSec + 's';
    var fwdTitle = 'Forward ' + prefs.skipSec + 's';
    [skipBackBtn, podSkipBackBtn].forEach(function (btn) {
      if (!btn) return;
      btn.title = backTitle;
      btn.setAttribute('aria-label', backTitle);
    });
    [skipFwdBtn, podSkipFwdBtn].forEach(function (btn) {
      if (!btn) return;
      btn.title = fwdTitle;
      btn.setAttribute('aria-label', fwdTitle);
    });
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

  function updateScrubberUI(currentSec, durationSec, forceWrite) {
    var cur = Math.max(0, currentSec || 0);
    var dur = Math.max(0, durationSec || 0);
    var pct = dur > 0 ? Math.max(0, Math.min(100, (cur / dur) * 100)) : 0;
    var pctStr = pct.toFixed(2) + '%';
    var label = formatSec(cur) + ' / ' + formatSec(dur);
    var maxStr = dur > 0 ? String(dur) : '100';
    var valStr = dur > 0 ? String(Math.round(cur * 5) / 5) : '0';

    var activeMode = (prefs.podcastMode || isAudioOnly()) && !state.isFullscreen ? 'podcast' : 'video';
    var cache = state.scrubberCache;
    var modeChanged = forceWrite || cache.mode !== activeMode;

    if (activeMode === 'podcast') {
      if (modeChanged || cache.label !== label) {
        if (podTimeDisplay) podTimeDisplay.textContent = label;
      }
      if (modeChanged || cache.pctStr !== pctStr) {
        if (podcastFill) podcastFill.style.width = pctStr;
        if (podcastThumb) podcastThumb.style.left = pctStr;
      }
      if (!state.scrubberDragging && podcastScrubber) {
        if (modeChanged || cache.maxStr !== maxStr) podcastScrubber.max = maxStr;
        if (modeChanged || cache.valStr !== valStr) podcastScrubber.value = valStr;
      }
    } else {
      if (modeChanged || cache.label !== label) {
        if (timeDisplay) timeDisplay.textContent = label;
      }
      if (modeChanged || cache.pctStr !== pctStr) {
        if (overlayFill) overlayFill.style.width = pctStr;
        if (overlayThumb) overlayThumb.style.left = pctStr;
      }
      if (!state.scrubberDragging && overlayScrubber) {
        if (modeChanged || cache.maxStr !== maxStr) overlayScrubber.max = maxStr;
        if (modeChanged || cache.valStr !== valStr) overlayScrubber.value = valStr;
      }
    }

    cache.mode = activeMode;
    cache.label = label;
    cache.pctStr = pctStr;
    cache.maxStr = maxStr;
    cache.valStr = valStr;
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
    renderFsSubtitle();
    try {
      window.dispatchEvent(new CustomEvent('lute-media-cc-changed', {
        detail: { enabled: prefs.ccEnabled }
      }));
    } catch (e) {}
  }

  function refreshFsPrefsFromStorage() {
    prefs.fsSubSize = readClampedIntPref('lute_media_fs_sub_size', defaultFsSubSize, 16, 44);
    prefs.fsSubPos = readClampedIntPref('lute_media_fs_sub_pos', 12, 6, 45);
    prefs.fsHideColors = readPref('lute_media_fs_hide_colors', '0') === '1';
    var storedMode = readPref('lute_media_fs_page_mode', 'ask');
    prefs.fsPageMode = ALLOWED_FS_PAGE_MODES.indexOf(storedMode) !== -1 ? storedMode : 'ask';
  }

  function updateRangeFill(inputEl) {
    if (!inputEl) return;
    var min = parseFloat(inputEl.min);
    var max = parseFloat(inputEl.max);
    var val = parseFloat(inputEl.value);
    if (isNaN(min) || isNaN(max) || max <= min || isNaN(val)) return;
    var pct = Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
    inputEl.style.setProperty('--range-pct', pct.toFixed(1) + '%');
  }

  function applyFsSubtitleStyle() {
    var sizePx = prefs.fsSubSize + 'px';
    var posPct = prefs.fsSubPos + '%';
    if (dock) {
      dock.style.setProperty('--media-fs-sub-size', sizePx);
      dock.style.setProperty('--media-fs-sub-pos', posPct);
    }
    if (viewport) {
      viewport.style.setProperty('--media-fs-sub-size', sizePx);
      viewport.style.setProperty('--media-fs-sub-pos', posPct);
    }
    if (fsSubLayer) {
      fsSubLayer.style.setProperty('--media-fs-sub-size', sizePx);
      fsSubLayer.style.setProperty('--media-fs-sub-pos', posPct);
    }
    if (fsSubBox) {
      fsSubBox.style.setProperty('--media-fs-sub-size', sizePx);
      fsSubBox.classList.toggle('fs-hide-status-colors', prefs.fsHideColors);
    }
  }

  function renderFsSubtitle() {
    if (!fsSubLayer || !fsSubBox) return;
    applyFsSubtitleStyle();

    if (!state.isFullscreen || !prefs.ccEnabled) {
      fsSubLayer.classList.add('is-hidden');
      return;
    }

    var theText = document.getElementById('thetext');
    if (!theText) {
      fsSubLayer.classList.add('is-hidden');
      return;
    }

    var idx = state.activeIdx;
    if (idx < 0) idx = findCueIndexOnCurrentPage(getEffectiveTime());
    var paragraphs = theText.querySelectorAll('p');
    var activeP = (idx >= 0 && paragraphs[idx]) ? paragraphs[idx] : null;
    if (!activeP) {
      fsSubBox.innerHTML = '';
      fsSubLayer.classList.add('is-hidden');
      return;
    }

    var frag = document.createDocumentFragment();
    var children = activeP.childNodes;
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (child.nodeType !== 1) continue;
      if (child.classList.contains('media-ts-pill')) continue;
      if (child.tagName === 'SPAN' && child.classList.contains('textitem') && !child.hasAttribute('data-order')) {
        continue;
      }
      var clone = child.cloneNode(true);
      // Remove duplicate DOM IDs so #thetext remains the sole ID owner
      if (clone.removeAttribute) clone.removeAttribute('id');
      if (clone.style && clone.style.fontSize) clone.style.removeProperty('font-size');
      var nestedWithId = clone.querySelectorAll ? clone.querySelectorAll('[id]') : [];
      for (var k = 0; k < nestedWithId.length; k++) {
        nestedWithId[k].removeAttribute('id');
      }
      var innerItems = clone.querySelectorAll ? clone.querySelectorAll('span.textitem') : [];
      for (var j = 0; j < innerItems.length; j++) {
        innerItems[j].style.removeProperty('font-size');
      }
      frag.appendChild(clone);
    }

    fsSubBox.innerHTML = '';
    fsSubBox.appendChild(frag);
    var hasText = (fsSubBox.textContent || '').replace(/\u200B/g, '').trim().length > 0;
    fsSubLayer.classList.toggle('is-hidden', !hasText);
    if (window.LuteQuickTooltip && window.LuteQuickTooltip.getMode && window.LuteQuickTooltip.getMode() === 'hover') {
      var pointerInTip = Boolean(window.LuteQuickTooltip.isPointerInside && window.LuteQuickTooltip.isPointerInside());
      if (!pointerInTip) {
        window.LuteQuickTooltip.cancelHover();
      }
    }

    try {
      window.dispatchEvent(new CustomEvent('lute-media-fs-subtitle-updated', {
        detail: { box: fsSubBox, paraIndex: idx, pageNum: state.loadedPageNum }
      }));
    } catch (e) {}
  }

  function getNativeFsEl() {
    return (
      document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement ||
      null
    );
  }

  function isTouchOrMobileDevice() {
    return isMobileViewport() || (typeof navigator !== 'undefined' && (navigator.maxTouchPoints || 0) > 0);
  }

  function lockLandscapeOrientation() {
    if (!isTouchOrMobileDevice()) return;
    try {
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.lock === 'function') {
        var p = window.screen.orientation.lock('landscape');
        if (p && typeof p.catch === 'function') {
          p.catch(function () {});
        }
      }
    } catch (e) {}
  }

  function unlockOrientation() {
    try {
      if (window.screen && window.screen.orientation && typeof window.screen.orientation.unlock === 'function') {
        window.screen.orientation.unlock();
      }
    } catch (e) {}
  }

  function updateFullscreenBtnUI() {
    if (!fsBtn) return;
    fsBtn.innerHTML = state.isFullscreen ? ICONS.fullscreenExit : ICONS.fullscreen;
    fsBtn.title = state.isFullscreen ? 'Exit fullscreen' : 'Fullscreen';
    fsBtn.setAttribute('aria-label', state.isFullscreen ? 'Exit fullscreen' : 'Fullscreen');
  }

  function enterFullscreen() {
    if (isAudioOnly()) return;
    if (window.LuteQuickTooltip) {
      window.LuteQuickTooltip.hide({ resume: false, clearResume: true });
    }
    if (document.body.classList.contains('lute-mobile-lookup-open') && typeof window.closeRightPane === 'function') {
      window.closeRightPane();
    }
    refreshFsPrefsFromStorage();
    state.isFullscreen = true;
    document.body.classList.add('media-fullscreen-active');
    updateFullscreenBtnUI();
    applyFsSubtitleStyle();
    syncSettingsPopoverUI();
    renderFsSubtitle();
    showOverlayBar(true);

    var docEl = document.documentElement;
    if (!getNativeFsEl()) {
      try {
        var req = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen || docEl.msRequestFullscreen;
        if (typeof req === 'function') {
          var res = req.call(docEl);
          if (res && typeof res.then === 'function') {
            res.then(function () {
              if (state.isFullscreen) {
                state.fsNativeActive = true;
                lockLandscapeOrientation();
              }
            }).catch(function () {
              state.fsNativeActive = false;
            });
          }
        }
      } catch (e) {
        state.fsNativeActive = false;
      }
    } else {
      state.fsNativeActive = true;
      lockLandscapeOrientation();
    }
  }

  function exitFullscreen(fromNativeChange) {
    var wasNativeYt = state.nativeYtMode || dock.classList.contains('is-native-yt');
    state.isFullscreen = false;
    state.fsNativeActive = false;
    document.body.classList.remove('media-fullscreen-active');
    hideFsPagePrompt();
    if (state.settingsOpen) setSettingsOpen(false);
    if (window.LuteQuickTooltip) {
      window.LuteQuickTooltip.hide({ resume: false, clearResume: true });
    }
    closeFsLookup({ skipResume: true });
    if (fsSubLayer) fsSubLayer.classList.add('is-hidden');
    if (fsSubBox) fsSubBox.innerHTML = '';
    if (wasNativeYt) {
      setNativeYtMode(false);
    }
    unlockOrientation();
    updateFullscreenBtnUI();
    showOverlayBar(true);
    placeDock(false);
    updateMobileLayoutMetrics();

    if (!fromNativeChange) {
      var fsEl = getNativeFsEl();
      if (fsEl) {
        try {
          var ex = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen || document.msExitFullscreen;
          if (typeof ex === 'function') {
            var res = ex.call(document);
            if (res && typeof res.catch === 'function') {
              res.catch(function () {});
            }
          }
        } catch (e) {}
      }
    }
  }

  function toggleFullscreen() {
    var activeFs = state.isFullscreen || Boolean(getNativeFsEl()) || document.body.classList.contains('media-fullscreen-active');
    if (activeFs) {
      exitFullscreen(false);
    } else {
      enterFullscreen();
    }
  }

  /* ================================================================
     FULLSCREEN SUBTITLE LOOKUP (SINGLE + MULTI-WORD) & FLOATING WINDOW
     Zero DOM reparenting of iframes (#wordframeid, #dictframes, YT)
     ================================================================ */

  function isMobileFsLookupLayout() {
    if (window.innerWidth <= 980) return true;
    try {
      if (window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function getDefaultFsLookupRect() {
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 720;
    var w = Math.max(360, Math.min(840, Math.round(vw * 0.76)));
    var h = Math.max(300, Math.min(540, Math.round(vh * 0.66)));
    var left = Math.round((vw - w) / 2);
    var top = Math.max(16, Math.round((vh - h) * 0.28));
    return { left: left, top: top, width: w, height: h };
  }

  function clampFsLookupRect(rect) {
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 720;
    var def = getDefaultFsLookupRect();
    var minW = Math.min(340, Math.max(260, vw - 24));
    var minH = Math.min(280, Math.max(220, vh - 24));
    var maxW = Math.max(minW, vw - 24);
    var maxH = Math.max(minH, vh - 24);
    var w = Math.max(minW, Math.min(maxW, Math.round((rect && Number(rect.width)) || def.width)));
    var h = Math.max(minH, Math.min(maxH, Math.round((rect && Number(rect.height)) || def.height)));
    var left = Math.max(12, Math.min(Math.max(12, vw - w - 12), Math.round(rect && isFinite(rect.left) ? Number(rect.left) : def.left)));
    var top = Math.max(12, Math.min(Math.max(12, vh - h - 12), Math.round(rect && isFinite(rect.top) ? Number(rect.top) : def.top)));
    return { left: left, top: top, width: w, height: h };
  }

  function loadFsLookupRect() {
    var raw = readPref('lute_media_fs_lookup_rect', '');
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return clampFsLookupRect(parsed);
        }
      } catch (e) {}
    }
    return clampFsLookupRect(getDefaultFsLookupRect());
  }

  function saveFsLookupRect(rect) {
    var clamped = clampFsLookupRect(rect);
    state.fsLookupRect = clamped;
    writePref('lute_media_fs_lookup_rect', JSON.stringify(clamped));
  }

  function loadFsMobileWidthPct() {
    var raw = readPref('lute_media_fs_lookup_mobile_w', '');
    if (!raw) return null;
    var n = parseFloat(raw);
    if (isNaN(n)) return null;
    return Math.max(60, Math.min(95, n));
  }

  function saveFsMobileWidthPct(pct) {
    var clamped = Math.max(60, Math.min(95, Number(pct) || 76));
    writePref('lute_media_fs_lookup_mobile_w', clamped.toFixed(1));
    return clamped;
  }

  function applyFsLookupRect(rect) {
    if (!fsLookupShell) return;
    if (!state.isFullscreen || !state.fsLookupOpen) {
      fsLookupShell.style.removeProperty('left');
      fsLookupShell.style.removeProperty('top');
      fsLookupShell.style.removeProperty('width');
      fsLookupShell.style.removeProperty('height');
      fsLookupShell.classList.remove('is-narrow');
      return;
    }
    if (isMobileFsLookupLayout()) {
      fsLookupShell.style.removeProperty('left');
      fsLookupShell.style.removeProperty('top');
      fsLookupShell.style.removeProperty('height');
      fsLookupShell.classList.remove('is-narrow');
      var savedMobileW = loadFsMobileWidthPct();
      if (savedMobileW !== null) {
        fsLookupShell.style.setProperty('width', savedMobileW.toFixed(1) + 'vw', 'important');
      } else {
        fsLookupShell.style.removeProperty('width');
      }
      return;
    }
    var r = clampFsLookupRect(rect || state.fsLookupRect || loadFsLookupRect());
    state.fsLookupRect = r;
    fsLookupShell.style.left = r.left + 'px';
    fsLookupShell.style.top = r.top + 'px';
    fsLookupShell.style.width = r.width + 'px';
    fsLookupShell.style.height = r.height + 'px';
    fsLookupShell.classList.toggle('is-narrow', r.width < 540);
  }

  function clearFsSubtitleSelectionHighlight() {
    if (!fsSubBox) return;
    var prev = fsSubBox.querySelectorAll('.fs-sub-selecting');
    for (var i = 0; i < prev.length; i++) {
      prev[i].classList.remove('fs-sub-selecting');
    }
  }

  function applyFsGlassToFrame(iframeEl, enabled) {
    if (!iframeEl) return;
    try {
      var doc = iframeEl.contentDocument;
      if (!doc || !doc.documentElement) return;
      if (enabled) {
        doc.documentElement.dataset.fsGlass = '1';
      } else {
        delete doc.documentElement.dataset.fsGlass;
      }
    } catch (e) {}
  }

  function wireFsGlassFrame(iframeEl) {
    if (!iframeEl || iframeEl.__luteFsGlassWired) return;
    iframeEl.__luteFsGlassWired = true;
    iframeEl.addEventListener('load', function () {
      applyFsGlassToFrame(iframeEl, Boolean(state.isFullscreen && state.fsLookupOpen));
    });
  }

  function syncFsGlassToIframes(enabled) {
    if (window.LuteGlassPopup && typeof window.LuteGlassPopup.syncIframes === 'function') {
      window.LuteGlassPopup.syncIframes(Boolean(enabled));
      return;
    }
    var flag = Boolean(enabled);
    var wordFrameEl = document.getElementById('wordframeid');
    if (wordFrameEl) {
      wireFsGlassFrame(wordFrameEl);
      applyFsGlassToFrame(wordFrameEl, flag);
    }
    var dictFramesEl = document.getElementById('dictframes');
    if (dictFramesEl) {
      var frames = dictFramesEl.querySelectorAll('iframe');
      for (var i = 0; i < frames.length; i++) {
        wireFsGlassFrame(frames[i]);
        applyFsGlassToFrame(frames[i], flag);
      }
    }
  }

  function setTheTextRefreshing(isRefreshing) {
    state.theTextRefreshing = Boolean(isRefreshing);
    if (state.theTextRefreshTimer) {
      clearTimeout(state.theTextRefreshTimer);
      state.theTextRefreshTimer = null;
    }
    if (state.theTextRefreshing) {
      state.theTextRefreshTimer = setTimeout(function () {
        state.theTextRefreshing = false;
        state.theTextRefreshTimer = null;
      }, 3000);
    }
  }

  function onTheTextRefreshed() {
    setTheTextRefreshing(false);
    renderFsSubtitle();
    if (!state.pendingFsLookup || !state.isFullscreen) {
      state.pendingFsLookup = null;
      return;
    }
    var req = state.pendingFsLookup;
    state.pendingFsLookup = null;
    if (req.type === 'word') {
      var target = findRealTextItemByMeta(req.order, req.paraId, req.sentId, req.text);
      if (target) {
        triggerFsWordLookup(target);
      }
    } else if (req.type === 'multi') {
      triggerFsMultiwordLookup(req.minOrd, req.maxOrd);
    }
  }

  function openFsLookup(titleText, inheritedWasPlaying) {
    if (!state.isFullscreen) return;
    if (typeof state.activeMobileResizeCleanup === 'function') {
      state.activeMobileResizeCleanup();
    }
    document.body.classList.remove('media-fs-dragging', 'media-fs-mobile-resizing');
    if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('auto');
    if (window.LuteQuickTooltip) {
      window.LuteQuickTooltip.hide({ resume: false });
    }
    if (!state.fsLookupOpen) {
      var playingNow = isPlaying();
      state.wasPlayingBeforeLookup = Boolean(inheritedWasPlaying) || playingNow;
      if (playingNow) {
        pauseMedia();
      }
    } else if (inheritedWasPlaying) {
      state.wasPlayingBeforeLookup = true;
    }
    state.fsLookupOpen = true;
    state.fsLookupOpenedAt = Date.now();
    state.fsLookupCloseHandler = closeFsLookup;
    if (state.settingsOpen) setSettingsOpen(false);
    if (fsLookupTitle) {
      var cleanTitle = String(titleText || 'Term Lookup').replace(/\u200B/g, '').trim();
      fsLookupTitle.textContent = cleanTitle || 'Term Lookup';
    }
    document.body.classList.add('media-fs-lookup-open');
    if (isMobileFsLookupLayout() && fsLookupShell && window.LuteGlassPopup && typeof window.LuteGlassPopup.mountOpenTapShield === 'function') {
      window.LuteGlassPopup.mountOpenTapShield(fsLookupShell, 350);
    }
    applyFsLookupRect(state.fsLookupRect || loadFsLookupRect());
    syncFsGlassToIframes(true);
    if (rightBody) {
      var dictCont = rightBody.querySelector('.dictcontainer');
      if (dictCont && dictCont.style.display === 'none') {
        dictCont.style.display = '';
      }
    }
    if (typeof window.refreshActiveDictFrame === 'function') {
      setTimeout(function () {
        syncFsGlassToIframes(state.isFullscreen && state.fsLookupOpen);
        window.refreshActiveDictFrame();
      }, 90);
    }
  }

  function closeFsLookup(opts) {
    var skipResume = Boolean(opts && opts.skipResume);
    var wasOpen = state.fsLookupOpen || document.body.classList.contains('media-fs-lookup-open');
    var shouldResume = state.wasPlayingBeforeLookup && !skipResume && state.isFullscreen;

    state.fsLookupOpen = false;
    state.fsLookupOpenedAt = 0;
    state.wasPlayingBeforeLookup = false;
    if (typeof state.activeMobileResizeCleanup === 'function') {
      state.activeMobileResizeCleanup();
    }
    if (window.LuteGlassPopup && typeof window.LuteGlassPopup.clearOpenTapShield === 'function') {
      window.LuteGlassPopup.clearOpenTapShield();
    }
    document.body.classList.remove('media-fs-lookup-open');
    document.body.classList.remove('media-fs-dragging', 'media-fs-mobile-resizing');
    if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('auto');
    clearFsSubtitleSelectionHighlight();
    syncFsGlassToIframes(false);

    if (wasOpen) {
      // Clear stale Term Form document from #wordframeid (same as native Lute)
      // so old #delete / #btnsubmit / #status buttons are never alive on reopen.
      if (window.LuteGlassPopup && typeof window.LuteGlassPopup.markWordFrameLoading === 'function') {
        window.LuteGlassPopup.markWordFrameLoading(false);
      }
      if (typeof window._hide_term_edit_form === 'function') {
        window._hide_term_edit_form();
      } else {
        var wf = document.getElementById('wordframeid');
        if (wf) wf.setAttribute('src', '/read/empty');
      }
    }

    if (fsLookupShell && (!state.isFullscreen || isMobileFsLookupLayout())) {
      fsLookupShell.style.removeProperty('left');
      fsLookupShell.style.removeProperty('top');
      fsLookupShell.style.removeProperty('width');
      fsLookupShell.style.removeProperty('height');
      fsLookupShell.classList.remove('is-narrow');
    }

    if (wasOpen) {
      try { window.focus(); } catch (e) {}
    }

    if (shouldResume) {
      playMedia();
    }
  }

  function onFsTermFormOpened(wordFrameEl) {
    syncFsGlassToIframes(state.isFullscreen && state.fsLookupOpen);
    setTimeout(function () {
      syncFsGlassToIframes(state.isFullscreen && state.fsLookupOpen);
    }, 120);
    if (!wordFrameEl) return;
    try {
      var win = wordFrameEl.contentWindow;
      if (win && !win.__luteFsEscWired) {
        win.__luteFsEscWired = true;
        win.addEventListener('keydown', function (ev) {
          if (ev.code === 'Escape' && state.isFullscreen && state.fsLookupOpen) {
            ev.preventDefault();
            ev.stopPropagation();
            closeFsLookup();
          }
        }, true);
      }
    } catch (e) {}
  }

  function findRealTextItemByMeta(order, paraId, sentId, fallbackText) {
    var theText = document.getElementById('thetext');
    if (!theText) return null;
    if (order !== null && order !== undefined && order !== '') {
      var matches = theText.querySelectorAll('span.textitem[data-order="' + order + '"]');
      if (matches && matches.length === 1) return matches[0];
      if (matches && matches.length > 1) {
        for (var i = 0; i < matches.length; i++) {
          var m = matches[i];
          if (paraId !== null && paraId !== undefined && m.getAttribute('data-paragraph-id') !== paraId) continue;
          if (sentId !== null && sentId !== undefined && m.getAttribute('data-sentence-id') !== sentId) continue;
          return m;
        }
        return matches[0];
      }
    }
    // Fallback if a newly saved multi-word term merged this token's old data-order
    var ordNum = parseInt(order, 10);
    var paragraphs = theText.querySelectorAll('p');
    var activeP = (state.activeIdx >= 0 && paragraphs[state.activeIdx]) ? paragraphs[state.activeIdx] : null;
    if (activeP) {
      var words = activeP.querySelectorAll('span.word[data-order]');
      if (!isNaN(ordNum)) {
        var covering = null;
        for (var j = 0; j < words.length; j++) {
          var wOrd = parseInt(words[j].getAttribute('data-order'), 10);
          if (!isNaN(wOrd) && wOrd <= ordNum) {
            covering = words[j];
          }
        }
        if (covering) return covering;
      }
      if (fallbackText) {
        var cleanFallback = String(fallbackText).replace(/\u200B/g, '').trim().toLowerCase();
        for (var k = 0; k < words.length; k++) {
          var wTxt = (words[k].textContent || '').replace(/\u200B/g, '').trim().toLowerCase();
          if (wTxt && (wTxt === cleanFallback || wTxt.indexOf(cleanFallback) !== -1)) {
            return words[k];
          }
        }
      }
    }
    return null;
  }

  function findRealTextItemForClone(cloneEl) {
    if (!cloneEl) return null;
    return findRealTextItemByMeta(
      cloneEl.getAttribute('data-order'),
      cloneEl.getAttribute('data-paragraph-id'),
      cloneEl.getAttribute('data-sentence-id'),
      cloneEl.getAttribute('data-text') || cloneEl.textContent
    );
  }

  function triggerFsWordLookup(cloneWordEl, inheritedWasPlaying) {
    if (!state.isFullscreen || !cloneWordEl || typeof window.$ !== 'function') return;
    if (state.theTextRefreshing) {
      state.pendingFsLookup = {
        type: 'word',
        order: cloneWordEl.getAttribute('data-order'),
        paraId: cloneWordEl.getAttribute('data-paragraph-id'),
        sentId: cloneWordEl.getAttribute('data-sentence-id'),
        text: cloneWordEl.getAttribute('data-text') || cloneWordEl.textContent
      };
      return;
    }
    var realEl = findRealTextItemForClone(cloneWordEl);
    if (!realEl) return;
    var $real = window.$(realEl);
    window.$('#thetext span.kwordmarked').removeClass('kwordmarked');
    window.$('#thetext span.wordhover').removeClass('wordhover');
    $real.removeClass('hasflash').addClass('kwordmarked');
    if (typeof window.save_curr_data_order === 'function') {
      window.save_curr_data_order($real);
    }
    var labelText = ($real.data('text') || $real.text() || '').replace(/\u200B/g, '').trim();
    if (window.LuteGlassPopup && typeof window.LuteGlassPopup.beginFrameLoading === 'function') {
      window.LuteGlassPopup.beginFrameLoading('both');
    }
    openFsLookup(labelText, inheritedWasPlaying);
    if (typeof window.show_term_edit_form === 'function') {
      window.show_term_edit_form($real);
    }
  }

  function triggerFsMultiwordLookup(minOrd, maxOrd, inheritedWasPlaying) {
    if (!state.isFullscreen || typeof window.$ !== 'function') return;
    if (state.theTextRefreshing) {
      state.pendingFsLookup = { type: 'multi', minOrd: minOrd, maxOrd: maxOrd };
      return;
    }
    var $selected = window.$('#thetext span.textitem').filter(function () {
      var ord = parseInt(this.getAttribute('data-order'), 10);
      return !isNaN(ord) && ord >= minOrd && ord <= maxOrd;
    });
    if (!$selected.length) return;

    window.$('#thetext span.kwordmarked').removeClass('kwordmarked');
    window.$('#thetext span.wordhover').removeClass('wordhover');
    var $firstWord = $selected.filter('.word').first();
    if ($firstWord.length) {
      $firstWord.addClass('kwordmarked');
      if (typeof window.save_curr_data_order === 'function') {
        window.save_curr_data_order($firstWord);
      }
    }

    var titleParts = [];
    $selected.each(function () {
      var txt = (this.textContent || '').replace(/\u200B/g, '');
      if (txt) titleParts.push(txt);
    });
    var titleText = titleParts.join('').replace(/\s+/g, ' ').trim();
    if (window.LuteGlassPopup && typeof window.LuteGlassPopup.beginFrameLoading === 'function') {
      window.LuteGlassPopup.beginFrameLoading('both');
    }
    openFsLookup(titleText || 'Multi-word Term', inheritedWasPlaying);
    if (typeof window.show_multiword_term_edit_form === 'function') {
      window.show_multiword_term_edit_form($selected);
    }
  }

  function wireFsSubtitleInteractions() {
    if (!fsSubBox) return;

    var dragSel = null;

    var findWordAtPoint = function (x, y) {
      var hit = document.elementFromPoint(x, y);
      if (hit && fsSubBox.contains(hit)) {
        var directWord = hit.closest ? hit.closest('span.word') : null;
        if (directWord && fsSubBox.contains(directWord)) return directWord;
      }
      // Fallback for brief pointer crossing over whitespace/punctuation between words
      var words = fsSubBox.querySelectorAll('span.word');
      var best = null;
      var bestDist = Infinity;
      for (var i = 0; i < words.length; i++) {
        var r = words[i].getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (y >= r.top - 10 && y <= r.bottom + 10) {
          var dx = x < r.left ? (r.left - x) : (x > r.right ? (x - r.right) : 0);
          if (dx < bestDist && dx <= 28) {
            bestDist = dx;
            best = words[i];
          }
        }
      }
      return best;
    };

    var highlightRangeInBox = function (startOrd, endOrd) {
      clearFsSubtitleSelectionHighlight();
      var minO = Math.min(startOrd, endOrd);
      var maxO = Math.max(startOrd, endOrd);
      var words = fsSubBox.querySelectorAll('span.word[data-order]');
      for (var i = 0; i < words.length; i++) {
        var o = parseInt(words[i].getAttribute('data-order'), 10);
        if (!isNaN(o) && o >= minO && o <= maxO) {
          words[i].classList.add('fs-sub-selecting');
        }
      }
    };

    // Isolate subtitle box completely from video click-shield & touch gestures,
    // and suppress synthetic mobile click on touchend when a subtitle word handled the touch.
    var suppressNextTouchEnd = false;
    fsSubBox.addEventListener('click', function (e) { e.stopPropagation(); });
    fsSubBox.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    fsSubBox.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true });
    fsSubBox.addEventListener('touchend', function (e) {
      e.stopPropagation();
      if (suppressNextTouchEnd) {
        suppressNextTouchEnd = false;
        if (e.cancelable) e.preventDefault();
      }
    }, { passive: false });
    fsSubBox.addEventListener('touchcancel', function () {
      suppressNextTouchEnd = false;
    }, { passive: true });

    // PC Fullscreen hover quick definition tooltip (~180ms delay)
    fsSubBox.addEventListener('pointerover', function (e) {
      if (!state.isFullscreen || state.fsLookupOpen || dragSel) return;
      if (e.pointerType !== 'mouse') return;
      var wordEl = e.target && e.target.closest ? e.target.closest('span.word') : null;
      if (wordEl && fsSubBox.contains(wordEl) && window.LuteQuickTooltip) {
        window.LuteQuickTooltip.scheduleHover(wordEl);
      }
    });
    fsSubBox.addEventListener('pointerout', function (e) {
      if (e.pointerType !== 'mouse' || !window.LuteQuickTooltip) return;
      var fromWord = e.target && e.target.closest ? e.target.closest('span.word') : null;
      if (!fromWord) return;
      var toWord = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('span.word') : null;
      if (toWord !== fromWord) {
        window.LuteQuickTooltip.cancelHover();
      }
    });
    fsSubBox.addEventListener('mouseleave', function () {
      if (window.LuteQuickTooltip) window.LuteQuickTooltip.cancelHover();
    });

    fsSubBox.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      if (!state.isFullscreen) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      var inheritedHoverPlay = false;
      if (e.pointerType === 'mouse' && window.LuteQuickTooltip) {
        if (typeof window.LuteQuickTooltip.consumeHoverForLookup === 'function') {
          inheritedHoverPlay = Boolean(window.LuteQuickTooltip.consumeHoverForLookup());
        } else {
          window.LuteQuickTooltip.cancelHover(true);
        }
      }

      var wordEl = e.target && e.target.closest ? e.target.closest('span.word') : null;
      if (!wordEl || !fsSubBox.contains(wordEl)) {
        wordEl = findWordAtPoint(e.clientX, e.clientY);
      }
      if (!wordEl || !fsSubBox.contains(wordEl)) {
        if (inheritedHoverPlay) playMedia();
        return;
      }

      var ord = parseInt(wordEl.getAttribute('data-order'), 10);
      if (isNaN(ord)) {
        if (inheritedHoverPlay) playMedia();
        return;
      }

      e.preventDefault();
      if (e.pointerType === 'touch') {
        state.lastTouchTs = Date.now();
        suppressNextTouchEnd = true;
      }
      dragSel = {
        pointerId: e.pointerId,
        startWord: wordEl,
        startOrd: ord,
        endOrd: ord,
        inheritedWasPlaying: inheritedHoverPlay
      };
      highlightRangeInBox(ord, ord);
      if (fsSubBox.setPointerCapture) {
        try { fsSubBox.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });

    fsSubBox.addEventListener('pointermove', function (e) {
      if (!dragSel || e.pointerId !== dragSel.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      var hitWord = findWordAtPoint(e.clientX, e.clientY);
      if (!hitWord) return;
      var ord = parseInt(hitWord.getAttribute('data-order'), 10);
      if (isNaN(ord)) return;
      if (ord !== dragSel.endOrd) {
        dragSel.endOrd = ord;
        highlightRangeInBox(dragSel.startOrd, dragSel.endOrd);
      }
    });

    var finishDrag = function (e, cancelled) {
      if (!dragSel || e.pointerId !== dragSel.pointerId) return;
      e.stopPropagation();
      if (e.pointerType === 'touch') {
        if (e.cancelable) e.preventDefault();
        state.lastTouchTs = Date.now();
      }
      var sel = dragSel;
      dragSel = null;
      if (cancelled) {
        suppressNextTouchEnd = false;
      }
      if (fsSubBox.releasePointerCapture) {
        try { fsSubBox.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      clearFsSubtitleSelectionHighlight();
      if (cancelled) {
        if (sel.inheritedWasPlaying) playMedia();
        return;
      }

      var minOrd = Math.min(sel.startOrd, sel.endOrd);
      var maxOrd = Math.max(sel.startOrd, sel.endOrd);
      if (minOrd === maxOrd) {
        if (e.pointerType === 'touch' && window.LuteQuickTooltip && typeof window.LuteQuickTooltip.handleMobileWordTap === 'function') {
          window.LuteQuickTooltip.handleMobileWordTap(sel.startWord, function (inheritedWasPlaying) {
            triggerFsWordLookup(sel.startWord, inheritedWasPlaying);
          });
        } else {
          if (window.LuteQuickTooltip) window.LuteQuickTooltip.hide({ resume: false });
          triggerFsWordLookup(sel.startWord, sel.inheritedWasPlaying);
        }
      } else {
        if (window.LuteQuickTooltip) window.LuteQuickTooltip.hide({ resume: false });
        triggerFsMultiwordLookup(minOrd, maxOrd, sel.inheritedWasPlaying);
      }
    };

    fsSubBox.addEventListener('pointerup', function (e) { finishDrag(e, false); });
    fsSubBox.addEventListener('pointercancel', function (e) { finishDrag(e, true); });
  }

  function wireFsLookupWindowControls() {
    var wireCloseBtn = function (btn) {
      if (!btn) return;
      var stopBtn = function (e) { e.stopPropagation(); };
      btn.addEventListener('pointerdown', stopBtn);
      btn.addEventListener('touchstart', stopBtn, { passive: true });
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        closeFsLookup();
      });
    };
    wireCloseBtn(fsLookupCloseBtn);
    wireCloseBtn(fsLookupMobileCloseBtn);

    if (fsLookupBackdrop) {
      var backdropDownPointerId = null;
      var stopBackdropEvt = function (e) {
        e.stopPropagation();
      };
      fsLookupBackdrop.addEventListener('mousedown', stopBackdropEvt);
      fsLookupBackdrop.addEventListener('touchstart', stopBackdropEvt, { passive: true });
      fsLookupBackdrop.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
      });
      fsLookupBackdrop.addEventListener('pointerdown', function (e) {
        e.stopPropagation();
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (e.target !== fsLookupBackdrop || !state.fsLookupOpen) {
          backdropDownPointerId = null;
          return;
        }
        if (Date.now() - state.fsLookupOpenedAt < 380) {
          backdropDownPointerId = null;
          return;
        }
        backdropDownPointerId = e.pointerId;
      });
      fsLookupBackdrop.addEventListener('pointerup', function (e) {
        e.stopPropagation();
        var matched = backdropDownPointerId !== null && e.pointerId === backdropDownPointerId;
        backdropDownPointerId = null;
        if (!matched) return;
        if (e.target !== fsLookupBackdrop || !state.fsLookupOpen) return;
        if (Date.now() - state.fsLookupOpenedAt < 380) return;
        e.preventDefault();
        if (e.pointerType === 'touch') {
          state.lastTouchTs = Date.now();
        }
        closeFsLookup();
      });
      fsLookupBackdrop.addEventListener('pointercancel', function (e) {
        e.stopPropagation();
        if (backdropDownPointerId !== null && e.pointerId === backdropDownPointerId) {
          backdropDownPointerId = null;
        }
      });
    }

    if (!fsLookupShell) return;

    var stopShellEvt = function (e) { e.stopPropagation(); };
    fsLookupShell.addEventListener('click', stopShellEvt);
    fsLookupShell.addEventListener('mousedown', stopShellEvt);

    var startWindowOp = function (mode, edge, e) {
      if (!state.isFullscreen || !state.fsLookupOpen || isMobileFsLookupLayout()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      var startRect = clampFsLookupRect(state.fsLookupRect || loadFsLookupRect());
      var startX = e.clientX;
      var startY = e.clientY;
      var curRect = {
        left: startRect.left,
        top: startRect.top,
        width: startRect.width,
        height: startRect.height
      };

      document.body.classList.add('media-fs-dragging');
      if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('none');
      var desktopCleaned = false;

      var onMove = function (ev) {
        var dx = ev.clientX - startX;
        var dy = ev.clientY - startY;
        var vw = window.innerWidth || 1280;
        var vh = window.innerHeight || 720;
        var minW = 340;
        var minH = 280;

        if (mode === 'drag') {
          curRect.left = Math.max(12, Math.min(vw - startRect.width - 12, startRect.left + dx));
          curRect.top = Math.max(12, Math.min(vh - startRect.height - 12, startRect.top + dy));
        } else {
          var nextLeft = startRect.left;
          var nextWidth = startRect.width;
          var nextHeight = startRect.height;

          if (edge.indexOf('e') !== -1) {
            nextWidth = Math.max(minW, Math.min(vw - startRect.left - 12, startRect.width + dx));
          }
          if (edge.indexOf('w') !== -1) {
            var maxLeft = startRect.left + startRect.width - minW;
            nextLeft = Math.max(12, Math.min(maxLeft, startRect.left + dx));
            nextWidth = startRect.left + startRect.width - nextLeft;
          }
          if (edge.indexOf('s') !== -1) {
            nextHeight = Math.max(minH, Math.min(vh - startRect.top - 12, startRect.height + dy));
          }
          curRect.left = Math.round(nextLeft);
          curRect.width = Math.round(nextWidth);
          curRect.height = Math.round(nextHeight);
        }
        applyFsLookupRect(curRect);
      };

      var cleanupDesktop = function () {
        if (desktopCleaned) return;
        desktopCleaned = true;
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', cleanupDesktop);
        document.removeEventListener('pointercancel', cleanupDesktop);
        window.removeEventListener('pointerup', cleanupDesktop);
        window.removeEventListener('pointercancel', cleanupDesktop);
        window.removeEventListener('blur', cleanupDesktop);
        document.body.classList.remove('media-fs-dragging');
        if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('auto');
        saveFsLookupRect(curRect);
        if (typeof window.refreshActiveDictFrame === 'function') {
          setTimeout(window.refreshActiveDictFrame, 40);
        }
      };

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', cleanupDesktop);
      document.addEventListener('pointercancel', cleanupDesktop);
      window.addEventListener('pointerup', cleanupDesktop);
      window.addEventListener('pointercancel', cleanupDesktop);
      window.addEventListener('blur', cleanupDesktop);
    };

    if (fsLookupHeader) {
      fsLookupHeader.addEventListener('pointerdown', function (e) {
        if (e.target && e.target.closest && e.target.closest('#media-fs-lookup-close')) return;
        startWindowOp('drag', '', e);
      });
    }

    var startMobileEdgeResize = function (edge, e) {
      if (!state.isFullscreen || !state.fsLookupOpen || !isMobileFsLookupLayout()) return;
      if (edge !== 'e' && edge !== 'w') return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();

      if (typeof state.activeMobileResizeCleanup === 'function') {
        state.activeMobileResizeCleanup();
      }

      var vw = window.innerWidth || 800;
      var startWidthPx = fsLookupShell.getBoundingClientRect().width || (vw * 0.76);
      var startX = e.clientX;
      var sign = edge === 'e' ? 1 : -1;
      var curPct = Math.max(60, Math.min(95, (startWidthPx / vw) * 100));
      var activePointerId = e.pointerId;
      var cleaned = false;

      // Use a temporary full-screen transparent drag shield instead of mutating
      // pointer-events: none on #wordframeid / #dictframes (which triggers a
      // Chromium/Android compositor bug that can leave iframe touch scrolling dead).
      var existingShield = document.getElementById('media-fs-drag-shield');
      if (existingShield && existingShield.parentNode) {
        existingShield.parentNode.removeChild(existingShield);
      }
      var shieldEl = document.createElement('div');
      shieldEl.id = 'media-fs-drag-shield';
      shieldEl.className = 'media-fs-drag-shield';
      document.body.appendChild(shieldEl);
      document.body.classList.add('media-fs-mobile-resizing');

      var onMove = function (ev) {
        if (cleaned) return;
        if (ev.pointerId !== undefined && ev.pointerId !== activePointerId) return;
        ev.preventDefault();
        var dx = ev.clientX - startX;
        var nextW = startWidthPx + (dx * 2 * sign);
        var curVw = window.innerWidth || vw;
        curPct = Math.max(60, Math.min(95, (nextW / curVw) * 100));
        fsLookupShell.style.setProperty('width', curPct.toFixed(1) + 'vw', 'important');
      };

      var cleanup = function () {
        if (cleaned) return;
        cleaned = true;
        if (state.activeMobileResizeCleanup === cleanup) {
          state.activeMobileResizeCleanup = null;
        }
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onPointerUpMatch);
        document.removeEventListener('pointercancel', cleanup);
        document.removeEventListener('touchend', cleanup);
        document.removeEventListener('touchcancel', cleanup);
        document.removeEventListener('visibilitychange', cleanup);
        window.removeEventListener('pointerup', onPointerUpMatch);
        window.removeEventListener('pointercancel', cleanup);
        window.removeEventListener('touchend', cleanup);
        window.removeEventListener('touchcancel', cleanup);
        window.removeEventListener('blur', cleanup);
        if (shieldEl && shieldEl.parentNode) {
          shieldEl.parentNode.removeChild(shieldEl);
        }
        document.body.classList.remove('media-fs-mobile-resizing');
        document.body.classList.remove('media-fs-dragging');
        if (typeof window.setIFrameStatus === 'function') window.setIFrameStatus('auto');
        saveFsMobileWidthPct(curPct);
        if (typeof window.refreshActiveDictFrame === 'function') {
          setTimeout(window.refreshActiveDictFrame, 40);
        }
      };

      var onPointerUpMatch = function (ev) {
        if (ev && ev.pointerId !== undefined && ev.pointerId !== activePointerId) return;
        cleanup();
      };

      state.activeMobileResizeCleanup = cleanup;
      shieldEl.addEventListener('pointerdown', cleanup);
      document.addEventListener('pointermove', onMove, { passive: false });
      document.addEventListener('pointerup', onPointerUpMatch);
      document.addEventListener('pointercancel', cleanup);
      document.addEventListener('touchend', cleanup, { passive: true });
      document.addEventListener('touchcancel', cleanup, { passive: true });
      document.addEventListener('visibilitychange', cleanup);
      window.addEventListener('pointerup', onPointerUpMatch);
      window.addEventListener('pointercancel', cleanup);
      window.addEventListener('touchend', cleanup, { passive: true });
      window.addEventListener('touchcancel', cleanup, { passive: true });
      window.addEventListener('blur', cleanup);
    };

    var handles = fsLookupShell.querySelectorAll('[data-fs-resize]');
    for (var i = 0; i < handles.length; i++) {
      (function (hEl) {
        var edge = hEl.getAttribute('data-fs-resize') || 'se';
        hEl.addEventListener('pointerdown', function (e) {
          if (isMobileFsLookupLayout()) {
            startMobileEdgeResize(edge, e);
          } else {
            startWindowOp('resize', edge, e);
          }
        });
      })(handles[i]);
    }
  }

  function getTotalPages() {
    var fromEl = pageCountEl ? parseInt(pageCountEl.value, 10) : 0;
    if (fromEl > 0) return fromEl;
    if (state.allCuesByPage) {
      var nums = Object.keys(state.allCuesByPage).map(function (k) { return parseInt(k, 10) || 0; });
      if (nums.length) return Math.max.apply(null, nums);
    }
    return 1;
  }

  function showFsPagePrompt(currentPage, totalPages) {
    if (!fsPagePrompt) return;
    var isLast = currentPage >= totalPages;
    if (fsPromptTitle) {
      fsPromptTitle.textContent = 'Page ' + currentPage + ' / ' + totalPages + ' completed';
    }
    if (fsPromptKnownLabel) {
      fsPromptKnownLabel.textContent = isLast ? 'Mark rest as known' : 'Mark rest as known & Next';
    }
    if (fsPromptReadLabel) {
      fsPromptReadLabel.textContent = isLast ? 'Mark page as read' : 'Mark as read & Next';
    }
    fsPagePrompt.setAttribute('data-is-last', isLast ? '1' : '0');
    fsPagePrompt.style.display = 'flex';
  }

  function hideFsPagePrompt() {
    if (!fsPagePrompt) return;
    fsPagePrompt.style.display = 'none';
  }

  function executeFsPageAction(markRestKnown, nextDelta, resumeAfterLoad) {
    hideFsPagePrompt();
    if (typeof window.handle_page_done !== 'function') return;

    state.isSwitchingPage = true;
    state.scrollToCueAfterPageLoad = true;
    state.resumeAfterPageLoad = Boolean(resumeAfterLoad && nextDelta > 0);

    if (state.switchUnlockTimer) clearTimeout(state.switchUnlockTimer);
    state.switchUnlockTimer = setTimeout(function () {
      state.isSwitchingPage = false;
      state.resumeAfterPageLoad = false;
      state.switchUnlockTimer = null;
    }, 5000);

    window.handle_page_done(Boolean(markRestKnown), nextDelta);
  }

  function triggerFullscreenPageEnd(currentPage, totalPages) {
    if (state.isSwitchingPage || state.pageEndPromptShownForPage === currentPage) return;
    state.pageEndPromptShownForPage = currentPage;
    var isLast = currentPage >= totalPages;
    var nextDelta = isLast ? 0 : 1;

    if (prefs.fsPageMode === 'ask') {
      pauseMedia();
      showFsPagePrompt(currentPage, totalPages);
      return;
    }

    if (prefs.fsPageMode === 'auto_read') {
      executeFsPageAction(false, nextDelta, false);
      return;
    }

    if (prefs.fsPageMode === 'auto_known') {
      executeFsPageAction(true, nextDelta, false);
      return;
    }

    if (prefs.fsPageMode === 'auto_next') {
      if (!isLast && typeof window.goto_relative_page === 'function') {
        state.isSwitchingPage = true;
        state.scrollToCueAfterPageLoad = true;
        if (state.switchUnlockTimer) clearTimeout(state.switchUnlockTimer);
        state.switchUnlockTimer = setTimeout(function () {
          state.isSwitchingPage = false;
          state.switchUnlockTimer = null;
        }, 4000);
        window.goto_relative_page(1);
      }
    }
  }

  function updatePodcastPosUI() {
    if (!podPosBtn) return;
    var isBottom = prefs.podcastPos === 'bottom';
    podPosBtn.innerHTML = isBottom ? ICONS.dockTop : ICONS.dockBottom;
    podPosBtn.title = isBottom ? 'Move player to top' : 'Move player to bottom';
    podPosBtn.setAttribute('aria-label', isBottom ? 'Move player to top' : 'Move player to bottom');
  }

  function applyPodcastMode() {
    var audioOnly = isAudioOnly();
    var podcastActive = audioOnly || prefs.podcastMode;
    var podcastBottom = podcastActive && prefs.podcastPos === 'bottom';
    dock.classList.toggle('is-podcast', podcastActive);
    dock.classList.toggle('is-podcast-bottom', podcastBottom);
    dock.classList.toggle('is-audio-only', audioOnly);
    document.body.classList.toggle('media-podcast-active', podcastActive);
    document.body.classList.toggle('media-podcast-bottom', podcastBottom);
    if (podcastBar) {
      podcastBar.style.display = podcastActive ? 'block' : 'none';
    }
    if (podShowBtn) {
      podShowBtn.style.display = audioOnly ? 'none' : '';
    }
    if (podcastActive && state.nativeYtMode) {
      setNativeYtMode(false);
    }
    updatePodcastPosUI();
    updateMobileLayoutMetrics();
    setTimeout(updateMobileLayoutMetrics, 40);
  }

  function updateSubtitlesSummaryUI() {
    if (popSubtitlesSummary) {
      popSubtitlesSummary.textContent = prefs.fsSubSize + 'px \u00B7 ' + prefs.fsSubPos + '%';
    }
  }

  function setSettingsView(view) {
    state.settingsView = (view === 'subtitles' && state.isFullscreen) ? 'subtitles' : 'main';
    if (popViewMain) {
      popViewMain.style.display = state.settingsView === 'main' ? 'block' : 'none';
    }
    if (popViewSubtitles) {
      popViewSubtitles.style.display = state.settingsView === 'subtitles' ? 'block' : 'none';
    }
    if (state.settingsView === 'subtitles') {
      updateRangeFill(popFsSize);
      updateRangeFill(popFsPos);
    }
    updateSubtitlesSummaryUI();
  }

  function setSettingsOpen(open) {
    state.settingsOpen = Boolean(open);
    if (settingsPopover) {
      settingsPopover.style.display = state.settingsOpen ? 'block' : 'none';
    }
    if (settingsBtn) settingsBtn.classList.toggle('is-active', state.settingsOpen);
    if (podSettingsBtn) podSettingsBtn.classList.toggle('is-active', state.settingsOpen);

    if (state.settingsOpen) {
      setSettingsView('main');
      syncSettingsPopoverUI();
      showOverlayBar(false);
    } else {
      setSettingsView('main');
      showOverlayBar(true);
    }
  }

  function syncSettingsPopoverUI() {
    if (popSpeedSelect) {
      popSpeedSelect.value = String(prefs.speed);
    }
    if (popSkipSelect) {
      popSkipSelect.value = String(prefs.skipSec);
    }
    if (popHideDelaySelect) {
      popHideDelaySelect.value = String(prefs.overlayHideMs);
    }
    if (popAutopause) {
      popAutopause.checked = prefs.autoPause;
    }
    if (popHoverAutopause) {
      popHoverAutopause.checked = prefs.hoverAutoPause;
    }
    if (popTipScale) {
      popTipScale.value = String(prefs.tooltipScale);
      updateRangeFill(popTipScale);
    }
    if (popTipScaleVal) popTipScaleVal.textContent = prefs.tooltipScale + '%';
    if (popNativeYtRow) {
      var isYt = Boolean(state.mediaInfo && state.mediaInfo.media_type === 'youtube');
      popNativeYtRow.style.display = isYt ? 'flex' : 'none';
    }
    if (popNativeYt) {
      popNativeYt.checked = state.nativeYtMode;
    }
    if (popFsSize) {
      popFsSize.value = String(prefs.fsSubSize);
      updateRangeFill(popFsSize);
    }
    if (popFsSizeVal) popFsSizeVal.textContent = prefs.fsSubSize + 'px';
    if (popFsPos) {
      popFsPos.value = String(prefs.fsSubPos);
      updateRangeFill(popFsPos);
    }
    if (popFsPosVal) popFsPosVal.textContent = prefs.fsSubPos + '%';
    if (popFsHideColors) popFsHideColors.checked = prefs.fsHideColors;
    if (popFsPageModeSelect) {
      popFsPageModeSelect.value = prefs.fsPageMode;
    }
    updateSubtitlesSummaryUI();
  }

  function setNativeYtMode(enabled) {
    var next = Boolean(enabled) && Boolean(state.mediaInfo && state.mediaInfo.media_type === 'youtube');
    dock.classList.toggle('is-native-yt', next);
    if (popNativeYt) popNativeYt.checked = next;
    if (state.nativeYtMode === next) return;
    state.nativeYtMode = next;
    if (next) {
      setSettingsOpen(false);
    } else {
      showOverlayBar(true);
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
      var isPodBottom = document.body.classList.contains('media-podcast-bottom');
      document.documentElement.style.setProperty('--mobile-header-h', hdrH + 'px');
      document.documentElement.style.setProperty('--mobile-top-stack-h', (isPodBottom ? hdrH : (hdrH + dockH)) + 'px');
      document.documentElement.style.setProperty('--mobile-bottom-dock-h', (isPodBottom ? dockH : 0) + 'px');
      if (leftPane) leftPane.style.setProperty('--mobile-header-h', hdrH + 'px');
    } else {
      document.documentElement.style.removeProperty('--mobile-header-h');
      document.documentElement.style.removeProperty('--mobile-top-stack-h');
      document.documentElement.style.removeProperty('--mobile-bottom-dock-h');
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
      document.body.classList.add('media-dock-right');
      document.body.classList.remove('media-dock-left');
    } else {
      rightSlot.style.display = 'none';
      if (rightPane) rightPane.classList.remove('has-media-right');
      document.body.classList.add('media-dock-left');
      document.body.classList.remove('media-dock-right');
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
      if (isMobileViewport() && (mode === 'term' || mode === 'dict')) {
        rightBody.style.removeProperty('grid-template-rows');
      }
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
      if (menuScrollPauseSelect) {
        menuScrollPauseSelect.value = String(prefs.autoScrollPauseMs);
      }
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

    if (!force && !prefs.autoScroll && !(state.isFullscreen && isManualSeek)) {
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
      state.manualScrollPauseUntil = Date.now() + prefs.autoScrollPauseMs;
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

      var canAutoScroll = !state.isFullscreen && prefs.autoScroll && (
        forceScroll ||
        (isPlaying() && Date.now() >= state.manualScrollPauseUntil)
      );
      if (canAutoScroll) {
        state.programmaticScrollUntil = Date.now() + 750;
        paragraphs[idx].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    if (state.isFullscreen) {
      renderFsSubtitle();
    }
  }

  function syncTick() {
    var t = getEffectiveTime();
    var dur = getDuration();

    if (!state.scrubberDragging && (t > 0 || dur > 0 || !state.mounted)) {
      updateScrubberUI(t, dur);
    }

    var playing = isPlaying();
    var withinOptimisticPlay = state.uiPlaying && Date.now() < state.pendingPlayUntil;
    if (playing !== state.uiPlaying && !withinOptimisticPlay) {
      state.uiPlaying = playing;
      updatePlayPauseUI();
    }

    if (!playing && !withinOptimisticPlay && viewport && viewport.classList.contains('overlay-hidden')) {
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

    // Cross-page jump / Fullscreen page-end handling during continuous playback
    if (playing && state.allCuesByPage && !state.pendingSeek) {
      if (state.isFullscreen && state.loopMode === 'off') {
        var curPage = parseInt(pageNumEl.value || state.loadedPageNum, 10) || 1;
        var totalPgs = getTotalPages();
        var isLastPg = curPage >= totalPgs;
        var lastCue = state.cues.length ? state.cues[state.cues.length - 1] : null;
        var targetPg = findPageForTime(t);
        var passedPageEnd = isLastPg
          ? Boolean(lastCue && t >= lastCue.end_sec + 0.1)
          : Boolean((targetPg && targetPg > curPage) || (lastCue && t >= lastCue.end_sec + 0.05));

        if (passedPageEnd) {
          if (state.pageEndDismissedForPage === curPage) {
            if (!isLastPg && targetPg && targetPg > curPage) {
              if (jumpToPageForTime(t, { isManualSeek: false, force: true })) return;
            }
          } else if (state.pageEndPromptShownForPage !== curPage) {
            triggerFullscreenPageEnd(curPage, totalPgs);
            return;
          }
        }
      } else {
        if (jumpToPageForTime(t, { isManualSeek: false })) {
          return;
        }
      }
    }

    if (!state.cues.length) return;
    var foundIdx = findCueIndexOnCurrentPage(t);
    if (foundIdx !== -1) {
      highlightCue(foundIdx, false);
    } else if (state.isFullscreen && state.activeIdx !== -1) {
      // Clear subtitle box during long silence gaps between cues if cue ended
      var curCueObj = findCurrentCueObj();
      if (curCueObj && (t < curCueObj.start_sec || t >= curCueObj.end_sec)) {
        state.activeIdx = -1;
        renderFsSubtitle();
      }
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

    if (state.activeIdx >= 0 && paragraphs[state.activeIdx]) {
      paragraphs[state.activeIdx].classList.add('media-cue-active');
    }
    if (state.isFullscreen) {
      renderFsSubtitle();
    }
  }

  function finishPageDecoration() {
    decorateParagraphs();

    var shouldScroll = state.scrollToCueAfterPageLoad;
    state.scrollToCueAfterPageLoad = false;

    var curIdx = findCueIndexOnCurrentPage(getEffectiveTime());
    if (curIdx >= 0) {
      highlightCue(curIdx, shouldScroll);
    } else if (state.isFullscreen) {
      renderFsSubtitle();
    }

    var shouldResume = state.resumeAfterPageLoad;
    state.resumeAfterPageLoad = false;

    state.isSwitchingPage = false;
    if (state.switchUnlockTimer) {
      clearTimeout(state.switchUnlockTimer);
      state.switchUnlockTimer = null;
    }

    if (shouldResume && state.isFullscreen) {
      playMedia();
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
    var pageChanged = key !== state.loadedPageNum;
    state.loadedPageNum = key;
    state.activeIdx = -1;

    if (pageChanged) {
      hideFsPagePrompt();
      state.pageEndPromptShownForPage = null;
      state.pageEndDismissedForPage = null;
    }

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
    if (skipBackBtn) skipBackBtn.innerHTML = ICONS.skipBack;
    if (skipFwdBtn) skipFwdBtn.innerHTML = ICONS.skipFwd;
    if (podSkipBackBtn) podSkipBackBtn.innerHTML = ICONS.skipBack;
    if (podSkipFwdBtn) podSkipFwdBtn.innerHTML = ICONS.skipFwd;
    if (podcastBtn) podcastBtn.innerHTML = ICONS.eyeOff;
    if (settingsBtn) settingsBtn.innerHTML = ICONS.gear;
    if (podSettingsBtn) podSettingsBtn.innerHTML = ICONS.gear;
    updateFullscreenBtnUI();
    applyFsSubtitleStyle();
    if (podShowBtn) {
      podShowBtn.innerHTML = ICONS.eye + '<span class="media-show-video-label">Show video</span>';
    }
    updatePlayPauseUI();
    updateSkipUI();
    updateVolumeUI();
    updateLoopUI();
    applyCcState();
  }

  function applyTooltipScale(pct) {
    var clamped = Math.max(100, Math.min(160, parseInt(pct, 10) || 100));
    prefs.tooltipScale = clamped;
    document.documentElement.style.setProperty('--lute-tip-scale', (clamped / 100).toFixed(2));
    if (window.LuteQuickTooltip && typeof window.LuteQuickTooltip.applyScale === 'function') {
      window.LuteQuickTooltip.applyScale(clamped);
    }
    if (popTipScale) {
      popTipScale.value = String(clamped);
      updateRangeFill(popTipScale);
    }
    if (popTipScaleVal) popTipScaleVal.textContent = clamped + '%';
  }

  function ensurePlayerVisibleOverFocusMode() {
    if (isMobileViewport() || prefs.videoPos !== 'right') return;
    var container = document.getElementById('read_pane_container');
    if (container && container.classList.contains('focus-mode-active')) {
      container.classList.remove('focus-mode-active');
      var focusChkEl = document.getElementById('focus');
      if (focusChkEl) focusChkEl.checked = false;
      try {
        localStorage.setItem('focusMode-book' + bookId, 'false');
      } catch (e) {}
    }
  }

  function mountPlayer(info) {
    document.body.classList.add('has-media-book');
    if (rightPane) rightPane.classList.add('has-media-panel');
    ensurePlayerVisibleOverFocusMode();
    applyTooltipScale(prefs.tooltipScale);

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
    refreshFsPrefsFromStorage();
    applyFsSubtitleStyle();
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
        if (state.isFullscreen) {
          var curPg = parseInt(pageNumEl.value || state.loadedPageNum, 10) || 1;
          var totPg = getTotalPages();
          if (curPg >= totPg && state.pageEndPromptShownForPage !== curPg) {
            triggerFullscreenPageEnd(curPg, totPg);
          }
        }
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
      fs: 0,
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
            state.pendingPlayUntil = 0;
            state.uiPlaying = true;
            updatePlayPauseUI();
            showOverlayBar(true);
          } else if (ev.data === 3) {
            // BUFFERING: keep optimistic playing UI intact (do not revert button or re-show overlay)
            if (state.uiPlaying) {
              state.pendingPlayUntil = Math.max(state.pendingPlayUntil, Date.now() + 1200);
            }
          } else if (ev.data === 2 || ev.data === 0) {
            if (ev.data === 2 && !state.nativeYtMode && state.uiPlaying && Date.now() < state.pendingPlayUntil) {
              return;
            }
            state.pendingPlayUntil = 0;
            state.uiPlaying = false;
            updatePlayPauseUI();
            if (ev.data === 2) persistProgress(true);
            showOverlayBar(false);
            if (ev.data === 0 && state.isFullscreen) {
              var curPg = parseInt(pageNumEl.value || state.loadedPageNum, 10) || 1;
              var totPg = getTotalPages();
              if (curPg >= totPg && state.pageEndPromptShownForPage !== curPg) {
                triggerFullscreenPageEnd(curPg, totPg);
              }
            }
          }
        }
      }
    });
  }

  function wireScrubber(inputEl) {
    if (!inputEl) return;
    var wrapEl = inputEl.closest('.media-scrubber-wrap');
    var isHiddenOverlay = function () {
      return inputEl === overlayScrubber && viewport && viewport.classList.contains('overlay-hidden');
    };
    var startDrag = function (e) {
      if (isHiddenOverlay()) {
        if (e && e.stopPropagation) e.stopPropagation();
        return;
      }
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
      if (isHiddenOverlay() && !state.scrubberDragging) return;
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
      if (inputEl.blur) inputEl.blur();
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
      var activeTouch = null;
      var clickTimer = null;

      clickShield.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'touch') return;
        if (viewport) viewport.classList.add('is-touch-ui');
        activeTouch = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          moved: false
        };
      });

      clickShield.addEventListener('pointermove', function (e) {
        if (!activeTouch || e.pointerId !== activeTouch.id) return;
        if (Math.abs(e.clientX - activeTouch.x) > 12 || Math.abs(e.clientY - activeTouch.y) > 12) {
          activeTouch.moved = true;
        }
      });

      clickShield.addEventListener('pointercancel', function (e) {
        if (activeTouch && e.pointerId === activeTouch.id) {
          activeTouch = null;
        }
      });

      clickShield.addEventListener('pointerup', function (e) {
        if (e.pointerType !== 'touch') return;
        state.lastTouchTs = Date.now();
        var wasMoved = activeTouch && activeTouch.id === e.pointerId && activeTouch.moved;
        activeTouch = null;
        if (wasMoved) return;
        e.preventDefault();
        e.stopPropagation();
        handleTouchShieldTap(e.clientX);
      });

      clickShield.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (Date.now() - state.lastTouchTs < 600) return;
        if (state.settingsOpen) {
          if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
          }
          setSettingsOpen(false);
          return;
        }
        if (clickTimer) clearTimeout(clickTimer);
        clickTimer = setTimeout(function () {
          clickTimer = null;
          togglePlayPause(true);
        }, 210);
      });

      clickShield.addEventListener('dblclick', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (Date.now() - state.lastTouchTs < 600) return;
        if (clickTimer) {
          clearTimeout(clickTimer);
          clickTimer = null;
        }
        if (state.settingsOpen) {
          setSettingsOpen(false);
        }
        if (!isAudioOnly()) {
          if (typeof state.fullscreenHandler === 'function') {
            state.fullscreenHandler();
          } else {
            toggleFullscreen();
          }
        }
      });
    }

    if (centerPlayBtn) {
      var stopCenterEvt = function (e) { e.stopPropagation(); };
      centerPlayBtn.addEventListener('mousedown', stopCenterEvt);
      centerPlayBtn.addEventListener('pointerdown', stopCenterEvt);
      centerPlayBtn.addEventListener('pointerup', stopCenterEvt);
      centerPlayBtn.addEventListener('touchstart', stopCenterEvt, { passive: true });
      centerPlayBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (viewport && viewport.classList.contains('overlay-hidden')) return;
        togglePlayPause(false);
        showOverlayBar(true);
      });
    }

    if (viewport) {
      viewport.addEventListener('mousemove', function () {
        if (Date.now() - state.lastTouchTs < 600) return;
        if (!state.nativeYtMode) showOverlayBar(true);
      });
      viewport.addEventListener('mouseleave', function () {
        if (Date.now() - state.lastTouchTs < 600) return;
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

    if (podPosBtn) {
      podPosBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        prefs.podcastPos = prefs.podcastPos === 'bottom' ? 'top' : 'bottom';
        writePref('lute_media_podcast_pos', prefs.podcastPos);
        setSettingsOpen(false);
        applyPodcastMode();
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
        } else {
          toggleFullscreen();
        }
      });
    }

    wireFsSubtitleInteractions();
    wireFsLookupWindowControls();

    if (fsPagePrompt) {
      fsPagePrompt.addEventListener('click', function (e) {
        e.stopPropagation();
      });
    }

    if (fsPromptClose) {
      fsPromptClose.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var curPg = parseInt(pageNumEl.value || state.loadedPageNum, 10) || 1;
        state.pageEndDismissedForPage = curPg;
        hideFsPagePrompt();
      });
    }

    if (fsPromptKnownBtn) {
      fsPromptKnownBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var isLast = fsPagePrompt && fsPagePrompt.getAttribute('data-is-last') === '1';
        executeFsPageAction(true, isLast ? 0 : 1, !isLast);
      });
    }

    if (fsPromptReadBtn) {
      fsPromptReadBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        var isLast = fsPagePrompt && fsPagePrompt.getAttribute('data-is-last') === '1';
        executeFsPageAction(false, isLast ? 0 : 1, !isLast);
      });
    }

    if (fsPromptHint) {
      fsPromptHint.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setSettingsOpen(true);
      });
    }

    var onFullscreenChange = function () {
      var fsEl = getNativeFsEl();
      if (fsEl) {
        state.fsNativeActive = true;
        if (state.isFullscreen) {
          lockLandscapeOrientation();
        } else if (fsEl === document.documentElement) {
          state.isFullscreen = true;
          document.body.classList.add('media-fullscreen-active');
          updateFullscreenBtnUI();
          refreshFsPrefsFromStorage();
          applyFsSubtitleStyle();
          syncSettingsPopoverUI();
          renderFsSubtitle();
          lockLandscapeOrientation();
        }
      } else if (state.fsNativeActive || state.isFullscreen || document.body.classList.contains('media-fullscreen-active')) {
        exitFullscreen(true);
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    document.addEventListener('mozfullscreenchange', onFullscreenChange);
    document.addEventListener('MSFullscreenChange', onFullscreenChange);

    // Desktop KeyF fullscreen toggle (normal + fullscreen) & Fullscreen-exclusive hotkeys (capture phase)
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      // PC Video books: KeyF toggles Fullscreen cleanly instead of triggering Focus mode (which hides #read_pane_right)
      if (e.code === 'KeyF' && state.mounted && !isMobileViewport() && !isAudioOnly() && !state.fsLookupOpen) {
        var aiModal = document.getElementById('ai-global-settings-modal');
        if (aiModal && aiModal.classList.contains('open')) return;
        var tgtEl = e.target || document.activeElement;
        var tgtTag = tgtEl && tgtEl.tagName ? tgtEl.tagName.toUpperCase() : '';
        var tgtEditable = Boolean(
          tgtEl && (
            tgtTag === 'INPUT' ||
            tgtTag === 'TEXTAREA' ||
            tgtTag === 'SELECT' ||
            tgtEl.isContentEditable
          )
        );
        if (!tgtEditable) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof state.fullscreenHandler === 'function') {
            state.fullscreenHandler();
          } else {
            toggleFullscreen();
          }
          return;
        }
      }

      if (!state.isFullscreen) return;

      if (state.fsLookupOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof state.fsLookupCloseHandler === 'function') {
            state.fsLookupCloseHandler();
          } else {
            closeFsLookup();
          }
        }
        return;
      }

      var active = document.activeElement;
      if (active) {
        var tag = (active.tagName || '').toUpperCase();
        var isTextInput = (
          tag === 'TEXTAREA' ||
          tag === 'SELECT' ||
          active.isContentEditable ||
          (tag === 'INPUT' && ['range', 'checkbox', 'radio', 'button'].indexOf((active.type || '').toLowerCase()) === -1)
        );
        if (isTextInput) return;
      }

      var code = e.code;
      if (code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
        togglePlayPause(true);
        return;
      }
      if (code === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        seekTo(getEffectiveTime() - prefs.skipSec, false, { isManualSeek: true });
        showOverlayBar(true);
        return;
      }
      if (code === 'ArrowRight') {
        e.preventDefault();
        e.stopImmediatePropagation();
        seekTo(getEffectiveTime() + prefs.skipSec, false, { isManualSeek: true });
        showOverlayBar(true);
        return;
      }
      if (code === 'ArrowUp') {
        e.preventDefault();
        e.stopImmediatePropagation();
        adjustVolume(0.05);
        showOverlayBar(true);
        return;
      }
      if (code === 'ArrowDown') {
        e.preventDefault();
        e.stopImmediatePropagation();
        adjustVolume(-0.05);
        showOverlayBar(true);
        return;
      }
      if (code === 'KeyL') {
        e.preventDefault();
        e.stopImmediatePropagation();
        cycleLoopMode();
        showOverlayBar(true);
        return;
      }
      if (code === 'KeyP') {
        e.preventDefault();
        e.stopImmediatePropagation();
        prefs.autoPause = !prefs.autoPause;
        writePref('lute_media_autopause', prefs.autoPause ? '1' : '0');
        state.lastAutoPausedCueKey = null;
        syncSettingsPopoverUI();
        showOverlayBar(true);
        return;
      }
      if (code === 'KeyC') {
        e.preventDefault();
        e.stopImmediatePropagation();
        prefs.ccEnabled = !prefs.ccEnabled;
        writePref('lute_media_cc_enabled', prefs.ccEnabled ? '1' : '0');
        applyCcState();
        showOverlayBar(true);
        return;
      }
      if (code === 'Escape') {
        if (window.LuteQuickTooltip && window.LuteQuickTooltip.isOpen && window.LuteQuickTooltip.isOpen()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          window.LuteQuickTooltip.hide({ resume: true });
          return;
        }
        if (state.fsLookupOpen) {
          e.preventDefault();
          e.stopImmediatePropagation();
          if (typeof state.fsLookupCloseHandler === 'function') {
            state.fsLookupCloseHandler();
          }
          return;
        }
        if (state.settingsOpen) {
          e.preventDefault();
          e.stopImmediatePropagation();
          setSettingsOpen(false);
          return;
        }
        e.preventDefault();
        e.stopImmediatePropagation();
        exitFullscreen();
      }
    }, true);

    if (exitNativeYtBtn) {
      exitNativeYtBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setNativeYtMode(false);
      });
    }

    if (exitFsNativeBtn) {
      exitFsNativeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        exitFullscreen(false);
      });
    }

    if (settingsPopover) {
      settingsPopover.addEventListener('click', function (e) {
        e.stopPropagation();
      });
      settingsPopover.addEventListener('mousedown', function (e) {
        e.stopPropagation();
      });
    }

    if (popSpeedSelect) {
      popSpeedSelect.addEventListener('change', function () {
        var sp = parseFloat(popSpeedSelect.value);
        if (ALLOWED_SPEEDS.indexOf(sp) !== -1) {
          prefs.speed = sp;
          writePref('lute_media_speed', String(sp));
          applySpeedToPlayer();
        }
      });
    }

    if (popSkipSelect) {
      popSkipSelect.addEventListener('change', function () {
        var sk = parseInt(popSkipSelect.value, 10);
        if (ALLOWED_SKIPS.indexOf(sk) !== -1) {
          prefs.skipSec = sk;
          writePref('lute_media_skip_sec', String(sk));
          updateSkipUI();
        }
      });
    }

    if (popHideDelaySelect) {
      popHideDelaySelect.addEventListener('change', function () {
        var ms = parseInt(popHideDelaySelect.value, 10);
        if (ALLOWED_HIDE_DELAYS.indexOf(ms) !== -1) {
          prefs.overlayHideMs = ms;
          writePref('lute_media_overlay_hide_ms', String(ms));
        }
      });
    }

    if (menuScrollPauseSelect) {
      menuScrollPauseSelect.addEventListener('change', function () {
        var ms = parseInt(menuScrollPauseSelect.value, 10);
        if (ALLOWED_SCROLL_PAUSES.indexOf(ms) !== -1) {
          prefs.autoScrollPauseMs = ms;
          writePref('lute_media_autoscroll_pause_ms', String(ms));
        }
      });
    }

    if (popFsPageModeSelect) {
      popFsPageModeSelect.addEventListener('change', function () {
        var pm = popFsPageModeSelect.value;
        if (ALLOWED_FS_PAGE_MODES.indexOf(pm) !== -1) {
          prefs.fsPageMode = pm;
          writePref('lute_media_fs_page_mode', pm);
        }
      });
    }

    if (popOpenSubtitlesBtn) {
      popOpenSubtitlesBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setSettingsView('subtitles');
      });
    }

    if (popBackMainBtn) {
      popBackMainBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setSettingsView('main');
      });
    }

    if (popFsSize) {
      var onFsSizeChange = function () {
        var sz = Math.max(16, Math.min(44, parseInt(popFsSize.value, 10) || defaultFsSubSize));
        prefs.fsSubSize = sz;
        writePref('lute_media_fs_sub_size', String(sz));
        applyFsSubtitleStyle();
        updateRangeFill(popFsSize);
        if (popFsSizeVal) popFsSizeVal.textContent = sz + 'px';
        updateSubtitlesSummaryUI();
      };
      popFsSize.addEventListener('input', onFsSizeChange);
      popFsSize.addEventListener('change', onFsSizeChange);
    }

    if (popFsPos) {
      var onFsPosChange = function () {
        var pos = Math.max(6, Math.min(45, parseInt(popFsPos.value, 10) || 12));
        prefs.fsSubPos = pos;
        writePref('lute_media_fs_sub_pos', String(pos));
        applyFsSubtitleStyle();
        updateRangeFill(popFsPos);
        if (popFsPosVal) popFsPosVal.textContent = pos + '%';
        updateSubtitlesSummaryUI();
      };
      popFsPos.addEventListener('input', onFsPosChange);
      popFsPos.addEventListener('change', onFsPosChange);
    }

    if (popFsHideColors) {
      popFsHideColors.addEventListener('change', function () {
        prefs.fsHideColors = Boolean(popFsHideColors.checked);
        writePref('lute_media_fs_hide_colors', prefs.fsHideColors ? '1' : '0');
        applyFsSubtitleStyle();
      });
    }

    if (popAutopause) {
      popAutopause.addEventListener('change', function () {
        prefs.autoPause = Boolean(popAutopause.checked);
        writePref('lute_media_autopause', prefs.autoPause ? '1' : '0');
        state.lastAutoPausedCueKey = null;
      });
    }

    if (popHoverAutopause) {
      popHoverAutopause.addEventListener('change', function () {
        prefs.hoverAutoPause = Boolean(popHoverAutopause.checked);
        writePref('lute_media_hover_autopause', prefs.hoverAutoPause ? '1' : '0');
      });
    }

    if (popTipScale) {
      var onTipScaleChange = function () {
        var val = Math.max(100, Math.min(160, parseInt(popTipScale.value, 10) || 100));
        writePref('lute_quick_tooltip_scale', String(val));
        applyTooltipScale(val);
      };
      popTipScale.addEventListener('input', onTipScaleChange);
      popTipScale.addEventListener('change', onTipScaleChange);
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
        if (state.isFullscreen) return;
        if (!isMobileViewport()) {
          document.body.classList.remove('media-mobile-lookup-open');
        }
        placeDock(false);
        applyPanelMode(prefs.panelMode);
      });
    }
    window.addEventListener('resize', function () {
      if (state.fsNativeActive && !getNativeFsEl()) {
        exitFullscreen(true);
      }
      if (state.isFullscreen && state.fsLookupOpen) {
        applyFsLookupRect(state.fsLookupRect || loadFsLookupRect());
      }
      updateMobileLayoutMetrics();
    });

    if (leftSlot && window.ResizeObserver) {
      var ro = new ResizeObserver(function () {
        if (isMobileViewport()) updateMobileLayoutMetrics();
      });
      ro.observe(leftSlot);
    }

    if (typeof LUTE_USER_SETTINGS !== 'undefined' && LUTE_USER_SETTINGS.stop_audio_on_term_form_open) {
      document.addEventListener('click', function (e) {
        if (e.target && e.target.closest && e.target.closest('#thetext span.word')) {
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
    enterFullscreen: enterFullscreen,
    exitFullscreen: exitFullscreen,
    toggleFullscreen: toggleFullscreen,
    getFsSubtitleBox: function () { return fsSubBox; },
    renderFsSubtitle: renderFsSubtitle,
    openFsLookup: openFsLookup,
    closeFsLookup: closeFsLookup,
    onFsTermFormOpened: onFsTermFormOpened,
    setTheTextRefreshing: setTheTextRefreshing,
    onTheTextRefreshed: onTheTextRefreshed,
    isPlaying: isPlaying,
    pauseMedia: pauseMedia,
    playMedia: playMedia,
    markTouchTs: function () { state.lastTouchTs = Date.now(); },
    setFsLookupState: function (isOpen, closeFn) {
      state.fsLookupOpen = Boolean(isOpen);
      state.fsLookupCloseHandler = typeof closeFn === 'function' ? closeFn : null;
    },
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
              var mutRafId = null;
              var flushTheTextMutation = function () {
                mutRafId = null;
                var curPage = String(pageNumEl.value || state.loadedPageNum);
                if (curPage !== state.loadedPageNum) {
                  decorateForPage(curPage);
                } else if (theText.querySelector('p:not([data-media-decorated="1"])')) {
                  decorateParagraphs();
                }
              };
              var obs = new MutationObserver(function () {
                if (mutRafId !== null) return;
                if (typeof window.requestAnimationFrame === 'function') {
                  mutRafId = window.requestAnimationFrame(flushTheTextMutation);
                } else {
                  mutRafId = setTimeout(flushTheTextMutation, 16);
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
