import { $, esc } from './utils.js';
import { api } from './api.js';
import { initAudioPlayButtons } from './audio.js';
import { createSpeakingModule, PART_CFG } from './speaking.js';
import { createWritingModule } from './writing.js';
import { createHistoryModule } from './history.js';

let localQuestions = {};

const speaking = createSpeakingModule(() => localQuestions);
const writing = createWritingModule(() => localQuestions);
const history = createHistoryModule(handleRetestFromHistory);

function showTab(tab) {
  $('spSection').hidden = tab !== 'speaking';
  $('wrSection').hidden = tab !== 'writing';
  $('hist').hidden = tab !== 'history';
  $('tS').className = tab === 'speaking' ? 'on' : '';
  $('tW').className = tab === 'writing' ? 'on' : '';
  $('tH').className = tab === 'history' ? 'on' : '';

  if (tab === 'writing') writing.ensureLoaded();
  if (tab === 'history') history.load();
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
    const pName = PART_CFG[item.part] ? item.part : 'Part 1';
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
  initAudioPlayButtons();
  $('tS').onclick = () => showTab('speaking');
  $('tW').onclick = () => showTab('writing');
  $('tH').onclick = () => showTab('history');

  const [qData, tData] = await Promise.all([api.getQuestions(), api.getTopics()]);
  localQuestions = qData;

  const topicOpts =
    '<option value="random">Topik: Acak (seperti ujian asli)</option>' +
    (tData.topics || []).map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
  $('spTopic').innerHTML = topicOpts;
  $('wrTopic').innerHTML = topicOpts;
  showTab('speaking');
}

init();
