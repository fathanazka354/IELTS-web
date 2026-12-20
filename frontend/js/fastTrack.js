import { esc } from './utils.js';
import { api } from './api.js';
import { renderReviewCard } from './report.js';
import { destroyEditorsIn, mountCKEditorsIn } from './editor.js';
import { icon, loadingCardHtml, renderStatChip, respTabsHtml, spinnerHtml, syncResponsiveMenus } from './ui.js';
import {
  ESSAY_ELEMENT_LEGEND,
  FASTTRACK_QUESTIONS,
  FASTTRACK_THEMES,
  IMITATIVE_PAIRS,
  POV_COUNT_OPTIONS,
  PROMPT_CATEGORIES,
  PROMPT_SUBTYPES,
  WHOSE_POV_OPTIONS,
  WRITING_TASK2_CATEGORIES,
} from './fastTrackData.js';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'of', 'to', 'in', 'on', 'at', 'by', 'for', 'and', 'or', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'it', 'this', 'that', 'these', 'those', 'as', 'with', 'from', 'their', 'they',
  'has', 'have', 'had', 'do', 'does', 'did', 'can', 'will', 'would', 'who', 'which', 'what', 'when',
  'where', 'why', 'how', 'so', 'but', 'if', 'not', 'no', 'into', 'than', 'then', 'such', 'there', 'its',
]);

function normalizeToken(w) {
  return String(w || '')
    .toLowerCase()
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
}

function tokenizeSentence(text) {
  return String(text || '')
    .split(/\s+/)
    .filter(Boolean)
    .map((raw, idx) => ({ idx, raw, clean: normalizeToken(raw) }));
}

function getLabel(list, id) {
  return list.find((x) => x.id === id)?.label || id || '-';
}

function getSubtypeLabel(catId, subId) {
  const arr = PROMPT_SUBTYPES[catId] || [];
  const found = arr.find((s) => s.id === subId);
  if (found) return found.label;
  for (const list of Object.values(PROMPT_SUBTYPES)) {
    const f = list.find((s) => s.id === subId);
    if (f) return f.label;
  }
  return subId || '-';
}

function findMatchingTokens(tokens, keywords = []) {
  const set = new Set((keywords || []).map((k) => normalizeToken(k)).filter(Boolean));
  const out = new Set();
  tokens.forEach((t) => {
    if (t.clean && set.has(t.clean)) out.add(t.idx);
  });
  return out;
}

function findBridgingTokenIdx(tokens, bridgingPhrases = []) {
  const out = new Set();
  const rawLower = tokens.map((t) => t.clean);
  (bridgingPhrases || []).forEach((phrase) => {
    const pTokens = String(phrase || '')
      .split(/\s+/)
      .map(normalizeToken)
      .filter(Boolean);
    if (!pTokens.length) return;
    for (let i = 0; i <= rawLower.length - pTokens.length; i++) {
      let ok = true;
      for (let j = 0; j < pTokens.length; j++) {
        if (rawLower[i + j] !== pTokens[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (let j = 0; j < pTokens.length; j++) out.add(i + j);
      }
    }
  });
  return out;
}

export function createFastTrackModule({ container, getTopics = () => [], onBack = null }) {
  const st = {
    subTab: 'workshop', // 'workshop' | 'guide'
    workshopStep: 0, // 0: categories, 1: 4-aspect initial observation, 2: choose path, 3: execute path, 4: polish & examiner
    analysisSubStep: 0, // 0: theme, 1: ow_rt, 2: prompt_type, 3: pov, 4: 4-aspect summary
    chosenPath: '', // 'brainstorm' | 'imitative'
    activeCategoryId: 'all',

    score: 0,
    streak: 0,
    completed: 0,
    busy: false,
    error: '',

    // Questions pool
    questions: [...FASTTRACK_QUESTIONS],
    qIdx: 0,
    showCustomBox: false,
    customInput: '',
    selectedTopicFilter: 'random',
    showSampleIdeas: false,

    // Step 1 (4 Aspects) state
    themePick: '',
    themeChecked: false,
    themeCorrect: null,

    activeBrush: 'ow', // 'ow' | 'rt' | 'br'
    tokenTags: {},
    owNote: '',
    rtNote: '',
    owRtChecked: false,
    owRtScore: 0,

    catPick: '',
    subPick: '',
    promptChecked: false,
    promptCorrect: null,

    povCountPick: '',
    whosePovPick: '',
    povChecked: false,
    povCorrect: null,

    // Step 3A (Brainstorming Ideas) state
    brainStance: '',
    brainBody1: '',
    brainBody2: '',
    brainConclusion: '',

    // Step 3B (Imitative Writing) state
    pairs: [...IMITATIVE_PAIRS],
    pIdx: 0,
    imShowModel: true,
    imShowRef: false,
    imIntro: '',
    imBody1Open: '',
    imBody1Mid: '',
    imBody2Open: '',
    imConclusion: '',
    imReview: null,
    imBusy: false,
    imError: '',

    // Step 4 (Full Essay Polish & Official Examiner Review) state
    finalEssayDraft: '',
    examinerBusy: false,
    examinerError: '',
    examinerResult: null,
  };

  function curQ() {
    return st.questions[st.qIdx] || st.questions[0];
  }

  function curPair() {
    return st.pairs[st.pIdx] || st.pairs[0];
  }

  function resetQuestionState({ nextStep = 1 } = {}) {
    st.workshopStep = nextStep;
    st.analysisSubStep = 0;
    st.chosenPath = '';
    st.showSampleIdeas = false;
    st.themePick = '';
    st.themeChecked = false;
    st.themeCorrect = null;

    st.activeBrush = 'ow';
    st.tokenTags = {};
    st.owNote = '';
    st.rtNote = '';
    st.owRtChecked = false;
    st.owRtScore = 0;

    st.catPick = '';
    st.subPick = '';
    st.promptChecked = false;
    st.promptCorrect = null;

    st.povCountPick = '';
    st.whosePovPick = '';
    st.povChecked = false;
    st.povCorrect = null;

    st.brainStance = '';
    st.brainBody1 = '';
    st.brainBody2 = '';
    st.brainConclusion = '';

    st.finalEssayDraft = '';
    st.examinerResult = null;
    st.examinerError = '';
    st.error = '';
  }

  function resetImitateState() {
    st.imIntro = '';
    st.imBody1Open = '';
    st.imBody1Mid = '';
    st.imBody2Open = '';
    st.imConclusion = '';
    st.imShowRef = false;
    st.imReview = null;
    st.imError = '';
  }

  function buildAssembledImitativeEssay(pair) {
    const body1Parts = String(pair.body1Core || '').split('{{B1_MID}}');
    const b1First = body1Parts[0] || '';
    const b1Second = body1Parts[1] || '';
    const intro = st.imIntro.trim() || pair.reference?.intro || '';
    const b1o = st.imBody1Open.trim() || pair.reference?.body1Open || '';
    const b1m = st.imBody1Mid.trim() || pair.reference?.body1Mid || '';
    const b2o = st.imBody2Open.trim() || pair.reference?.body2Open || '';
    const concl = st.imConclusion.trim() || pair.reference?.conclusion || '';
    return `${intro}\n\n${b1o} ${b1First} ${b1m} ${b1Second}\n\n${b2o} ${pair.body2Core}\n\n${concl}`.trim();
  }

  function buildDraftFromBrainstorm() {
    const parts = [st.brainStance, st.brainBody1, st.brainBody2, st.brainConclusion]
      .map((s) => String(s || '').trim())
      .filter(Boolean);
    return parts.join('\n\n');
  }

  function statsBarHtml() {
    return `<div class="row" style="gap:6px;flex-wrap:wrap">
      ${renderStatChip('trophy', 'Skor', st.score)}
      ${renderStatChip('flame', 'Streak', st.streak)}
      ${renderStatChip('check', 'Selesai', st.completed)}
    </div>`;
  }

  function workshopStepperHtml() {
    const steps = [
      { idx: 0, label: '0. Kategori Task 2' },
      { idx: 1, label: '1. Initial Observation (4 Aspek)' },
      { idx: 2, label: '2. Pilih Jalur' },
      { idx: 3, label: st.chosenPath === 'imitative' ? '3. Imitative Writing' : '3. Brainstorming Ideas' },
      { idx: 4, label: '4. Polish & Examiner Check' },
    ];
    return `<div class="ft-stepper" role="tablist" aria-label="Alur Workshop Task 2" style="margin-top:12px">
      ${steps
        .map((s) => {
          const isOn = st.workshopStep === s.idx;
          const isDone = st.workshopStep > s.idx;
          return `<button type="button" class="ft-step ${isOn ? 'on' : ''} ${isDone ? 'done' : ''}" data-ws-step="${s.idx}">
            ${isDone ? icon('check', 13) : ''}<span>${esc(s.label)}</span>
          </button>`;
        })
        .join('')}
    </div>`;
  }

  function topNavHtml() {
    return `<div class="card">
      <div class="row-between" style="gap:12px">
        <div>
          <div class="row" style="gap:8px;margin-bottom:4px">
            ${onBack ? `<button type="button" id="ftBackHub" class="ghost">${icon('arrow-left', 14)} Back to Categories</button>` : ''}
            <h2 class="card-title" style="margin:0">Writing Task 2 · Question Analysis &amp; Imitative Writing</h2>
          </div>
          <p class="m" style="margin:0">Pilih <b>Kategori Writing Task 2</b> → Analisis <b>4 Aspek</b> (Tema &amp; Bridging, OW &amp; RT, Type of Prompt, POV) → Pilih <b>Brainstorming Ideas</b> atau <b>Imitative Writing</b> → Polish &amp; Nilai Examiner.</p>
        </div>
        ${statsBarHtml()}
      </div>
      <div style="margin-top:12px">
        ${respTabsHtml(
          `<button type="button" class="${st.subTab === 'workshop' ? 'on' : ''}" data-ft-tab="workshop">${icon('layers', 14)} Task 2 Workshop</button>
           <button type="button" class="${st.subTab === 'guide' ? 'on' : ''}" data-ft-tab="guide">${icon('book-open', 14)} Panduan Writing Task 2</button>`,
          { ariaLabel: 'Writing Task 2 Workshop Tabs', prefix: 'Menu' }
        )}
      </div>
      ${st.subTab === 'workshop' ? workshopStepperHtml() : ''}
    </div>`;
  }

  // STEP 0: WRITING CATEGORIES TASK 2
  function step0CategoriesHtml() {
    const topicsOpts =
      `<option value="random" ${st.selectedTopicFilter === 'random' ? 'selected' : ''}>Topik AI: Acak</option>` +
      (getTopics() || [])
        .map((t) => `<option value="${esc(t)}" ${st.selectedTopicFilter === t ? 'selected' : ''}>${esc(t)}</option>`)
        .join('');

    const catCards = WRITING_TASK2_CATEGORIES.map((cat) => {
      const count = st.questions.filter(cat.matchFn).length;
      return `<div class="gm-cat-card">
        <div class="row-between" style="gap:8px;margin-bottom:4px">
          <div class="gm-cat-title">${esc(cat.label)}</div>
          <span class="pill">${count} soal</span>
        </div>
        <div class="m" style="margin:4px 0 8px">${esc(cat.desc)}</div>
        <div class="m" style="font-size:12px;margin-bottom:10px"><b>Fokus:</b> ${esc(cat.badge)}</div>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <button type="button" class="p" data-cat-start="${esc(cat.id)}">${icon('arrow-right', 14)} Mulai Kategori Ini</button>
          <button type="button" class="ghost" data-cat-ai="${esc(cat.id)}" ${st.busy ? 'disabled' : ''}>${icon('sparkles', 14)} Soal AI</button>
        </div>
      </div>`;
    }).join('');

    return `<div class="card">
      <div class="row-between" style="flex-wrap:wrap;gap:10px;margin-bottom:12px">
        <div>
          <h3 class="card-title">Step 0 — Pilih Writing Category (Task 2)</h3>
          <p class="m" style="margin:0">Mulai dari kategori esai Task 2 yang ingin Anda latih, atau tempel soal asli Anda sendiri.</p>
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <select id="ftTopicFilter" style="min-width:165px">${topicsOpts}</select>
          <button type="button" id="ftToggleCustom" class="ghost">${icon('pencil', 14)} Input Soal Sendiri</button>
        </div>
      </div>
      ${
        st.showCustomBox
          ? `<div class="prefs" style="margin-bottom:14px">
              <div class="opt">
                <label for="ftCustomInput">Tempel soal Writing Task 2 asli Anda (AI akan membedah 4 aspeknya otomatis)</label>
                <textarea id="ftCustomInput" style="min-height:74px" placeholder="Contoh: Some people believe that... To what extent do you agree or disagree?">${esc(st.customInput)}</textarea>
              </div>
              <div class="row" style="margin-top:8px">
                <button type="button" id="ftAnalyzeCustom" class="p" ${st.busy ? 'disabled' : ''}>${st.busy ? spinnerHtml() : icon('search', 14)} Analisis &amp; Mulai Step 1</button>
                <button type="button" id="ftCancelCustom" class="ghost">Batal</button>
              </div>
            </div>`
          : ''
      }
      ${st.error ? `<div class="del" style="margin-bottom:10px">${esc(st.error)}</div>` : ''}
      ${st.busy ? loadingCardHtml('AI sedang menyiapkan soal Writing Task 2 & kunci 4 aspek...', 'Mohon tunggu sebentar.') : `<div class="gm-cat-grid">${catCards}</div>`}
    </div>`;
  }

  // STEP 1: BRAINSTORMING & INITIAL OBSERVATION (4 ASPECTS)
  function questionBannerHtml() {
    const q = curQ();
    const activeCat = WRITING_TASK2_CATEGORIES.find((c) => c.id === st.activeCategoryId);
    const matchingQuestions = activeCat ? st.questions.filter((item) => activeCat.matchFn(item)) : st.questions;
    const pool = matchingQuestions.length ? matchingQuestions : st.questions;

    const qOpts = pool
      .map((item) => {
        const realIdx = st.questions.indexOf(item);
        return `<option value="${realIdx}" ${realIdx === st.qIdx ? 'selected' : ''}>#${realIdx + 1} · ${esc(
          item.topicLabel || 'Task 2'
        )} — ${esc(item.topicText.slice(0, 48))}...</option>`;
      })
      .join('');

    const badgeText =
      st.promptChecked || st.analysisSubStep === 4
        ? q.source || getSubtypeLabel(q.promptCategory, q.promptSubType)
        : `${activeCat ? activeCat.label : 'Writing Task 2'} · ${q.topicLabel || `Soal #${st.qIdx + 1}`}`;

    return `<div class="card">
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <button type="button" class="ghost" data-ws-step="0">${icon('arrow-left', 14)} Ganti Kategori</button>
        <select id="ftQSelect" style="flex:1;min-width:220px">${qOpts}</select>
        <button type="button" id="ftGenAi" class="p" ${st.busy ? 'disabled' : ''}>${st.busy ? spinnerHtml() : icon('sparkles', 14)} Soal AI Baru</button>
      </div>
      ${st.error ? `<div class="del" style="margin-bottom:10px">${esc(st.error)}</div>` : ''}
      <div class="ft-prompt-box">
        <div class="row-between" style="margin-bottom:6px">
          <span class="pill">${esc(badgeText)}</span>
          <span class="m">Initial Observation (4 Aspek)</span>
        </div>
        <div class="ft-topic-line"><b>Topic:</b> ${esc(q.topicText)}</div>
        <div class="ft-prompt-line"><b>Prompt:</b> ${esc(q.promptText)}</div>
      </div>
      ${analysisSubStepperHtml()}
    </div>`;
  }

  function analysisSubStepperHtml() {
    const steps = [
      { idx: 0, label: '1a. Tema & Bridging', done: st.themeChecked },
      { idx: 1, label: '1b. OW & RT', done: st.owRtChecked },
      { idx: 2, label: '1c. Type of Prompt', done: st.promptChecked },
      { idx: 3, label: '1d. POV', done: st.povChecked },
      { idx: 4, label: '1e. Ringkasan 4 Aspek', done: st.themeChecked && st.owRtChecked && st.promptChecked && st.povChecked },
    ];
    return `<div class="ft-stepper" role="tablist" aria-label="Tahap Initial Observation">
      ${steps
        .map(
          (s) => `<button type="button" class="ft-step ${st.analysisSubStep === s.idx ? 'on' : ''} ${s.done ? 'done' : ''}" data-ft-step="${s.idx}">
            ${s.done ? icon('check', 13) : ''}<span>${esc(s.label)}</span>
          </button>`
        )
        .join('')}
    </div>`;
  }

  function stepThemeHtml() {
    const q = curQ();
    const cards = FASTTRACK_THEMES.map((th) => {
      const picked = st.themePick === th.id;
      let cls = 'ft-choice-card';
      if (picked) cls += ' sel';
      if (st.themeChecked) {
        if (th.id === q.theme) cls += ' ok';
        else if (picked) cls += ' bad';
      }
      return `<button type="button" class="${cls}" data-ft-theme="${esc(th.id)}">
        <div class="row-between">
          <b>${esc(th.label)}</b>
          ${st.themeChecked && th.id === q.theme ? `<span class="badge-ok">Benar</span>` : ''}
        </div>
        <div class="m" style="margin-top:4px">${esc(th.shortDesc)}</div>
      </button>`;
    }).join('');

    const feedback = st.themeChecked
      ? `<div class="ft-feedback ${st.themeCorrect ? 'ok' : 'bad'}">
          <div><b>${st.themeCorrect ? 'Tepat! (+20 poin)' : `Kurang tepat — Jawaban benar: ${esc(getLabel(FASTTRACK_THEMES, q.theme))}`}</b></div>
          <p class="m" style="margin:6px 0 4px"><b>Bridging penanda tema:</b> ${(q.bridgingPhrases || []).map((b) => `<span class="ft-inline-tag br">${esc(b)}</span>`).join(' ') || '-'}</p>
          <p style="margin:4px 0 0">${esc(getLabel(FASTTRACK_THEMES, q.theme))} — ${esc(FASTTRACK_THEMES.find((t) => t.id === q.theme)?.detail || '')}</p>
        </div>`
      : '';

    return `<div class="card">
      <h3 class="card-title">1a. Penentuan Tema &amp; Bridging</h3>
      <p class="m" style="margin:2px 0 12px">Baca kalimat <b>Topic</b> di atas. Tentukan tema utamanya: <b>Opinion</b>, <b>Notion</b>, <b>Phenomenon</b>, atau <b>Problem</b>.</p>
      <div class="ft-grid-2">${cards}</div>
      ${feedback}
      <div class="row-between" style="margin-top:14px">
        <span class="m">Tip: Perhatikan kata <i>bridging</i> seperti "Some people believe", "It is suggested", "has become popular", atau "are worried about".</span>
        <div class="row">
          ${!st.themeChecked ? `<button type="button" id="ftCheckTheme" class="p" ${!st.themePick ? 'disabled' : ''}>Cek Tema</button>` : ''}
          <button type="button" data-ft-step="1" class="${st.themeChecked ? 'p' : 'ghost'}">Lanjut: OW &amp; RT ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function stepOwRtHtml() {
    const q = curQ();
    const tokens = tokenizeSentence(q.topicText);
    const expectedOw = findMatchingTokens(tokens, q.coreKeywords);
    const expectedRt = findMatchingTokens(tokens, q.restrictingKeywords);
    const expectedBr = findBridgingTokenIdx(tokens, q.bridgingPhrases);

    const chips = tokens
      .map((t) => {
        const tag = st.tokenTags[t.idx] || '';
        let extra = '';
        if (st.owRtChecked) {
          if (expectedOw.has(t.idx)) extra = ' exp-ow';
          else if (expectedBr.has(t.idx)) extra = ' exp-br';
          else if (expectedRt.has(t.idx)) extra = ' exp-rt';
        }
        return `<button type="button" class="ft-token ${tag ? `tag-${tag}` : ''}${extra}" data-ft-tok="${t.idx}">
          <span>${esc(t.raw)}</span>
          ${tag ? `<small>${tag.toUpperCase()}</small>` : ''}
        </button>`;
      })
      .join('');

    const feedback = st.owRtChecked
      ? `<div class="ft-feedback ${st.owRtScore >= 60 ? 'ok' : 'warn'}">
          <div><b>Hasil Penandaan OW &amp; RT (Akurasi ${st.owRtScore}% · +${Math.round(st.owRtScore / 4)} poin)</b></div>
          <div class="ft-kv-list" style="margin-top:8px">
            <div><span class="ft-inline-tag ow">OW</span> <b>Organizing Words (Inti Subjek &amp; Predikat Hakiki):</b> ${esc(q.organizingSummary)}</div>
            <div><span class="ft-inline-tag rt">RT</span> <b>Restricting Terms (Modifier &amp; Pembatas):</b> ${esc(q.restrictingSummary)}</div>
            <div><span class="ft-inline-tag br">BR</span> <b>Bridging (Penanda Tema, bukan OW):</b> ${esc((q.bridgingPhrases || []).join(' | ') || '-')}</div>
          </div>
        </div>`
      : '';

    return `<div class="card">
      <h3 class="card-title">1b. Tandai Organizing Words (OW) &amp; Restricting Terms (RT)</h3>
      <p class="m" style="margin:2px 0 10px">Pilih kuas lalu ketuk kata pada kalimat Topic untuk memisahkan <b>OW (subjek &amp; predikat inti)</b>, <b>RT (modifier pembatas)</b>, dan <b>BR (bridging)</b>.</p>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <button type="button" class="ft-brush ${st.activeBrush === 'ow' ? 'on ow' : ''}" data-ft-brush="ow"><span class="dot ow"></span> Organizing Word (OW)</button>
        <button type="button" class="ft-brush ${st.activeBrush === 'rt' ? 'on rt' : ''}" data-ft-brush="rt"><span class="dot rt"></span> Restricting Term (RT)</button>
        <button type="button" class="ft-brush ${st.activeBrush === 'br' ? 'on br' : ''}" data-ft-brush="br"><span class="dot br"></span> Bridging (BR)</button>
        <button type="button" class="ghost" id="ftClearTokens">${icon('rotate-ccw', 13)} Reset Token</button>
      </div>
      <div class="ft-token-board">${chips}</div>
      <div class="form-grid" style="margin-top:12px">
        <div class="opt">
          <label for="ftOwNote">Catatan Ringkasan OW Anda (Opsional)</label>
          <input id="ftOwNote" type="text" value="${esc(st.owNote)}" placeholder="Contoh: the cost of education is high">
        </div>
        <div class="opt">
          <label for="ftRtNote">Catatan Ringkasan RT Anda (Opsional)</label>
          <input id="ftRtNote" type="text" value="${esc(st.rtNote)}" placeholder="Contoh: university-level, extremely, students & families">
        </div>
      </div>
      ${feedback}
      <div class="row-between" style="margin-top:14px">
        <button type="button" data-ft-step="0" class="ghost">${icon('arrow-left', 14)} Kembali</button>
        <div class="row">
          ${!st.owRtChecked ? `<button type="button" id="ftCheckOwRt" class="p">Cek OW &amp; RT</button>` : ''}
          <button type="button" data-ft-step="2" class="${st.owRtChecked ? 'p' : 'ghost'}">Lanjut: Type of Prompt ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function stepPromptTypeHtml() {
    const q = curQ();
    const catCards = PROMPT_CATEGORIES.map((c) => {
      const picked = st.catPick === c.id;
      let cls = 'ft-choice-card';
      if (picked) cls += ' sel';
      if (st.promptChecked) {
        if (c.id === q.promptCategory) cls += ' ok';
        else if (picked) cls += ' bad';
      }
      return `<button type="button" class="${cls}" data-ft-cat="${esc(c.id)}">
        <div class="row-between">
          <b>${esc(c.label)}</b>
          ${st.promptChecked && c.id === q.promptCategory ? `<span class="badge-ok">Benar</span>` : ''}
        </div>
        <div class="m" style="margin-top:4px">${esc(c.shortDesc)}</div>
      </button>`;
    }).join('');

    const subList = st.catPick ? PROMPT_SUBTYPES[st.catPick] || [] : [];
    const subSection = st.catPick
      ? `<div style="margin-top:14px">
          <div style="font-weight:600;margin-bottom:8px">Pilih Detail Jenis ${esc(getLabel(PROMPT_CATEGORIES, st.catPick))}:</div>
          <div class="ft-sub-list">
            ${subList
              .map((s) => {
                const picked = st.subPick === s.id;
                let cls = 'ft-sub-item';
                if (picked) cls += ' sel';
                if (st.promptChecked) {
                  if (s.id === q.promptSubType) cls += ' ok';
                  else if (picked) cls += ' bad';
                }
                return `<button type="button" class="${cls}" data-ft-sub="${esc(s.id)}">
                  <div class="row-between">
                    <b>${esc(s.label)}</b>
                    ${st.promptChecked && s.id === q.promptSubType ? `<span class="badge-ok">Benar</span>` : ''}
                  </div>
                  <div class="m">${esc(s.desc)}</div>
                  <div class="ft-cue">${esc(s.cue)}</div>
                </button>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

    const feedback = st.promptChecked
      ? `<div class="ft-feedback ${st.promptCorrect ? 'ok' : 'bad'}">
          <div><b>${st.promptCorrect ? 'Sempurna! (+25 poin)' : 'Periksa kembali detail Prompt Type:'}</b></div>
          <p style="margin:6px 0 0"><b>Kunci:</b> ${esc(getLabel(PROMPT_CATEGORIES, q.promptCategory))} → <b>${esc(getSubtypeLabel(q.promptCategory, q.promptSubType))}</b></p>
        </div>`
      : '';

    return `<div class="card">
      <h3 class="card-title">1c. Penentuan Type of Prompt</h3>
      <div class="ft-mini-prompt"><b>Prompt Soal:</b> ${esc(q.promptText)}</div>
      <div style="font-weight:600;margin:10px 0 8px">A. Kategori Utama Prompt:</div>
      <div class="ft-grid-2">${catCards}</div>
      ${subSection}
      ${feedback}
      <div class="row-between" style="margin-top:14px">
        <button type="button" data-ft-step="1" class="ghost">${icon('arrow-left', 14)} Kembali</button>
        <div class="row">
          ${!st.promptChecked ? `<button type="button" id="ftCheckPrompt" class="p" ${!st.catPick || !st.subPick ? 'disabled' : ''}>Cek Type of Prompt</button>` : ''}
          <button type="button" data-ft-step="3" class="${st.promptChecked ? 'p' : 'ghost'}">Lanjut: POV ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function stepPovHtml() {
    const q = curQ();
    const countCards = POV_COUNT_OPTIONS.map((p) => {
      const picked = st.povCountPick === p.id;
      let cls = 'ft-choice-card';
      if (picked) cls += ' sel';
      if (st.povChecked) {
        if (p.id === q.povCount) cls += ' ok';
        else if (picked) cls += ' bad';
      }
      return `<button type="button" class="${cls}" data-ft-povcount="${esc(p.id)}">
        <div class="row-between">
          <b>${esc(p.label)}</b>
          ${st.povChecked && p.id === q.povCount ? `<span class="badge-ok">Benar</span>` : ''}
        </div>
        <div class="m" style="margin-top:4px">${esc(p.when)}</div>
      </button>`;
    }).join('');

    const whoseCards = WHOSE_POV_OPTIONS.map((w) => {
      const picked = st.whosePovPick === w.id;
      let cls = 'ft-choice-card';
      if (picked) cls += ' sel';
      if (st.povChecked) {
        if (w.id === q.whosePov) cls += ' ok';
        else if (picked) cls += ' bad';
      }
      return `<button type="button" class="${cls}" data-ft-whose="${esc(w.id)}">
        <div class="row-between">
          <b>${esc(w.label)}</b>
          ${st.povChecked && w.id === q.whosePov ? `<span class="badge-ok">Benar</span>` : ''}
        </div>
        <div class="m" style="margin-top:4px">${esc(w.desc)}</div>
      </button>`;
    }).join('');

    const feedback = st.povChecked
      ? `<div class="ft-feedback ${st.povCorrect ? 'ok' : 'bad'}">
          <div><b>${st.povCorrect ? 'Mantap! POV Tepat (+20 poin)' : 'Belum tepat — Cek pasangan POV sesuai jenis prompt:'}</b></div>
          <p style="margin:6px 0 0"><b>How Many POV:</b> ${esc(getLabel(POV_COUNT_OPTIONS, q.povCount))} &nbsp;|&nbsp; <b>Whose POV:</b> ${esc(getLabel(WHOSE_POV_OPTIONS, q.whosePov))}</p>
        </div>`
      : '';

    return `<div class="card">
      <h3 class="card-title">1d. Penentuan Point of View (POV)</h3>
      <p class="m" style="margin:2px 0 10px">Sesuai jenis prompt soal ini${st.promptChecked ? ` (<b>${esc(getSubtypeLabel(q.promptCategory, q.promptSubType))}</b>)` : ''}, berapa sudut pandang yang harus hadir dan milik siapa saja?</p>
      <div style="font-weight:600;margin-bottom:8px">A. How Many POV?</div>
      <div class="ft-grid-3">${countCards}</div>
      <div style="font-weight:600;margin:14px 0 8px">B. Whose POV?</div>
      <div class="ft-grid-2">${whoseCards}</div>
      ${feedback}
      <div class="row-between" style="margin-top:14px">
        <button type="button" data-ft-step="2" class="ghost">${icon('arrow-left', 14)} Kembali</button>
        <div class="row">
          ${!st.povChecked ? `<button type="button" id="ftCheckPov" class="p" ${!st.povCountPick || !st.whosePovPick ? 'disabled' : ''}>Cek POV</button>` : ''}
          <button type="button" data-ft-step="4" class="${st.povChecked ? 'p' : 'ghost'}">Lihat Ringkasan 4 Aspek ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function fourAspectSummaryCardHtml(q) {
    return `<div class="ft-summary-sheet">
      <div class="ft-sum-row"><span class="ft-sum-k">1. Tema &amp; Bridging</span><span><b>${esc(getLabel(FASTTRACK_THEMES, q.theme))}</b> · ${(q.bridgingPhrases || []).map((b) => `<span class="ft-inline-tag br">${esc(b)}</span>`).join(' ') || '-'}</span></div>
      <div class="ft-sum-row"><span class="ft-sum-k">2. Organizing Words</span><span>${esc(q.organizingSummary)}</span></div>
      <div class="ft-sum-row"><span class="ft-sum-k">Restricting Terms</span><span>${esc(q.restrictingSummary)}</span></div>
      <div class="ft-sum-row"><span class="ft-sum-k">3. Type of Prompt</span><span><b>${esc(getLabel(PROMPT_CATEGORIES, q.promptCategory))}</b> — ${esc(getSubtypeLabel(q.promptCategory, q.promptSubType))}</span></div>
      <div class="ft-sum-row"><span class="ft-sum-k">4. POV</span><span>${esc(getLabel(POV_COUNT_OPTIONS, q.povCount))} (${esc(getLabel(WHOSE_POV_OPTIONS, q.whosePov))})</span></div>
    </div>`;
  }

  function stepSummaryAnalysisHtml() {
    const q = curQ();
    return `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <h3 class="card-title">1e. Ringkasan Initial Observation (4 Aspek Terkunci)</h3>
        <span class="pill">${icon('award', 14)} Siap ke Step 2</span>
      </div>
      ${fourAspectSummaryCardHtml(q)}
      <div class="ft-feedback ok" style="margin-top:12px">
        <b>Penjelasan:</b> ${esc(q.explanation)}
      </div>
      <div class="row-between" style="margin-top:14px">
        <button type="button" data-ft-step="3" class="ghost">${icon('arrow-left', 14)} Kembali ke POV</button>
        <button type="button" data-ws-step="2" class="p">Lanjut ke Step 2: Pilih Jalur Latihan ${icon('arrow-right', 14)}</button>
      </div>
    </div>`;
  }

  // STEP 2: PILIHAN — BRAINSTORMING IDEAS DULU ATAU IMITATIVE WRITING LANGSUNG
  function step2ChoosePathHtml() {
    const q = curQ();
    return `<div class="card">
      <div class="row-between" style="margin-bottom:10px">
        <div>
          <h3 class="card-title">Step 2 — Pilih Jalur Latihan Anda</h3>
          <p class="m" style="margin:0">Berdasarkan 4 aspek Initial Observation yang sudah didefinisikan, tentukan cara latihan yang Anda inginkan:</p>
        </div>
        <button type="button" class="ghost" data-ws-step="1">${icon('arrow-left', 14)} Kembali ke Step 1</button>
      </div>
      ${fourAspectSummaryCardHtml(q)}
      <div class="ft-compare-grid" style="margin-top:14px">
        <button type="button" class="ft-choice-card ${st.chosenPath === 'brainstorm' ? 'sel' : ''}" data-choose-path="brainstorm">
          <div class="row-between" style="margin-bottom:6px">
            <b>${icon('lightbulb', 16)} Jalur A — Brainstorming Ideas Dulu</b>
            <span class="pill">Bangun Ide Sendiri</span>
          </div>
          <p class="m" style="margin:0 0 8px">Susun poin argumen <b>Body 1</b>, <b>Body 2</b>, <b>Supporting Details (4E)</b>, dan <b>Thesis Statement</b> dari nol agar 100% selaras dengan Tema, OW/RT, Prompt, dan POV.</p>
          <span class="ft-cue">Cocok untuk melatih kedalaman ide &amp; Task Response sebelum menulis esai utuh.</span>
        </button>

        <button type="button" class="ft-choice-card ${st.chosenPath === 'imitative' ? 'sel' : ''}" data-choose-path="imitative">
          <div class="row-between" style="margin-bottom:6px">
            <b>${icon('pencil', 16)} Jalur B — Imitative Writing Langsung</b>
            <span class="pill">Adaptasi Model Essay</span>
          </div>
          <p class="m" style="margin:0 0 8px">Gunakan ide inti Body 1 &amp; 2 dari model esai, lalu <b>ubah HANYA Introduction, Collocation/RV/BR, dan Evaluation/Conclusion</b> sesuai 4 aspek target.</p>
          <span class="ft-cue">Cocok untuk melatih akurasi struktur, Reporting View (RV), dan Impersonal Style (IP).</span>
        </button>
      </div>
    </div>`;
  }

  // STEP 3A: BRAINSTORMING IDEAS BUILDER
  function step3BrainstormHtml() {
    const q = curQ();
    return `<div class="card">
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <div>
          <h3 class="card-title">Step 3A — Brainstorming Ideas (Sesuai 4 Aspek)</h3>
          <p class="m" style="margin:0">Topik: <b>${esc(q.topicText)}</b></p>
        </div>
        <div class="row">
          <button type="button" id="ftToggleIdeas" class="ghost">${icon('lightbulb', 14)} ${st.showSampleIdeas ? 'Sembunyikan Ide Referensi' : 'Lihat Ide Referensi'}</button>
          <button type="button" class="ghost" data-ws-step="2">${icon('arrow-left', 14)} Ganti Jalur</button>
        </div>
      </div>

      ${fourAspectSummaryCardHtml(q)}

      <div class="form-grid" style="margin-top:14px">
        <div class="opt full">
          <label for="ftBrainStance">1. Introduction &amp; Thesis Statement (Tema ${esc(getLabel(FASTTRACK_THEMES, q.theme))} + OW/RT + Jawaban Prompt)</label>
          <textarea id="ftBrainStance" data-ckeditor="1" style="min-height:74px" placeholder="Parafrase topik sesuai Tema (${esc(getLabel(FASTTRACK_THEMES, q.theme))}) + OW/RT, lalu tulis Thesis Statement untuk ${esc(getLabel(POV_COUNT_OPTIONS, q.povCount))}...">${esc(st.brainStance)}</textarea>
        </div>
        <div class="opt">
          <label for="ftBrain1">2. Body Paragraph 1 (Topic Sentence + 4E: Example / Explanation)</label>
          <textarea id="ftBrain1" data-ckeditor="1" style="min-height:110px" placeholder="Tulis ide utama Body 1 beserta alasan, contoh, atau penanda RV/IP sesuai POV...">${esc(st.brainBody1)}</textarea>
        </div>
        <div class="opt">
          <label for="ftBrain2">3. Body Paragraph 2 (Topic Sentence + 4E / Concession / Solutions)</label>
          <textarea id="ftBrain2" data-ckeditor="1" style="min-height:110px" placeholder="Tulis ide utama Body 2 beserta penjelasan &amp; contoh...">${esc(st.brainBody2)}</textarea>
        </div>
        <div class="opt full">
          <label for="ftBrainConcl">4. Conclusion / Evaluation (Restate Thesis + Rangkuman / Proviso)</label>
          <textarea id="ftBrainConcl" data-ckeditor="1" style="min-height:70px" placeholder="Rangkum poin Body 1 &amp; 2 + tegaskan posisi (gunakan Impersonal Style bila POV Anda)...">${esc(st.brainConclusion)}</textarea>
        </div>
      </div>

      ${
        st.showSampleIdeas && q.sampleIdeas
          ? `<div class="ft-feedback" style="margin-top:12px">
              <div style="margin-bottom:4px"><b>Referensi Body 1:</b> ${esc(q.sampleIdeas.body1)}</div>
              <div style="margin-bottom:4px"><b>Referensi Body 2:</b> ${esc(q.sampleIdeas.body2)}</div>
              <div><b>Catatan Posisi / Fokus:</b> ${esc(q.sampleIdeas.stance)}</div>
            </div>`
          : ''
      }

      <div class="row-between" style="margin-top:14px;flex-wrap:wrap;gap:8px">
        <button type="button" class="ghost" data-choose-path="imitative">${icon('pencil', 14)} Pindah ke Imitative Writing</button>
        <button type="button" id="ftToStep4FromBrain" class="p">Lanjut Step 4: Rakit &amp; Cek Examiner ${icon('arrow-right', 14)}</button>
      </div>
    </div>`;
  }

  // STEP 3B: IMITATIVE WRITING
  function renderImitativePreviewHtml(pair) {
    const intro = st.imIntro.trim() || `[Edit Introduction di atas]`;
    const b1o = st.imBody1Open.trim() || `[Body 1 Opening / RV]`;
    const b1m = st.imBody1Mid.trim() || `[Mid Connector / RV]`;
    const b2o = st.imBody2Open.trim() || `[Body 2 Opening / RV / Eval]`;
    const concl = st.imConclusion.trim() || `[Edit Evaluation / Conclusion di atas]`;

    const body1Parts = String(pair.body1Core || '').split('{{B1_MID}}');
    const b1First = body1Parts[0] || '';
    const b1Second = body1Parts[1] || '';

    return `<div id="ftLivePreview" class="ft-essay-preview">
      <p><mark class="ft-hl-intro">${esc(intro)}</mark></p>
      <p><mark class="ft-hl-coll">${esc(b1o)}</mark> ${esc(b1First)} <mark class="ft-hl-coll">${esc(b1m)}</mark> ${esc(b1Second)}</p>
      <p><mark class="ft-hl-coll">${esc(b2o)}</mark> ${esc(pair.body2Core)}</p>
      <p><mark class="ft-hl-eval">${esc(concl)}</mark></p>
    </div>`;
  }

  function step3ImitativeHtml() {
    const pair = curPair();
    const pairOpts = st.pairs
      .map((p, idx) => `<option value="${idx}" ${idx === st.pIdx ? 'selected' : ''}>#${idx + 1} · ${esc(p.title)}</option>`)
      .join('');

    const legendStrip = `<div class="ft-legend-strip">
      ${ESSAY_ELEMENT_LEGEND.map((el) => `<span class="ft-legend-item" title="${esc(el.desc)}"><b>${esc(el.code)}</b> ${esc(el.name)}</span>`).join('')}
    </div>`;

    const modelBodyParts = String(pair.body1Core || '').split('{{B1_MID}}');
    const modelHtml = st.imShowModel
      ? `<div class="ft-model-essay">
          <div class="row-between" style="margin-bottom:6px">
            <b>Model Essay (Asli — Perhatikan bagian berwarna yang akan diubah)</b>
            <span class="pill">Core Body Tetap Sama</span>
          </div>
          <p><mark class="ft-hl-intro">${esc(pair.modelIntro)}</mark></p>
          <p><mark class="ft-hl-coll">${esc(pair.modelBody1Open)}</mark> ${esc(modelBodyParts[0] || '')} <mark class="ft-hl-coll">${esc(pair.modelBody1Mid)}</mark> ${esc(modelBodyParts[1] || '')}</p>
          <p><mark class="ft-hl-coll">${esc(pair.modelBody2Open)}</mark> ${esc(pair.body2Core)}</p>
          <p><mark class="ft-hl-eval">${esc(pair.modelConclusion)}</mark></p>
        </div>`
      : '';

    const body1Parts = String(pair.body1Core || '').split('{{B1_MID}}');

    const refHtml = st.imShowRef
      ? `<div class="card">
          <h3 class="card-title">Referensi Hasil Adaptasi (Imitative Writing)</h3>
          <div class="ft-essay-preview" style="margin-top:8px">
            <p><mark class="ft-hl-intro">${esc(pair.reference.intro)}</mark></p>
            <p><mark class="ft-hl-coll">${esc(pair.reference.body1Open)}</mark> ${esc(body1Parts[0] || '')} <mark class="ft-hl-coll">${esc(pair.reference.body1Mid)}</mark> ${esc(body1Parts[1] || '')}</p>
            <p><mark class="ft-hl-coll">${esc(pair.reference.body2Open)}</mark> ${esc(pair.body2Core)}</p>
            <p><mark class="ft-hl-eval">${esc(pair.reference.conclusion)}</mark></p>
          </div>
          ${
            Array.isArray(pair.reference.notes) && pair.reference.notes.length
              ? `<ul class="ft-notes-list">${pair.reference.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`
              : ''
          }
        </div>`
      : '';

    let aiReviewHtml = '';
    if (st.imBusy && !st.imReview) {
      aiReviewHtml = loadingCardHtml('AI Coach sedang mengecek 4 aspek adaptasi Anda...', 'Menilai Introduction, Collocation/RV/BR, dan Evaluation.');
    } else if (st.imReview) {
      const rv = st.imReview;
      const checks = (rv.aspectChecks || [])
        .map(
          (c) => `<div class="ft-check-row ${esc(c.status || 'ok')}">
            <b>${c.status === 'ok' ? '✓' : c.status === 'warn' ? '!' : '✗'} ${esc(c.aspect)}</b>
            <span>${esc(c.comment)}</span>
          </div>`
        )
        .join('');
      const pf = rv.partFeedback || {};
      const partCards = [
        { k: 'intro', label: 'Introduction' },
        { k: 'collocation', label: 'Collocation / RV / BR' },
        { k: 'evaluation', label: 'Evaluation & Conclusion' },
      ]
        .map(({ k, label }) => {
          const item = pf[k];
          if (!item) return '';
          return `<div class="ft-feedback" style="margin-top:8px">
            <div class="row-between"><b>${esc(label)}</b><span class="pill">Skor ${esc(item.score)}/10</span></div>
            <p style="margin:6px 0">${esc(item.feedback)}</p>
            ${item.improved ? `<div class="ft-improved"><b>Contoh Upgrade (Band 8.0+):</b> ${esc(item.improved)}</div>` : ''}
          </div>`;
        })
        .join('');

      aiReviewHtml = `<div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <h3 class="card-title">Hasil Review AI Coach (Writing Task 2 · 4 Aspek)</h3>
          <span class="pill">${icon('award', 14)} Skor Total: ${esc(rv.overallScore)}/100</span>
        </div>
        <p style="margin:0 0 10px">${esc(rv.verdict || '')}</p>
        <div class="ft-checks-grid">${checks}</div>
        ${partCards}
      </div>`;
    }

    return `<div class="card">
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <h3 class="card-title">Step 3B — Imitative Writing (Adaptasi 3 Bagian)</h3>
        <button type="button" class="ghost" data-ws-step="2">${icon('arrow-left', 14)} Ganti Jalur</button>
      </div>
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:10px">
        <select id="ftPairSelect" style="flex:1;min-width:220px">${pairOpts}</select>
        <button type="button" id="ftGenPairAi" class="p" ${st.imBusy ? 'disabled' : ''}>${st.imBusy ? spinnerHtml() : icon('sparkles', 14)} Generate Pasangan AI</button>
        <button type="button" id="ftToggleModel" class="ghost">${icon('book-open', 14)} ${st.imShowModel ? 'Sembunyikan' : 'Tampilkan'} Model Essay</button>
      </div>
      <div class="m" style="margin-bottom:8px">${esc(pair.sourceLabel || 'Imitative Writing')} · Aturan emas: <b>Yang diubah HANYA <mark class="ft-hl-intro">Introduction</mark>, <mark class="ft-hl-coll">Collocation / RV / BR</mark>, dan <mark class="ft-hl-eval">Evaluation / Conclusion</mark>.</b> Ide inti Body 1 &amp; 2 tetap sama!</div>
      ${legendStrip}
      <div class="ft-compare-grid">
        <div class="ft-aspect-card">
          <span class="pill">Soal Model (Asli)</span>
          <p class="ft-q-mini">${esc(pair.modelQuestion)}</p>
          <div class="ft-aspect-tags">
            <div><b>Tema:</b> ${esc(pair.modelAspects?.theme)}</div>
            <div><b>OW/RT:</b> ${esc(pair.modelAspects?.owRt)}</div>
            <div><b>Prompt:</b> ${esc(pair.modelAspects?.promptType)}</div>
            <div><b>POV:</b> ${esc(pair.modelAspects?.pov)}</div>
          </div>
        </div>
        <div class="ft-aspect-card target">
          <span class="pill">Soal Target (Adaptasikan ke Sini!)</span>
          <p class="ft-q-mini">${esc(pair.targetQuestion)}</p>
          <div class="ft-aspect-tags">
            <div><b>Tema:</b> ${esc(pair.targetAspects?.theme)}</div>
            <div><b>OW/RT:</b> ${esc(pair.targetAspects?.owRt)}</div>
            <div><b>Prompt:</b> ${esc(pair.targetAspects?.promptType)}</div>
            <div><b>POV:</b> ${esc(pair.targetAspects?.pov)}</div>
          </div>
        </div>
      </div>
      ${modelHtml}
    </div>

    <div class="card">
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <h3 class="card-title">Editor Adaptasi (Hanya 3 Aspek yang Diubah)</h3>
        <div class="row">
          <button type="button" id="ftFillRef" class="ghost">${icon('lightbulb', 13)} Isi Contoh Referensi</button>
          <button type="button" id="ftResetIm" class="ghost">${icon('rotate-ccw', 13)} Reset</button>
        </div>
      </div>

      <div class="ft-slot intro">
        <label for="ftImIntro">${esc(pair.slots.intro.label)}</label>
        <div class="m" style="margin-bottom:6px">${esc(pair.slots.intro.hint)}</div>
        <textarea id="ftImIntro" data-ckeditor="1" style="min-height:80px" placeholder="${esc(pair.slots.intro.placeholder)}">${esc(st.imIntro)}</textarea>
      </div>

      <div class="ft-slot coll">
        <label>${esc(pair.slots.body1Open.label)} &amp; ${esc(pair.slots.body1Mid.label)}</label>
        <div class="m" style="margin-bottom:6px">${esc(pair.slots.body1Open.hint)}</div>
        <input id="ftImB1Open" type="text" value="${esc(st.imBody1Open)}" placeholder="${esc(pair.slots.body1Open.placeholder)}" style="margin-bottom:8px">
        <div class="ft-locked-text">${esc(body1Parts[0] || '')}</div>
        <div class="m" style="margin:8px 0 4px"><b>${esc(pair.slots.body1Mid.label)}:</b> ${esc(pair.slots.body1Mid.hint)}</div>
        <input id="ftImB1Mid" type="text" value="${esc(st.imBody1Mid)}" placeholder="${esc(pair.slots.body1Mid.placeholder)}" style="margin-bottom:8px">
        <div class="ft-locked-text">${esc(body1Parts[1] || '')}</div>
      </div>

      <div class="ft-slot coll">
        <label for="ftImB2Open">${esc(pair.slots.body2Open.label)}</label>
        <div class="m" style="margin-bottom:6px">${esc(pair.slots.body2Open.hint)}</div>
        <input id="ftImB2Open" type="text" value="${esc(st.imBody2Open)}" placeholder="${esc(pair.slots.body2Open.placeholder)}" style="margin-bottom:8px">
        <div class="ft-locked-text">${esc(pair.body2Core)}</div>
      </div>

      <div class="ft-slot eval">
        <label for="ftImConcl">${esc(pair.slots.conclusion.label)}</label>
        <div class="m" style="margin-bottom:6px">${esc(pair.slots.conclusion.hint)}</div>
        <textarea id="ftImConcl" data-ckeditor="1" style="min-height:80px" placeholder="${esc(pair.slots.conclusion.placeholder)}">${esc(st.imConclusion)}</textarea>
      </div>

      ${st.imError ? `<div class="del" style="margin-top:10px">${esc(st.imError)}</div>` : ''}
      <div class="row-between" style="margin-top:14px;flex-wrap:wrap;gap:8px">
        <button type="button" id="ftToggleRef" class="ghost">${icon('check', 14)} ${st.imShowRef ? 'Sembunyikan' : 'Bandingkan dengan'} Referensi</button>
        <div class="row">
          <button type="button" id="ftReviewIm" class="ghost" ${st.imBusy ? 'disabled' : ''}>${st.imBusy ? spinnerHtml() : icon('sparkles', 14)} Cek 4 Aspek (AI Coach)</button>
          <button type="button" id="ftToStep4FromIm" class="p">Lanjut Step 4: Polish &amp; Nilai Examiner ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>

    ${aiReviewHtml}
    ${refHtml}

    <div class="card">
      <div class="row-between" style="margin-bottom:8px">
        <h3 class="card-title">Live Preview Esai Adaptasi Anda</h3>
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <mark class="ft-hl-intro ft-key">Intro</mark>
          <mark class="ft-hl-coll ft-key">Collocation / RV / BR</mark>
          <mark class="ft-hl-eval ft-key">Evaluation</mark>
        </div>
      </div>
      ${renderImitativePreviewHtml(pair)}
    </div>`;
  }

  // STEP 4: BEST NEXT STEP — FULL ESSAY POLISH, 4-ASPECT CHECKLIST & OFFICIAL EXAMINER REVIEW
  function step4PolishExaminerHtml() {
    const isImit = st.chosenPath === 'imitative';
    const targetQText = isImit ? curPair().targetQuestion : `${curQ().topicText} ${curQ().promptText}`;
    const wc = st.finalEssayDraft.trim().split(/\s+/).filter(Boolean).length;
    const wcStatus = wc < 250 ? 'warn' : wc > 300 ? 'warn' : 'ok';

    return `<div class="card">
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <div>
          <h3 class="card-title">Step 4 — Polish Esai Utuh &amp; Penilaian Examiner AI</h3>
          <p class="m" style="margin:0">Langkah terbaik setelah menyusun ide / adaptasi: poles menjadi esai 250–300 kata, cek checklist 4 aspek, lalu minta penilaian resmi Examiner (TR, CC, LR, GRA).</p>
        </div>
        <button type="button" class="ghost" data-ws-step="3">${icon('arrow-left', 14)} Kembali ke Step 3</button>
      </div>

      <div class="ft-mini-prompt" style="margin-bottom:12px"><b>Soal Target:</b> ${esc(targetQText)}</div>

      <div class="ft-checks-grid" style="margin-bottom:12px">
        <div class="ft-check-row ok"><b>Checklist Sebelum Submit (Standar Band 7.5+):</b><span>1) Tema &amp; Bridging selaras di Introduction · 2) OW &amp; RT terjaga (tidak off-topic) · 3) Prompt terjawab tepat · 4) POV konsisten (RV untuk pihak ketiga, IP untuk opini penulis) · 5) Tanpa contractions (<i>don't → do not</i>) &amp; panjang ideal 250–300 kata.</span></div>
      </div>

      <textarea id="ftFinalDraft" data-ckeditor="1" style="min-height:240px" placeholder="Tulis atau poles esai Task 2 utuh Anda di sini (minimal 250 kata, ideal 250–300 kata)...">${esc(st.finalEssayDraft)}</textarea>
      <div class="row-between" style="margin-top:10px;flex-wrap:wrap;gap:8px">
        <span class="pill ${wcStatus}" id="ftFinalWc">${wc} kata · Target ideal 250–300 kata</span>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <button type="button" id="ftPullFromStep3" class="ghost">${icon('rotate-ccw', 13)} Muat Ulang dari Step 3</button>
          <button type="button" id="ftSubmitExaminer" class="p" ${st.examinerBusy ? 'disabled' : ''}>${st.examinerBusy ? spinnerHtml() : icon('award', 14)} Nilai Resmi Examiner (Band 0–9.0)</button>
        </div>
      </div>
      ${st.examinerError ? `<div class="del" style="margin-top:10px">${esc(st.examinerError)}</div>` : ''}
    </div>

    ${
      st.examinerBusy
        ? loadingCardHtml('Examiner AI sedang menilai esai Anda (TR, CC, LR, GRA)...', 'Memeriksa Task Response, Coherence & Cohesion, Lexical Resource, dan Grammar.')
        : st.examinerResult
        ? renderReviewCard(st.examinerResult, `Writing Task 2 · Workshop`, {
            modeLabel: 'IELTS Writing Task 2 Assessment',
            questionText: targetQText,
            candidateText: st.finalEssayDraft,
          })
        : ''
    }

    <div class="card">
      <div class="row-between" style="flex-wrap:wrap;gap:8px">
        <span class="m">Sudah selesai dengan soal ini?</span>
        <div class="row">
          <button type="button" class="ghost" data-ws-step="0">${icon('layers', 14)} Pilih Kategori Lain</button>
          <button type="button" id="ftNextQFinal" class="p">Latih Soal Berikutnya ${icon('arrow-right', 14)}</button>
        </div>
      </div>
    </div>`;
  }

  function renderGuideHtml() {
    return `<div class="card">
      <h3 class="card-title">1. Empat Macam Tema (Writing Task 2 Topic)</h3>
      <div class="ft-grid-2" style="margin-top:10px">
        ${FASTTRACK_THEMES.map(
          (t) => `<div class="ft-aspect-card">
            <b>${esc(t.label)}</b>
            <p class="m" style="margin:4px 0 6px">${esc(t.detail)}</p>
            <div class="m"><b>Bridging:</b> ${esc(t.bridgingExamples.join(' · '))}</div>
          </div>`
        ).join('')}
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">2. Organizing Words vs Restricting Terms</h3>
      <div class="ft-grid-2" style="margin-top:10px">
        <div class="ft-aspect-card">
          <span class="ft-inline-tag ow">OW</span> <b>Organizing Words</b>
          <p class="m" style="margin:6px 0 0">Inti topik — umumnya <b>subjek &amp; predikat hakiki</b> dari sebuah kalimat. <u>Bukan</u> bagian dari bridging.</p>
        </div>
        <div class="ft-aspect-card">
          <span class="ft-inline-tag rt">RT</span> <b>Restricting Terms</b>
          <p class="m" style="margin:6px 0 0">Semua kata/frasa pembatas topik (modifier): determiner, angka, comparison, adjective, adverb, prepositional phrase, serta aktor/konteks.</p>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">3. Types of Prompts (Kategori Writing Task 2)</h3>
      <div class="ft-grid-2" style="margin-top:10px">
        <div class="ft-aspect-card">
          <b>Ideas Task (What-Are Questions)</b>
          <ul class="ft-notes-list">
            ${PROMPT_SUBTYPES.ideas.map((s) => `<li><b>${esc(s.label)}:</b> ${esc(s.desc)}</li>`).join('')}
          </ul>
        </div>
        <div class="ft-aspect-card">
          <b>Evaluation Task (Yes-No / Discuss / Opinion)</b>
          <ul class="ft-notes-list">
            ${PROMPT_SUBTYPES.evaluation.map((s) => `<li><b>${esc(s.label)}:</b> ${esc(s.desc)}</li>`).join('')}
          </ul>
          <hr style="border:0;border-top:1px solid var(--b-soft);margin:8px 0">
          <b>Kombinasi:</b>
          <ul class="ft-notes-list">
            <li><b>Ideas – Evaluation Task:</b> ajukan ide lain dulu, lalu evaluasi mana yang terpenting.</li>
            <li><b>Evaluation – Ideas Task:</b> evaluasi efektivitas ide utama dulu, lalu usulkan alternatif lain.</li>
          </ul>
        </div>
      </div>
    </div>

    <div class="card">
      <h3 class="card-title">4. Point of View / POV</h3>
      <div class="ft-grid-3" style="margin-top:10px">
        ${POV_COUNT_OPTIONS.map(
          (p) => `<div class="ft-aspect-card">
            <b>${esc(p.label)}</b>
            <p class="m" style="margin:4px 0 0">${esc(p.when)}</p>
          </div>`
        ).join('')}
      </div>
      <div class="ft-legend-strip" style="margin-top:12px">
        ${ESSAY_ELEMENT_LEGEND.map((el) => `<span class="ft-legend-item"><b>${esc(el.code)}</b> ${esc(el.name)}</span>`).join('')}
      </div>
    </div>`;
  }

  function bindEvents() {
    const backHub = container.querySelector('#ftBackHub');
    if (backHub && onBack) backHub.onclick = () => onBack();

    container.querySelectorAll('[data-ft-tab]').forEach((btn) => {
      btn.onclick = () => {
        st.subTab = btn.dataset.ftTab;
        render();
      };
    });

    container.querySelectorAll('[data-ws-step]').forEach((btn) => {
      btn.onclick = () => {
        const next = Number(btn.dataset.wsStep) || 0;
        if (next >= 3 && !st.chosenPath) st.chosenPath = 'brainstorm';
        if (next === 4 && !st.finalEssayDraft.trim()) {
          st.finalEssayDraft =
            st.chosenPath === 'imitative' ? buildAssembledImitativeEssay(curPair()) : buildDraftFromBrainstorm();
        }
        st.workshopStep = next;
        render();
      };
    });

    // Step 0: Category selection
    container.querySelectorAll('[data-cat-start]').forEach((btn) => {
      btn.onclick = () => {
        const catId = btn.dataset.catStart;
        const cat = WRITING_TASK2_CATEGORIES.find((c) => c.id === catId);
        st.activeCategoryId = catId;
        const matchIdx = cat ? st.questions.findIndex((q) => cat.matchFn(q)) : 0;
        st.qIdx = matchIdx >= 0 ? matchIdx : 0;
        resetQuestionState({ nextStep: 1 });
        render();
      };
    });

    container.querySelectorAll('[data-cat-ai]').forEach((btn) => {
      btn.onclick = async () => {
        const catId = btn.dataset.catAi;
        const cat = WRITING_TASK2_CATEGORIES.find((c) => c.id === catId);
        st.activeCategoryId = catId;
        st.busy = true;
        st.error = '';
        render();
        try {
          const item = await api.fastTrackAnalyze({
            topic: st.selectedTopicFilter,
            targetCategory: cat?.targetCategory || '',
          });
          st.questions.unshift({ id: `ft_ai_${Date.now()}`, ...item });
          st.qIdx = 0;
          resetQuestionState({ nextStep: 1 });
        } catch (e) {
          st.error = `Gagal membuat soal AI: ${e.message}`;
        } finally {
          st.busy = false;
          render();
        }
      };
    });

    const tSel = container.querySelector('#ftTopicFilter');
    if (tSel) tSel.onchange = () => (st.selectedTopicFilter = tSel.value);

    const toggleCustom = container.querySelector('#ftToggleCustom');
    if (toggleCustom) {
      toggleCustom.onclick = () => {
        st.showCustomBox = !st.showCustomBox;
        render();
      };
    }
    const cancelCustom = container.querySelector('#ftCancelCustom');
    if (cancelCustom) {
      cancelCustom.onclick = () => {
        st.showCustomBox = false;
        render();
      };
    }
    const customInput = container.querySelector('#ftCustomInput');
    if (customInput) customInput.oninput = () => (st.customInput = customInput.value);

    const analyzeCustom = container.querySelector('#ftAnalyzeCustom');
    if (analyzeCustom) {
      analyzeCustom.onclick = async () => {
        const text = st.customInput.trim();
        if (!text) {
          st.error = 'Tempel teks soal Task 2 terlebih dahulu.';
          render();
          return;
        }
        st.busy = true;
        st.error = '';
        render();
        try {
          const item = await api.fastTrackAnalyze({ customQuestion: text });
          st.questions.unshift({ id: `ft_custom_${Date.now()}`, ...item });
          st.qIdx = 0;
          st.activeCategoryId = 'all';
          st.showCustomBox = false;
          st.customInput = '';
          resetQuestionState({ nextStep: 1 });
        } catch (e) {
          st.error = `Gagal menganalisis soal: ${e.message}`;
        } finally {
          st.busy = false;
          render();
        }
      };
    }

    // Step 1 controls
    const qSel = container.querySelector('#ftQSelect');
    if (qSel) {
      qSel.onchange = () => {
        st.qIdx = Number(qSel.value) || 0;
        resetQuestionState({ nextStep: 1 });
        render();
      };
    }
    const genAi = container.querySelector('#ftGenAi');
    if (genAi) {
      genAi.onclick = async () => {
        const cat = WRITING_TASK2_CATEGORIES.find((c) => c.id === st.activeCategoryId);
        st.busy = true;
        st.error = '';
        render();
        try {
          const item = await api.fastTrackAnalyze({
            topic: st.selectedTopicFilter,
            targetCategory: cat?.targetCategory || '',
          });
          st.questions.unshift({ id: `ft_ai_${Date.now()}`, ...item });
          st.qIdx = 0;
          resetQuestionState({ nextStep: 1 });
        } catch (e) {
          st.error = `Gagal membuat soal AI: ${e.message}`;
        } finally {
          st.busy = false;
          render();
        }
      };
    }

    container.querySelectorAll('[data-ft-step]').forEach((btn) => {
      btn.onclick = () => {
        st.analysisSubStep = Number(btn.dataset.ftStep) || 0;
        render();
      };
    });

    container.querySelectorAll('[data-ft-theme]').forEach((btn) => {
      btn.onclick = () => {
        if (st.themeChecked) return;
        st.themePick = btn.dataset.ftTheme;
        render();
      };
    });
    const checkTheme = container.querySelector('#ftCheckTheme');
    if (checkTheme) {
      checkTheme.onclick = () => {
        if (!st.themePick || st.themeChecked) return;
        st.themeChecked = true;
        st.themeCorrect = st.themePick === curQ().theme;
        if (st.themeCorrect) {
          st.score += 20;
          st.streak++;
        } else st.streak = 0;
        render();
      };
    }

    container.querySelectorAll('[data-ft-brush]').forEach((btn) => {
      btn.onclick = () => {
        st.activeBrush = btn.dataset.ftBrush;
        render();
      };
    });
    container.querySelectorAll('[data-ft-tok]').forEach((btn) => {
      btn.onclick = () => {
        if (st.owRtChecked) return;
        const idx = Number(btn.dataset.ftTok);
        if (st.tokenTags[idx] === st.activeBrush) delete st.tokenTags[idx];
        else st.tokenTags[idx] = st.activeBrush;
        render();
      };
    });
    const clearTokens = container.querySelector('#ftClearTokens');
    if (clearTokens) {
      clearTokens.onclick = () => {
        if (st.owRtChecked) return;
        st.tokenTags = {};
        render();
      };
    }
    const owNoteEl = container.querySelector('#ftOwNote');
    if (owNoteEl) owNoteEl.oninput = () => (st.owNote = owNoteEl.value);
    const rtNoteEl = container.querySelector('#ftRtNote');
    if (rtNoteEl) rtNoteEl.oninput = () => (st.rtNote = rtNoteEl.value);

    const checkOwRt = container.querySelector('#ftCheckOwRt');
    if (checkOwRt) {
      checkOwRt.onclick = () => {
        const q = curQ();
        const tokens = tokenizeSentence(q.topicText);
        const expOw = findMatchingTokens(tokens, q.coreKeywords);
        const expRt = findMatchingTokens(tokens, q.restrictingKeywords);
        const expBr = findBridgingTokenIdx(tokens, q.bridgingPhrases);
        let totalTarget = 0;
        let hits = 0;
        tokens.forEach((t) => {
          const isExpOw = expOw.has(t.idx);
          const isExpRt = expRt.has(t.idx) && !isExpOw;
          const isExpBr = expBr.has(t.idx) && !isExpOw;
          if (!isExpOw && !isExpRt && !isExpBr) return;
          if (STOP_WORDS.has(t.clean) && !isExpBr) return;
          totalTarget++;
          const picked = st.tokenTags[t.idx];
          if ((isExpOw && picked === 'ow') || (isExpRt && picked === 'rt') || (isExpBr && picked === 'br')) hits++;
        });
        st.owRtScore = totalTarget > 0 ? Math.round((hits / totalTarget) * 100) : 70;
        st.owRtChecked = true;
        st.score += Math.round(st.owRtScore / 4);
        render();
      };
    }

    container.querySelectorAll('[data-ft-cat]').forEach((btn) => {
      btn.onclick = () => {
        if (st.promptChecked) return;
        st.catPick = btn.dataset.ftCat;
        st.subPick = '';
        render();
      };
    });
    container.querySelectorAll('[data-ft-sub]').forEach((btn) => {
      btn.onclick = () => {
        if (st.promptChecked) return;
        st.subPick = btn.dataset.ftSub;
        render();
      };
    });
    const checkPrompt = container.querySelector('#ftCheckPrompt');
    if (checkPrompt) {
      checkPrompt.onclick = () => {
        if (!st.catPick || !st.subPick || st.promptChecked) return;
        const q = curQ();
        st.promptChecked = true;
        st.promptCorrect = st.catPick === q.promptCategory && st.subPick === q.promptSubType;
        if (st.promptCorrect) {
          st.score += 25;
          st.streak++;
        } else if (st.catPick === q.promptCategory) {
          st.score += 10;
          st.streak = 0;
        } else st.streak = 0;
        render();
      };
    }

    container.querySelectorAll('[data-ft-povcount]').forEach((btn) => {
      btn.onclick = () => {
        if (st.povChecked) return;
        st.povCountPick = btn.dataset.ftPovcount;
        render();
      };
    });
    container.querySelectorAll('[data-ft-whose]').forEach((btn) => {
      btn.onclick = () => {
        if (st.povChecked) return;
        st.whosePovPick = btn.dataset.ftWhose;
        render();
      };
    });
    const checkPov = container.querySelector('#ftCheckPov');
    if (checkPov) {
      checkPov.onclick = () => {
        if (!st.povCountPick || !st.whosePovPick || st.povChecked) return;
        const q = curQ();
        st.povChecked = true;
        st.povCorrect = st.povCountPick === q.povCount && st.whosePovPick === q.whosePov;
        if (st.povCorrect) {
          st.score += 20;
          st.streak++;
        } else if (st.povCountPick === q.povCount) {
          st.score += 8;
          st.streak = 0;
        } else st.streak = 0;
        if (st.themeChecked && st.owRtChecked && st.promptChecked) st.completed++;
        render();
      };
    }

    // Step 2: Choose Path
    container.querySelectorAll('[data-choose-path]').forEach((btn) => {
      btn.onclick = () => {
        st.chosenPath = btn.dataset.choosePath;
        st.workshopStep = 3;
        render();
      };
    });

    // Step 3A: Brainstorming Ideas
    const bs = container.querySelector('#ftBrainStance');
    if (bs) bs.oninput = () => (st.brainStance = bs.value);
    const b1 = container.querySelector('#ftBrain1');
    if (b1) b1.oninput = () => (st.brainBody1 = b1.value);
    const b2 = container.querySelector('#ftBrain2');
    if (b2) b2.oninput = () => (st.brainBody2 = b2.value);
    const bc = container.querySelector('#ftBrainConcl');
    if (bc) bc.oninput = () => (st.brainConclusion = bc.value);

    const toggleIdeas = container.querySelector('#ftToggleIdeas');
    if (toggleIdeas) {
      toggleIdeas.onclick = () => {
        st.showSampleIdeas = !st.showSampleIdeas;
        render();
      };
    }
    const toStep4Brain = container.querySelector('#ftToStep4FromBrain');
    if (toStep4Brain) {
      toStep4Brain.onclick = () => {
        st.finalEssayDraft = buildDraftFromBrainstorm();
        st.workshopStep = 4;
        render();
      };
    }

    // Step 3B: Imitative Writing
    const pSel = container.querySelector('#ftPairSelect');
    if (pSel) {
      pSel.onchange = () => {
        st.pIdx = Number(pSel.value) || 0;
        resetImitateState();
        render();
      };
    }
    const toggleModel = container.querySelector('#ftToggleModel');
    if (toggleModel) {
      toggleModel.onclick = () => {
        st.imShowModel = !st.imShowModel;
        render();
      };
    }
    const toggleRef = container.querySelector('#ftToggleRef');
    if (toggleRef) {
      toggleRef.onclick = () => {
        st.imShowRef = !st.imShowRef;
        render();
      };
    }
    const fillRef = container.querySelector('#ftFillRef');
    if (fillRef) {
      fillRef.onclick = () => {
        const ref = curPair().reference;
        st.imIntro = ref.intro;
        st.imBody1Open = ref.body1Open;
        st.imBody1Mid = ref.body1Mid;
        st.imBody2Open = ref.body2Open;
        st.imConclusion = ref.conclusion;
        render();
      };
    }
    const resetIm = container.querySelector('#ftResetIm');
    if (resetIm) {
      resetIm.onclick = () => {
        resetImitateState();
        render();
      };
    }
    const genPairAi = container.querySelector('#ftGenPairAi');
    if (genPairAi) {
      genPairAi.onclick = async () => {
        st.imBusy = true;
        st.imError = '';
        render();
        try {
          const p = await api.fastTrackImitate({ action: 'generate', topic: st.selectedTopicFilter });
          st.pairs.unshift({ id: `im_ai_${Date.now()}`, ...p });
          st.pIdx = 0;
          resetImitateState();
        } catch (e) {
          st.imError = `Gagal membuat pasangan soal AI: ${e.message}`;
        } finally {
          st.imBusy = false;
          render();
        }
      };
    }
    const reviewIm = container.querySelector('#ftReviewIm');
    if (reviewIm) {
      reviewIm.onclick = async () => {
        st.imBusy = true;
        st.imError = '';
        st.imReview = null;
        render();
        try {
          const res = await api.fastTrackImitate({
            action: 'review',
            pair: curPair(),
            attempt: {
              intro: st.imIntro,
              body1Open: st.imBody1Open,
              body1Mid: st.imBody1Mid,
              body2Open: st.imBody2Open,
              conclusion: st.imConclusion,
            },
          });
          st.imReview = res;
          if (Number.isFinite(Number(res?.overallScore))) {
            st.score += Math.round(Number(res.overallScore) / 4);
            st.completed++;
          }
        } catch (e) {
          st.imError = `Gagal mereview dengan AI: ${e.message}`;
        } finally {
          st.imBusy = false;
          render();
        }
      };
    }
    const toStep4Im = container.querySelector('#ftToStep4FromIm');
    if (toStep4Im) {
      toStep4Im.onclick = () => {
        st.finalEssayDraft = buildAssembledImitativeEssay(curPair());
        st.workshopStep = 4;
        render();
      };
    }

    const bindLivePreview = (id, key) => {
      const el = container.querySelector(id);
      if (!el) return;
      el.oninput = () => {
        st[key] = el.value;
        const preview = container.querySelector('#ftLivePreview');
        if (preview) preview.outerHTML = renderImitativePreviewHtml(curPair());
      };
    };
    bindLivePreview('#ftImIntro', 'imIntro');
    bindLivePreview('#ftImB1Open', 'imBody1Open');
    bindLivePreview('#ftImB1Mid', 'imBody1Mid');
    bindLivePreview('#ftImB2Open', 'imBody2Open');
    bindLivePreview('#ftImConcl', 'imConclusion');

    // Step 4: Final Polish & Official Examiner Review
    const finalDraftEl = container.querySelector('#ftFinalDraft');
    if (finalDraftEl) {
      finalDraftEl.oninput = () => {
        st.finalEssayDraft = finalDraftEl.value;
        const wcEl = container.querySelector('#ftFinalWc');
        if (wcEl) {
          const n = st.finalEssayDraft.trim().split(/\s+/).filter(Boolean).length;
          wcEl.textContent = `${n} kata · Target ideal 250–300 kata`;
        }
      };
    }
    const pullBtn = container.querySelector('#ftPullFromStep3');
    if (pullBtn) {
      pullBtn.onclick = () => {
        st.finalEssayDraft =
          st.chosenPath === 'imitative' ? buildAssembledImitativeEssay(curPair()) : buildDraftFromBrainstorm();
        render();
      };
    }
    const submitExaminer = container.querySelector('#ftSubmitExaminer');
    if (submitExaminer) {
      submitExaminer.onclick = async () => {
        const text = st.finalEssayDraft.trim();
        if (text.split(/\s+/).filter(Boolean).length < 20) {
          st.examinerError = 'Tulis minimal 20 kata (target ideal 250–300 kata) sebelum dinilai Examiner.';
          render();
          return;
        }
        const isImit = st.chosenPath === 'imitative';
        const qText = isImit ? curPair().targetQuestion : `${curQ().topicText} ${curQ().promptText}`;
        st.examinerBusy = true;
        st.examinerError = '';
        st.examinerResult = null;
        render();
        try {
          const res = await api.reviewSingle({
            type: 'writing',
            part: 'Task 2',
            topic: isImit ? curPair().title : curQ().topicLabel || 'Writing Task 2',
            question: qText,
            response: text,
          });
          st.examinerResult = res;
          st.completed++;
        } catch (e) {
          st.examinerError = `Gagal menilai esai: ${e.message}`;
        } finally {
          st.examinerBusy = false;
          render();
        }
      };
    }
    const nextQFinal = container.querySelector('#ftNextQFinal');
    if (nextQFinal) {
      nextQFinal.onclick = () => {
        st.qIdx = (st.qIdx + 1) % st.questions.length;
        resetQuestionState({ nextStep: 1 });
        render();
      };
    }
  }

  async function render() {
    if (!container) return;
    await destroyEditorsIn(container);
    let body = '';
    if (st.subTab === 'guide') {
      body = renderGuideHtml();
    } else if (st.workshopStep === 0) {
      body = step0CategoriesHtml();
    } else if (st.workshopStep === 1) {
      const subHtml =
        st.analysisSubStep === 0
          ? stepThemeHtml()
          : st.analysisSubStep === 1
          ? stepOwRtHtml()
          : st.analysisSubStep === 2
          ? stepPromptTypeHtml()
          : st.analysisSubStep === 3
          ? stepPovHtml()
          : stepSummaryAnalysisHtml();
      body = questionBannerHtml() + subHtml;
    } else if (st.workshopStep === 2) {
      body = step2ChoosePathHtml();
    } else if (st.workshopStep === 3) {
      body = st.chosenPath === 'imitative' ? step3ImitativeHtml() : step3BrainstormHtml();
    } else {
      body = step4PolishExaminerHtml();
    }

    container.innerHTML = topNavHtml() + body;
    syncResponsiveMenus(container);
    bindEvents();
    mountCKEditorsIn(container, (ta, plain) => {
      if (ta.id === 'ftBrainStance') st.brainStance = plain;
      else if (ta.id === 'ftBrain1') st.brainBody1 = plain;
      else if (ta.id === 'ftBrain2') st.brainBody2 = plain;
      else if (ta.id === 'ftBrainConcl') st.brainConclusion = plain;
      else if (ta.id === 'ftImIntro') {
        st.imIntro = plain;
        const p = container.querySelector('#ftLivePreview');
        if (p) p.outerHTML = renderImitativePreviewHtml(curPair());
      } else if (ta.id === 'ftImConcl') {
        st.imConclusion = plain;
        const p = container.querySelector('#ftLivePreview');
        if (p) p.outerHTML = renderImitativePreviewHtml(curPair());
      } else if (ta.id === 'ftFinalDraft') {
        st.finalEssayDraft = plain;
        const wcEl = container.querySelector('#ftFinalWc');
        if (wcEl) {
          const n = plain.trim().split(/\s+/).filter(Boolean).length;
          wcEl.textContent = `${n} kata · Target ideal 250–300 kata`;
        }
      }
    });
  }

  return {
    render,
    openCategory: (catId) => {
      st.subTab = 'workshop';
      const cat = WRITING_TASK2_CATEGORIES.find((c) => c.id === catId);
      st.activeCategoryId = cat ? catId : 'all';
      if (cat) {
        const matchIdx = st.questions.findIndex((q) => cat.matchFn(q));
        st.qIdx = matchIdx >= 0 ? matchIdx : 0;
        resetQuestionState({ nextStep: 1 });
      } else {
        st.workshopStep = 0;
      }
      render();
    },
    openImitative: () => {
      st.subTab = 'workshop';
      st.chosenPath = 'imitative';
      st.workshopStep = 3;
      render();
    },
    openTab: (tabName) => {
      st.subTab = tabName === 'guide' ? 'guide' : 'workshop';
      render();
    },
  };
}
