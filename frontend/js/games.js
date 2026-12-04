import { esc, fmt } from './utils.js';
import { api } from './api.js';
import { convertRecordedChunks, playBtnHtml, speakExaminer } from './audio.js';
import { renderTask1Visual } from './charts.js';
import { renderReviewCard } from './report.js';
import { focusBtnHtml, icon, loadingCardHtml, renderBandOptions, renderStatChip, respTabsHtml, setFocusMode, spinnerHtml, syncResponsiveMenus } from './ui.js';
import {
  BUILTIN_COLLOCATION_SETS,
  BUILTIN_GAP_FILL_PUZZLES,
  BUILTIN_ORDER_PUZZLES,
  BUILTIN_OVERVIEW_HUNTER,
  BUILTIN_REGISTER_DUELS,
  BUILTIN_SPEAKING_GAP_PUZZLES,
  BUILTIN_SPEAKING_ORDER_PUZZLES,
  BUILTIN_SPEAKING_SPINS,
  BUILTIN_SPEAKING_UPGRADE,
  BUILTIN_UPGRADE_CHALLENGES,
  SPEAKING_CATEGORIES,
} from './gamesData.js';

const FALLBACK_WRITING_SUBTYPES = {
  'Task 1': [
    { id: 'line', label: 'Line Graph', desc: 'Trends & changes over time' },
    { id: 'bar', label: 'Bar Chart', desc: 'Comparisons across categories & age groups' },
    { id: 'pie', label: 'Pie Chart', desc: 'Proportions & percentage shares' },
    { id: 'table', label: 'Tables', desc: 'Multi-row figures & comparisons' },
    { id: 'process', label: 'Process / Diagram', desc: 'Sequential stages & passive voice' },
    { id: 'map', label: 'Map Comparison', desc: 'Spatial changes between two periods' },
    { id: 'mixed', label: 'Mixed / Double Charts', desc: 'Two linked visuals (e.g. Bar + Pie)' },
  ],
  'Task 2': [
    { id: 'opinion', label: 'Opinion (Agree / Disagree)', desc: 'Clear single stance with developed reasons' },
    { id: 'discussion', label: 'Discussion (Both Views)', desc: 'Examine both perspectives + own opinion' },
    { id: 'problem_solution', label: 'Problem & Solution', desc: 'Root causes & practical measures' },
    { id: 'advantages_disadvantages', label: 'Advantages & Disadvantages', desc: 'Weigh benefits against drawbacks' },
    { id: 'two_part', label: 'Two-Part / Direct Questions', desc: 'Address two distinct analytical prompts' },
  ],
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nearestSampleBand(targetBand, availableKeys) {
  if (!availableKeys.length) return '8.0';
  const targetNum = Number(targetBand) || 7.5;
  return availableKeys.reduce((best, k) =>
    Math.abs(Number(k) - targetNum) < Math.abs(Number(best) - targetNum) ? k : best
  );
}

export function createGamesModule({
  type = 'writing',
  container,
  getSubtypes = () => FALLBACK_WRITING_SUBTYPES,
  getTopics = () => [],
}) {
  const isSpeaking = type === 'speaking';

  const gm = {
    view: 'hub',
    hubCategory: 'speed', // 'speed' | 'puzzles' | 'categories'
    hubWrPart: 'Task 1',
    showFilters: false,
    selectedPart: isSpeaking ? 'Part 1' : 'Task 1',
    selectedSubType: isSpeaking ? 'Part 1' : 'process',
    selectedTopic: 'random',
    targetBand: '7.5',
    sampleTabBand: '8.0',
    score: 0,
    streak: 0,
    solved: 0,
    busy: false,
    error: '',
    tickId: null,
    timerRem: 0,

    // 1. Collocation Speed Match
    colSet: null,
    colLefts: [],
    colRights: [],
    colSelLeft: null,
    colMatched: new Set(),
    colWrongFlash: null,

    // 2. 60s Register Duel
    regSet: null,
    regIdx: 0,
    regChoice: null,
    regChecked: false,
    regDone: false,

    // 3. Overview Hunter
    ovPuzzle: null,
    ovChoice: null,
    ovChecked: false,

    // 4. 30s Speaking Idea Spin
    spinItem: null,
    spinDraft: '',
    spinShowModel: false,
    spinReport: null,
    spinCustomOpen: false,
    spinCustomPrompt: '',
    spinCustomMission: '',
    spinMicStream: null,
    spinRec: null,
    spinRecOn: false,
    spinChunks: [],
    spinClipUrl: '',
    spinAudioBase64: '',
    spinAudioMime: '',

    // 5. Gap Fill Puzzle
    gapPuzzle: null,
    gapTiles: [],
    gapPlaced: {},
    gapActiveBlank: null,
    gapChecked: false,

    // 6. Order Scramble Puzzle
    orderPuzzle: null,
    orderItems: [],
    orderChecked: false,

    // 7. Upgrade Spot
    upgradePuzzle: null,
    upgradeIdx: 0,
    upgradeChoice: null,
    upgradeChecked: false,
  };

  function stopTimer() {
    clearInterval(gm.tickId);
    gm.tickId = null;
  }

  function stopSpinMedia() {
    if (gm.spinRec && gm.spinRecOn) {
      try {
        gm.spinRec.onstop = null;
        gm.spinRec.stop();
      } catch {}
    }
    gm.spinRecOn = false;
    gm.spinMicStream?.getTracks().forEach((t) => t.stop());
    gm.spinMicStream = null;
    if (gm.spinClipUrl) {
      URL.revokeObjectURL(gm.spinClipUrl);
      gm.spinClipUrl = '';
    }
  }

  function startCountdown(seconds, onExpire) {
    stopTimer();
    gm.timerRem = seconds;
    gm.tickId = setInterval(() => {
      if (gm.timerRem > 0) gm.timerRem--;
      const tmEl = container?.querySelector('#gmTimerVal');
      if (tmEl) {
        tmEl.textContent = fmt(gm.timerRem);
        tmEl.className = 'big' + (gm.timerRem <= 10 ? ' low' : gm.timerRem <= 20 ? ' warn' : '');
      }
      if (gm.timerRem <= 0) {
        stopTimer();
        onExpire?.();
      }
    }, 1000);
  }

  function pickBuiltin(list, subType, currentId = '') {
    const matching = list.filter((p) => p.subType === subType || p.part === subType);
    const base = matching.length ? matching : list;
    const diffInBase = currentId ? base.filter((p) => p.id !== currentId) : base;
    if (diffInBase.length) return diffInBase[Math.floor(Math.random() * diffInBase.length)];
    const diffInList = currentId ? list.filter((p) => p.id !== currentId) : list;
    const pool = diffInList.length ? diffInList : base;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function syncSampleTab(samplesMap) {
    const keys = Object.keys(samplesMap || {});
    if (keys.length) gm.sampleTabBand = nearestSampleBand(gm.targetBand, keys);
  }

  function initCollocation(set) {
    gm.colSet = set;
    const pairs = set?.pairs || [];
    gm.colLefts = shuffle(pairs.map((p) => ({ id: p.id, text: p.left, example: p.example })));
    gm.colRights = shuffle(pairs.map((p) => ({ id: p.id, text: p.right })));
    gm.colSelLeft = null;
    gm.colMatched = new Set();
    gm.colWrongFlash = null;
    startCountdown(45, () => render());
  }

  function initRegisterDuel(set) {
    gm.regSet = set;
    gm.regIdx = 0;
    gm.regChoice = null;
    gm.regChecked = false;
    gm.regDone = false;
    startCountdown(60, () => {
      gm.regDone = true;
      render();
    });
  }

  function initOverviewHunter(puzzle) {
    stopTimer();
    gm.ovPuzzle = puzzle;
    gm.ovChoice = null;
    gm.ovChecked = false;
    syncSampleTab(puzzle?.samples_by_band);
  }

  function initSpeakingSpin(item) {
    stopSpinMedia();
    gm.spinItem = item;
    gm.spinDraft = '';
    gm.spinShowModel = false;
    gm.spinReport = null;
    gm.spinCustomOpen = false;
    gm.spinAudioBase64 = '';
    gm.spinAudioMime = '';
    syncSampleTab(item?.samplesByBand);
    startCountdown(item?.timeSec || 30, () => render());
  }

  function initGapPuzzle(puzzle) {
    stopTimer();
    gm.gapPuzzle = puzzle;
    const rawWords = [...(puzzle.blanks || []).map((b) => b.answer), ...(puzzle.distractors || [])].filter(Boolean);
    gm.gapTiles = shuffle(rawWords).map((word, idx) => ({ id: `t_${idx}`, word }));
    gm.gapPlaced = {};
    gm.gapActiveBlank = null;
    gm.gapChecked = false;
    syncSampleTab(puzzle?.samples_by_band);
  }

  function initOrderPuzzle(puzzle) {
    stopTimer();
    gm.orderPuzzle = puzzle;
    const items = [...(puzzle.items || [])];
    gm.orderItems = shuffle(items);
    if (gm.orderItems.length > 1 && gm.orderItems.every((it, idx) => it.id === items[idx].id)) {
      [gm.orderItems[0], gm.orderItems[1]] = [gm.orderItems[1], gm.orderItems[0]];
    }
    gm.orderChecked = false;
  }

  function initUpgradePuzzle(puzzle) {
    stopTimer();
    gm.upgradePuzzle = puzzle;
    gm.upgradeIdx = 0;
    gm.upgradeChoice = null;
    gm.upgradeChecked = false;
  }

  function openGame(gameType, { part, subType } = {}) {
    if (part) gm.selectedPart = part;
    if (subType) gm.selectedSubType = subType;
    gm.view = gameType;
    gm.error = '';

    if (gameType === 'collocation_match') {
      initCollocation(pickBuiltin(BUILTIN_COLLOCATION_SETS[type] || [], gm.selectedSubType, gm.colSet?.id));
    } else if (gameType === 'register_duel') {
      initRegisterDuel(pickBuiltin(BUILTIN_REGISTER_DUELS[type] || [], gm.selectedSubType, gm.regSet?.id));
    } else if (gameType === 'overview_hunter') {
      initOverviewHunter(pickBuiltin(BUILTIN_OVERVIEW_HUNTER, gm.selectedSubType, gm.ovPuzzle?.id));
    } else if (gameType === 'speaking_spin') {
      initSpeakingSpin(pickBuiltin(BUILTIN_SPEAKING_SPINS, gm.selectedPart, gm.spinItem?.id));
    } else if (gameType === 'gap_fill') {
      const pool = isSpeaking ? BUILTIN_SPEAKING_GAP_PUZZLES : BUILTIN_GAP_FILL_PUZZLES;
      initGapPuzzle(pickBuiltin(pool, gm.selectedSubType, gm.gapPuzzle?.id));
    } else if (gameType === 'order_scramble') {
      const pool = isSpeaking ? BUILTIN_SPEAKING_ORDER_PUZZLES : BUILTIN_ORDER_PUZZLES;
      initOrderPuzzle(pickBuiltin(pool, gm.selectedSubType, gm.orderPuzzle?.id));
    } else if (gameType === 'upgrade_spot') {
      const pool = isSpeaking ? BUILTIN_SPEAKING_UPGRADE : BUILTIN_UPGRADE_CHALLENGES;
      initUpgradePuzzle(pickBuiltin(pool, gm.selectedSubType, gm.upgradePuzzle?.id));
    }
    render();
  }

  async function generateAiGame() {
    gm.busy = true;
    gm.error = '';
    render();
    try {
      if (gm.view === 'speaking_spin') {
        const p = await api.generateWritingGame({
          type: 'speaking',
          part: gm.selectedPart,
          subType: gm.selectedSubType,
          topic: gm.selectedTopic,
          gameType: 'speaking_spin',
          targetBand: gm.targetBand,
        });
        initSpeakingSpin({
          ...p,
          part: p.part || gm.selectedPart,
          timeSec: Number(p.timeSec) || (gm.selectedPart === 'Part 1' ? 30 : gm.selectedPart === 'Part 2' ? 35 : 40),
        });
      } else {
        const p = await api.generateWritingGame({
          type,
          part: gm.selectedPart,
          subType: gm.selectedSubType,
          topic: gm.selectedTopic,
          gameType: gm.view,
          targetBand: gm.targetBand,
        });
        if (gm.view === 'collocation_match') initCollocation(p);
        else if (gm.view === 'register_duel') initRegisterDuel(p);
        else if (gm.view === 'overview_hunter') initOverviewHunter(p);
        else if (gm.view === 'gap_fill') initGapPuzzle(p);
        else if (gm.view === 'order_scramble') initOrderPuzzle(p);
        else if (gm.view === 'upgrade_spot') initUpgradePuzzle(p);
      }
    } catch (e) {
      gm.error = `Could not generate AI game (${e.message}). Playing built-in challenge instead.`;
    } finally {
      gm.busy = false;
      render();
    }
  }

  function statsBarHtml() {
    return `<div class="gm-stats no-print">
      ${renderStatChip('trophy', 'Score', gm.score)}
      ${renderStatChip('flame', 'Streak', gm.streak)}
      ${renderStatChip('check', 'Done', gm.solved)}
    </div>`;
  }

  function bandSamplesCardHtml(samplesMap, title = 'Sample Answers by Band Level (6.0 – 9.0)') {
    const keys = Object.keys(samplesMap || {}).filter((k) => String(samplesMap[k] || '').trim());
    if (!keys.length) return '';
    const activeKey = keys.includes(gm.sampleTabBand) ? gm.sampleTabBand : nearestSampleBand(gm.targetBand, keys);
    const activeText = samplesMap[activeKey] || '';
    const tabsHtml = keys
      .map(
        (b) => `<button type="button" class="${activeKey === b ? 'on' : ''}" data-sample-band="${esc(b)}">Band ${esc(b)}</button>`
      )
      .join('');

    return `<div class="card">
      <div class="row-between">
        <div class="row">
          ${icon('award', 16)}
          <b>${esc(title)}</b>
        </div>
        <div class="band-tabs">${tabsHtml}</div>
      </div>
      <div class="coach-box" style="margin-top:10px;margin-bottom:8px">
        <div class="row-between">
          <b>Band ${esc(activeKey)} Example</b>
          ${playBtnHtml(activeText, 'Listen', 0.94)}
        </div>
        <p class="rpt-qa-txt" style="margin-top:6px">${esc(activeText)}</p>
      </div>
    </div>`;
  }

  function availableGamesList() {
    if (isSpeaking) {
      return [
        { id: 'speaking_spin', group: 'speed', iconName: 'dice', title: '30s Idea Spin', desc: 'Beat the clock with a random prompt, mission constraint, voice/text & Band 6–9 examples.' },
        { id: 'collocation_match', group: 'speed', iconName: 'zap', title: 'Collocation Match', desc: 'Pair natural speaking phrases & X + Y formulas against a 45s timer.' },
        { id: 'register_duel', group: 'speed', iconName: 'target', title: '60s Fluency Duel', desc: 'Upgrade flat Band 5.5 answers into fluent expressions matching your target band.' },
        { id: 'gap_fill', group: 'puzzles', iconName: 'puzzle', title: 'Word-Bridge Puzzle', desc: 'Drag or tap missing linkers and phrasal verbs into cohesive spoken answers.' },
        { id: 'order_scramble', group: 'puzzles', iconName: 'layers', title: 'Flow Scramble', desc: 'Order Cue Card / Part 3 arguments from opening stance to nuanced reflection.' },
        { id: 'upgrade_spot', group: 'puzzles', iconName: 'search', title: 'Spot & Fix Flaws', desc: 'Catch common speaking grammar traps ("discuss about", "very like") fast.' },
      ];
    }
    return [
      { id: 'collocation_match', group: 'speed', iconName: 'zap', title: 'Collocation Match', desc: 'Pair academic verb + noun/preposition formulas against a 45s timer.' },
      { id: 'register_duel', group: 'speed', iconName: 'target', title: '60s Register Duel', desc: 'Shoot academic equivalents for informal Band 5.5 phrases with combo streaks.' },
      { id: 'overview_hunter', group: 'puzzles', iconName: 'search', title: 'Overview Hunter', desc: 'Spot the true Task 1 Overview and compare Band 6.0–9.0 overview samples.' },
      { id: 'gap_fill', group: 'puzzles', iconName: 'puzzle', title: 'Word-Bridge Puzzle', desc: 'Drag or tap linking, sequencing, and data words into model answers.' },
      { id: 'order_scramble', group: 'puzzles', iconName: 'layers', title: 'Order Scramble', desc: 'Reorder shuffled paragraphs or PEEL sentences into logical IELTS flow.' },
      { id: 'upgrade_spot', group: 'puzzles', iconName: 'sparkles', title: 'Spot & Upgrade', desc: 'Fix subtle Task 1 & 2 grammar errors ("despite of") and learn X + Y formulas.' },
    ];
  }

  function hubHtml() {
    const allGames = availableGamesList();
    const renderGamesGrid = (group) =>
      allGames
        .filter((g) => g.group === group)
        .map(
          (g) => `<button type="button" class="pr-opt-card" data-open-game="${esc(g.id)}">
            <div class="row" style="gap:7px">${icon(g.iconName, 16)}<b>${esc(g.title)}</b></div>
            <span class="m" style="margin-top:6px">${esc(g.desc)}</span>
          </button>`
        )
        .join('');

    const catTabsHtml = respTabsHtml(
      `<button type="button" class="${gm.hubCategory === 'speed' ? 'on' : ''}" data-hub-cat="speed">${icon('zap', 14)} Speed &amp; Fluency</button>
       <button type="button" class="${gm.hubCategory === 'puzzles' ? 'on' : ''}" data-hub-cat="puzzles">${icon('puzzle', 14)} Puzzles &amp; Analysis</button>
       <button type="button" class="${gm.hubCategory === 'categories' ? 'on' : ''}" data-hub-cat="categories">${icon('layers', 14)} By IELTS Category</button>`,
      { ariaLabel: 'Game Categories', prefix: 'Category' }
    );

    const preStartBar = `<div class="card">
      <div class="row-between">
        <div>
          <h2 class="card-title">${esc(isSpeaking ? 'Speaking Games & Categories' : 'Writing Games & Categories')}</h2>
          <p class="m" style="margin:0">Pick your Target Band (6.0–9.0), then browse by game category.</p>
        </div>
        ${statsBarHtml()}
      </div>
      <div class="form-grid" style="margin:12px 0 10px">
        <div class="opt">
          <label for="gmHubBand">Target Band</label>
          <select id="gmHubBand">${renderBandOptions(gm.targetBand, { includeEmpty: false, prefix: 'Target Band ' })}</select>
        </div>
        <div class="opt">
          <label for="gmHubTopic">Topic</label>
          <select id="gmHubTopic">
            <option value="random" ${gm.selectedTopic === 'random' ? 'selected' : ''}>Topic: Random</option>
            ${(getTopics() || []).map((t) => `<option value="${esc(t)}" ${gm.selectedTopic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </div>
      </div>
      ${catTabsHtml}
    </div>`;

    let sectionHtml = '';
    if (gm.hubCategory === 'speed') {
      sectionHtml = `<div class="card">
        <h3 class="card-title">Speed &amp; Fluency Challenges</h3>
        <div class="gm-games-grid" style="margin-top:10px">${renderGamesGrid('speed')}</div>
      </div>`;
    } else if (gm.hubCategory === 'puzzles') {
      sectionHtml = `<div class="card">
        <h3 class="card-title">Structure Puzzles &amp; Error Analysis</h3>
        <div class="gm-games-grid" style="margin-top:10px">${renderGamesGrid('puzzles')}</div>
      </div>`;
    } else if (isSpeaking) {
      const catCards = SPEAKING_CATEGORIES.map(
        (c) => `<div class="gm-cat-card">
          <div class="gm-cat-title">${esc(c.label)}</div>
          <div class="m" style="margin:4px 0 10px">${esc(c.desc)}</div>
          <div class="row">
            <button type="button" class="p" data-cat-play="${esc(c.id === 'idioms' ? 'collocation_match' : 'speaking_spin')}" data-part="${esc(c.part)}" data-sub="${esc(c.id)}">${icon('gamepad', 15)} Play Games</button>
          </div>
        </div>`
      ).join('');
      sectionHtml = `<div class="card">
        <h3 class="card-title">Speaking Categories</h3>
        <div class="gm-cat-grid">${catCards}</div>
      </div>`;
    } else {
      const subs = getSubtypes() || FALLBACK_WRITING_SUBTYPES;
      const activeList = subs[gm.hubWrPart] || [];
      const defaultGame = gm.hubWrPart === 'Task 1' ? 'overview_hunter' : 'collocation_match';
      const catCards = activeList
        .map(
          (cat) => `<div class="gm-cat-card">
            <div class="gm-cat-title">${esc(cat.label)}</div>
            <div class="m" style="margin:4px 0 10px">${esc(cat.desc)}</div>
            <div class="row">
              <button type="button" class="p" data-cat-play="${esc(defaultGame)}" data-part="${esc(gm.hubWrPart)}" data-sub="${esc(cat.id)}">${icon('gamepad', 15)} Play Games</button>
            </div>
          </div>`
        )
        .join('');
      sectionHtml = `<div class="card">
        <div class="row-between">
          <h3 class="card-title">Writing Categories</h3>
          ${respTabsHtml(
            `<button type="button" class="${gm.hubWrPart === 'Task 1' ? 'on' : ''}" data-hub-wrpart="Task 1">Task 1 (Charts &amp; Maps)</button>
             <button type="button" class="${gm.hubWrPart === 'Task 2' ? 'on' : ''}" data-hub-wrpart="Task 2">Task 2 (Essays)</button>`,
            { ariaLabel: 'Writing Task', prefix: 'Task' }
          )}
        </div>
        <div class="gm-cat-grid">${catCards}</div>
      </div>`;
    }

    return preStartBar + sectionHtml;
  }

  function gameToolbarHtml(title, { showTimer = false } = {}) {
    const parts = isSpeaking ? ['Part 1', 'Part 2', 'Part 3'] : ['Task 1', 'Task 2'];
    const subs = isSpeaking
      ? SPEAKING_CATEGORIES
      : (getSubtypes() || FALLBACK_WRITING_SUBTYPES)[gm.selectedPart] || [];
    const topics = getTopics() || [];
    const gameTabs = availableGamesList()
      .map(
        (g) => `<button type="button" class="${gm.view === g.id ? 'on' : ''}" data-open-game="${esc(g.id)}">${icon(g.iconName, 14)}${esc(g.title)}</button>`
      )
      .join('');
    const subLabel = subs.find((s) => s.id === gm.selectedSubType)?.label || gm.selectedSubType || gm.selectedPart;

    return `<div class="card no-print">
      <div class="row-between">
        <div class="row">
          <button type="button" class="ghost btn-sm gm-toolbar-controls" data-gm-back="1">${icon('arrow-left', 14)} Hub</button>
          <b>${esc(title)}</b>
        </div>
        <div class="row">
          ${showTimer ? `<span class="timer-chip">${icon('clock', 14)}<span id="gmTimerVal" class="big">${fmt(gm.timerRem)}</span></span>` : ''}
          ${focusBtnHtml('ghost btn-sm')}
        </div>
      </div>
      <div class="row-between" style="margin-top:10px;gap:8px">
        ${statsBarHtml()}
        <span class="pill" style="white-space:normal;line-height:1.35">${esc(gm.selectedPart)} · ${esc(subLabel)} · Band ${esc(gm.targetBand)}</span>
      </div>
      <div class="gm-toolbar-controls">
        <div style="margin-top:10px">${respTabsHtml(gameTabs, { ariaLabel: 'Switch Game', prefix: 'Game' })}</div>
        <div class="row" style="margin-top:10px">
          <button type="button" class="btn-sm" data-gm-filters="1">${icon('sliders', 14)} ${gm.showFilters ? 'Hide Filters' : 'Filters'}</button>
          <button type="button" class="btn-sm" data-gm-builtin="1" title="Switch to another built-in challenge">${icon('rotate-ccw', 14)} Next Built-in</button>
          <button type="button" class="btn-sm p" data-gm-ai="1" title="Generate a brand-new random challenge with AI" ${gm.busy ? 'disabled' : ''}>${gm.busy ? `${spinnerHtml('spinner-sm')} Generating...` : `${icon('sparkles', 14)} AI Generate`}</button>
        </div>
        ${
          gm.showFilters
            ? `<div class="gm-filter-panel">
                <select id="gmPart">
                  ${parts.map((p) => `<option value="${esc(p)}" ${gm.selectedPart === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
                </select>
                <select id="gmSub">
                  ${subs.map((s) => `<option value="${esc(s.id)}" ${gm.selectedSubType === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
                </select>
                <select id="gmBand" aria-label="Target Band">
                  ${renderBandOptions(gm.targetBand, { includeEmpty: false, prefix: 'Band ' })}
                </select>
                <select id="gmTopic">
                  <option value="random" ${gm.selectedTopic === 'random' ? 'selected' : ''}>Topic: Random</option>
                  ${topics.map((t) => `<option value="${esc(t)}" ${gm.selectedTopic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
                </select>
              </div>`
            : ''
        }
      </div>
    </div>`;
  }

  function collocationMatchHtml() {
    const s = gm.colSet;
    if (!s) return '';
    const pairs = s.pairs || [];
    const allDone = pairs.length > 0 && gm.colMatched.size === pairs.length;
    const timedOut = gm.timerRem <= 0 && !allDone;

    const leftHtml = gm.colLefts
      .map((item) => {
        const matched = gm.colMatched.has(item.id);
        const sel = gm.colSelLeft === item.id;
        return `<button type="button" class="gm-match-btn ${matched ? 'ok' : sel ? 'on' : ''}" data-col-l="${esc(item.id)}" ${matched || timedOut ? 'disabled' : ''}>${esc(item.text)}</button>`;
      })
      .join('');

    const rightHtml = gm.colRights
      .map((item) => {
        const matched = gm.colMatched.has(item.id);
        const wrong = gm.colWrongFlash === item.id;
        return `<button type="button" class="gm-match-btn ${matched ? 'ok' : wrong ? 'bad' : ''}" data-col-r="${esc(item.id)}" ${matched || timedOut ? 'disabled' : ''}>${esc(item.text)}</button>`;
      })
      .join('');

    const examplesHtml = pairs
      .filter((p) => gm.colMatched.has(p.id) || timedOut)
      .map((p) => `<li><b>${esc(p.left)} ${esc(p.right)}</b> — ${esc(p.example)} ${playBtnHtml(p.example, 'Play', 0.9)}</li>`)
      .join('');

    return `${gameToolbarHtml('Collocation Speed Match', { showTimer: true })}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(s.title || 'Collocation Speed Match')} · Target Band ${esc(gm.targetBand)}</span>
        <span class="m">Matched: <b>${gm.colMatched.size}/${pairs.length}</b> · Click a left card, then its matching partner on the right.</span>
      </div>
      ${allDone ? `<div class="coach-box"><b>All ${pairs.length} pairs matched with ${gm.timerRem}s left!</b> Speed bonus awarded.</div>` : ''}
      ${timedOut ? `<div class="coach-box"><b class="del">Time’s up!</b> Matched ${gm.colMatched.size}/${pairs.length}. Review the phrases below or start a new round.</div>` : ''}
      <div class="gm-match-grid">
        <div class="gm-match-col">${leftHtml}</div>
        <div class="gm-match-col">${rightHtml}</div>
      </div>
      ${examplesHtml ? `<div class="rpt-sec"><h3>Unlocked Collocations &amp; Examples</h3><ul class="rpt-list">${examplesHtml}</ul></div>` : ''}
    </div>`;
  }

  function registerDuelHtml() {
    const s = gm.regSet;
    const rounds = s?.rounds || [];
    const r = rounds[gm.regIdx];
    if (!r) return '';

    const optsHtml = (r.options || [])
      .map((opt, idx) => {
        const isSel = gm.regChoice === idx;
        const isOk = gm.regChecked && idx === r.correct_index;
        const isBad = gm.regChecked && isSel && idx !== r.correct_index;
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''} ${isOk ? 'ok-box' : isBad ? 'rev-box' : ''}" data-reg-pick="${idx}" ${gm.regChecked || gm.regDone ? 'disabled' : ''}>
          <b>${esc(opt)}</b>
        </button>`;
      })
      .join('');

    return `${gameToolbarHtml(isSpeaking ? '60s Fluency Duel' : '60s Register Duel', { showTimer: true })}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(s.title || 'Register Duel')} · Round ${gm.regIdx + 1}/${rounds.length} · Band ${esc(gm.targetBand)}</span>
        <span class="pill">Combo Multiplier: <b>x${Math.min(3, 1 + Math.floor(gm.streak / 2))}</b></span>
      </div>
      ${gm.regDone ? `<div class="coach-box"><b>60-Second Round Complete!</b> Score: ${gm.score}. Click "Next Built-in" or "Generate AI Game" to play another duel.</div>` : ''}
      <div class="coach-box" style="margin-top:10px">
        <div class="lbl" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--bad)">Weak / Informal (Band 5.5)</div>
        <div style="font-size:16.5px;font-weight:700;margin-top:4px">"${esc(r.informal)}"</div>
        <div class="m" style="margin-top:6px">Context: <i>${esc(r.context_sentence)}</i></div>
      </div>
      <div class="pr-opt-grid" style="grid-template-columns:1fr;margin-top:12px">${optsHtml}</div>
      ${
        gm.regChecked
          ? `<div class="pr-sec-fb ${gm.regChoice === r.correct_index ? 'ok-box' : 'rev-box'}">
              <div class="row" style="gap:6px">${icon(gm.regChoice === r.correct_index ? 'check' : 'x', 15)}<b>${gm.regChoice === r.correct_index ? `Direct Hit! (Band ${esc(gm.targetBand)} Upgrade)` : 'Missed — check the formula below:'}</b></div>
              <div style="margin-top:6px"><b>Formula:</b> <code>${esc(r.formula || '')}</code></div>
              <p class="rpt-qa-txt" style="margin-top:6px">${esc(r.explanation || '')}</p>
            </div>`
          : ''
      }
      <div class="row-between" style="margin-top:14px">
        <span class="m"></span>
        ${
          gm.regChecked && !gm.regDone
            ? `<button type="button" class="p" data-reg-next="1">${gm.regIdx < rounds.length - 1 ? 'Next Target' : 'Finish Duel'} ${icon('arrow-right', 15)}</button>`
            : ''
        }
      </div>
    </div>`;
  }

  function overviewHunterHtml() {
    const p = gm.ovPuzzle;
    if (!p) return '';
    const visHtml = p.visual ? renderTask1Visual(p.visual, p.sourceLabel || 'Overview Detective', []) : '';
    const optsHtml = (p.options || [])
      .map((opt, idx) => {
        const isSel = gm.ovChoice === idx;
        const isOk = gm.ovChecked && idx === p.correct_index;
        const isBad = gm.ovChecked && isSel && idx !== p.correct_index;
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''} ${isOk ? 'ok-box' : isBad ? 'rev-box' : ''}" data-ov-pick="${idx}" ${gm.ovChecked ? 'disabled' : ''}>
          <div class="row-between"><b>Candidate Overview ${idx + 1}</b>${isOk ? `<span class="pill ok">${icon('check', 13)} Accurate</span>` : isBad ? `<span class="pill del">${icon('x', 13)} Trap</span>` : ''}</div>
          <div style="margin-top:6px;font-size:14.5px">${esc(opt)}</div>
        </button>`;
      })
      .join('');

    return `${gameToolbarHtml('Data Detective: Overview Hunter')}
    <div class="card">
      <div class="row-between">
        <span class="pill">Task 1 · ${esc(p.title || 'Overview Hunter')} · Target Band ${esc(gm.targetBand)}</span>
        <span class="m">Spot the single true Overview (main trends only, NO granular numbers).</span>
      </div>
      <p class="q" style="font-size:16px">${esc(p.question || '')}</p>
      ${visHtml}
      <div class="pr-opt-grid" style="grid-template-columns:1fr;margin-top:12px">${optsHtml}</div>
      ${
        gm.ovChecked
          ? `<div class="pr-sec-fb ${gm.ovChoice === p.correct_index ? 'ok-box' : 'rev-box'}">
              <div class="row" style="gap:6px">${icon(gm.ovChoice === p.correct_index ? 'check' : 'x', 15)}<b>${gm.ovChoice === p.correct_index ? 'Sharp Eye! (+20 pts)' : 'Trap Alert!'}</b></div>
              <p class="rpt-qa-txt" style="margin-top:6px">${esc(p.explanation || '')}</p>
            </div>`
          : ''
      }
      <div class="row-between" style="margin-top:14px">
        <span class="m"></span>
        <button type="button" class="p" data-ov-check="1" ${gm.ovChoice === null || gm.ovChecked ? 'disabled' : ''}>${icon('check', 15)} Check Overview</button>
      </div>
    </div>
    ${gm.ovChecked ? bandSamplesCardHtml(p.samples_by_band, 'Overview Comparison by Band (6.0 – 9.0)') : ''}`;
  }

  function speakingSpinHtml() {
    const it = gm.spinItem;
    if (!it) return '';
    const hasSamples = Object.keys(it.samplesByBand || {}).some((k) => String(it.samplesByBand[k] || '').trim());
    return `${gameToolbarHtml('30-Second Speaking Idea Spin', { showTimer: true })}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(it.part)}${it.isCustom ? ' · Custom Prompt' : ''} · Target Band ${esc(gm.targetBand)}</span>
        <div class="row">
          <button type="button" class="btn-sm ${gm.spinCustomOpen ? 'on' : ''}" data-spin-custom-toggle="1">${icon('pencil', 14)} ${gm.spinCustomOpen ? 'Close Custom' : 'Custom Prompt'}</button>
          ${playBtnHtml(it.prompt, 'Listen to Prompt', 0.94)}
        </div>
      </div>
      ${
        gm.spinCustomOpen
          ? `<div class="gm-filter-panel" style="grid-template-columns:1fr;margin-top:10px">
              <label for="gmSpinCustomPrompt" style="font-size:12px;font-weight:600;color:var(--ink)">Enter Your Own IELTS Speaking Question</label>
              <textarea id="gmSpinCustomPrompt" style="min-height:76px" placeholder="Example: Describe a book or film that changed how you think about something...">${esc(gm.spinCustomPrompt)}</textarea>
              <input id="gmSpinCustomMission" type="text" placeholder="Optional Focus Mission (e.g., Use 1 past contrast + 1 concrete example)" value="${esc(gm.spinCustomMission)}" />
              <div class="row" style="justify-content:flex-end">
                <button type="button" class="btn-sm" data-spin-custom-toggle="1">Cancel</button>
                <button type="button" class="btn-sm p" data-spin-custom-apply="1">${icon('check', 14)} Use Custom Prompt</button>
              </div>
            </div>`
          : ''
      }
      <p class="q">${esc(it.prompt)}</p>
      <div class="coach-box"><b>Bonus Mission:</b> ${esc(it.mission)}<br><b>Useful Formula:</b> <code>${esc(it.formula)}</code></div>
      <div class="row" style="margin-top:10px">
        <button type="button" class="${gm.spinRecOn ? 'danger' : 'p'}" data-spin-rec="1">${icon(gm.spinRecOn ? 'square' : 'mic', 15)} ${gm.spinRecOn ? 'Stop Recording' : gm.spinAudioBase64 ? 'Re-record Answer' : 'Record Spoken Answer'}</button>
        ${
          hasSamples
            ? `<button type="button" data-spin-model="1">${icon('book-open', 15)} ${gm.spinShowModel ? 'Hide Band Samples (6.0–9.0)' : 'Compare Band Samples (6.0–9.0)'}</button>`
            : `<span class="m" style="font-size:12px">Submit or speak to get Band ${esc(gm.targetBand)} feedback.</span>`
        }
      </div>
      ${gm.spinClipUrl ? `<audio controls src="${esc(gm.spinClipUrl)}"></audio>` : ''}
      <textarea id="gmSpinDraft" style="min-height:95px;margin-top:10px" placeholder="Or quickly type your 2-3 sentence spoken answer here before the timer ends...">${esc(gm.spinDraft)}</textarea>
      <div class="row-between" style="margin-top:10px">
        <div class="row">
          <button type="button" data-gm-builtin="1" title="Load a different built-in prompt">${icon('dice', 15)} Spin Built-in</button>
          <button type="button" data-gm-ai="1" title="Generate a brand-new random prompt with AI" ${gm.busy ? 'disabled' : ''}>${gm.busy ? `${spinnerHtml('spinner-sm')} Generating...` : `${icon('sparkles', 15)} Random AI Prompt`}</button>
        </div>
        <button type="button" class="p" data-spin-review="1" ${gm.busy ? 'disabled' : ''}>${gm.busy ? `${spinnerHtml('spinner-sm')} Evaluating...` : `Get AI Quick Feedback ${icon('arrow-right', 15)}`}</button>
      </div>
    </div>
    ${hasSamples && gm.spinShowModel ? bandSamplesCardHtml(it.samplesByBand, 'Sample Answers by Band Level (6.0 – 9.0)') : ''}
    ${gm.spinReport ? renderReviewCard(gm.spinReport, `${it.part} · 30s Idea Spin Feedback`, { modeLabel: 'IELTS Speaking Quick Check' }) : ''}`;
  }

  function gapFillHtml() {
    const p = gm.gapPuzzle;
    if (!p) return '';
    const usedTileIds = new Set(Object.values(gm.gapPlaced));
    const blanksByIdx = new Map((p.blanks || []).map((b) => [Number(b.index), b]));
    const visHtml = p.visual ? renderTask1Visual(p.visual, p.sourceLabel || 'Practice Exercise', []) : '';

    const proseHtml = esc(p.text_with_blanks || '')
      .replace(/\n\n/g, '</p><p class="gm-prose">')
      .replace(/\{\{(\d+)\}\}/g, (_m, rawIdx) => {
        const idx = Number(rawIdx);
        const tileId = gm.gapPlaced[idx];
        const tile = gm.gapTiles.find((t) => t.id === tileId);
        const expected = blanksByIdx.get(idx)?.answer || '';
        const isCorrect = gm.gapChecked && tile && tile.word.toLowerCase() === expected.toLowerCase();
        const isWrong = gm.gapChecked && (!tile || tile.word.toLowerCase() !== expected.toLowerCase());
        const cls = ['gm-blank', tile ? 'filled' : '', gm.gapActiveBlank === idx ? 'active' : '', isCorrect ? 'ok' : '', isWrong ? 'bad' : '']
          .filter(Boolean)
          .join(' ');
        return `<button type="button" class="${cls}" draggable="${tile ? 'true' : 'false'}" data-blank="${idx}">${tile ? esc(tile.word) : `Gap ${idx + 1}`}</button>`;
      });

    const bankHtml = gm.gapTiles
      .map((t) => {
        const used = usedTileIds.has(t.id);
        return `<button type="button" class="gm-chip ${used ? 'used' : ''}" draggable="${used ? 'false' : 'true'}" data-tile="${esc(t.id)}" ${used ? 'disabled' : ''}>${esc(t.word)}</button>`;
      })
      .join('');

    let resultHtml = '';
    if (gm.gapChecked) {
      const total = (p.blanks || []).length;
      const correctCount = (p.blanks || []).filter((b) => {
        const tile = gm.gapTiles.find((t) => t.id === gm.gapPlaced[b.index]);
        return tile && tile.word.toLowerCase() === String(b.answer || '').toLowerCase();
      }).length;
      const expRows = (p.blanks || [])
        .map((b) => {
          const tile = gm.gapTiles.find((t) => t.id === gm.gapPlaced[b.index]);
          const ok = tile && tile.word.toLowerCase() === String(b.answer || '').toLowerCase();
          return `<tr><td>Gap ${b.index + 1}</td><td class="${ok ? 'ok' : 'del'}">${esc(tile?.word || '(empty)')}</td><td><b>${esc(b.answer)}</b> ${playBtnHtml(b.answer, 'Play', 0.9)}</td><td>${esc(b.explanation || '')}</td></tr>`;
        })
        .join('');
      resultHtml = `<div class="card"><div class="coach-box"><b>Result: ${correctCount}/${total} correct!</b></div><table class="rpt-tbl"><thead><tr><th>Gap</th><th>Your Choice</th><th>Correct Answer</th><th>Why It Fits</th></tr></thead><tbody>${expRows}</tbody></table></div>${bandSamplesCardHtml(p.samples_by_band, 'Compare Style by Band (6.0 – 9.0)')}`;
    }

    return `${gameToolbarHtml('Model Answer Word-Bridge Puzzle')}
    <div class="card">
      <div class="row-between"><span class="pill">${esc(p.part)} · ${esc(p.title || p.subType)} · Band ${esc(p.targetBand || gm.targetBand)}</span><span class="m">Drag words into the boxes, or tap a word to fill the next blank.</span></div>
      <p class="q" style="font-size:16px">${esc(p.question || '')}</p>
      ${visHtml}
      <div class="gm-puzzle-wrap">
        <div class="gm-prose-box"><p class="gm-prose">${proseHtml}</p></div>
        <div class="gm-bank"><div class="lbl" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--m);margin-bottom:8px">Word Bank</div><div class="gm-bank-list">${bankHtml}</div></div>
      </div>
      <div class="row-between" style="margin-top:14px"><button type="button" data-gap-reset="1">${icon('rotate-ccw', 14)} Reset Blanks</button><button type="button" class="p" data-gap-check="1">${icon('check', 15)} Check Answers</button></div>
    </div>${resultHtml}`;
  }

  function orderScrambleHtml() {
    const p = gm.orderPuzzle;
    if (!p) return '';
    const visHtml = p.visual ? renderTask1Visual(p.visual, p.sourceLabel || 'Cohesion Exercise', []) : '';
    const correctOrder = p.items || [];
    const cardsHtml = gm.orderItems
      .map((item, idx) => {
        const expected = correctOrder[idx];
        const isOk = gm.orderChecked && expected && expected.id === item.id;
        const isBad = gm.orderChecked && (!expected || expected.id !== item.id);
        return `<div class="gm-ord-card ${isOk ? 'ok-box' : isBad ? 'rev-box' : ''}">
          <div class="row-between"><span class="pill">Position ${idx + 1}${gm.orderChecked ? ` · ${esc(item.role)}` : ''}</span><div class="row"><button type="button" class="btn-sm" data-ord-up="${idx}" ${idx === 0 || gm.orderChecked ? 'disabled' : ''}>${icon('arrow-up', 13)} Up</button><button type="button" class="btn-sm" data-ord-dn="${idx}" ${idx === gm.orderItems.length - 1 || gm.orderChecked ? 'disabled' : ''}>${icon('arrow-down', 13)} Down</button></div></div>
          <p class="rpt-qa-txt" style="margin-top:8px">${esc(item.text)}</p>
          ${gm.orderChecked && item.note ? `<div class="m" style="margin-top:6px"><b>Why here:</b> ${esc(item.note)}</div>` : ''}
        </div>`;
      })
      .join('');
    const correctCount = gm.orderChecked ? gm.orderItems.filter((it, idx) => correctOrder[idx]?.id === it.id).length : 0;

    return `${gameToolbarHtml('Cohesion & Order Scramble')}
    <div class="card">
      <div class="row-between"><span class="pill">${esc(p.part)} · ${esc(p.title || p.subType)} · Band ${esc(p.targetBand || gm.targetBand)}</span><span class="m">Arrange the blocks from top (1) to bottom in logical order.</span></div>
      <p class="q" style="font-size:16px">${esc(p.question || '')}</p>
      ${visHtml}
      <div style="margin-top:12px">${cardsHtml}</div>
      ${gm.orderChecked ? `<div class="coach-box"><b>Order Score: ${correctCount}/${correctOrder.length} in the right position.</b></div>` : ''}
      <div class="row-between" style="margin-top:14px"><div class="row"><button type="button" data-ord-shuffle="1">${icon('rotate-ccw', 14)} Reshuffle</button>${gm.orderChecked ? '<button type="button" data-ord-solve="1">Show Correct Order</button>' : ''}</div><button type="button" class="p" data-ord-check="1" ${gm.orderChecked ? 'disabled' : ''}>${icon('check', 15)} Check Order</button></div>
    </div>`;
  }

  function upgradeSpotHtml() {
    const p = gm.upgradePuzzle;
    const rounds = p?.rounds || [];
    const round = rounds[gm.upgradeIdx];
    if (!round) return '';
    const optsHtml = (round.options || [])
      .map((opt, idx) => {
        const isSel = gm.upgradeChoice === idx;
        const isOk = gm.upgradeChecked && idx === round.correct_index;
        const isBad = gm.upgradeChecked && isSel && idx !== round.correct_index;
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''} ${isOk ? 'ok-box' : isBad ? 'rev-box' : ''}" data-upg-pick="${idx}" ${gm.upgradeChecked ? 'disabled' : ''}>
          <div class="row-between"><b>Option ${idx + 1}</b>${isOk ? `<span class="pill ok">${icon('check', 13)} Target Band</span>` : isBad ? `<span class="pill del">${icon('x', 13)} Trap</span>` : ''}</div>
          <div style="margin-top:6px;font-size:14.5px">${esc(opt)}</div>
        </button>`;
      })
      .join('');

    return `${gameToolbarHtml('Spot & Upgrade Errors')}
    <div class="card">
      <div class="row-between"><span class="pill">${esc(p.part)} · Round ${gm.upgradeIdx + 1}/${rounds.length} · Target Band ${esc(p.targetBand || gm.targetBand)}</span><span class="m">Spot the grammar/collocation flaw and pick the accurate upgrade.</span></div>
      <div class="coach-box" style="margin-top:12px"><div class="lbl" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--bad)">Band 5.5 Sentence</div><div style="font-size:16px;font-weight:600;margin-top:4px">${esc(round.flawed_sentence)}</div></div>
      <div class="pr-opt-grid" style="grid-template-columns:1fr;margin-top:12px">${optsHtml}</div>
      ${gm.upgradeChecked ? `<div class="pr-sec-fb ${gm.upgradeChoice === round.correct_index ? 'ok-box' : 'rev-box'}"><div class="row" style="gap:6px">${icon(gm.upgradeChoice === round.correct_index ? 'check' : 'x', 15)}<b>${gm.upgradeChoice === round.correct_index ? 'Correct Upgrade!' : 'Check the formula below:'}</b></div><div style="margin-top:6px"><b>Formula:</b> <code>${esc(round.formula || '')}</code></div><p class="rpt-qa-txt" style="margin-top:6px">${esc(round.explanation || '')}</p></div>` : ''}
      <div class="row-between" style="margin-top:14px"><span class="m"></span>${gm.upgradeChecked ? `<button type="button" class="p" data-upg-next="1">${gm.upgradeIdx < rounds.length - 1 ? 'Next Round' : 'Play New Challenge'} ${icon('arrow-right', 15)}</button>` : `<button type="button" class="p" data-upg-check="1" ${gm.upgradeChoice === null ? 'disabled' : ''}>${icon('check', 15)} Check Answer</button>`}</div>
    </div>`;
  }

  function render() {
    if (!container) return;
    const statusHtml = gm.busy
      ? loadingCardHtml('Generating AI game / evaluating response...', `Calibrating challenge to Target Band ${gm.targetBand}.`)
      : gm.error
        ? `<div class="card del">${esc(gm.error)}</div>`
        : '';

    let html = '';
    if (gm.view === 'hub') html = hubHtml();
    else if (gm.view === 'collocation_match') html = collocationMatchHtml();
    else if (gm.view === 'register_duel') html = registerDuelHtml();
    else if (gm.view === 'overview_hunter') html = overviewHunterHtml();
    else if (gm.view === 'speaking_spin') html = speakingSpinHtml();
    else if (gm.view === 'gap_fill') html = gapFillHtml();
    else if (gm.view === 'order_scramble') html = orderScrambleHtml();
    else if (gm.view === 'upgrade_spot') html = upgradeSpotHtml();

    container.innerHTML = statusHtml + html;
    syncResponsiveMenus(container);
    bindEvents();
  }

  function placeTileInBlank(blankIdx, tileId) {
    if (gm.gapChecked || !tileId) return;
    for (const [k, v] of Object.entries(gm.gapPlaced)) {
      if (v === tileId) delete gm.gapPlaced[k];
    }
    gm.gapPlaced[blankIdx] = tileId;
    gm.gapActiveBlank = null;
    render();
  }

  async function toggleSpinRecording() {
    if (gm.spinRecOn && gm.spinRec) {
      gm.spinRec.stop();
      return;
    }
    try {
      if (!gm.spinMicStream) {
        gm.spinMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const chosen = mimes.find((m) => MediaRecorder.isTypeSupported(m));
      const rec = chosen ? new MediaRecorder(gm.spinMicStream, { mimeType: chosen }) : new MediaRecorder(gm.spinMicStream);
      gm.spinRec = rec;
      gm.spinChunks = [];
      gm.spinRecOn = true;
      rec.ondataavailable = (e) => {
        if (e.data?.size) gm.spinChunks.push(e.data);
      };
      rec.onstop = async () => {
        gm.spinRecOn = false;
        if (gm.spinChunks.length) {
          const { finalBlob, audioMimeType, audioBase64 } = await convertRecordedChunks(gm.spinChunks, rec.mimeType);
          if (gm.spinClipUrl) URL.revokeObjectURL(gm.spinClipUrl);
          gm.spinClipUrl = URL.createObjectURL(finalBlob);
          gm.spinAudioBase64 = audioBase64;
          gm.spinAudioMime = audioMimeType;
        }
        render();
      };
      rec.start();
      render();
    } catch (e) {
      gm.error = `Microphone error: ${e.message}`;
      render();
    }
  }

  async function reviewSpinResponse() {
    const draftEl = container.querySelector('#gmSpinDraft');
    if (draftEl) gm.spinDraft = draftEl.value;
    if (!gm.spinAudioBase64 && gm.spinDraft.trim().split(/\s+/).filter(Boolean).length < 5) {
      gm.error = 'Record your spoken answer or type at least 5 words first.';
      render();
      return;
    }
    stopTimer();
    gm.busy = true;
    gm.error = '';
    render();
    try {
      const res = await api.reviewSingle({
        type: 'speaking',
        part: gm.spinItem?.part || 'Part 1',
        targetBand: gm.targetBand,
        question: `${gm.spinItem?.prompt} (Bonus mission: ${gm.spinItem?.mission})`,
        response: gm.spinDraft,
        audioBase64: gm.spinAudioBase64 || undefined,
        audioMimeType: gm.spinAudioMime || undefined,
      });
      gm.spinReport = res;
      gm.score += 20;
      gm.solved++;
      gm.streak++;
    } catch (e) {
      gm.error = `AI feedback error: ${e.message}`;
    } finally {
      gm.busy = false;
      render();
    }
  }

  function bindEvents() {
    const hubBandEl = container.querySelector('#gmHubBand');
    const hubTopicEl = container.querySelector('#gmHubTopic');
    if (hubBandEl) hubBandEl.onchange = () => { gm.targetBand = hubBandEl.value; };
    if (hubTopicEl) hubTopicEl.onchange = () => { gm.selectedTopic = hubTopicEl.value; };

    container.querySelectorAll('[data-sample-band]').forEach((btn) => {
      btn.onclick = () => {
        gm.sampleTabBand = btn.dataset.sampleBand;
        render();
      };
    });

    container.querySelectorAll('[data-hub-cat]').forEach((btn) => {
      btn.onclick = () => {
        gm.hubCategory = btn.dataset.hubCat;
        render();
      };
    });
    container.querySelectorAll('[data-hub-wrpart]').forEach((btn) => {
      btn.onclick = () => {
        gm.hubWrPart = btn.dataset.hubWrpart;
        render();
      };
    });
    container.querySelectorAll('[data-gm-filters]').forEach((btn) => {
      btn.onclick = () => {
        gm.showFilters = !gm.showFilters;
        render();
      };
    });

    container.querySelectorAll('[data-open-game]').forEach((btn) => {
      btn.onclick = () => openGame(btn.dataset.openGame);
    });
    container.querySelectorAll('[data-cat-play]').forEach((btn) => {
      btn.onclick = () => openGame(btn.dataset.catPlay, { part: btn.dataset.part, subType: btn.dataset.sub });
    });
    container.querySelectorAll('[data-gm-back]').forEach((btn) => {
      btn.onclick = () => {
        setFocusMode(false);
        stopTimer();
        stopSpinMedia();
        gm.view = 'hub';
        gm.error = '';
        render();
      };
    });

    const partEl = container.querySelector('#gmPart');
    const subEl = container.querySelector('#gmSub');
    const bandEl = container.querySelector('#gmBand');
    const topicEl = container.querySelector('#gmTopic');
    if (partEl) {
      partEl.onchange = () => {
        gm.selectedPart = partEl.value;
        const subs = isSpeaking
          ? SPEAKING_CATEGORIES
          : (getSubtypes() || FALLBACK_WRITING_SUBTYPES)[gm.selectedPart] || [];
        gm.selectedSubType = subs[0]?.id || '';
        openGame(gm.view);
      };
    }
    if (subEl) subEl.onchange = () => { gm.selectedSubType = subEl.value; };
    if (bandEl) {
      bandEl.onchange = () => {
        gm.targetBand = bandEl.value;
        syncSampleTab(gm.spinItem?.samplesByBand || gm.ovPuzzle?.samples_by_band || gm.gapPuzzle?.samples_by_band);
        render();
      };
    }
    if (topicEl) topicEl.onchange = () => { gm.selectedTopic = topicEl.value; };
    container.querySelectorAll('[data-gm-builtin]').forEach((btn) => { btn.onclick = () => openGame(gm.view); });
    container.querySelectorAll('[data-gm-ai]').forEach((btn) => { btn.onclick = generateAiGame; });

    // 1. Collocation match
    container.querySelectorAll('[data-col-l]').forEach((btn) => {
      btn.onclick = () => {
        gm.colSelLeft = btn.dataset.colL;
        gm.colWrongFlash = null;
        render();
      };
    });
    container.querySelectorAll('[data-col-r]').forEach((btn) => {
      btn.onclick = () => {
        if (!gm.colSelLeft) return;
        const rightId = btn.dataset.colR;
        if (rightId === gm.colSelLeft) {
          gm.colMatched.add(rightId);
          gm.colSelLeft = null;
          gm.score += 15;
          gm.streak++;
          if (gm.colMatched.size === (gm.colSet?.pairs || []).length) {
            stopTimer();
            gm.score += Math.max(5, gm.timerRem);
            gm.solved++;
          }
          render();
        } else {
          gm.colWrongFlash = rightId;
          gm.streak = 0;
          render();
        }
      };
    });

    // 2. Register duel
    container.querySelectorAll('[data-reg-pick]').forEach((btn) => {
      btn.onclick = () => {
        if (gm.regChecked || gm.regDone) return;
        const idx = Number(btn.dataset.regPick);
        gm.regChoice = idx;
        gm.regChecked = true;
        const r = gm.regSet?.rounds?.[gm.regIdx];
        if (r && idx === r.correct_index) {
          const mult = Math.min(3, 1 + Math.floor(gm.streak / 2));
          gm.score += 10 * mult;
          gm.streak++;
        } else {
          gm.streak = 0;
        }
        render();
      };
    });
    container.querySelectorAll('[data-reg-next]').forEach((btn) => {
      btn.onclick = () => {
        const rounds = gm.regSet?.rounds || [];
        if (gm.regIdx < rounds.length - 1) {
          gm.regIdx++;
          gm.regChoice = null;
          gm.regChecked = false;
          render();
        } else {
          stopTimer();
          gm.regDone = true;
          gm.solved++;
          render();
        }
      };
    });

    // 3. Overview Hunter
    container.querySelectorAll('[data-ov-pick]').forEach((btn) => {
      btn.onclick = () => {
        gm.ovChoice = Number(btn.dataset.ovPick);
        render();
      };
    });
    container.querySelectorAll('[data-ov-check]').forEach((btn) => {
      btn.onclick = () => {
        if (gm.ovChoice === null || gm.ovChecked) return;
        gm.ovChecked = true;
        if (gm.ovChoice === gm.ovPuzzle?.correct_index) {
          gm.score += 20;
          gm.streak++;
          gm.solved++;
        } else {
          gm.streak = 0;
        }
        render();
      };
    });

    // 4. Speaking 30s Spin
    const spinDraftEl = container.querySelector('#gmSpinDraft');
    if (spinDraftEl) spinDraftEl.oninput = () => { gm.spinDraft = spinDraftEl.value; };
    const customPromptEl = container.querySelector('#gmSpinCustomPrompt');
    const customMissionEl = container.querySelector('#gmSpinCustomMission');
    if (customPromptEl) customPromptEl.oninput = () => { gm.spinCustomPrompt = customPromptEl.value; };
    if (customMissionEl) customMissionEl.oninput = () => { gm.spinCustomMission = customMissionEl.value; };
    container.querySelectorAll('[data-spin-custom-toggle]').forEach((btn) => {
      btn.onclick = () => {
        if (spinDraftEl) gm.spinDraft = spinDraftEl.value;
        gm.spinCustomOpen = !gm.spinCustomOpen;
        gm.error = '';
        render();
      };
    });
    container.querySelectorAll('[data-spin-custom-apply]').forEach((btn) => {
      btn.onclick = () => {
        const text = (customPromptEl ? customPromptEl.value : gm.spinCustomPrompt).trim();
        const missionText = (customMissionEl ? customMissionEl.value : gm.spinCustomMission).trim();
        if (!text) {
          gm.error = 'Please enter a speaking prompt before applying.';
          render();
          return;
        }
        gm.error = '';
        gm.spinCustomPrompt = text;
        gm.spinCustomMission = missionText;
        initSpeakingSpin({
          id: `custom_spin_${Date.now()}`,
          isCustom: true,
          part: gm.selectedPart,
          prompt: text,
          mission:
            missionText ||
            `Target Band ${gm.targetBand}: include 1 contrast or hedging marker + 1 specific example.`,
          timeSec: gm.selectedPart === 'Part 1' ? 30 : gm.selectedPart === 'Part 2' ? 35 : 40,
          formula: 'Direct answer -> Reason why -> Concrete example or nuance.',
          samplesByBand: {},
        });
        render();
      };
    });
    container.querySelectorAll('[data-spin-rec]').forEach((btn) => { btn.onclick = toggleSpinRecording; });
    container.querySelectorAll('[data-spin-model]').forEach((btn) => {
      btn.onclick = () => {
        if (spinDraftEl) gm.spinDraft = spinDraftEl.value;
        gm.spinShowModel = !gm.spinShowModel;
        render();
      };
    });
    container.querySelectorAll('[data-spin-review]').forEach((btn) => { btn.onclick = reviewSpinResponse; });

    // 5. Gap fill
    let draggedTileId = '';
    container.querySelectorAll('[data-tile]').forEach((chip) => {
      chip.ondragstart = (e) => {
        draggedTileId = chip.dataset.tile;
        e.dataTransfer?.setData('text/plain', draggedTileId);
      };
      chip.onclick = () => {
        if (gm.gapChecked) return;
        const blanks = gm.gapPuzzle?.blanks || [];
        const target = gm.gapActiveBlank !== null ? gm.gapActiveBlank : blanks.find((b) => !gm.gapPlaced[b.index])?.index;
        if (target !== undefined && target !== null) placeTileInBlank(target, chip.dataset.tile);
      };
    });
    container.querySelectorAll('[data-blank]').forEach((blankBtn) => {
      const idx = Number(blankBtn.dataset.blank);
      blankBtn.ondragstart = (e) => {
        const tid = gm.gapPlaced[idx];
        if (!tid) return;
        draggedTileId = tid;
        e.dataTransfer?.setData('text/plain', tid);
      };
      blankBtn.ondragover = (e) => {
        e.preventDefault();
        blankBtn.classList.add('active');
      };
      blankBtn.ondragleave = () => { if (gm.gapActiveBlank !== idx) blankBtn.classList.remove('active'); };
      blankBtn.ondrop = (e) => {
        e.preventDefault();
        const tid = e.dataTransfer?.getData('text/plain') || draggedTileId;
        placeTileInBlank(idx, tid);
      };
      blankBtn.onclick = () => {
        if (gm.gapChecked) return;
        if (gm.gapPlaced[idx]) {
          delete gm.gapPlaced[idx];
          gm.gapActiveBlank = idx;
          render();
        } else {
          gm.gapActiveBlank = gm.gapActiveBlank === idx ? null : idx;
          render();
        }
      };
    });
    container.querySelectorAll('[data-gap-reset]').forEach((btn) => {
      btn.onclick = () => {
        gm.gapPlaced = {};
        gm.gapActiveBlank = null;
        gm.gapChecked = false;
        render();
      };
    });
    container.querySelectorAll('[data-gap-check]').forEach((btn) => {
      btn.onclick = () => {
        if (gm.gapChecked) return;
        gm.gapChecked = true;
        const blanks = gm.gapPuzzle?.blanks || [];
        const correct = blanks.filter((b) => {
          const t = gm.gapTiles.find((x) => x.id === gm.gapPlaced[b.index]);
          return t && t.word.toLowerCase() === String(b.answer || '').toLowerCase();
        }).length;
        gm.score += correct * 10;
        if (correct === blanks.length && blanks.length > 0) {
          gm.streak++;
          gm.solved++;
        } else gm.streak = 0;
        render();
      };
    });

    // 6. Order scramble
    container.querySelectorAll('[data-ord-up]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.ordUp);
        if (i > 0) {
          [gm.orderItems[i - 1], gm.orderItems[i]] = [gm.orderItems[i], gm.orderItems[i - 1]];
          render();
        }
      };
    });
    container.querySelectorAll('[data-ord-dn]').forEach((btn) => {
      btn.onclick = () => {
        const i = Number(btn.dataset.ordDn);
        if (i < gm.orderItems.length - 1) {
          [gm.orderItems[i + 1], gm.orderItems[i]] = [gm.orderItems[i], gm.orderItems[i + 1]];
          render();
        }
      };
    });
    container.querySelectorAll('[data-ord-shuffle]').forEach((btn) => {
      btn.onclick = () => {
        initOrderPuzzle(gm.orderPuzzle);
        render();
      };
    });
    container.querySelectorAll('[data-ord-solve]').forEach((btn) => {
      btn.onclick = () => {
        gm.orderItems = [...(gm.orderPuzzle?.items || [])];
        render();
      };
    });
    container.querySelectorAll('[data-ord-check]').forEach((btn) => {
      btn.onclick = () => {
        gm.orderChecked = true;
        const expected = gm.orderPuzzle?.items || [];
        const correct = gm.orderItems.filter((it, idx) => expected[idx]?.id === it.id).length;
        gm.score += correct * 10;
        if (correct === expected.length && expected.length > 0) {
          gm.streak++;
          gm.solved++;
        } else gm.streak = 0;
        render();
      };
    });

    // 7. Upgrade spot
    container.querySelectorAll('[data-upg-pick]').forEach((btn) => {
      btn.onclick = () => {
        gm.upgradeChoice = Number(btn.dataset.upgPick);
        render();
      };
    });
    container.querySelectorAll('[data-upg-check]').forEach((btn) => {
      btn.onclick = () => {
        if (gm.upgradeChoice === null) return;
        gm.upgradeChecked = true;
        const round = gm.upgradePuzzle?.rounds?.[gm.upgradeIdx];
        if (round && gm.upgradeChoice === round.correct_index) {
          gm.score += 15;
          gm.streak++;
        } else gm.streak = 0;
        render();
      };
    });
    container.querySelectorAll('[data-upg-next]').forEach((btn) => {
      btn.onclick = () => {
        const rounds = gm.upgradePuzzle?.rounds || [];
        if (gm.upgradeIdx < rounds.length - 1) {
          gm.upgradeIdx++;
          gm.upgradeChoice = null;
          gm.upgradeChecked = false;
          render();
        } else {
          gm.solved++;
          openGame('upgrade_spot');
        }
      };
    });
  }

  return {
    render,
    deactivate: () => {
      setFocusMode(false);
      stopTimer();
      stopSpinMedia();
    },
  };
}
