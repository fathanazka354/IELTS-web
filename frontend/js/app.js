import { $, esc } from './utils.js';
import { api } from './api.js';
import { initAudioPlayButtons } from './audio.js';
import { createSpeakingModule, PART_CFG } from './speaking.js';
import { createWritingModule } from './writing.js';
import { createHistoryModule } from './history.js';
import { navigateRoute, parseRoute } from './router.js';
import { hydrateDomIcons, initFeedbackLanguage, initFocusMode, initResponsiveMenus, setFocusMode, showTestExitModal, syncResponsiveMenus } from './ui.js';
import { initReportActions } from './report.js';

let localQuestions = {};
let allTopics = [];
let writingSubtypes = {};
let currentTab = 'speaking';

const updateLocalQuestions = (nextBank) => {
  if (nextBank && typeof nextBank === 'object') {
    localQuestions = nextBank;
  }
};

const speaking = createSpeakingModule(
  () => localQuestions,
  navigateRoute,
  () => allTopics,
  updateLocalQuestions
);
const writing = createWritingModule(
  () => localQuestions,
  navigateRoute,
  () => allTopics,
  updateLocalQuestions,
  () => writingSubtypes
);
const history = createHistoryModule(handleRetestFromHistory, navigateRoute);

function getCurrentTabGuard() {
  if (currentTab === 'speaking') return speaking.getActiveGuard();
  if (currentTab === 'writing') return writing.getActiveGuard();
  return { active: false };
}

async function requestTabSwitch(nextTab) {
  if (nextTab === currentTab) return;
  const guard = getCurrentTabGuard();
  if (guard.active) {
    const choice = await showTestExitModal(guard);
    if (choice === 'stay') return;
    if (choice === 'finish' && guard.finishAndGrade) {
      await guard.finishAndGrade();
      return;
    }
    guard.abortTest?.();
  }
  showTab(nextTab);
}

function showTab(tab, { historyMode = 'push', route = null } = {}) {
  setFocusMode(false);
  currentTab = tab;
  $('spSection').hidden = tab !== 'speaking';
  $('wrSection').hidden = tab !== 'writing';
  $('hist').hidden = tab !== 'history';
  $('tS').className = tab === 'speaking' ? 'on' : '';
  $('tW').className = tab === 'writing' ? 'on' : '';
  $('tH').className = tab === 'history' ? 'on' : '';
  syncResponsiveMenus();

  if (tab === 'speaking') {
    if (route?.params) speaking.applyRouteParams(route.params);
    if (historyMode !== 'none') {
      navigateRoute({ tab: 'speaking', params: speaking.getRouteParams() }, { replace: historyMode === 'replace' });
    }
  } else if (tab === 'writing') {
    if (route?.params) {
      writing.applyRouteParams(route.params, { reloadIfChanged: historyMode === 'none' });
    }
    if (historyMode !== 'none') {
      navigateRoute({ tab: 'writing', params: writing.getRouteParams() }, { replace: historyMode === 'replace' });
    }
    writing.ensureLoaded();
  } else if (tab === 'history') {
    const histState = history.getRouteState();
    const filter = route?.filter ?? histState.filter;
    const detailId = route ? route.detailId : histState.detailId;
    if (historyMode !== 'none') {
      navigateRoute({ tab: 'history', filter, detailId }, { replace: historyMode === 'replace' });
    }
    if (historyMode === 'none' && history.hasLoaded()) {
      history.syncFromRoute({ filter, detailId });
    } else {
      history.load({ filter, detailId });
    }
  }
}

async function handleRetestFromHistory(item) {
  if (item.type === 'writing') {
    writing.loadFromHistory(item);
    showTab('writing');
    return;
  }

  const extractQs = (src, fallbackStr) => {
    if (src?.items_feedback?.length) return src.items_feedback.map((x) => x.question).filter(Boolean);
    if (src?.transcripts?.length) return src.transcripts.map((x) => x.question).filter(Boolean);
    return String(fallbackStr || '')
      .split(/\s*\|\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const parts = {};
  const partsOrder = [];
  if (item.result?.partBreakdown?.length) {
    for (const pb of item.result.partBreakdown) {
      const pName = PART_CFG[pb.part] ? pb.part : null;
      const qs = extractQs(pb, '');
      if (pName && qs.length) {
        partsOrder.push(pName);
        parts[pName] = {
          topic: pb.topic || item.topic || 'Riwayat',
          frames: [{ topic: pb.topic || item.topic || 'Riwayat', questions: qs }],
          questions: qs,
        };
      }
    }
  } else {
    const cleanPart = String(item.part || '').replace(/\s*\((Latihan|Guided Practice)\)\s*$/i, '').trim();
    const pName = PART_CFG[cleanPart] ? cleanPart : 'Part 1';
    const qs = extractQs(item.result, item.question);
    if (qs.length) {
      partsOrder.push(pName);
      parts[pName] = {
        topic: item.topic || 'Riwayat',
        frames: [{ topic: item.topic || 'Riwayat', questions: qs }],
        questions: qs,
      };
    }
  }

  if (!partsOrder.length) {
    alert('Daftar soal tidak tersedia pada entri riwayat ini.');
    return;
  }

  showTab('speaking');
  await speaking.startFromHistory({ source: 'history', parts }, partsOrder);
}

async function init() {
  hydrateDomIcons();
  initFeedbackLanguage();
  initFocusMode();
  initResponsiveMenus();
  initAudioPlayButtons();
  initReportActions();
  $('tS').onclick = () => requestTabSwitch('speaking');
  $('tW').onclick = () => requestTabSwitch('writing');
  $('tH').onclick = () => requestTabSwitch('history');

  window.addEventListener('beforeunload', (e) => {
    if (getCurrentTabGuard().active) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  const [qData, tData] = await Promise.all([api.getQuestions(), api.getTopics()]);
  localQuestions = qData;
  allTopics = tData.topics || [];
  writingSubtypes = tData.writingSubtypes || {};

  const topicOpts =
    '<option value="random">Topik: Acak (seperti ujian asli)</option>' +
    allTopics.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  $('spTopic').innerHTML = topicOpts;
  $('wrTopic').innerHTML = topicOpts;

  window.addEventListener('popstate', () => {
    const route = parseRoute();
    showTab(route.tab, { historyMode: 'none', route });
  });

  const initialRoute = parseRoute();
  showTab(initialRoute.tab, { historyMode: 'replace', route: initialRoute });
}

init();
