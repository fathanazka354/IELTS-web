const VALID_TABS = new Set(['speaking', 'writing', 'history']);
const VALID_FILTERS = new Set(['all', 'speaking', 'writing']);

export function parseRoute(loc = window.location) {
  const segments = String(loc.pathname || '/')
    .replace(/\/+$/, '')
    .split('/')
    .filter(Boolean);
  const qs = new URLSearchParams(loc.search || '');

  const first = (segments[0] || '').toLowerCase();
  const queryTab = (qs.get('tab') || '').toLowerCase();
  const tab = VALID_TABS.has(first) ? first : VALID_TABS.has(queryTab) ? queryTab : 'speaking';

  let detailId = null;
  if (tab === 'history') {
    const rawId = segments[1] || qs.get('id') || '';
    const parsedId = Number(rawId);
    if (rawId && Number.isFinite(parsedId) && parsedId > 0) {
      detailId = parsedId;
    }
  }

  const rawFilter = (qs.get('filter') || 'all').toLowerCase();
  const filter = VALID_FILTERS.has(rawFilter) ? rawFilter : 'all';

  const rawMode = (qs.get('mode') || 'sim').toLowerCase();
  const mode =
    rawMode === 'practice'
      ? 'practice'
      : rawMode === 'games'
      ? 'games'
      : rawMode === 'fasttrack'
      ? 'fasttrack'
      : 'sim';

  return {
    tab,
    detailId,
    filter,
    params: {
      mode,
      band: qs.get('band') || '',
      scope: qs.get('scope') || 'full',
      evalMode: qs.get('eval') || 'end',
      part: qs.get('part') || 'Task 1',
      subType: qs.get('sub') || '',
      topic: qs.get('topic') || 'random',
    },
  };
}

export function buildRouteUrl({ tab = 'speaking', detailId = null, filter = 'all', params = {} }) {
  const qs = new URLSearchParams();
  let pathname = '/speaking';

  if (tab === 'writing') {
    pathname = '/writing';
    if (params.mode && params.mode !== 'sim') qs.set('mode', params.mode);
    if (params.band) qs.set('band', params.band);
    if (params.part && params.part !== 'Task 1') qs.set('part', params.part);
    if (params.subType) qs.set('sub', params.subType);
    if (params.topic && params.topic !== 'random') qs.set('topic', params.topic);
  } else if (tab === 'history') {
    pathname = detailId ? `/history/${encodeURIComponent(String(detailId))}` : '/history';
    if (filter && filter !== 'all') qs.set('filter', filter);
  } else {
    pathname = '/speaking';
    if (params.mode && params.mode !== 'sim') qs.set('mode', params.mode);
    if (params.band) qs.set('band', params.band);
    if (params.scope && params.scope !== 'full') qs.set('scope', params.scope);
    if (params.evalMode && params.evalMode !== 'end') qs.set('eval', params.evalMode);
    if (params.topic && params.topic !== 'random') qs.set('topic', params.topic);
  }

  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function navigateRoute(route, { replace = false } = {}) {
  const targetUrl = buildRouteUrl(route);
  const currentUrl = window.location.pathname + window.location.search;
  if (targetUrl !== currentUrl) {
    window.history[replace ? 'replaceState' : 'pushState'](route, '', targetUrl);
  }
}

export function setSelectIfValid(selectEl, value) {
  if (!selectEl || !value) return false;
  const hasOption = Array.from(selectEl.options).some((opt) => opt.value === value);
  if (!hasOption) return false;
  selectEl.value = value;
  return true;
}
