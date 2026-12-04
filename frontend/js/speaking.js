import { $, esc, fmt } from './utils.js';
import { api } from './api.js';
import { convertRecordedChunks, speakExaminer, stopSpeech } from './audio.js';
import { renderReviewCard, renderOverallReport } from './report.js';
import { setSelectIfValid } from './router.js';
import { createPracticeController } from './practice.js';
import { createGamesModule } from './games.js';
import { icon, loadingCardHtml, loadingInlineHtml, setButtonLoading, setFocusMode, showTestExitModal, syncResponsiveMenus } from './ui.js';

export const PART_CFG = {
  'Part 1': { totalSec: 270, qSec: 55, prepSec: 0 },
  'Part 2': { totalSec: 180, qSec: 120, prepSec: 60 },
  'Part 3': { totalSec: 300, qSec: 65, prepSec: 0 },
};

const MIN_NEXT_Q_SEC = 15;

export function createSpeakingModule(
  getLocalBank,
  onRouteChange = () => {},
  getTopicsList = () => [],
  onLocalBankUpdated = () => {}
) {
  let spMode = 'sim';
  const practice = createPracticeController({
    type: 'speaking',
    container: $('spPractice'),
    getTopics: getTopicsList,
    getLocalBank,
    onLocalBankUpdated,
    onSyncRoute: () => syncRoute(),
  });
  const games = createGamesModule({
    type: 'speaking',
    container: $('spGames'),
    getTopics: getTopicsList,
  });
  const sp = {
    active: false,
    partsOrder: [],
    partIdx: 0,
    frameIdx: 0,
    qIdx: 0,
    phase: 'idle',
    evalMode: 'end',
    autoRec: true,
    useTts: true,
    pack: null,
    answers: {},
    partReports: [],
    totalRem: 0,
    partRem: 0,
    qRem: 0,
    tickId: null,
    advancing: false,
    micStream: null,
    mediaRec: null,
    chunks: [],
    recOn: false,
    recStart: 0,
    lastClip: null,
    clipUrl: '',
  };

  function resetPreview() {
    sp.lastClip = null;
    if (sp.clipUrl) {
      URL.revokeObjectURL(sp.clipUrl);
      sp.clipUrl = '';
    }
    $('spPlayer').hidden = true;
    $('spPlayer').removeAttribute('src');
  }

  async function ensureMic() {
    if (sp.micStream) return sp.micStream;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      throw new Error('Browser tidak mendukung rekam mikrofon.');
    }
    sp.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    return sp.micStream;
  }

  async function startRec() {
    if (sp.recOn) return;
    resetPreview();
    const stream = await ensureMic();
    const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    const chosen = mimes.find((m) => MediaRecorder.isTypeSupported(m));
    sp.mediaRec = chosen ? new MediaRecorder(stream, { mimeType: chosen }) : new MediaRecorder(stream);
    sp.chunks = [];
    sp.recStart = Date.now();
    sp.mediaRec.ondataavailable = (e) => {
      if (e.data?.size) sp.chunks.push(e.data);
    };
    sp.mediaRec.start();
    sp.recOn = true;
    $('spRec').innerHTML = `${icon('square', 14)} Stop Rekam`;
    $('spRec').className = 'danger';
    $('spRecSt').innerHTML = '<span class="rec-dot"></span> Sedang merekam...';
  }

  function stopRec() {
    if (!sp.recOn || !sp.mediaRec) return Promise.resolve(sp.lastClip);
    return new Promise((resolve) => {
      const rec = sp.mediaRec;
      rec.onstop = async () => {
        sp.recOn = false;
        $('spRec').innerHTML = `${icon('mic', 15)} Rekam Ulang`;
        $('spRec').className = 'p';
        const durationSec = Math.max(1, Math.round((Date.now() - sp.recStart) / 1000));
        if (!sp.chunks.length) {
          resolve(null);
          return;
        }
        $('spRecSt').innerHTML = loadingInlineHtml('Menyimpan audio...');
        try {
          const { finalBlob, audioMimeType, audioBase64 } = await convertRecordedChunks(sp.chunks, rec.mimeType);
          sp.lastClip = { audioBase64, audioMimeType, durationSec };
          if (sp.clipUrl) URL.revokeObjectURL(sp.clipUrl);
          sp.clipUrl = URL.createObjectURL(finalBlob);
          $('spPlayer').src = sp.clipUrl;
          $('spPlayer').hidden = false;
          $('spRecSt').textContent = `Audio tersimpan (${durationSec} dtk)`;
          resolve(sp.lastClip);
        } catch (err) {
          $('spRecSt').textContent = `Gagal memproses audio: ${err.message}`;
          resolve(null);
        }
      };
      rec.stop();
    });
  }

  function cleanupMedia() {
    clearInterval(sp.tickId);
    sp.tickId = null;
    stopSpeech();
    if (sp.mediaRec && sp.recOn) {
      try {
        sp.mediaRec.onstop = null;
        sp.mediaRec.stop();
      } catch {}
    }
    sp.recOn = false;
    sp.micStream?.getTracks().forEach((t) => t.stop());
    sp.micStream = null;
    resetPreview();
  }

  function shuffleList(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function normalizeLocalFrames(rawList, fallbackLabel, selectedTopic) {
    const splitQ = (str) =>
      String(str || '')
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);

    const frames = [];
    const looseStrings = [];

    for (const item of rawList || []) {
      if (item && typeof item === 'object' && Array.isArray(item.questions)) {
        const qs = item.questions.map((q) => String(q || '').trim()).filter(Boolean);
        const lbl = item.source && item.topic && item.source !== item.topic ? `${item.source} — ${item.topic}` : item.topic || item.source || fallbackLabel;
        if (qs.length) frames.push({ topic: lbl, questions: qs });
      } else {
        const parts = splitQ(item);
        if (parts.length >= 3) frames.push({ topic: fallbackLabel, questions: parts });
        else looseStrings.push(...parts);
      }
    }

    for (let i = 0; i < looseStrings.length; i += 3) {
      const chunk = looseStrings.slice(i, i + 3);
      if (chunk.length) frames.push({ topic: `${fallbackLabel} #${frames.length + 1}`, questions: chunk });
    }

    const shuffled = shuffleList(frames);
    if (selectedTopic && selectedTopic !== 'random') {
      const idx = shuffled.findIndex((f) => f.topic.toLowerCase() === selectedTopic.toLowerCase());
      if (idx > 0) {
        const [matched] = shuffled.splice(idx, 1);
        shuffled.unshift(matched);
      }
    }
    return shuffled;
  }

  function localSpeakingPack(selectedTopic = 'random') {
    const Q = getLocalBank();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)] || '';
    const p1List = normalizeLocalFrames(Q.speaking?.['Part 1'], 'Bank Lokal Part 1', selectedTopic);
    const rawP2 = pick(Q.speaking?.['Part 2'] || []);
    const p2Text = typeof rawP2 === 'object' ? rawP2.question || '' : String(rawP2 || '');
    const p2Topic = typeof rawP2 === 'object' ? rawP2.source || rawP2.topic || 'Cue Card Lokal' : 'Cue Card Lokal';
    const p3List = normalizeLocalFrames(Q.speaking?.['Part 3'], 'Bank Lokal Part 3', selectedTopic);

    return {
      source: 'local',
      parts: {
        'Part 1': {
          topic: 'Bank soal lokal',
          frames: p1List.length
            ? p1List
            : [{ topic: 'Work & Everyday Life', questions: ['What do you do for work or study?', 'Do you enjoy it? Why?', 'What part of your daily routine do you enjoy most?'] }],
        },
        'Part 2': { topic: p2Topic, frames: [{ topic: p2Topic, questions: [p2Text] }] },
        'Part 3': {
          topic: 'Bank soal lokal',
          frames: p3List.length
            ? p3List
            : [{ topic: 'Society & Technology', questions: ['How has technology changed the way people learn?', 'Should governments invest more in education?', 'What skills will be most valuable in the future?'] }],
        },
      },
    };
  }

  function currentPartName() {
    return sp.partsOrder[sp.partIdx];
  }

  function getPartFrames(partName) {
    const p = sp.pack?.parts?.[partName];
    if (!p) return [];
    if (Array.isArray(p.frames) && p.frames.length) return p.frames;
    if (Array.isArray(p.questions) && p.questions.length) return [{ topic: p.topic || 'General', questions: p.questions }];
    return [];
  }

  function updateTimerDisplays() {
    $('spTotalTm').textContent = fmt(sp.totalRem);
    $('spPartTm').textContent = fmt(sp.partRem);
    $('spQTm').textContent = fmt(sp.qRem);
    $('spQTm').className = 'big' + (sp.qRem <= 10 ? ' low' : sp.qRem <= 20 ? ' warn' : '');
    $('spPartTm').className = 'big' + (sp.partRem <= 15 ? ' low' : sp.partRem <= 30 ? ' warn' : '');
  }

  function startPart(idx) {
    sp.partIdx = idx;
    sp.frameIdx = 0;
    sp.qIdx = 0;
    const partName = currentPartName();
    sp.partRem = PART_CFG[partName].totalSec;
    sp.answers[partName] = [];
    renderCurrentQuestion();
    clearInterval(sp.tickId);
    sp.tickId = setInterval(onTick, 1000);
  }

  async function renderCurrentQuestion() {
    const partName = currentPartName();
    const frames = getPartFrames(partName);
    const frame = frames[sp.frameIdx] || { topic: 'General', questions: [''] };
    const qs = frame.questions;
    const qText = qs[sp.qIdx];
    const cfg = PART_CFG[partName];

    $('spPartLabel').textContent = `Sisa ${partName}`;
    $('spMeta').textContent =
      partName === 'Part 2'
        ? `${partName} · Cue Card · Topik: ${frame.topic}`
        : `${partName} · Topik ${sp.frameIdx + 1}: ${frame.topic} · Soal ${sp.qIdx + 1}/${qs.length}`;
    $('spQ').textContent = qText;
    $('spNote').value = '';
    resetPreview();

    if (partName === 'Part 2' && sp.phase !== 'speak') {
      sp.phase = 'prep';
      sp.qRem = cfg.prepSec;
      $('spQLabel').textContent = 'Persiapan (Prep)';
      $('spRec').hidden = true;
      $('spPrepDone').hidden = false;
      $('spNext').hidden = true;
      $('spEndPart').hidden = true;
      $('spRecSt').textContent = 'Gunakan 1 menit untuk membaca cue card & mencatat poin.';
      $('spNote').placeholder = 'Catat poin-poin penting untuk cue card Anda (1 menit)...';
      speakExaminer(`Now I am going to give you a topic. You have one minute to prepare. ${qText}`, sp.useTts);
    } else {
      sp.phase = 'speak';
      sp.qRem = Math.min(cfg.qSec, sp.partRem);
      $('spQLabel').textContent = partName === 'Part 2' ? 'Waktu Bicara' : 'Batas Soal Ini';
      $('spRec').hidden = false;
      $('spPrepDone').hidden = true;
      $('spNext').hidden = false;
      $('spEndPart').hidden = partName === 'Part 2';

      const isLastInFrame = sp.qIdx >= qs.length - 1;
      if (partName === 'Part 2') {
        $('spNext').innerHTML = `Selesai Part 2 ${icon('arrow-right', 15)}`;
      } else if (sp.partRem < MIN_NEXT_Q_SEC) {
        $('spNext').innerHTML = `Selesai ${esc(partName)} ${icon('arrow-right', 15)}`;
      } else if (isLastInFrame) {
        $('spNext').innerHTML = `Pindah Topik Berikutnya ${icon('arrow-right', 15)}`;
      } else {
        $('spNext').innerHTML = `Soal Berikutnya ${icon('arrow-right', 15)}`;
      }

      $('spNote').placeholder = 'Opsional: catatan teks atau jawaban manual jika tidak rekam audio...';
      if (partName === 'Part 2') {
        speakExaminer('Please begin speaking now.', sp.useTts);
      } else if (sp.qIdx === 0 && sp.frameIdx > 0) {
        speakExaminer(`Now let's move on to another topic. ${qText}`, sp.useTts);
      } else {
        speakExaminer(qText, sp.useTts);
      }

      if (sp.autoRec) {
        try {
          await startRec();
        } catch {
          $('spRecSt').textContent = 'Klik Rekam untuk mulai bicara.';
        }
      } else {
        $('spRec').innerHTML = `${icon('mic', 15)} Rekam`;
        $('spRec').className = 'p';
        $('spRecSt').textContent = 'Klik Rekam untuk menjawab.';
      }
    }
    updateTimerDisplays();
  }

  function onTick() {
    if (!sp.active || sp.advancing) return;
    if (sp.totalRem > 0) sp.totalRem--;
    if (sp.partRem > 0) sp.partRem--;
    if (sp.qRem > 0) sp.qRem--;
    updateTimerDisplays();

    if (sp.phase === 'prep' && sp.qRem <= 0) {
      sp.phase = 'speak';
      renderCurrentQuestion();
      return;
    }
    if (sp.phase === 'speak' && (sp.qRem <= 0 || sp.partRem <= 0)) {
      advanceStep(sp.partRem <= 0);
    }
  }

  async function fetchExtraTopicFrame(partName, frames) {
    try {
      const excludeTopics = frames.map((f) => f.topic).filter(Boolean);
      const j = await api.generateQuestion({ type: 'speaking', part: partName, topic: 'random', excludeTopics });
      return j.frames?.length ? j.frames : [{ topic: j.topic, questions: j.questions }];
    } catch {
      return null;
    }
  }

  async function advanceStep(forceEndPart) {
    if (sp.advancing || !sp.active) return;
    sp.advancing = true;
    $('spNext').disabled = true;
    $('spEndPart').disabled = true;
    stopSpeech();

    try {
      const clip = sp.recOn ? await stopRec() : sp.lastClip;
      const partName = currentPartName();
      const frames = getPartFrames(partName);
      const frame = frames[sp.frameIdx] || { topic: '', questions: [''] };

      sp.answers[partName].push({
        question: frame.questions[sp.qIdx],
        topic: frame.topic,
        response: $('spNote').value.trim(),
        audioBase64: clip?.audioBase64 || undefined,
        audioMimeType: clip?.audioMimeType || undefined,
        durationSec: clip?.durationSec || 0,
      });

      if (!forceEndPart && sp.partRem >= MIN_NEXT_Q_SEC) {
        if (sp.qIdx < frame.questions.length - 1) {
          sp.qIdx++;
          sp.phase = 'idle';
          await renderCurrentQuestion();
          return;
        }
        if (sp.frameIdx < frames.length - 1) {
          sp.frameIdx++;
          sp.qIdx = 0;
          sp.phase = 'idle';
          await renderCurrentQuestion();
          return;
        }
        if (partName !== 'Part 2') {
          $('spRecSt').innerHTML = loadingInlineHtml('Sisa waktu masih ada — menyiapkan topik baru...');
          const extra = await fetchExtraTopicFrame(partName, frames);
          if (extra?.length && sp.partRem >= MIN_NEXT_Q_SEC) {
            sp.pack.parts[partName].frames = [...frames, ...extra];
            sp.frameIdx++;
            sp.qIdx = 0;
            sp.phase = 'idle';
            await renderCurrentQuestion();
            return;
          }
        }
      }
      await finishCurrentPart();
    } finally {
      sp.advancing = false;
      $('spNext').disabled = false;
      $('spEndPart').disabled = false;
    }
  }

  async function evaluateSinglePart(partName) {
    const items = sp.answers[partName] || [];
    const coveredTopics = [...new Set(items.map((i) => i.topic).filter(Boolean))];
    const topic = coveredTopics.length ? coveredTopics.join(', ') : sp.pack.parts[partName]?.topic || '';
    const targetBand = $('spTargetBand')?.value || undefined;
    const result = await api.reviewSpeakingPart({ part: partName, topic, items, targetBand });
    return { part: partName, topic, hasAudio: items.some((i) => Boolean(i.audioBase64)), result };
  }

  function restartActionsHtml() {
    return '<div class="row no-print" style="margin-top:12px"><button class="p" id="spRetrySame" type="button">Ulangi Soal yang Sama</button><button id="spResetNew" type="button">Reset &amp; Buat Soal Baru</button><button id="spPrint" type="button">Print / Simpan PDF</button></div>';
  }

  function bindRestartActions() {
    if ($('spRetrySame')) $('spRetrySame').onclick = () => restartWithSameQuestions();
    if ($('spResetNew')) $('spResetNew').onclick = () => exitToSetup();
    if ($('spPrint')) $('spPrint').onclick = () => window.print();
  }

  async function finishCurrentPart() {
    clearInterval(sp.tickId);
    sp.tickId = null;
    const partName = currentPartName();
    const hasMoreParts = sp.partIdx < sp.partsOrder.length - 1;

    if (sp.evalMode === 'per_part') {
      setFocusMode(false);
      $('spTest').hidden = true;
      $('spOut').innerHTML = loadingCardHtml(`Examiner sedang menilai ${partName}...`, 'Menganalisis transkrip, kelancaran, pronunciation & collocation.');
      try {
        const report = await evaluateSinglePart(partName);
        sp.partReports.push(report);
        let nextBtn = '';
        if (hasMoreParts) {
          nextBtn = `<div class="row no-print" style="margin-top:10px"><button class="p" id="spContPart" type="button">Lanjut ke ${esc(sp.partsOrder[sp.partIdx + 1])} ${icon('arrow-right', 15)}</button><button id="spPrint" type="button">${icon('printer', 14)} Print / Simpan PDF</button></div>`;
        } else if (sp.partsOrder.length > 1) {
          nextBtn = `<div class="row no-print" style="margin-top:10px"><button class="p" id="spFinishAll" type="button">Lihat Band Keseluruhan ${icon('arrow-right', 15)}</button><button id="spPrint" type="button">${icon('printer', 14)} Print / Simpan PDF</button></div>`;
        } else {
          nextBtn = restartActionsHtml();
        }
        const singlePartNote =
          sp.partsOrder.length === 1
            ? '<div class="card m no-print">Catatan: Skor ini estimasi AI untuk 1 part saja. Untuk estimasi Band Speaking yang lebih akurat, pilih <b>Full Mock Test (Part 1–3)</b>.</div>'
            : '';

        $('spOut').innerHTML =
          renderReviewCard(report.result, `${partName} · ${report.topic}`, { modeLabel: 'IELTS Speaking Assessment' }) +
          singlePartNote +
          nextBtn;

        if ($('spContPart')) {
          $('spContPart').onclick = () => {
            $('spOut').innerHTML = '';
            $('spTest').hidden = false;
            sp.phase = 'idle';
            startPart(sp.partIdx + 1);
          };
        }
        if ($('spFinishAll')) $('spFinishAll').onclick = () => finalizeOverall();
        bindRestartActions();
      } catch (e) {
        $('spOut').innerHTML =
          `<div class="card del">Error menilai ${esc(partName)}: ${esc(e.message)}</div>` +
          `<div class="row no-print"><button id="spRetryPart" class="p" type="button">Coba Nilai Ulang</button>${
            hasMoreParts ? `<button id="spSkipPart" type="button">Lanjut ke ${esc(sp.partsOrder[sp.partIdx + 1])}</button>` : ''
          }<button id="spBack" type="button">Kembali</button></div>`;
        if ($('spRetryPart')) $('spRetryPart').onclick = () => finishCurrentPart();
        if ($('spSkipPart')) {
          $('spSkipPart').onclick = () => {
            $('spOut').innerHTML = '';
            $('spTest').hidden = false;
            sp.phase = 'idle';
            startPart(sp.partIdx + 1);
          };
        }
        if ($('spBack')) $('spBack').onclick = () => exitToSetup();
      }
      return;
    }

    if (hasMoreParts) {
      sp.phase = 'idle';
      startPart(sp.partIdx + 1);
    } else {
      await evaluateAllAtEnd();
    }
  }

  async function evaluateAllAtEnd() {
    setFocusMode(false);
    $('spTest').hidden = true;
    sp.partReports = [];
    for (let i = 0; i < sp.partsOrder.length; i++) {
      const p = sp.partsOrder[i];
      const items = sp.answers[p] || [];
      const hasContent = items.some((it) => Boolean(it.audioBase64) || (it.response && it.response.trim()));
      if (!hasContent) continue;
      $('spOut').innerHTML = loadingCardHtml(
        `Examiner sedang menilai ${p} (${i + 1}/${sp.partsOrder.length})...`,
        'Menganalisis audio, transkrip, pronunciation & grammar formulas.'
      );
      try {
        sp.partReports.push(await evaluateSinglePart(p));
      } catch (e) {
        $('spOut').innerHTML =
          `<div class="card del">Gagal menilai ${esc(p)}: ${esc(e.message)}</div>` +
          `<div class="row no-print"><button class="p" id="spRetryAll" type="button">Coba Nilai Ulang</button><button id="spBack" type="button">Kembali</button></div>`;
        $('spRetryAll').onclick = () => evaluateAllAtEnd();
        $('spBack').onclick = () => exitToSetup();
        return;
      }
    }
    await finalizeOverall();
  }

  async function finalizeOverall() {
    cleanupMedia();
    sp.active = false;
    if (!sp.partReports.length) {
      $('spOut').innerHTML = '<div class="card del">Tidak ada jawaban yang terekam atau tertulis selama tes.</div>' + restartActionsHtml();
      bindRestartActions();
      return;
    }
    if (sp.partReports.length === 1) {
      const r = sp.partReports[0];
      const singleNote =
        '<div class="card m no-print">Catatan: Skor ini estimasi AI untuk 1 part saja. Untuk estimasi Band Speaking yang lebih akurat, pilih <b>Full Mock Test (Part 1–3)</b>.</div>';
      $('spOut').innerHTML =
        renderReviewCard(r.result, `${r.part} · ${r.topic}`, { modeLabel: 'IELTS Speaking Assessment' }) +
        singleNote +
        restartActionsHtml();
      bindRestartActions();
      return;
    }

    $('spOut').innerHTML = loadingCardHtml('Menghitung Band Keseluruhan (Part 1–3)...', 'Menyusun ringkasan penilaian lintas part.');
    try {
      const overall = await api.reviewOverall(sp.partReports);
      $('spOut').innerHTML = renderOverallReport(overall) + restartActionsHtml();
      bindRestartActions();
    } catch (e) {
      $('spOut').innerHTML = `<div class="card del">Error: ${esc(e.message)}</div>` + restartActionsHtml();
      bindRestartActions();
    }
  }

  async function restartWithSameQuestions() {
    if (!sp.pack?.parts || !sp.partsOrder.length) {
      exitToSetup();
      return;
    }
    cleanupMedia();
    sp.partIdx = 0;
    sp.frameIdx = 0;
    sp.qIdx = 0;
    sp.phase = 'idle';
    sp.advancing = false;
    sp.answers = {};
    sp.partReports = [];
    $('spOut').innerHTML = '';
    sp.autoRec = $('spAutoRec').checked;
    sp.useTts = $('spTts').checked;
    if (sp.autoRec) {
      try {
        await ensureMic();
      } catch {
        sp.autoRec = false;
      }
    }
    sp.active = true;
    sp.totalRem = sp.partsOrder.reduce((s, p) => s + PART_CFG[p].totalSec, 0);
    $('totalBox').hidden = sp.partsOrder.length === 1;
    $('spSetup').hidden = true;
    $('spTest').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    startPart(0);
  }

  function exitToSetup() {
    setFocusMode(false);
    cleanupMedia();
    sp.active = false;
    sp.advancing = false;
    sp.frameIdx = 0;
    sp.phase = 'idle';
    $('spTest').hidden = true;
    $('spSetup').hidden = spMode !== 'sim';
    $('spOut').innerHTML = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateSourceUi() {
    const src = $('spSource')?.value || 'ai';
    const scope = $('spScope')?.value || 'full';
    if ($('spCustomBox')) $('spCustomBox').hidden = src !== 'custom';
    if ($('spCustomP1Wrap')) $('spCustomP1Wrap').hidden = scope !== 'full' && scope !== 'Part 1';
    if ($('spCustomP2Wrap')) $('spCustomP2Wrap').hidden = scope !== 'full' && scope !== 'Part 2';
    if ($('spCustomP3Wrap')) $('spCustomP3Wrap').hidden = scope !== 'full' && scope !== 'Part 3';
  }

  async function buildCustomSpeakingPack(scope) {
    const label = $('spCustomLabel')?.value.trim() || 'Soal Asli / Cambridge';
    const parseLines = (txt) =>
      String(txt || '')
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);

    const p1Qs = parseLines($('spCustomP1')?.value);
    const p2Q = ($('spCustomP2')?.value || '').trim();
    const p3Qs = parseLines($('spCustomP3')?.value);

    const needP1 = scope === 'full' || scope === 'Part 1';
    const needP2 = scope === 'full' || scope === 'Part 2';
    const needP3 = scope === 'full' || scope === 'Part 3';

    if ((needP1 && !p1Qs.length) || (needP2 && !p2Q) || (needP3 && !p3Qs.length)) {
      throw new Error('Lengkapi pertanyaan pada bagian Speaking yang dipilih terlebih dahulu.');
    }

    if ($('spCustomSave')?.checked) {
      let latestBank = null;
      if (needP1) latestBank = (await api.saveCustomQuestion({ type: 'speaking', part: 'Part 1', source: label, topic: label, questions: p1Qs })).questions;
      if (needP2) latestBank = (await api.saveCustomQuestion({ type: 'speaking', part: 'Part 2', source: label, topic: label, question: p2Q })).questions;
      if (needP3) latestBank = (await api.saveCustomQuestion({ type: 'speaking', part: 'Part 3', source: label, topic: label, questions: p3Qs })).questions;
      if (latestBank) onLocalBankUpdated(latestBank);
    }

    const parts = {};
    if (needP1) parts['Part 1'] = { topic: label, frames: [{ topic: label, questions: p1Qs }], questions: p1Qs };
    if (needP2) parts['Part 2'] = { topic: label, frames: [{ topic: label, questions: [p2Q] }], questions: [p2Q] };
    if (needP3) parts['Part 3'] = { topic: label, frames: [{ topic: label, questions: p3Qs }], questions: p3Qs };
    return { source: 'custom', parts };
  }

  $('spStart').onclick = async () => {
    if (spMode !== 'sim') return;
    const scope = $('spScope').value;
    const sourceMode = $('spSource')?.value || 'ai';
    sp.evalMode = $('spEvalMode').value;
    sp.autoRec = $('spAutoRec').checked;
    sp.useTts = $('spTts').checked;
    sp.partsOrder = scope === 'full' ? ['Part 1', 'Part 2', 'Part 3'] : [scope];
    sp.partIdx = 0;
    sp.frameIdx = 0;
    sp.qIdx = 0;
    sp.phase = 'idle';
    sp.answers = {};
    sp.partReports = [];
    $('spOut').innerHTML = '';
    setButtonLoading($('spStart'), true, 'Menyiapkan Soal...');
    $('spSetupSt').innerHTML = loadingInlineHtml('Meminta izin mikrofon & menyiapkan soal examiner...');

    if (sourceMode === 'custom') {
      try {
        sp.pack = await buildCustomSpeakingPack(scope);
      } catch (e) {
        $('spSetupSt').textContent = e.message;
        setButtonLoading($('spStart'), false);
        return;
      }
    }

    try {
      if (sp.autoRec) await ensureMic();
    } catch {
      sp.autoRec = false;
      $('spSetupSt').innerHTML = loadingInlineHtml('Mikrofon tidak diizinkan (mode ketik teks aktif). Memuat soal...');
    }

    if (sourceMode === 'local') {
      sp.pack = localSpeakingPack($('spTopic').value);
    } else if (sourceMode === 'ai') {
      try {
        if (scope === 'full') {
          sp.pack = await api.generateSpeakingSession({ topic: $('spTopic').value });
        } else {
          const j = await api.generateQuestion({ type: 'speaking', part: scope, topic: $('spTopic').value });
          const frames = j.frames?.length ? j.frames : [{ topic: j.topic, questions: j.questions }];
          sp.pack = { parts: { [scope]: { topic: j.topic, frames, questions: j.questions } } };
        }
      } catch (e) {
        sp.pack = localSpeakingPack($('spTopic').value);
        $('spSetupSt').textContent = `Memakai soal lokal (${e.message})`;
      }
    }

    if (spMode !== 'sim') {
      cleanupMedia();
      sp.active = false;
      setButtonLoading($('spStart'), false);
      $('spSetupSt').textContent = '';
      return;
    }

    sp.active = true;
    sp.totalRem = sp.partsOrder.reduce((s, p) => s + PART_CFG[p].totalSec, 0);
    $('totalBox').hidden = sp.partsOrder.length === 1;
    $('spSetup').hidden = true;
    $('spTest').hidden = false;
    setButtonLoading($('spStart'), false);
    $('spSetupSt').textContent = '';
    startPart(0);
  };

  $('spSpeakBtn').onclick = () => speakExaminer($('spQ').textContent, true);
  $('spPrepDone').onclick = () => {
    if (sp.phase !== 'prep') return;
    sp.phase = 'speak';
    renderCurrentQuestion();
  };
  $('spRec').onclick = async () => {
    if (sp.recOn) await stopRec();
    else {
      try {
        await startRec();
      } catch (e) {
        $('spRecSt').textContent = e.message;
      }
    }
  };
  $('spNext').onclick = () => advanceStep(false);
  $('spEndPart').onclick = () => advanceStep(true);
  $('spCancel').onclick = async () => {
    const guard = getActiveGuard();
    if (guard.active) {
      const choice = await showTestExitModal(guard);
      if (choice === 'stay') return;
      if (choice === 'finish' && guard.finishAndGrade) {
        await guard.finishAndGrade();
        return;
      }
    }
    exitToSetup();
  };

  function setMode(nextMode, { updateRoute = true } = {}) {
    spMode = nextMode === 'practice' ? 'practice' : nextMode === 'games' ? 'games' : 'sim';
    $('spModeSim').className = spMode === 'sim' ? 'on' : '';
    $('spModePractice').className = spMode === 'practice' ? 'on' : '';
    if ($('spModeGames')) $('spModeGames').className = spMode === 'games' ? 'on' : '';
    syncResponsiveMenus($('spSection'));

    if (spMode !== 'games') games.deactivate();
    if (spMode === 'practice') {
      if (sp.active) exitToSetup();
      $('spSetup').hidden = true;
      $('spTest').hidden = true;
      $('spOut').hidden = true;
      if ($('spGames')) $('spGames').hidden = true;
      $('spPractice').hidden = false;
      practice.render();
    } else if (spMode === 'games') {
      if (sp.active) exitToSetup();
      $('spSetup').hidden = true;
      $('spTest').hidden = true;
      $('spOut').hidden = true;
      $('spPractice').hidden = true;
      if ($('spGames')) $('spGames').hidden = false;
      games.render();
    } else {
      $('spPractice').hidden = true;
      if ($('spGames')) $('spGames').hidden = true;
      $('spOut').hidden = false;
      if (!sp.active) {
        $('spSetup').hidden = false;
        $('spTest').hidden = true;
      }
    }
    if (updateRoute) syncRoute();
  }

  function getRouteParams() {
    if (spMode === 'practice') {
      const cfg = practice.getConfig();
      return {
        mode: 'practice',
        band: cfg.targetBand || '',
        scope: cfg.part || 'Part 1',
        evalMode: $('spEvalMode').value || 'end',
        topic: cfg.topic || 'random',
      };
    }
    if (spMode === 'games') {
      return {
        mode: 'games',
        scope: $('spScope').value || 'full',
      };
    }
    return {
      mode: 'sim',
      band: $('spTargetBand')?.value || '',
      scope: $('spScope').value || 'full',
      evalMode: $('spEvalMode').value || 'end',
      topic: $('spTopic').value || 'random',
    };
  }

  function applyRouteParams(params = {}) {
    setSelectIfValid($('spScope'), params.scope || 'full');
    setSelectIfValid($('spEvalMode'), params.evalMode || 'end');
    setSelectIfValid($('spTopic'), params.topic || 'random');
    setSelectIfValid($('spTargetBand'), params.band || '');
    if (params.mode === 'practice') {
      const part = ['Part 1', 'Part 2', 'Part 3'].includes(params.scope) ? params.scope : 'Part 1';
      practice.setConfig({ part, topic: params.topic || 'random', targetBand: params.band || '' });
    }
    setMode(params.mode || 'sim', { updateRoute: false });
  }

  function syncRoute() {
    onRouteChange({ tab: 'speaking', params: getRouteParams() }, { replace: true });
  }

  function getActiveGuard() {
    if (spMode === 'sim' && sp.active) {
      return {
        active: true,
        canFinishAndGrade: true,
        title: 'End Speaking Test?',
        message: 'Your Speaking test is currently in progress. Would you like to submit and grade your recorded responses now, continue the test, or discard and exit?',
        stayLabel: 'Continue Test',
        leaveLabel: 'Discard & Exit',
        finishLabel: 'Finish & Grade',
        finishAndGrade: async () => {
          clearInterval(sp.tickId);
          sp.tickId = null;
          const clip = sp.recOn ? await stopRec() : sp.lastClip;
          const pName = currentPartName();
          const frames = getPartFrames(pName);
          const frame = frames[sp.frameIdx] || { topic: '', questions: [''] };
          if (clip || $('spNote').value.trim()) {
            sp.answers[pName].push({
              question: frame.questions[sp.qIdx],
              topic: frame.topic,
              response: $('spNote').value.trim(),
              audioBase64: clip?.audioBase64 || undefined,
              audioMimeType: clip?.audioMimeType || undefined,
              durationSec: clip?.durationSec || 0,
            });
          }
          if (sp.evalMode === 'per_part') await finishCurrentPart();
          else await evaluateAllAtEnd();
        },
        abortTest: () => exitToSetup(),
      };
    }
    if (spMode === 'practice' && practice.hasUnsavedWork()) {
      return {
        active: true,
        canFinishAndGrade: false,
        title: 'End Practice Session?',
        message: 'Your Guided Practice notes or recordings have not been completed yet. Are you sure you want to leave this session?',
        stayLabel: 'Continue Practice',
        leaveLabel: 'End & Leave',
        abortTest: () => practice.discardSession(),
      };
    }
    return { active: false };
  }

  async function switchModeSafely(nextMode) {
    if (nextMode === spMode) return;
    const guard = getActiveGuard();
    if (guard.active) {
      const choice = await showTestExitModal(guard);
      if (choice === 'stay') return;
      if (choice === 'finish' && guard.finishAndGrade) {
        await guard.finishAndGrade();
        return;
      }
      guard.abortTest?.();
    }
    setMode(nextMode);
  }

  $('spModeSim').onclick = () => switchModeSafely('sim');
  $('spModePractice').onclick = () => switchModeSafely('practice');
  if ($('spModeGames')) $('spModeGames').onclick = () => switchModeSafely('games');
  $('spScope').onchange = () => {
    updateSourceUi();
    syncRoute();
  };
  if ($('spSource')) $('spSource').onchange = updateSourceUi;
  $('spEvalMode').onchange = syncRoute;
  $('spTopic').onchange = syncRoute;
  $('spTargetBand').onchange = syncRoute;
  updateSourceUi();

  async function startFromHistory(pack, partsOrder) {
    setMode('sim', { updateRoute: false });
    sp.pack = pack;
    sp.partsOrder = partsOrder;
    sp.evalMode = $('spEvalMode').value || 'end';
    await restartWithSameQuestions();
  }

  return {
    startFromHistory,
    getRouteParams,
    applyRouteParams,
    getActiveGuard,
  };
}
