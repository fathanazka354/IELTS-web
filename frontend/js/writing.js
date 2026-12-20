import { $, esc, fmt } from './utils.js';
import { api } from './api.js';
import { renderTask1Visual } from './charts.js';
import { renderReviewCard } from './report.js';
import { setSelectIfValid } from './router.js';
import { createPracticeController } from './practice.js';
import { createGamesModule } from './games.js';
import { createFastTrackModule } from './fastTrack.js';
import { cropImageByBox, icon, loadingCardHtml, loadingInlineHtml, setButtonLoading, setFocusMode, showTestExitModal, syncResponsiveMenus } from './ui.js';

const WR_LIMIT = { 'Task 1': 1200, 'Task 2': 2400 };

export function createWritingModule(
  getLocalBank,
  onRouteChange = () => {},
  getTopicsList = () => [],
  onLocalBankUpdated = () => {},
  getSubtypes = () => ({})
) {
  let wrMode = 'sim';
  const practice = createPracticeController({
    type: 'writing',
    container: $('wrPractice'),
    getTopics: getTopicsList,
    getSubtypes,
    getLocalBank,
    onLocalBankUpdated,
    onSyncRoute: () => syncRoute(),
  });
  const fastTrack = createFastTrackModule({
    container: $('wrFastTrack'),
    getTopics: getTopicsList,
  });
  const games = createGamesModule({
    type: 'writing',
    container: $('wrGames'),
    getSubtypes,
    getTopics: getTopicsList,
    onOpenWorkshop: (catId) => {
      setMode('fasttrack');
      fastTrack.openCategory(catId);
    },
  });
  let wrCur = '';
  let wrCurTopic = '';
  let wrVisual = null;
  let wrSourceLabel = '';
  let wrGroundingSources = [];
  let wrImageBase64 = '';
  let wrImageMimeType = '';
  let wrImageDataUrl = '';
  let wrTmr = null;
  let wrT0 = 0;
  let wrTimeExpired = false;
  let wrSubmitting = false;

  function setEditorLocked(locked) {
    $('wrAns').readOnly = locked;
    $('wrAns').disabled = locked;
    $('wrGo').disabled = locked;
  }

  function showWorkView() {
    if (wrMode !== 'sim') return;
    $('wrWork').hidden = false;
    $('wrResultView').hidden = true;
    $('wrResultView').innerHTML = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function showResultView(html) {
    if (wrMode !== 'sim') return;
    setFocusMode(false);
    $('wrWork').hidden = true;
    $('wrResultView').hidden = false;
    $('wrResultView').innerHTML = html;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function clearWrImage() {
    wrImageBase64 = '';
    wrImageMimeType = '';
    wrImageDataUrl = '';
    $('wrImg').value = '';
    $('wrImgPreview').hidden = true;
    $('wrImgPreview').removeAttribute('src');
    if ($('wrImgToggle')) $('wrImgToggle').hidden = true;
    $('wrImgClear').hidden = true;
  }

  function wrWc() {
    const n = $('wrAns').value.trim().split(/\s+/).filter(Boolean).length;
    const minW = $('wrPart').value === 'Task 1' ? 150 : 250;
    const suffix = wrTimeExpired ? ' · Waktu habis (editor terkunci)' : '';
    $('wrWc').textContent = `${n} kata · Target min. ${minW} kata${suffix}`;
  }

  function wrStopT() {
    clearInterval(wrTmr);
    wrTmr = null;
  }

  function wrStartT(sec) {
    wrStopT();
    wrTimeExpired = false;
    setEditorLocked(false);
    wrT0 = Date.now();
    $('wrTm').textContent = fmt(sec);
    $('wrTm').className = 'big';

    wrTmr = setInterval(() => {
      if (wrMode !== 'sim') {
        wrStopT();
        return;
      }
      const rem = sec - Math.floor((Date.now() - wrT0) / 1000);
      $('wrTm').textContent = fmt(rem);
      $('wrTm').className = 'big' + (rem <= 30 ? ' low' : rem <= 120 ? ' warn' : '');

      if (rem <= 0) {
        wrStopT();
        wrTimeExpired = true;
        $('wrTm').textContent = '00:00';
        setEditorLocked(true);
        wrWc();
        if (!$('wrSection').hidden && !wrSubmitting) {
          submitWriting({ autoSubmitted: true });
        }
      }
    }, 500);
  }

  function resetForNewAttempt() {
    if (wrMode !== 'sim') return;
    wrTimeExpired = false;
    wrSubmitting = false;
    setEditorLocked(false);
    $('wrAns').value = '';
    wrWc();
    showWorkView();
    wrStartT(WR_LIMIT[$('wrPart').value]);
  }

  function normalizeLocalWrItem(entry, idx) {
    if (entry && typeof entry === 'object') {
      const lbl = entry.source || entry.topic || `Saved #${idx + 1}`;
      return {
        label: `${lbl}: ${String(entry.question || '').slice(0, 58)}...`,
        topic: entry.source || entry.topic || 'Bank soal lokal',
        question: entry.question || '',
      };
    }
    return {
      label: `Bank Lokal #${idx + 1}: ${String(entry || '').slice(0, 58)}...`,
      topic: 'Bank soal lokal',
      question: String(entry || ''),
    };
  }

  function populateSubTypeSelect() {
    const sel = $('wrSubType');
    if (!sel) return;
    const part = $('wrPart').value;
    const list = (getSubtypes() || {})[part] || [];
    const cur = sel.value;
    sel.innerHTML =
      '<option value="">Tipe: Acak / Semua</option>' +
      list.map((s) => `<option value="${esc(s.id)}">${esc(s.label)}</option>`).join('');
    setSelectIfValid(sel, cur);
  }

  function populateLocalSelect() {
    const sel = $('wrLocalSelect');
    if (!sel) return;
    const Q = getLocalBank();
    const part = $('wrPart').value;
    const arr = (Q.writing || {})[part] || [];
    const opts = ['<option value="random">Acak dari Bank Soal Lokal / Tersimpan</option>'];
    arr.forEach((entry, idx) => {
      const item = normalizeLocalWrItem(entry, idx);
      opts.push(`<option value="${idx}">${esc(item.label)}</option>`);
    });
    sel.innerHTML = opts.join('');
  }

  function updateWrSourceUi() {
    const src = $('wrSource')?.value || 'ai';
    if ($('wrLocalBox')) $('wrLocalBox').hidden = src !== 'local';
    if ($('wrCustomBox')) $('wrCustomBox').hidden = src !== 'custom';
    if (src === 'local') populateLocalSelect();
  }

  function wrPickLocal(note, explicitIndex = null) {
    if (wrMode !== 'sim') return;
    const Q = getLocalBank();
    const part = $('wrPart').value;
    const arr = (Q.writing || {})[part] || [];
    const idx =
      explicitIndex !== null && explicitIndex !== 'random' && Number.isFinite(Number(explicitIndex))
        ? Number(explicitIndex)
        : Math.floor(Math.random() * arr.length);
    const chosen = normalizeLocalWrItem(arr[idx] || '', idx);
    wrCur = chosen.question;
    wrCurTopic = chosen.topic;
    wrVisual = null;
    wrSourceLabel = '';
    wrGroundingSources = [];
    $('wrQ').textContent = wrCur;
    $('wrVisual').hidden = true;
    $('wrVisual').innerHTML = '';
    $('wrUploadBox').hidden = part !== 'Task 1';
    $('wrMeta').textContent = note || `Sumber: ${wrCurTopic}`;
    clearWrImage();
    resetForNewAttempt();
  }

  async function wrPickAI() {
    if (wrMode !== 'sim') return;
    const part = $('wrPart').value;
    const topic = $('wrTopic').value;
    $('wrUploadBox').hidden = part !== 'Task 1';
    setButtonLoading($('wrGen'), true, 'Membuat Soal...');
    $('wrRnd').disabled = true;
    $('wrMeta').innerHTML = loadingInlineHtml('Examiner sedang menyiapkan soal & data visual...');
    $('wrQ').textContent = '';
    $('wrVisual').hidden = false;
    $('wrVisual').innerHTML = loadingCardHtml('Menyiapkan prompt & visual data...', 'Mengambil topik dan menyusun soal bergaya IELTS.');

    try {
      const subType = $('wrSubType')?.value || undefined;
      const j = await api.generateQuestion({ type: 'writing', part, topic, subType, avoidQuestion: wrCur });
      if (wrMode !== 'sim') return;
      wrCur = j.question;
      wrCurTopic = j.topic || topic;
      wrVisual = j.visual || null;
      wrSourceLabel = j.sourceLabel || '';
      wrGroundingSources = j.groundingSources || [];
      $('wrQ').textContent = wrCur;

      const visHtml = renderTask1Visual(wrVisual, wrSourceLabel, wrGroundingSources);
      if (visHtml) {
        $('wrVisual').innerHTML = visHtml;
        $('wrVisual').hidden = false;
      } else {
        $('wrVisual').innerHTML = '';
        $('wrVisual').hidden = true;
      }

      $('wrMeta').textContent = `Topik: ${wrCurTopic} · Soal AI (${j.model || j.provider || 'AI'})${
        wrGroundingSources.length ? ' · Data Terverifikasi' : ''
      }`;
      clearWrImage();
      resetForNewAttempt();
    } catch (e) {
      if (wrMode !== 'sim') return;
      wrPickLocal(`Fallback bank soal lokal (${e.message})`);
    } finally {
      setButtonLoading($('wrGen'), false);
      $('wrRnd').disabled = false;
    }
  }

  function bindResultActions({ allowBackToEdit = false, autoSubmitted = false } = {}) {
    if ($('wrRetrySame')) $('wrRetrySame').onclick = () => resetForNewAttempt();
    if ($('wrNewTask')) $('wrNewTask').onclick = () => wrPickAI();
    if ($('wrPrint')) $('wrPrint').onclick = () => window.print();
    if ($('wrRetrySubmit')) $('wrRetrySubmit').onclick = () => submitWriting({ autoSubmitted });
    if ($('wrBackEdit') && allowBackToEdit) {
      $('wrBackEdit').onclick = () => {
        setEditorLocked(false);
        showWorkView();
      };
    }
  }

  async function submitWriting({ autoSubmitted = false } = {}) {
    if (wrSubmitting) return;
    const r = $('wrAns').value.trim();
    const wordCount = r.split(/\s+/).filter(Boolean).length;

    if (wordCount < 5) {
      if (autoSubmitted) {
        showResultView(`
          <div class="row-between no-print" style="margin-bottom:10px">
            <span class="pill">Waktu Habis</span>
            <div class="row">
              <button class="p" id="wrRetrySame" type="button">Ulangi Soal yang Sama</button>
              <button id="wrNewTask" type="button">Buat Soal Baru</button>
            </div>
          </div>
          <div class="card del">Waktu pengerjaan sudah habis (${$('wrPart').value}), editor dikunci, dan jawaban masih kosong / kurang dari 5 kata sehingga tidak dinilai.</div>
        `);
        bindResultActions({ allowBackToEdit: false, autoSubmitted: true });
        return;
      }
      alert('Jawaban terlalu pendek (minimal 5 kata).');
      return;
    }

    wrSubmitting = true;
    wrStopT();
    setEditorLocked(true);

    showResultView(
      loadingCardHtml(
        autoSubmitted
          ? 'Waktu habis! Jawaban terkunci dan dikirim otomatis — Examiner sedang menilai...'
          : 'Examiner sedang menilai esai Anda...',
        'Mengecek Task Achievement, Coherence, Collocations & Grammar Formulas.'
      )
    );

    try {
      const hasUploadedImg = Boolean(wrImageBase64);
      const targetBand = $('wrTargetBand')?.value || undefined;
      const j = await api.reviewSingle({
        type: 'writing',
        part: $('wrPart').value,
        topic: wrCurTopic,
        question: wrCur,
        response: r,
        targetBand,
        visual: wrVisual || undefined,
        sourceLabel: hasUploadedImg ? 'Gambar Soal Kandidat' : wrSourceLabel || undefined,
        groundingSources: !hasUploadedImg && wrGroundingSources?.length ? wrGroundingSources : undefined,
        imageBase64: wrImageBase64 || undefined,
        imageMimeType: wrImageMimeType || undefined,
      });

      const autoBadge = autoSubmitted ? '<span class="pill">Dikirim otomatis (waktu habis)</span>' : '';
      const toolbar = `<div class="row-between no-print" style="margin-bottom:10px">
        <div class="row">
          <button class="p" id="wrRetrySame" type="button">Ulangi Soal yang Sama</button>
          <button id="wrNewTask" type="button">Buat Soal Baru</button>
          ${autoBadge}
        </div>
        <button class="p" id="wrPrint" type="button">${icon('printer', 14)} Print / Simpan PDF</button>
      </div>`;

      const reportHtml = renderReviewCard(j, `${$('wrPart').value} · ${wrCurTopic}`, {
        modeLabel: 'IELTS Writing Assessment',
        questionText: wrCur,
        candidateText: r,
        visual: wrImageDataUrl ? null : wrVisual,
        sourceLabel: hasUploadedImg ? 'Gambar Soal Kandidat' : wrSourceLabel,
        groundingSources: hasUploadedImg ? [] : wrGroundingSources,
        imageUrl: wrImageDataUrl || undefined,
      });

      showResultView(toolbar + reportHtml);
      bindResultActions({ allowBackToEdit: false, autoSubmitted });
    } catch (e) {
      const canEditBack = !wrTimeExpired;
      showResultView(`
        <div class="row-between no-print" style="margin-bottom:10px">
          <div class="row">
            <button class="p" id="wrRetrySubmit" type="button">Coba Nilai Ulang</button>
            ${canEditBack ? `<button id="wrBackEdit" type="button">${icon('arrow-left', 15)} Kembali ke Editor</button>` : ''}
            <button id="wrRetrySame" type="button">Ulangi Soal yang Sama</button>
            <button id="wrNewTask" type="button">Buat Soal Baru</button>
          </div>
        </div>
        <div class="card del">Error menilai esai: ${esc(e.message)}</div>
      `);
      bindResultActions({ allowBackToEdit: canEditBack, autoSubmitted });
    } finally {
      wrSubmitting = false;
    }
  }

  $('wrImgBtn').onclick = () => $('wrImg').click();
  if ($('wrImgToggle')) {
    $('wrImgToggle').onclick = () => {
      const showingRaw = !$('wrImgPreview').hidden;
      $('wrImgPreview').hidden = showingRaw;
      if (showingRaw) {
        $('wrVisual').hidden = false;
        $('wrImgToggle').textContent = 'Lihat Potongan Gambar Asli';
      } else {
        $('wrVisual').hidden = true;
        $('wrImgToggle').textContent = 'Tampilkan Grafik Rekonstruksi';
      }
    };
  }
  $('wrImgClear').onclick = () => {
    clearWrImage();
    wrPickAI();
  };
  $('wrImg').onchange = () => {
    const file = $('wrImg').files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      wrImageBase64 = dataUrl.split(',')[1] || '';
      wrImageMimeType = file.type || 'image/png';
      wrImageDataUrl = dataUrl;

      wrVisual = null;
      wrSourceLabel = 'Gambar Soal Kandidat';
      wrGroundingSources = [];
      $('wrImgPreview').hidden = true;
      $('wrImgPreview').removeAttribute('src');
      if ($('wrImgToggle')) $('wrImgToggle').hidden = true;
      $('wrImgClear').hidden = false;

      $('wrVisual').hidden = false;
      $('wrVisual').innerHTML = loadingCardHtml(
        'Memisahkan teks soal & mengekstrak grafik...',
        'Mengubah screenshot menjadi teks soal terpisah dan grafik khusus.'
      );

      const part = $('wrPart').value;
      $('wrMeta').innerHTML = loadingInlineHtml('Examiner sedang memindai teks & grafik...');
      $('wrQ').textContent = '';

      try {
        const res = await api.generateQuestionFromImage({
          imageBase64: wrImageBase64,
          imageMimeType: wrImageMimeType,
          part,
        });
        const croppedUrl = res.chartCropBox ? await cropImageByBox(dataUrl, res.chartCropBox) : dataUrl;
        wrImageDataUrl = croppedUrl;
        $('wrImgPreview').src = croppedUrl;

        wrCur = res.question;
        wrCurTopic = res.topic || 'Gambar Pilihan Kandidat';
        $('wrQ').textContent = wrCur;

        const candidateVisual = !res.preferCroppedImage && res.visual ? res.visual : null;
        const visHtml = candidateVisual ? renderTask1Visual(candidateVisual, 'Scanned Graphic', []) : '';

        if (visHtml) {
          wrVisual = candidateVisual;
          $('wrVisual').innerHTML = visHtml;
          $('wrVisual').hidden = false;
          $('wrImgPreview').hidden = true;
          if ($('wrImgToggle')) {
            $('wrImgToggle').hidden = false;
            $('wrImgToggle').textContent = 'Lihat Potongan Gambar Asli';
          }
          $('wrMeta').textContent = `Topik: ${wrCurTopic} · Teks & Grafik dipisah otomatis`;
        } else {
          wrVisual = res.visual || null;
          $('wrVisual').innerHTML = '';
          $('wrVisual').hidden = true;
          $('wrImgPreview').hidden = false;
          if ($('wrImgToggle')) $('wrImgToggle').hidden = true;
          $('wrMeta').textContent = `Topik: ${wrCurTopic} · Grafik dipotong otomatis dari gambar`;
        }
      } catch (e) {
        wrCur =
          'The visual information below presents data for IELTS Academic Writing Task 1.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.';
        wrCurTopic = 'Gambar Pilihan Kandidat';
        $('wrQ').textContent = wrCur;
        $('wrVisual').innerHTML = '';
        $('wrVisual').hidden = true;
        $('wrImgPreview').src = dataUrl;
        $('wrImgPreview').hidden = false;
        $('wrMeta').textContent = `Soal standar gambar (${e.message})`;
      }
      resetForNewAttempt();
    };
    reader.readAsDataURL(file);
  };

  function setMode(nextMode, { updateRoute = true } = {}) {
    setFocusMode(false);
    wrMode =
      nextMode === 'practice'
        ? 'practice'
        : nextMode === 'games'
        ? 'games'
        : nextMode === 'fasttrack'
        ? 'fasttrack'
        : 'sim';
    $('wrModeSim').className = wrMode === 'sim' ? 'on' : '';
    $('wrModePractice').className = wrMode === 'practice' ? 'on' : '';
    if ($('wrModeGames')) $('wrModeGames').className = wrMode === 'games' ? 'on' : '';
    if ($('wrModeFastTrack')) $('wrModeFastTrack').className = wrMode === 'fasttrack' ? 'on' : '';
    syncResponsiveMenus($('wrSection'));

    if ($('wrSubType') && $('wrSubType').options.length <= 1) populateSubTypeSelect();
    if (wrMode !== 'games') games.deactivate();
    if (wrMode === 'practice') {
      wrStopT();
      $('wrWork').hidden = true;
      $('wrResultView').hidden = true;
      if ($('wrGames')) $('wrGames').hidden = true;
      if ($('wrFastTrack')) $('wrFastTrack').hidden = true;
      $('wrPractice').hidden = false;
      practice.render();
    } else if (wrMode === 'games') {
      wrStopT();
      $('wrWork').hidden = true;
      $('wrResultView').hidden = true;
      $('wrPractice').hidden = true;
      if ($('wrFastTrack')) $('wrFastTrack').hidden = true;
      if ($('wrGames')) $('wrGames').hidden = false;
      games.render();
    } else if (wrMode === 'fasttrack') {
      wrStopT();
      $('wrWork').hidden = true;
      $('wrResultView').hidden = true;
      $('wrPractice').hidden = true;
      if ($('wrGames')) $('wrGames').hidden = true;
      if ($('wrFastTrack')) $('wrFastTrack').hidden = false;
      fastTrack.render();
    } else {
      $('wrPractice').hidden = true;
      if ($('wrGames')) $('wrGames').hidden = true;
      if ($('wrFastTrack')) $('wrFastTrack').hidden = true;
      if ($('wrResultView').innerHTML.trim()) $('wrResultView').hidden = false;
      else $('wrWork').hidden = false;
    }
    if (updateRoute) syncRoute();
  }

  function getRouteParams() {
    if ($('wrSubType') && $('wrSubType').options.length <= 1) populateSubTypeSelect();
    if (wrMode !== 'games') games.deactivate();
    if (wrMode === 'practice') {
      const cfg = practice.getConfig();
      return {
        mode: 'practice',
        band: cfg.targetBand || '',
        part: cfg.part || 'Task 1',
        subType: cfg.subType || '',
        topic: cfg.topic || 'random',
      };
    }
    if (wrMode === 'games') {
      return {
        mode: 'games',
        part: $('wrPart').value || 'Task 1',
        subType: $('wrSubType')?.value || '',
      };
    }
    if (wrMode === 'fasttrack') {
      return {
        mode: 'fasttrack',
        part: 'Task 2',
      };
    }
    return {
      mode: 'sim',
      band: $('wrTargetBand')?.value || '',
      part: $('wrPart').value || 'Task 1',
      subType: $('wrSubType')?.value || '',
      topic: $('wrTopic').value || 'random',
    };
  }

  function applyRouteParams(params = {}, { reloadIfChanged = false } = {}) {
    const prevPart = $('wrPart').value;
    const prevTopic = $('wrTopic').value;
    setSelectIfValid($('wrPart'), params.part || 'Task 1');
    populateSubTypeSelect();
    setSelectIfValid($('wrSubType'), params.subType || '');
    setSelectIfValid($('wrTopic'), params.topic || 'random');
    setSelectIfValid($('wrTargetBand'), params.band || '');
    if (params.mode === 'practice') {
      const part = ['Task 1', 'Task 2'].includes(params.part) ? params.part : 'Task 1';
      practice.setConfig({ part, subType: params.subType || '', topic: params.topic || 'random', targetBand: params.band || '' });
    }
    setMode(params.mode || 'sim', { updateRoute: false });
    if (wrMode === 'sim' && reloadIfChanged && wrCur && (prevPart !== $('wrPart').value || prevTopic !== $('wrTopic').value)) {
      wrPickAI();
    }
  }

  function syncRoute() {
    onRouteChange({ tab: 'writing', params: getRouteParams() }, { replace: true });
  }

  function getActiveGuard() {
    if (wrMode === 'sim' && !$('wrWork').hidden && !wrSubmitting && $('wrAns').value.trim().length > 0) {
      const words = $('wrAns').value.trim().split(/\s+/).filter(Boolean).length;
      return {
        active: true,
        canFinishAndGrade: words >= 5,
        title: 'End Writing Test?',
        message:
          words >= 5
            ? 'Your Writing response is currently in progress. Would you like to submit and grade your essay now, continue writing, or discard and exit?'
            : 'You have an unfinished Writing draft. Are you sure you want to end this test session?',
        stayLabel: 'Continue Writing',
        leaveLabel: 'Discard & Exit',
        finishLabel: 'Submit & Grade',
        finishAndGrade: () => submitWriting({ autoSubmitted: false }),
        abortTest: () => {
          wrStopT();
          $('wrAns').value = '';
          wrWc();
          setFocusMode(false);
        },
      };
    }
    if (wrMode === 'practice' && practice.hasUnsavedWork()) {
      return {
        active: true,
        canFinishAndGrade: false,
        title: 'End Practice Session?',
        message: 'Your Guided Practice brainstorming or paragraph draft has not been finished. Are you sure you want to leave?',
        stayLabel: 'Continue Practice',
        leaveLabel: 'End & Leave',
        abortTest: () => practice.discardSession(),
      };
    }
    return { active: false };
  }

  async function switchModeSafely(nextMode) {
    if (nextMode === wrMode) return;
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
    if (nextMode === 'sim' && !wrCur) wrPickAI();
  }

  $('wrModeSim').onclick = () => switchModeSafely('sim');
  $('wrModePractice').onclick = () => switchModeSafely('practice');
  if ($('wrModeGames')) $('wrModeGames').onclick = () => switchModeSafely('games');
  if ($('wrModeFastTrack')) $('wrModeFastTrack').onclick = () => switchModeSafely('fasttrack');
  if ($('wrBackBtn')) {
    $('wrBackBtn').onclick = async () => {
      const guard = getActiveGuard();
      const modalOpts = guard.active
        ? guard
        : {
            title: 'End Writing Session?',
            message: 'Are you sure you want to leave this test view and return to the navigation bar?',
            canFinishAndGrade: false,
            stayLabel: 'Continue Writing',
            leaveLabel: 'End Session',
          };
      const choice = await showTestExitModal(modalOpts);
      if (choice === 'stay') return;
      if (choice === 'finish' && guard.finishAndGrade) {
        await guard.finishAndGrade();
        return;
      }
      if (guard.abortTest) guard.abortTest();
      else setFocusMode(false);
    };
  }
  $('wrAns').oninput = wrWc;
  $('wrGen').onclick = () => {
    if ($('wrSource')) $('wrSource').value = 'ai';
    updateWrSourceUi();
    wrPickAI();
  };
  $('wrRnd').onclick = () => {
    if ($('wrSource')) $('wrSource').value = 'local';
    updateWrSourceUi();
    wrPickLocal(null, $('wrLocalSelect')?.value || 'random');
  };
  if ($('wrSource')) {
    $('wrSource').onchange = () => {
      updateWrSourceUi();
      const src = $('wrSource').value;
      if (src === 'local') wrPickLocal(null, $('wrLocalSelect')?.value || 'random');
      else if (src === 'ai') wrPickAI();
    };
  }
  if ($('wrLocalSelect')) {
    $('wrLocalSelect').onchange = () => wrPickLocal(null, $('wrLocalSelect').value);
  }
  if ($('wrUseCustom')) {
    $('wrUseCustom').onclick = async () => {
      const part = $('wrPart').value;
      const promptText = ($('wrCustomPrompt')?.value || '').trim();
      if (!promptText) {
        alert('Tempel teks soal Writing terlebih dahulu.');
        return;
      }
      const label = ($('wrCustomLabel')?.value || '').trim() || 'Soal Asli / Cambridge';
      if ($('wrCustomSave')?.checked) {
        try {
          const res = await api.saveCustomQuestion({
            type: 'writing',
            part,
            source: label,
            topic: label,
            question: promptText,
          });
          if (res?.questions) {
            onLocalBankUpdated(res.questions);
            populateLocalSelect();
          }
        } catch {}
      }
      wrCur = promptText;
      wrCurTopic = label;
      wrVisual = null;
      wrSourceLabel = label;
      wrGroundingSources = [];
      $('wrQ').textContent = wrCur;
      $('wrVisual').hidden = true;
      $('wrVisual').innerHTML = '';
      $('wrUploadBox').hidden = part !== 'Task 1';
      $('wrMeta').textContent = `Sumber: ${label} · Soal Input Sendiri`;
      resetForNewAttempt();
    };
  }
  $('wrPart').onchange = () => {
    populateSubTypeSelect();
    syncRoute();
    updateWrSourceUi();
    const src = $('wrSource')?.value || 'ai';
    if (src === 'local') wrPickLocal(null, $('wrLocalSelect')?.value || 'random');
    else if (src === 'ai') wrPickAI();
  };
  if ($('wrSubType')) {
    $('wrSubType').onchange = () => {
      syncRoute();
      if (($('wrSource')?.value || 'ai') === 'ai') wrPickAI();
    };
  }
  $('wrTopic').onchange = () => {
    syncRoute();
    if (($('wrSource')?.value || 'ai') === 'ai') wrPickAI();
  };
  $('wrTargetBand').onchange = syncRoute;
  $('wrGo').onclick = () => submitWriting({ autoSubmitted: false });
  populateSubTypeSelect();
  updateWrSourceUi();

  function loadFromHistory(item) {
    setMode('sim', { updateRoute: false });
    const cleanPart = String(item.part || '').replace(/\s*\((Latihan|Guided Practice)\)\s*$/i, '').trim();
    const part = WR_LIMIT[cleanPart] ? cleanPart : 'Task 1';
    $('wrPart').value = part;
    wrCur = item.question || '';
    wrCurTopic = item.topic || 'Riwayat';
    wrVisual = item.visual || null;
    wrSourceLabel = item.sourceLabel || '';
    wrGroundingSources = item.groundingSources || [];

    $('wrQ').textContent = wrCur;
    $('wrUploadBox').hidden = part !== 'Task 1';
    const visHtml = renderTask1Visual(wrVisual, wrSourceLabel, wrGroundingSources);
    if (visHtml) {
      $('wrVisual').innerHTML = visHtml;
      $('wrVisual').hidden = false;
    } else {
      $('wrVisual').innerHTML = '';
      $('wrVisual').hidden = true;
    }

    $('wrMeta').textContent = `Topik: ${wrCurTopic} · Retest dari Riwayat`;
    clearWrImage();
    resetForNewAttempt();
  }

  return {
    ensureLoaded: () => {
      if ($('wrSubType') && $('wrSubType').options.length <= 1) populateSubTypeSelect();
      if (wrMode !== 'sim') return;
      if (!wrCur) wrPickAI();
      else if (wrTimeExpired && !$('wrWork').hidden && !wrSubmitting) submitWriting({ autoSubmitted: true });
    },
    hasQuestion: () => Boolean(wrCur),
    loadFromHistory,
    getRouteParams,
    applyRouteParams,
    getActiveGuard,
  };
}
