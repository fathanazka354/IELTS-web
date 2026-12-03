import { esc } from './utils.js';
import { api } from './api.js';
import { playBtnHtml } from './audio.js';
import { renderTask1Visual } from './charts.js';
import {
  BUILTIN_GAP_FILL_PUZZLES,
  BUILTIN_ORDER_PUZZLES,
  BUILTIN_UPGRADE_CHALLENGES,
} from './writingGamesData.js';

const FALLBACK_SUBTYPES = {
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

export function createWritingGamesModule({
  container,
  getSubtypes = () => FALLBACK_SUBTYPES,
  getTopics = () => [],
  onLaunchCategory = () => {},
}) {
  const gm = {
    view: 'hub', // 'hub' | 'gap_fill' | 'order_scramble' | 'upgrade_spot'
    selectedPart: 'Task 1',
    selectedSubType: 'process',
    selectedTopic: 'random',
    score: 0,
    streak: 0,
    solved: 0,
    busy: false,
    error: '',

    // Gap-fill state
    gapPuzzle: null,
    gapTiles: [],
    gapPlaced: {}, // blankIdx -> tileId
    gapActiveBlank: null,
    gapChecked: false,

    // Order-scramble state
    orderPuzzle: null,
    orderItems: [],
    orderChecked: false,

    // Upgrade-spot state
    upgradePuzzle: null,
    upgradeIdx: 0,
    upgradeChoice: null,
    upgradeChecked: false,
  };

  function initGapPuzzle(puzzle) {
    gm.gapPuzzle = puzzle;
    const rawWords = [
      ...(puzzle.blanks || []).map((b) => b.answer),
      ...(puzzle.distractors || []),
    ].filter(Boolean);
    gm.gapTiles = shuffle(rawWords).map((word, idx) => ({ id: `t_${idx}`, word }));
    gm.gapPlaced = {};
    gm.gapActiveBlank = null;
    gm.gapChecked = false;
  }

  function initOrderPuzzle(puzzle) {
    gm.orderPuzzle = puzzle;
    const items = [...(puzzle.items || [])];
    gm.orderItems = shuffle(items);
    if (gm.orderItems.every((it, idx) => it.id === items[idx].id) && gm.orderItems.length > 1) {
      [gm.orderItems[0], gm.orderItems[1]] = [gm.orderItems[1], gm.orderItems[0]];
    }
    gm.orderChecked = false;
  }

  function initUpgradePuzzle(puzzle) {
    gm.upgradePuzzle = puzzle;
    gm.upgradeIdx = 0;
    gm.upgradeChoice = null;
    gm.upgradeChecked = false;
  }

  function pickBuiltin(list, subType) {
    const matching = list.filter((p) => p.subType === subType);
    const pool = matching.length ? matching : list;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function openGame(gameType, { part, subType } = {}) {
    if (part) gm.selectedPart = part;
    if (subType) gm.selectedSubType = subType;
    gm.view = gameType;
    gm.error = '';

    if (gameType === 'gap_fill') {
      initGapPuzzle(pickBuiltin(BUILTIN_GAP_FILL_PUZZLES, gm.selectedSubType));
    } else if (gameType === 'order_scramble') {
      initOrderPuzzle(pickBuiltin(BUILTIN_ORDER_PUZZLES, gm.selectedSubType));
    } else if (gameType === 'upgrade_spot') {
      initUpgradePuzzle(pickBuiltin(BUILTIN_UPGRADE_CHALLENGES, gm.selectedSubType));
    }
    render();
  }

  async function generateAiPuzzle() {
    gm.busy = true;
    gm.error = '';
    render();
    try {
      const p = await api.generateWritingGame({
        part: gm.selectedPart,
        subType: gm.selectedSubType,
        topic: gm.selectedTopic,
        gameType: gm.view,
      });
      if (gm.view === 'gap_fill') initGapPuzzle(p);
      else if (gm.view === 'order_scramble') initOrderPuzzle(p);
      else if (gm.view === 'upgrade_spot') initUpgradePuzzle(p);
    } catch (e) {
      gm.error = `Could not generate AI puzzle (${e.message}). You can keep playing the built-in puzzle.`;
    } finally {
      gm.busy = false;
      render();
    }
  }

  function statsBarHtml() {
    return `<div class="gm-stats no-print">
      <span class="pill">Score: <b>${gm.score}</b></span>
      <span class="pill">Streak: <b>${gm.streak}</b> 🔥</span>
      <span class="pill">Puzzles Solved: <b>${gm.solved}</b></span>
    </div>`;
  }

  function hubHtml() {
    const subs = getSubtypes() || FALLBACK_SUBTYPES;
    const renderCards = (partName, list) =>
      (list || [])
        .map((cat) => {
          const isSel = gm.selectedPart === partName && gm.selectedSubType === cat.id;
          return `<div class="gm-cat-card ${isSel ? 'on' : ''}">
            <div class="gm-cat-title">${esc(cat.label)}</div>
            <div class="m" style="margin:4px 0 10px">${esc(cat.desc)}</div>
            <div class="row" style="gap:6px">
              <button type="button" class="p" data-cat-go="practice" data-part="${esc(partName)}" data-sub="${esc(cat.id)}">Guided Practice</button>
              <button type="button" data-cat-go="sim" data-part="${esc(partName)}" data-sub="${esc(cat.id)}">Simulation</button>
              <button type="button" data-cat-go="gap_fill" data-part="${esc(partName)}" data-sub="${esc(cat.id)}">Play Puzzle</button>
            </div>
          </div>`;
        })
        .join('');

    return `<div class="card">
      <div class="row-between">
        <div>
          <h2 class="card-title">Writing Categories &amp; Interactive Mini-Games</h2>
          <p class="m" style="margin:0">Pick a specific Writing Task 1 / Task 2 category to practice, or play interactive puzzles to master linking, structure, and Band 8+ collocations without fatigue.</p>
        </div>
        ${statsBarHtml()}
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">Interactive Writing Mini-Games</h3>
      <p class="m" style="margin:0 0 12px">Choose a game mode below — play instant curated Band 8.5+ puzzles or generate unlimited AI puzzles.</p>
      <div class="gm-games-grid">
        <button type="button" class="pr-opt-card" data-open-game="gap_fill">
          <b>🧩 1. Model Answer Word-Bridge Puzzle</b>
          <span class="m" style="margin-top:4px">Drag or tap missing linking words, sequencing connectors, and academic collocations into a Band 8.5+ model answer (with chart/diagram).</span>
        </button>
        <button type="button" class="pr-opt-card" data-open-game="order_scramble">
          <b>🧱 2. Cohesion &amp; Paragraph Order Scramble</b>
          <span class="m" style="margin-top:4px">Reorder shuffled sentences/paragraphs (Introduction, Overview, Body) into a logical Band 8.5+ flow.</span>
        </button>
        <button type="button" class="pr-opt-card" data-open-game="upgrade_spot">
          <b>⚡ 3. Spot &amp; Upgrade Band 5.5 → 8.5</b>
          <span class="m" style="margin-top:4px">Fix subtle preposition, grammar, and collocation traps in quick rounds and learn the exact X + Y formula.</span>
        </button>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">Writing Task 1 — Choose Chart / Diagram Category</h3>
      <div class="gm-cat-grid">${renderCards('Task 1', subs['Task 1'])}</div>
    </div>

    <div class="card">
      <h3 class="card-title">Writing Task 2 — Choose Essay Category</h3>
      <div class="gm-cat-grid">${renderCards('Task 2', subs['Task 2'])}</div>
    </div>`;
  }

  function gameToolbarHtml(title) {
    const subs = (getSubtypes() || FALLBACK_SUBTYPES)[gm.selectedPart] || [];
    const topics = getTopics() || [];
    return `<div class="card no-print">
      <div class="row-between">
        <div class="row">
          <button type="button" class="ghost" data-gm-back="1">← All Categories &amp; Games</button>
          <b>${esc(title)}</b>
        </div>
        ${statsBarHtml()}
      </div>
      <div class="row" style="margin-top:10px">
        <select id="gmPart">
          <option value="Task 1" ${gm.selectedPart === 'Task 1' ? 'selected' : ''}>Task 1</option>
          <option value="Task 2" ${gm.selectedPart === 'Task 2' ? 'selected' : ''}>Task 2</option>
        </select>
        <select id="gmSub">
          ${subs.map((s) => `<option value="${esc(s.id)}" ${gm.selectedSubType === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
        </select>
        <select id="gmTopic">
          <option value="random" ${gm.selectedTopic === 'random' ? 'selected' : ''}>Topic: Random</option>
          ${topics.map((t) => `<option value="${esc(t)}" ${gm.selectedTopic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
        </select>
        <button type="button" data-gm-builtin="1">Next Built-in Puzzle</button>
        <button type="button" class="p" data-gm-ai="1" ${gm.busy ? 'disabled' : ''}>Generate AI Puzzle</button>
      </div>
    </div>`;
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
        const cls = [
          'gm-blank',
          tile ? 'filled' : '',
          gm.gapActiveBlank === idx ? 'active' : '',
          isCorrect ? 'ok' : '',
          isWrong ? 'bad' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const label = tile ? esc(tile.word) : `Gap ${idx + 1}`;
        return `<button type="button" class="${cls}" draggable="${tile ? 'true' : 'false'}" data-blank="${idx}" title="${tile ? 'Click to remove or drag to move' : 'Click or drop a word here'}">${label}</button>`;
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
        const tid = gm.gapPlaced[b.index];
        const tile = gm.gapTiles.find((t) => t.id === tid);
        return tile && tile.word.toLowerCase() === String(b.answer || '').toLowerCase();
      }).length;

      const expRows = (p.blanks || [])
        .map((b) => {
          const tid = gm.gapPlaced[b.index];
          const tile = gm.gapTiles.find((t) => t.id === tid);
          const ok = tile && tile.word.toLowerCase() === String(b.answer || '').toLowerCase();
          return `<tr>
            <td>Gap ${b.index + 1}</td>
            <td class="${ok ? 'ok' : 'del'}">${esc(tile?.word || '(empty)')}</td>
            <td><b>${esc(b.answer)}</b> ${playBtnHtml(b.answer, '🔊', 0.9)}</td>
            <td>${esc(b.explanation || '')}</td>
          </tr>`;
        })
        .join('');

      resultHtml = `<div class="card">
        <div class="coach-box"><b>Result: ${correctCount}/${total} correct!</b> ${correctCount === total ? 'Excellent Band 8.5+ cohesion & precision!' : 'Review the explanations below and try resetting or playing the next puzzle.'}</div>
        <table class="rpt-tbl"><thead><tr><th>Gap</th><th>Your Choice</th><th>Correct Answer</th><th>Why It Fits</th></tr></thead><tbody>${expRows}</tbody></table>
      </div>`;
    }

    return `${gameToolbarHtml('Model Answer Word-Bridge Puzzle')}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(p.part)} · ${esc(p.title || p.subType)}</span>
        <span class="m">Drag words into the boxes, or tap a word to fill the next blank!</span>
      </div>
      <p class="q" style="font-size:16px">${esc(p.question || '')}</p>
      ${visHtml}
      <div class="gm-puzzle-wrap">
        <div class="gm-prose-box"><p class="gm-prose">${proseHtml}</p></div>
        <div class="gm-bank">
          <div class="lbl" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--m);margin-bottom:8px">Word Bank</div>
          <div class="gm-bank-list">${bankHtml}</div>
        </div>
      </div>
      <div class="row-between" style="margin-top:14px">
        <button type="button" data-gap-reset="1">Reset Blanks</button>
        <button type="button" class="p" data-gap-check="1">Check Answers</button>
      </div>
    </div>
    ${resultHtml}`;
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
          <div class="row-between">
            <span class="pill">Position ${idx + 1}${gm.orderChecked ? ` · ${esc(item.role)}` : ''}</span>
            <div class="row" style="gap:6px">
              <button type="button" data-ord-up="${idx}" ${idx === 0 || gm.orderChecked ? 'disabled' : ''}>↑ Up</button>
              <button type="button" data-ord-dn="${idx}" ${idx === gm.orderItems.length - 1 || gm.orderChecked ? 'disabled' : ''}>↓ Down</button>
            </div>
          </div>
          <p class="rpt-qa-txt" style="margin-top:8px">${esc(item.text)}</p>
          ${gm.orderChecked && item.note ? `<div class="m" style="margin-top:6px"><b>Why here:</b> ${esc(item.note)}</div>` : ''}
        </div>`;
      })
      .join('');

    const correctCount = gm.orderChecked
      ? gm.orderItems.filter((it, idx) => correctOrder[idx]?.id === it.id).length
      : 0;

    return `${gameToolbarHtml('Cohesion & Paragraph Order Scramble')}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(p.part)} · ${esc(p.title || p.subType)}</span>
        <span class="m">Arrange the blocks from top (1) to bottom in logical IELTS order.</span>
      </div>
      <p class="q" style="font-size:16px">${esc(p.question || '')}</p>
      ${visHtml}
      <div style="margin-top:12px">${cardsHtml}</div>
      ${
        gm.orderChecked
          ? `<div class="coach-box"><b>Order Score: ${correctCount}/${correctOrder.length} in the right position.</b> ${correctCount === correctOrder.length ? 'Perfect cohesion & logical progression!' : 'Click "Show Correct Order" or try another puzzle.'}</div>`
          : ''
      }
      <div class="row-between" style="margin-top:14px">
        <div class="row">
          <button type="button" data-ord-shuffle="1">Reshuffle</button>
          ${gm.orderChecked ? '<button type="button" data-ord-solve="1">Show Correct Order</button>' : ''}
        </div>
        <button type="button" class="p" data-ord-check="1" ${gm.orderChecked ? 'disabled' : ''}>Check Order</button>
      </div>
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
        const isCorrect = gm.upgradeChecked && idx === round.correct_index;
        const isWrong = gm.upgradeChecked && isSel && idx !== round.correct_index;
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''} ${isCorrect ? 'ok-box' : isWrong ? 'rev-box' : ''}" data-upg-pick="${idx}" ${gm.upgradeChecked ? 'disabled' : ''}>
          <div class="row-between"><b>Option ${idx + 1}</b>${isCorrect ? '<span class="pill ok">✓ Band 8.5+</span>' : isWrong ? '<span class="pill del">✗ Trap</span>' : ''}</div>
          <div style="margin-top:6px;font-size:14.5px">${esc(opt)}</div>
        </button>`;
      })
      .join('');

    return `${gameToolbarHtml('Spot & Upgrade: Band 5.5 → Band 8.5')}
    <div class="card">
      <div class="row-between">
        <span class="pill">${esc(p.part)} · Round ${gm.upgradeIdx + 1}/${rounds.length}</span>
        <span class="m">Spot the grammar/collocation flaw and pick the Band 8.5+ upgrade.</span>
      </div>
      <div class="coach-box" style="margin-top:12px">
        <div class="lbl" style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--bad)">Band 5.5 Sentence (Needs Upgrade)</div>
        <div style="font-size:16px;font-weight:600;margin-top:4px">${esc(round.flawed_sentence)}</div>
      </div>
      <div class="pr-opt-grid" style="grid-template-columns:1fr;margin-top:12px">${optsHtml}</div>
      ${
        gm.upgradeChecked
          ? `<div class="pr-sec-fb ${gm.upgradeChoice === round.correct_index ? 'ok-box' : 'rev-box'}">
              <b>${gm.upgradeChoice === round.correct_index ? '✓ Correct Upgrade!' : 'Not quite — check the formula below:'}</b>
              <div style="margin-top:6px"><b>Formula:</b> <code>${esc(round.formula || '')}</code></div>
              <p class="rpt-qa-txt" style="margin-top:6px">${esc(round.explanation || '')}</p>
            </div>`
          : ''
      }
      <div class="row-between" style="margin-top:14px">
        <span class="m"></span>
        ${
          gm.upgradeChecked
            ? `<button type="button" class="p" data-upg-next="1">${gm.upgradeIdx < rounds.length - 1 ? 'Next Round →' : 'Play New Challenge →'}</button>`
            : `<button type="button" class="p" data-upg-check="1" ${gm.upgradeChoice === null ? 'disabled' : ''}>Check Answer</button>`
        }
      </div>
    </div>`;
  }

  function render() {
    if (!container) return;
    const statusHtml = gm.busy
      ? '<div class="card m">Generating fresh AI puzzle...</div>'
      : gm.error
        ? `<div class="card del">${esc(gm.error)}</div>`
        : '';

    let html = '';
    if (gm.view === 'hub') html = hubHtml();
    else if (gm.view === 'gap_fill') html = gapFillHtml();
    else if (gm.view === 'order_scramble') html = orderScrambleHtml();
    else if (gm.view === 'upgrade_spot') html = upgradeSpotHtml();

    container.innerHTML = html + statusHtml;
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

  function bindEvents() {
    container.querySelectorAll('[data-open-game]').forEach((btn) => {
      btn.onclick = () => openGame(btn.dataset.openGame);
    });

    container.querySelectorAll('[data-cat-go]').forEach((btn) => {
      btn.onclick = () => {
        const mode = btn.dataset.catGo;
        const part = btn.dataset.part;
        const subType = btn.dataset.sub;
        if (mode === 'gap_fill') {
          openGame('gap_fill', { part, subType });
        } else {
          onLaunchCategory({ targetMode: mode, part, subType });
        }
      };
    });

    container.querySelectorAll('[data-gm-back]').forEach((btn) => {
      btn.onclick = () => {
        gm.view = 'hub';
        gm.error = '';
        render();
      };
    });

    const partEl = container.querySelector('#gmPart');
    const subEl = container.querySelector('#gmSub');
    const topicEl = container.querySelector('#gmTopic');
    if (partEl) {
      partEl.onchange = () => {
        gm.selectedPart = partEl.value;
        const subs = (getSubtypes() || FALLBACK_SUBTYPES)[gm.selectedPart] || [];
        gm.selectedSubType = subs[0]?.id || '';
        openGame(gm.view);
      };
    }
    if (subEl) {
      subEl.onchange = () => {
        gm.selectedSubType = subEl.value;
      };
    }
    if (topicEl) {
      topicEl.onchange = () => {
        gm.selectedTopic = topicEl.value;
      };
    }

    container.querySelectorAll('[data-gm-builtin]').forEach((btn) => {
      btn.onclick = () => openGame(gm.view);
    });
    container.querySelectorAll('[data-gm-ai]').forEach((btn) => {
      btn.onclick = generateAiPuzzle;
    });

    // Gap-fill drag/drop & click
    let draggedTileId = '';
    container.querySelectorAll('[data-tile]').forEach((chip) => {
      chip.ondragstart = (e) => {
        draggedTileId = chip.dataset.tile;
        e.dataTransfer?.setData('text/plain', draggedTileId);
      };
      chip.onclick = () => {
        if (gm.gapChecked) return;
        const blanks = gm.gapPuzzle?.blanks || [];
        const target =
          gm.gapActiveBlank !== null
            ? gm.gapActiveBlank
            : blanks.find((b) => !gm.gapPlaced[b.index])?.index;
        if (target !== undefined && target !== null) {
          placeTileInBlank(target, chip.dataset.tile);
        }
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
      blankBtn.ondragleave = () => {
        if (gm.gapActiveBlank !== idx) blankBtn.classList.remove('active');
      };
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
        } else {
          gm.streak = 0;
        }
        render();
      };
    });

    // Order scramble controls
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
      btn.onclick = () => initOrderPuzzle(gm.orderPuzzle) || render();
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
        } else {
          gm.streak = 0;
        }
        render();
      };
    });

    // Upgrade challenge controls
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
        } else {
          gm.streak = 0;
        }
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
    setCategory: ({ part, subType } = {}) => {
      if (part) gm.selectedPart = part;
      if (subType) gm.selectedSubType = subType;
      render();
    },
  };
}
