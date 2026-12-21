(function () {
  'use strict';

  const GLOBE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"></circle>' +
    '<line x1="3" y1="12" x2="21" y2="12"></line>' +
    '<path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z"></path>' +
    '</svg>';

  const CHEVRON_SVG =
    '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<polyline points="6 9 12 15 18 9"></polyline>' +
    '</svg>';

  const FLAG_SVGS = {
    gb:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#012169"/>' +
      '<path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" stroke-width="3.2"/>' +
      '<path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" stroke-width="1.6"/>' +
      '<path d="M12 0V16M0 8H24" stroke="#FFFFFF" stroke-width="5"/>' +
      '<path d="M12 0V16M0 8H24" stroke="#C8102E" stroke-width="3"/>' +
      '</svg>',
    fr:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="8" height="16" fill="#002654"/>' +
      '<rect x="8" width="8" height="16" fill="#FFFFFF"/>' +
      '<rect x="16" width="8" height="16" fill="#CE1126"/>' +
      '</svg>',
    es:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#AA151B"/>' +
      '<rect y="4" width="24" height="8" fill="#F1BF00"/>' +
      '</svg>',
    jp:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#FFFFFF"/>' +
      '<circle cx="12" cy="8" r="4.6" fill="#BC002D"/>' +
      '</svg>',
    de:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="5.34" fill="#000000"/>' +
      '<rect y="5.33" width="24" height="5.34" fill="#DD0000"/>' +
      '<rect y="10.66" width="24" height="5.34" fill="#FFCE00"/>' +
      '</svg>',
    it:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="8" height="16" fill="#009246"/>' +
      '<rect x="8" width="8" height="16" fill="#FFFFFF"/>' +
      '<rect x="16" width="8" height="16" fill="#CE2B37"/>' +
      '</svg>',
    br:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#009C3B"/>' +
      '<polygon points="12,2.2 21.2,8 12,13.8 2.8,8" fill="#FFDF00"/>' +
      '<circle cx="12" cy="8" r="3.4" fill="#002776"/>' +
      '<path d="M8.8 7.5a5.5 5.5 0 0 1 6.4 1.3" fill="none" stroke="#FFFFFF" stroke-width="0.8"/>' +
      '</svg>',
    kr:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#FFFFFF"/>' +
      '<circle cx="12" cy="8" r="3.6" fill="#0047A0"/>' +
      '<path d="M8.4 8a3.6 3.6 0 0 1 7.2 0a1.8 1.8 0 0 1 -3.6 0a1.8 1.8 0 0 0 -3.6 0z" fill="#CD2E3A"/>' +
      '<g stroke="#111111" stroke-width="0.9">' +
      '<line x1="4.8" y1="3.4" x2="6.8" y2="5.4"/>' +
      '<line x1="3.8" y1="4.4" x2="5.8" y2="6.4"/>' +
      '<line x1="17.2" y1="5.4" x2="19.2" y2="3.4"/>' +
      '<line x1="18.2" y1="6.4" x2="20.2" y2="4.4"/>' +
      '<line x1="4.8" y1="12.6" x2="6.8" y2="10.6"/>' +
      '<line x1="3.8" y1="11.6" x2="5.8" y2="9.6"/>' +
      '<line x1="17.2" y1="10.6" x2="19.2" y2="12.6"/>' +
      '<line x1="18.2" y1="9.6" x2="20.2" y2="11.6"/>' +
      '</g>' +
      '</svg>',
    cn:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#DE2910"/>' +
      '<polygon points="5,2.4 5.6,4.2 7.5,4.2 6,5.3 6.5,7.1 5,6 3.5,7.1 4,5.3 2.5,4.2 4.4,4.2" fill="#FFDE00"/>' +
      '<circle cx="9.2" cy="2.6" r="0.6" fill="#FFDE00"/>' +
      '<circle cx="10.5" cy="4.2" r="0.6" fill="#FFDE00"/>' +
      '<circle cx="10.5" cy="6.2" r="0.6" fill="#FFDE00"/>' +
      '<circle cx="9.2" cy="7.6" r="0.6" fill="#FFDE00"/>' +
      '</svg>',
    ru:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="5.34" fill="#FFFFFF"/>' +
      '<rect y="5.33" width="24" height="5.34" fill="#0039A6"/>' +
      '<rect y="10.66" width="24" height="5.34" fill="#D52B1E"/>' +
      '</svg>',
    nl:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="5.34" fill="#AE1C28"/>' +
      '<rect y="5.33" width="24" height="5.34" fill="#FFFFFF"/>' +
      '<rect y="10.66" width="24" height="5.34" fill="#21468B"/>' +
      '</svg>',
    pl:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="8" fill="#FFFFFF"/>' +
      '<rect y="8" width="24" height="8" fill="#DC143C"/>' +
      '</svg>',
    se:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#006AA7"/>' +
      '<rect x="6.8" width="3.2" height="16" fill="#FECC00"/>' +
      '<rect y="6.4" width="24" height="3.2" fill="#FECC00"/>' +
      '</svg>',
    tr:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#E30A17"/>' +
      '<circle cx="9.8" cy="8" r="4" fill="#FFFFFF"/>' +
      '<circle cx="11" cy="8" r="3.2" fill="#E30A17"/>' +
      '<polygon points="14.9,8 16.5,8.5 15.5,7.2 15.5,8.8 16.5,7.5" fill="#FFFFFF"/>' +
      '</svg>',
    ua:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="8" fill="#0057B7"/>' +
      '<rect y="8" width="24" height="8" fill="#FFD700"/>' +
      '</svg>',
    gr:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#0D5EAF"/>' +
      '<rect y="1.78" width="24" height="1.78" fill="#FFFFFF"/>' +
      '<rect y="5.33" width="24" height="1.78" fill="#FFFFFF"/>' +
      '<rect y="8.89" width="24" height="1.78" fill="#FFFFFF"/>' +
      '<rect y="12.44" width="24" height="1.78" fill="#FFFFFF"/>' +
      '<rect width="8.9" height="8.9" fill="#0D5EAF"/>' +
      '<rect x="3.56" width="1.78" height="8.9" fill="#FFFFFF"/>' +
      '<rect y="3.56" width="8.9" height="1.78" fill="#FFFFFF"/>' +
      '</svg>',
    sa:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#006C35"/>' +
      '<line x1="6" y1="6.4" x2="18" y2="6.4" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round"/>' +
      '<line x1="7.5" y1="8.4" x2="16.5" y2="8.4" stroke="#FFFFFF" stroke-width="0.9" stroke-linecap="round"/>' +
      '<line x1="6.5" y1="10.8" x2="17.5" y2="10.8" stroke="#FFFFFF" stroke-width="1.1" stroke-linecap="round"/>' +
      '</svg>',
    cz:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="8" fill="#FFFFFF"/>' +
      '<rect y="8" width="24" height="8" fill="#D7141A"/>' +
      '<polygon points="0,0 11.5,8 0,16" fill="#11457E"/>' +
      '</svg>',
    dk:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#C60C30"/>' +
      '<rect x="6.8" width="2.8" height="16" fill="#FFFFFF"/>' +
      '<rect y="6.6" width="24" height="2.8" fill="#FFFFFF"/>' +
      '</svg>',
    fi:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#FFFFFF"/>' +
      '<rect x="6.5" width="3.5" height="16" fill="#003580"/>' +
      '<rect y="6.25" width="24" height="3.5" fill="#003580"/>' +
      '</svg>',
    no:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#BA0C2F"/>' +
      '<rect x="6.2" width="4" height="16" fill="#FFFFFF"/>' +
      '<rect y="6" width="24" height="4" fill="#FFFFFF"/>' +
      '<rect x="7.2" width="2" height="16" fill="#00205B"/>' +
      '<rect y="7" width="24" height="2" fill="#00205B"/>' +
      '</svg>',
    vn:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#DA251D"/>' +
      '<polygon points="12,3.4 13.1,6.8 16.7,6.8 13.8,8.9 14.9,12.3 12,10.2 9.1,12.3 10.2,8.9 7.3,6.8 10.9,6.8" fill="#FFFF00"/>' +
      '</svg>',
    th:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="16" fill="#A51931"/>' +
      '<rect y="2.67" width="24" height="10.66" fill="#F4F5F8"/>' +
      '<rect y="5.33" width="24" height="5.34" fill="#2D2A4A"/>' +
      '</svg>',
    in:
      '<svg width="20" height="14" viewBox="0 0 24 16" aria-hidden="true">' +
      '<rect width="24" height="5.34" fill="#FF9933"/>' +
      '<rect y="5.33" width="24" height="5.34" fill="#FFFFFF"/>' +
      '<rect y="10.66" width="24" height="5.34" fill="#138808"/>' +
      '<circle cx="12" cy="8" r="1.9" fill="none" stroke="#000080" stroke-width="0.7"/>' +
      '<circle cx="12" cy="8" r="0.5" fill="#000080"/>' +
      '</svg>',
  };

  const LANG_RULES = [
    ['english', 'gb'],
    ['french', 'fr'],
    ['francais', 'fr'],
    ['spanish', 'es'],
    ['espanol', 'es'],
    ['japanese', 'jp'],
    ['german', 'de'],
    ['deutsch', 'de'],
    ['italian', 'it'],
    ['portuguese', 'br'],
    ['portugues', 'br'],
    ['korean', 'kr'],
    ['chinese', 'cn'],
    ['mandarin', 'cn'],
    ['cantonese', 'cn'],
    ['russian', 'ru'],
    ['dutch', 'nl'],
    ['polish', 'pl'],
    ['swedish', 'se'],
    ['turkish', 'tr'],
    ['ukrainian', 'ua'],
    ['greek', 'gr'],
    ['arabic', 'sa'],
    ['czech', 'cz'],
    ['danish', 'dk'],
    ['finnish', 'fi'],
    ['norwegian', 'no'],
    ['vietnamese', 'vn'],
    ['thai', 'th'],
    ['hindi', 'in'],
  ];

  function normalizeLabel(label) {
    return String(label || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function resolveFlag(value, label) {
    if (String(value) === '0') {
      return { html: GLOBE_SVG, isGlobe: true };
    }
    const norm = normalizeLabel(label);
    for (let i = 0; i < LANG_RULES.length; i++) {
      const prefix = LANG_RULES[i][0];
      if (norm === prefix || norm.indexOf(prefix) === 0) {
        return { html: FLAG_SVGS[LANG_RULES[i][1]], isGlobe: false };
      }
    }
    return { html: GLOBE_SVG, isGlobe: true };
  }

  function formatCount(n) {
    const num = Number(n);
    return (Number.isFinite(num) && num >= 0 ? Math.floor(num) : 0).toLocaleString('en-US');
  }

  let outsideClickHandler = null;
  let escapeKeyHandler = null;

  window.syncLangKnownPickerPosition = function () {
    const select = document.getElementById('defaultLanguageSelect');
    const picker = document.getElementById('lang-known-picker');
    if (!select || !picker || !select.parentNode) return;
    if (picker.parentNode !== select.parentNode || select.nextSibling !== picker) {
      select.parentNode.insertBefore(picker, select.nextSibling);
    }
  };

  window.initLangKnownPicker = function (countsMap) {
    const select = document.getElementById('defaultLanguageSelect');
    if (!select || !select.parentNode || select.options.length <= 1) {
      return;
    }

    const counts = countsMap && typeof countsMap === 'object' ? countsMap : {};

    const prevPicker = document.getElementById('lang-known-picker');
    if (prevPicker && prevPicker.parentNode) {
      prevPicker.parentNode.removeChild(prevPicker);
    }
    if (outsideClickHandler) {
      document.removeEventListener('click', outsideClickHandler);
      outsideClickHandler = null;
    }
    if (escapeKeyHandler) {
      document.removeEventListener('keydown', escapeKeyHandler);
      escapeKeyHandler = null;
    }

    select.classList.add('lang-select-native-hidden');

    const picker = document.createElement('div');
    picker.id = 'lang-known-picker';
    picker.className = 'lang-known-picker';

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.id = 'lang-known-trigger';
    trigger.className = 'lang-known-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const triggerFlag = document.createElement('span');
    triggerFlag.className = 'lang-known-flag';

    const triggerCount = document.createElement('span');
    triggerCount.className = 'lang-known-count';

    const triggerChevron = document.createElement('span');
    triggerChevron.className = 'lang-known-chevron';
    triggerChevron.setAttribute('aria-hidden', 'true');
    triggerChevron.innerHTML = CHEVRON_SVG;

    trigger.appendChild(triggerFlag);
    trigger.appendChild(triggerCount);
    trigger.appendChild(triggerChevron);

    const menu = document.createElement('div');
    menu.id = 'lang-known-menu';
    menu.className = 'lang-known-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    const optionButtons = [];

    function closeMenu() {
      menu.hidden = true;
      picker.classList.remove('is-open');
      trigger.classList.remove('is-open');
      trigger.setAttribute('aria-expanded', 'false');
    }

    function openMenu() {
      menu.hidden = false;
      picker.classList.add('is-open');
      trigger.classList.add('is-open');
      trigger.setAttribute('aria-expanded', 'true');
    }

    function syncTriggerFromSelect() {
      const currentValue = String(select.value || '0');
      const selectedOpt =
        Array.from(select.options).find(function (opt) {
          return String(opt.value) === currentValue;
        }) || select.options[0];
      const label = selectedOpt ? selectedOpt.textContent.trim() : '';
      const rawCount = Object.prototype.hasOwnProperty.call(counts, currentValue)
        ? counts[currentValue]
        : 0;
      const formatted = formatCount(rawCount);
      const flag = resolveFlag(currentValue, label);

      triggerFlag.innerHTML = flag.html;
      triggerFlag.classList.toggle('is-globe', flag.isGlobe);
      triggerCount.textContent = formatted;

      const summary = label + ' \u2014 ' + formatted + ' known words';
      trigger.title = summary;
      trigger.setAttribute('aria-label', summary);

      optionButtons.forEach(function (btn) {
        const isSelected = btn.getAttribute('data-value') === currentValue;
        btn.classList.toggle('is-selected', isSelected);
        btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      });
    }

    Array.from(select.options).forEach(function (opt) {
      const val = String(opt.value);
      const label = opt.textContent.trim();
      const rawCount = Object.prototype.hasOwnProperty.call(counts, val) ? counts[val] : 0;
      const formatted = formatCount(rawCount);
      const flag = resolveFlag(val, label);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lang-known-option';
      btn.setAttribute('role', 'option');
      btn.setAttribute('data-value', val);
      btn.setAttribute('aria-selected', 'false');

      const flagSpan = document.createElement('span');
      flagSpan.className = flag.isGlobe ? 'lang-known-flag is-globe' : 'lang-known-flag';
      flagSpan.innerHTML = flag.html;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'lang-known-option-name';
      nameSpan.textContent = label;

      const countSpan = document.createElement('span');
      countSpan.className = 'lang-known-option-count';
      countSpan.textContent = formatted;

      btn.appendChild(flagSpan);
      btn.appendChild(nameSpan);
      btn.appendChild(countSpan);

      btn.addEventListener('click', function () {
        const nextVal = btn.getAttribute('data-value');
        if (String(select.value) !== nextVal) {
          select.value = nextVal;
          if (window.jQuery) {
            window.jQuery(select).trigger('change');
          } else {
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        syncTriggerFromSelect();
        closeMenu();
      });

      optionButtons.push(btn);
      menu.appendChild(btn);
    });

    picker.appendChild(trigger);
    picker.appendChild(menu);

    select.parentNode.insertBefore(picker, select.nextSibling);

    trigger.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) {
        openMenu();
      } else {
        closeMenu();
      }
    });

    select.addEventListener('change', syncTriggerFromSelect);

    outsideClickHandler = function (e) {
      if (!menu.hidden && !picker.contains(e.target)) {
        closeMenu();
      }
    };
    document.addEventListener('click', outsideClickHandler);

    escapeKeyHandler = function (e) {
      if (e.key === 'Escape' && !menu.hidden) {
        closeMenu();
        trigger.focus();
      }
    };
    document.addEventListener('keydown', escapeKeyHandler);

    syncTriggerFromSelect();
  };
})();
