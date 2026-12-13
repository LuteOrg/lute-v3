/**
 * Lute Theme Manager (Dark / Light / Auto)
 * Manages color-scheme preference in localStorage, syncs system preference,
 * updates <meta name="theme-color">, and broadcasts live updates across iframes.
 */
(function () {
  var STORAGE_KEY = 'lute-color-scheme';
  var DARK_THEME_COLOR = '#1a1b1e';
  var LIGHT_THEME_COLOR = '#f8f9fa';
  var VALID_PREFS = { auto: true, light: true, dark: true };

  function getPreference() {
    try {
      var val = localStorage.getItem(STORAGE_KEY);
      return VALID_PREFS[val] ? val : 'auto';
    } catch (e) {
      return 'auto';
    }
  }

  function resolveScheme(pref) {
    if (pref === 'light' || pref === 'dark') {
      return pref;
    }
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    } catch (e) {}
    return 'dark';
  }

  function updateThemeColorMeta(scheme) {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', scheme === 'light' ? LIGHT_THEME_COLOR : DARK_THEME_COLOR);
    }
  }

  function updateUIControls(scheme, pref) {
    var toggleBtn = document.getElementById('theme-toggle-btn');
    if (toggleBtn) {
      var label = scheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode';
      toggleBtn.setAttribute('title', label);
      toggleBtn.setAttribute('aria-label', label);
      toggleBtn.setAttribute('data-current-scheme', scheme);
    }

    var pills = document.querySelectorAll('.theme-mode-pill[data-theme-pref]');
    for (var i = 0; i < pills.length; i++) {
      var pill = pills[i];
      var isActive = pill.getAttribute('data-theme-pref') === pref;
      pill.classList.toggle('is-active', isActive);
      pill.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    }
  }

  function applyToIframe(iframe, scheme, pref) {
    try {
      var doc = iframe.contentDocument;
      if (doc && doc.documentElement) {
        doc.documentElement.setAttribute('data-color-scheme', scheme);
        doc.documentElement.setAttribute('data-color-scheme-pref', pref);
        doc.documentElement.style.colorScheme = scheme;
      }
    } catch (e) {}

    try {
      if (iframe.contentWindow) {
        iframe.contentWindow.postMessage(
          { event: 'LuteColorSchemeChanged', scheme: scheme, pref: pref },
          '*'
        );
      }
    } catch (e) {}
  }

  function broadcastToIframes(scheme, pref) {
    var iframes = document.querySelectorAll('iframe');
    for (var i = 0; i < iframes.length; i++) {
      applyToIframe(iframes[i], scheme, pref);
    }
  }

  function applyScheme(pref, broadcast) {
    var normalizedPref = VALID_PREFS[pref] ? pref : 'auto';
    var scheme = resolveScheme(normalizedPref);
    var root = document.documentElement;

    root.setAttribute('data-color-scheme', scheme);
    root.setAttribute('data-color-scheme-pref', normalizedPref);
    root.style.colorScheme = scheme;

    updateThemeColorMeta(scheme);
    updateUIControls(scheme, normalizedPref);

    try {
      window.dispatchEvent(
        new CustomEvent('lute-theme-changed', {
          detail: { scheme: scheme, pref: normalizedPref }
        })
      );
    } catch (e) {}

    if (broadcast) {
      broadcastToIframes(scheme, normalizedPref);
    }
    return scheme;
  }

  function setPreference(pref) {
    var normalizedPref = VALID_PREFS[pref] ? pref : 'auto';
    try {
      localStorage.setItem(STORAGE_KEY, normalizedPref);
    } catch (e) {}
    var scheme = applyScheme(normalizedPref, true);

    // If invoked from inside an iframe, notify top window as well
    try {
      if (window.top && window.top !== window) {
        window.top.postMessage(
          { event: 'LuteColorSchemeChanged', scheme: scheme, pref: normalizedPref },
          '*'
        );
      }
    } catch (e) {}
  }

  function toggle() {
    var current = document.documentElement.getAttribute('data-color-scheme') || resolveScheme(getPreference());
    setPreference(current === 'dark' ? 'light' : 'dark');
  }

  // Apply immediately when loaded
  applyScheme(getPreference(), false);

  // Listen for OS/system color scheme changes when preference is 'auto'
  try {
    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      var onChange = function () {
        if (getPreference() === 'auto') {
          applyScheme('auto', true);
        }
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onChange);
      } else if (typeof mq.addListener === 'function') {
        mq.addListener(onChange);
      }
    }
  } catch (e) {}

  // Listen for postMessage broadcasts from parent/child frames
  window.addEventListener('message', function (e) {
    if (e && e.data && e.data.event === 'LuteColorSchemeChanged') {
      var incomingPref = e.data.pref || e.data.scheme;
      applyScheme(incomingPref, true);
    }
  });

  // Sync across open tabs
  window.addEventListener('storage', function (e) {
    if (e && e.key === STORAGE_KEY) {
      applyScheme(getPreference(), true);
    }
  });

  // Ensure UI buttons/pills reflect state once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      var pref = getPreference();
      updateUIControls(resolveScheme(pref), pref);
    });
  } else {
    var initialPref = getPreference();
    updateUIControls(resolveScheme(initialPref), initialPref);
  }

  // Expose API globally
  window.LuteTheme = {
    STORAGE_KEY: STORAGE_KEY,
    getPreference: getPreference,
    resolveScheme: resolveScheme,
    setPreference: setPreference,
    applyScheme: applyScheme,
    toggle: toggle
  };
})();
