import { esc } from './utils.js';

export const BAND_LEVELS = ['6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'];

const LUCIDE_PATHS = {
  sparkles:
    '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/>',
  gamepad:
    '<line x1="6" x2="10" y1="12" y2="12"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="15" x2="15.01" y1="13" y2="13"/><line x1="18" x2="18.01" y1="11" y2="11"/><rect width="20" height="12" x="2" y="6" rx="2"/>',
  dice:
    '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><path d="M16 8h.01"/><path d="M8 8h.01"/><path d="M8 16h.01"/><path d="M16 16h.01"/><path d="M12 12h.01"/>',
  zap: '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>',
  target:
    '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  puzzle:
    '<path d="M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"/>',
  layers:
    '<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  volume:
    '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/>',
  square: '<rect width="14" height="14" x="5" y="5" rx="2"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  'arrow-left': '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'arrow-up': '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  'arrow-down': '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  printer:
    '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
  trash:
    '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  flame:
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  trophy:
    '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/>',
  'book-open':
    '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  lightbulb:
    '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  award:
    '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
  'external-link':
    '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  maximize:
    '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  minimize:
    '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  sliders:
    '<line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="1" x2="7" y1="14" y2="14"/><line x1="9" x2="15" y1="8" y2="8"/><line x1="17" x2="23" y1="16" y2="16"/>',
  'shield-check':
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  pencil:
    '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
  tag:
    '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/>',
};

export function icon(name, size = 15, extraClass = '') {
  const paths = LUCIDE_PATHS[name] || LUCIDE_PATHS.sparkles;
  const cls = ['lucide-ico', extraClass].filter(Boolean).join(' ');
  return `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}

export function renderBandOptions(
  selected = '',
  { includeEmpty = true, emptyLabel = 'Standar Umum (Tanpa Target Khusus)', prefix = 'Target Band ' } = {}
) {
  const opts = [];
  if (includeEmpty) {
    opts.push(`<option value="" ${!selected ? 'selected' : ''}>${esc(emptyLabel)}</option>`);
  }
  for (const b of BAND_LEVELS) {
    const note = Number(b) >= 8.5 ? ' (Strict)' : Number(b) >= 7.5 ? ' (High)' : '';
    opts.push(
      `<option value="${esc(b)}" ${String(selected) === b ? 'selected' : ''}>${esc(`${prefix}${b}${note}`)}</option>`
    );
  }
  return opts.join('');
}

export function renderStatChip(iconName, label, value, id = '') {
  return `<span class="stat-chip"${id ? ` id="${esc(id)}"` : ''}>${icon(iconName, 14)}<span>${esc(label)}:</span><b>${esc(value)}</b></span>`;
}

export function respTabsHtml(buttonsHtml, { ariaLabel = 'Tabs', prefix = '' } = {}) {
  return `<div class="resp-tabs">
    <button type="button" class="mob-menu-trigger" aria-expanded="false">
      <span class="mob-menu-left">${icon('menu', 16)}<span>${prefix ? `${esc(prefix)}: ` : ''}<b class="mob-menu-label">Menu</b></span></span>
      ${icon('chevron-down', 15)}
    </button>
    <div class="nav-tabs" role="tablist" aria-label="${esc(ariaLabel)}">${buttonsHtml}</div>
  </div>`;
}

export function syncResponsiveMenus(root = document) {
  root.querySelectorAll('.resp-tabs').forEach((wrap) => {
    const activeBtn = wrap.querySelector('.nav-tabs button.on');
    const lblEl = wrap.querySelector('.mob-menu-label');
    if (lblEl && activeBtn) {
      lblEl.textContent = activeBtn.textContent.trim();
    }
  });
}

export function initResponsiveMenus() {
  if (typeof document === 'undefined') return;
  syncResponsiveMenus(document);

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('.mob-menu-trigger');
    if (trigger) {
      const wrap = trigger.closest('.resp-tabs');
      if (!wrap) return;
      const willOpen = !wrap.classList.contains('is-open');
      document.querySelectorAll('.resp-tabs.is-open').forEach((el) => el.classList.remove('is-open'));
      wrap.classList.toggle('is-open', willOpen);
      trigger.setAttribute('aria-expanded', String(willOpen));
      return;
    }

    const tabBtn = e.target.closest('.resp-tabs .nav-tabs button');
    if (tabBtn) {
      const wrap = tabBtn.closest('.resp-tabs');
      wrap?.classList.remove('is-open');
      const tBtn = wrap?.querySelector('.mob-menu-trigger');
      tBtn?.setAttribute('aria-expanded', 'false');
      setTimeout(() => syncResponsiveMenus(wrap || document), 0);
      return;
    }

    if (!e.target.closest('.resp-tabs')) {
      document.querySelectorAll('.resp-tabs.is-open').forEach((el) => {
        el.classList.remove('is-open');
        el.querySelector('.mob-menu-trigger')?.setAttribute('aria-expanded', 'false');
      });
    }
  });
}

export function hydrateDomIcons(root = document) {
  root.querySelectorAll('[data-lucide-icon]').forEach((el) => {
    const name = el.dataset.lucideIcon;
    const size = Number(el.dataset.lucideSize || 15);
    el.innerHTML = icon(name, size);
  });
}

let focusActive = false;

export function isFocusMode() {
  return focusActive;
}

export function syncFocusButtons(root = document) {
  const active = isFocusMode();
  root.querySelectorAll('.js-focus-btn').forEach((btn) => {
    btn.classList.toggle('focus-on', active);
    btn.innerHTML = active
      ? `${icon('minimize', 15)}<span>Exit Focus</span>`
      : `${icon('maximize', 15)}<span>Focus Mode</span>`;
    btn.title = active ? 'Exit Focus Mode (Esc)' : 'Enter Fullscreen Focus Mode';
  });
}

export function focusBtnHtml(extraClass = 'ghost') {
  const active = isFocusMode();
  const cls = ['js-focus-btn', extraClass, active ? 'focus-on' : ''].filter(Boolean).join(' ');
  const inner = active
    ? `${icon('minimize', 15)}<span>Exit Focus</span>`
    : `${icon('maximize', 15)}<span>Focus Mode</span>`;
  return `<button type="button" class="${cls}" title="${active ? 'Exit Focus Mode (Esc)' : 'Enter Fullscreen Focus Mode'}">${inner}</button>`;
}

export function setFocusMode(enabled, { syncFullscreen = true } = {}) {
  focusActive = Boolean(enabled);
  if (typeof document === 'undefined') return;
  document.body.classList.toggle('focus-mode', focusActive);
  syncFocusButtons(document);

  if (!syncFullscreen) return;
  try {
    if (focusActive && !document.fullscreenElement && document.documentElement?.requestFullscreen) {
      Promise.resolve(document.documentElement.requestFullscreen()).catch(() => {});
    } else if (!focusActive && document.fullscreenElement && document.exitFullscreen) {
      Promise.resolve(document.exitFullscreen()).catch(() => {});
    }
  } catch {}
}

export function toggleFocusMode() {
  setFocusMode(!focusActive);
}

export function initFocusMode() {
  if (typeof document === 'undefined') return;
  syncFocusButtons(document);

  document.addEventListener('click', (e) => {
    if (e.target.closest('.js-focus-btn')) {
      toggleFocusMode();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && focusActive) {
      setFocusMode(false, { syncFullscreen: false });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && focusActive && !document.fullscreenElement) {
      setFocusMode(false, { syncFullscreen: false });
    }
  });
}

export function spinnerHtml(sizeClass = '') {
  return `<span class="${['spinner', sizeClass].filter(Boolean).join(' ')}" aria-hidden="true"></span>`;
}

export function loadingInlineHtml(text) {
  return `<span class="loading-inline">${spinnerHtml('spinner-sm')}<span>${esc(text)}</span></span>`;
}

export function loadingCardHtml(title, subtitle = '') {
  return `<div class="card loading-card" role="status" aria-live="polite">
    <div class="loading-bar" aria-hidden="true"></div>
    <div class="loading-row">
      ${spinnerHtml('spinner-lg')}
      <div>
        <div class="loading-title">${esc(title)}</div>
        ${subtitle ? `<div class="m">${esc(subtitle)}</div>` : ''}
      </div>
    </div>
  </div>`;
}

export function setButtonLoading(btn, isLoading, loadingText = '') {
  if (!btn) return;
  if (isLoading) {
    if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `${spinnerHtml('spinner-sm')}<span>${esc(loadingText || btn.textContent.trim())}</span>`;
  } else {
    btn.disabled = false;
    if (btn.dataset.origHtml) {
      btn.innerHTML = btn.dataset.origHtml;
      delete btn.dataset.origHtml;
    }
  }
}

export function showTestExitModal({
  title = 'End Current Test?',
  message = 'You are currently in the middle of a test session. Would you like to submit your work for grading, continue working, or discard and exit?',
  canFinishAndGrade = true,
  stayLabel = 'Continue Test',
  leaveLabel = canFinishAndGrade ? 'Discard & Exit' : 'End Session',
  finishLabel = 'Finish & Grade',
} = {}) {
  return new Promise((resolve) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.innerHTML = `<div class="modal-card">
      <div class="modal-head">
        <span class="modal-icon">${icon('shield-check', 20)}</span>
        <div>
          <h3 class="modal-title">${esc(title)}</h3>
          <p class="modal-desc">${esc(message)}</p>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="ghost" data-modal-act="stay">${esc(stayLabel)}</button>
        <button type="button" class="btn-danger-outline" data-modal-act="leave">${esc(leaveLabel)}</button>
        ${canFinishAndGrade ? `<button type="button" class="p" data-modal-act="finish">${esc(finishLabel)}</button>` : ''}
      </div>
    </div>`;

    const close = (choice) => {
      document.removeEventListener('keydown', onKey);
      backdrop.remove();
      resolve(choice);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') close('stay');
    };

    backdrop.onclick = (e) => {
      if (e.target === backdrop) close('stay');
    };
    backdrop.querySelectorAll('[data-modal-act]').forEach((btn) => {
      btn.onclick = () => close(btn.dataset.modalAct);
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(backdrop);
  });
}

export function cropImageByBox(dataUrl, box) {
  if (!dataUrl || !Array.isArray(box) || box.length !== 4 || typeof document === 'undefined') {
    return Promise.resolve(dataUrl || '');
  }
  const [ymin, xmin, ymax, xmax] = box.map(Number);
  if (![ymin, xmin, ymax, xmax].every(Number.isFinite) || ymax <= ymin || xmax <= xmin) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const sy = Math.max(0, Math.floor((ymin / 1000) * img.naturalHeight));
      const sx = Math.max(0, Math.floor((xmin / 1000) * img.naturalWidth));
      const ey = Math.min(img.naturalHeight, Math.ceil((ymax / 1000) * img.naturalHeight));
      const ex = Math.min(img.naturalWidth, Math.ceil((xmax / 1000) * img.naturalWidth));
      const w = ex - sx;
      const h = ey - sy;
      if (w < 40 || h < 40) return resolve(dataUrl);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      ctx.drawImage(img, sx, sy, w, h, 0, 0, w, h);
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const FEEDBACK_LANGUAGE_OPTIONS = [
  { value: 'Indonesian', label: 'Bahasa Indonesia' },
  { value: 'English', label: 'English' },
  { value: 'Malay', label: 'Bahasa Melayu' },
  { value: 'Japanese', label: '日本語 (Japanese)' },
  { value: 'Korean', label: '한국어 (Korean)' },
  { value: 'Mandarin Chinese', label: '中文 (Mandarin)' },
  { value: 'Arabic', label: 'العربية (Arabic)' },
  { value: 'Spanish', label: 'Español (Spanish)' },
  { value: 'French', label: 'Français (French)' },
  { value: 'German', label: 'Deutsch (German)' },
];

const FB_LANG_KEY = 'ielts_feedback_lang';
const FB_LANG_CUSTOM_KEY = 'ielts_feedback_lang_custom';

export function getFeedbackLanguageState() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { selected: 'Indonesian', custom: '', effective: 'Indonesian' };
  }
  try {
    const sel = window.localStorage.getItem(FB_LANG_KEY) || 'Indonesian';
    const custom = (window.localStorage.getItem(FB_LANG_CUSTOM_KEY) || '').trim();
    const effective = sel === '__custom__' ? custom || 'Indonesian' : sel;
    return { selected: sel, custom, effective };
  } catch {
    return { selected: 'Indonesian', custom: '', effective: 'Indonesian' };
  }
}

export function getFeedbackLanguage() {
  return getFeedbackLanguageState().effective;
}

export function setFeedbackLanguage(selected, custom = '') {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(FB_LANG_KEY, selected || 'Indonesian');
    if (selected === '__custom__') {
      window.localStorage.setItem(FB_LANG_CUSTOM_KEY, String(custom || '').trim());
    }
  } catch {}
}
