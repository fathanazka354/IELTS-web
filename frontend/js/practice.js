import { esc } from './utils.js';
import { api } from './api.js';
import { convertRecordedChunks, playBtnHtml, speakExaminer } from './audio.js';
import { renderTask1Visual } from './charts.js';
import { renderFormulasTable, renderReviewCard } from './report.js';

const BAND_OPTIONS = ['', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5'];

export function createPracticeController({
  type,
  container,
  getTopics,
  getLocalBank,
  onSyncRoute = () => {},
}) {
  const isWriting = type === 'writing';

  const st = {
    step: 0, // 0: setup/load, 1: brainstorm, 2: framework+options, 3: section builder, 4: final report
    part: isWriting ? 'Task 1' : 'Part 1',
    topic: 'random',
    targetBand: '',
    question: '',
    actualTopic: '',
    visual: null,
    sourceLabel: '',
    groundingSources: [],
    imageBase64: '',
    imageMimeType: '',
    imageDataUrl: '',
    brainstorm: '',
    planData: null,
    selectedOptionId: '',
    sections: [], // [{ key, title, what_to_do, avoid_mistakes, sentence_formulas, starter_phrases, draft, feedback, audioBase64, audioMimeType, clipUrl, durationSec }]
    checkSummary: null,
    finalReport: null,
    busy: false,
    error: '',
    micStream: null,
    activeRecKey: null,
    mediaRec: null,
    chunks: [],
    recStart: 0,
  };

  function releaseAudioClips() {
    st.sections.forEach((s) => {
      if (s.clipUrl) URL.revokeObjectURL(s.clipUrl);
    });
    if (st.mediaRec && st.activeRecKey) {
      try {
        st.mediaRec.onstop = null;
        st.mediaRec.stop();
      } catch {}
    }
    st.activeRecKey = null;
    st.micStream?.getTracks().forEach((t) => t.stop());
    st.micStream = null;
  }

  function resetPracticeProgress({ keepPrompt = false } = {}) {
    releaseAudioClips();
    st.step = keepPrompt && st.question ? 1 : 0;
    st.brainstorm = '';
    st.planData = null;
    st.selectedOptionId = '';
    st.sections = [];
    st.checkSummary = null;
    st.finalReport = null;
    st.error = '';
  }

  function getSelectedOptionLabel() {
    const opts = st.planData?.response_options || [];
    const found = opts.find((o) => o.id === st.selectedOptionId) || opts[0];
    return found ? `${found.label}: ${found.angle_summary}` : '';
  }

  function promptBlockHtml() {
    if (!st.question) return '';
    const visHtml = isWriting
      ? renderTask1Visual(st.imageDataUrl ? null : st.visual, st.sourceLabel, st.groundingSources, st.imageDataUrl || undefined)
      : '';
    return `<div class="card">
      <div class="row-between">
        <span class="pill">${esc(st.part)} · Topik: ${esc(st.actualTopic || st.topic)}${st.targetBand ? ` · Target Band ${esc(st.targetBand)}` : ''}</span>
        <div class="row">
          ${!isWriting ? playBtnHtml(st.question, '🔊 Bacakan Soal', 0.94) : ''}
          <button type="button" class="ghost" data-pr-action="new_prompt">Ganti Soal</button>
        </div>
      </div>
      <p class="q">${esc(st.question)}</p>
      ${visHtml}
    </div>`;
  }

  function stepperHtml() {
    const steps = [
      { n: 1, label: '1. Brainstorming' },
      { n: 2, label: '2. Saran & Kerangka' },
      { n: 3, label: '3. Bangun Jawaban' },
      { n: 4, label: '4. Evaluasi & Bacaan' },
    ];
    return `<div class="pr-stepper no-print">${steps
      .map((s) => {
        const cls = st.step === s.n ? 'on' : st.step > s.n ? 'done' : '';
        const clickable = s.n <= st.step && st.step < 4 ? `data-pr-step="${s.n}"` : '';
        return `<button type="button" class="pr-step ${cls}" ${clickable} ${clickable ? '' : 'disabled'}>${esc(s.label)}</button>`;
      })
      .join('')}</div>`;
  }

  function setupCardHtml() {
    const parts = isWriting ? ['Task 1', 'Task 2'] : ['Part 1', 'Part 2', 'Part 3'];
    const topics = getTopics() || [];
    return `<div class="card no-print">
      <h2 class="card-title">Latihan Terpandu ${isWriting ? 'Writing' : 'Speaking'}</h2>
      <p class="m" style="margin:0 0 12px">Alur belajar bertahap: Brainstorming → Saran &amp; Opsi Ide → Kerangka &amp; Rumus → Bangun Bagian per Bagian sampai memenuhi Target Band → Panduan Hafal/Pemahaman &amp; Bacaan.</p>
      <div class="form-grid">
        <div class="opt">
          <label for="prPart_${type}">${isWriting ? 'Task' : 'Part Speaking'}</label>
          <select id="prPart_${type}">
            ${parts.map((p) => `<option value="${esc(p)}" ${st.part === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
        </div>
        <div class="opt">
          <label for="prBand_${type}">Target Band (Opsional)</label>
          <select id="prBand_${type}">
            ${BAND_OPTIONS.map((b) => `<option value="${esc(b)}" ${st.targetBand === b ? 'selected' : ''}>${b ? `Target Band ${b} (Cek Ketat)` : 'Standar Umum (Tanpa Target Khusus)'}</option>`).join('')}
          </select>
        </div>
        <div class="opt full">
          <label for="prTopic_${type}">Topik Latihan</label>
          <select id="prTopic_${type}">
            <option value="random" ${st.topic === 'random' ? 'selected' : ''}>Topik: Acak</option>
            ${topics.map((t) => `<option value="${esc(t)}" ${st.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </div>
      </div>
      ${
        isWriting && st.part === 'Task 1'
          ? `<div class="row" style="margin-bottom:10px">
              <input type="file" id="prImg_${type}" accept="image/*" hidden>
              <button type="button" data-pr-action="upload_img">Upload Gambar Grafik/Soal Sendiri (Opsional)</button>
              ${st.imageDataUrl ? '<button type="button" class="ghost" data-pr-action="clear_img">Hapus Gambar</button>' : ''}
            </div>`
          : ''
      }
      <div class="row">
        <button type="button" class="p" data-pr-action="gen_ai" ${st.busy ? 'disabled' : ''}>${st.question ? 'Buat Soal Baru (AI)' : 'Mulai dengan Soal AI'}</button>
        <button type="button" data-pr-action="gen_local" ${st.busy ? 'disabled' : ''}>Pakai Soal Lokal</button>
      </div>
    </div>`;
  }

  function step1Html() {
    return `${promptBlockHtml()}
    <div class="card">
      <h3 class="card-title">Langkah 1 — Brainstorming Ide &amp; Pengamatan</h3>
      <p class="m" style="margin:0 0 10px">${
        isWriting
          ? st.part === 'Task 1'
            ? 'Catat tren utama, angka tertinggi/terendah, perbandingan mencolok, atau tahapan penting yang kamu lihat.'
            : 'Tulis pendapat awal, 2–3 alasan utama, dan contoh yang terpikir untuk pertanyaan di atas.'
          : 'Tulis poin-poin singkat yang terpikir untuk menjawab pertanyaan ini (alasan, cerita, contoh, atau kosakata yang ingin dipakai).'
      }</p>
      <textarea id="prBrainstorm_${type}" placeholder="Tulis brainstorming kamu di sini (boleh poin-poin campur Indonesia/Inggris)...">${esc(st.brainstorm)}</textarea>
      <div class="row" style="margin-top:12px">
        <button type="button" class="p" data-pr-action="analyze_brainstorm" ${st.busy ? 'disabled' : ''}>Analisis Brainstorming &amp; Beri Saran →</button>
      </div>
    </div>`;
  }

  function step2Html() {
    const d = st.planData || {};
    const elevatedHtml = (d.elevated_ideas || [])
      .map((x) => `<li>${esc(x)}</li>`)
      .join('');
    const optsHtml = (d.response_options || [])
      .map((opt) => {
        const isSel = opt.id === st.selectedOptionId;
        const pts = (opt.key_points || []).map((k) => `<li>${esc(k)}</li>`).join('');
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''}" data-pr-opt="${esc(opt.id)}">
          <div class="row-between"><b>${esc(opt.label)}</b><span class="pill">${isSel ? '✓ Dipilih' : 'Pilih Opsi Ini'}</span></div>
          <div style="margin-top:6px;font-size:14px">${esc(opt.angle_summary)}</div>
          ${opt.why_high_band ? `<div class="m" style="margin-top:4px"><b>Kenapa kuat:</b> ${esc(opt.why_high_band)}</div>` : ''}
          ${pts ? `<ul class="rpt-list" style="margin-top:6px">${pts}</ul>` : ''}
        </button>`;
      })
      .join('');

    const frameworkHtml = (d.framework || [])
      .map((f, idx) => {
        const formulas = (f.sentence_formulas || []).map((s) => `<li><code>${esc(s)}</code></li>`).join('');
        const starters = (f.starter_phrases || []).map((s) => `<span class="pill">${esc(s)}</span>`).join('');
        return `<div class="rpt-qa">
          <div class="rpt-qa-q">${idx + 1}. ${esc(f.title)}</div>
          <div class="rpt-qa-lbl">Yang Harus Dilakukan</div>
          <p class="rpt-qa-txt">${esc(f.what_to_do)}</p>
          ${f.avoid_mistakes ? `<div class="rpt-qa-lbl">Hindari Kesalahan Ini</div><p class="rpt-qa-txt del">${esc(f.avoid_mistakes)}</p>` : ''}
          ${formulas ? `<div class="rpt-qa-lbl">Rumus Kalimat</div><ul class="rpt-list">${formulas}</ul>` : ''}
          ${starters ? `<div class="rpt-qa-lbl">Starter Phrases</div><div class="row" style="gap:6px;margin-top:4px">${starters}</div>` : ''}
        </div>`;
      })
      .join('');

    const collRows = (d.key_collocations || [])
      .map((c) => `<tr><td><b>${esc(c.collocation)}</b> ${playBtnHtml(c.collocation, '🔊', 0.9)}</td><td>${esc(c.meaning_and_usage)}</td><td>${esc(c.example)}</td></tr>`)
      .join('');

    return `${promptBlockHtml()}
    <div class="card">
      <h3 class="card-title">Langkah 2 — Saran Pelatih, Pilihan Pendekatan, Kerangka &amp; Rumus</h3>
      <div class="coach-box">${esc(d.brainstorm_feedback || '')}</div>
      ${elevatedHtml ? `<div class="rpt-sec"><h3>Saran &amp; Gambaran di Atas Rata-Rata</h3><ul class="rpt-list">${elevatedHtml}</ul></div>` : ''}
      <div class="rpt-sec">
        <h3>Pilih Pendekatan Jawaban yang Ingin Kamu Bangun</h3>
        <div class="pr-opt-grid">${optsHtml}</div>
      </div>
      <div class="rpt-sec">
        <h3>Kerangka Jawaban Detail (Pelajari Polanya Sebelum Menulis/Menjawab)</h3>
        ${frameworkHtml}
      </div>
      ${renderFormulasTable(d.grammar_formulas, 'Rumus Bahasa (Kata X Bertemu Kata Y)')}
      ${collRows ? `<div class="rpt-sec"><h3>Collocation &amp; Kosakata Kunci</h3><table class="rpt-tbl"><thead><tr><th>Collocation</th><th>Makna &amp; Pakai</th><th>Contoh</th></tr></thead><tbody>${collRows}</tbody></table></div>` : ''}
      <div class="row-between" style="margin-top:16px">
        <button type="button" class="ghost" data-pr-step="1">← Edit Brainstorming</button>
        <button type="button" class="p" data-pr-action="go_step3">Lanjut Bangun Jawaban Bagian per Bagian →</button>
      </div>
    </div>`;
  }

  function sectionFeedbackHtml(fb) {
    if (!fb) return '';
    const fixes = (fb.micro_fixes || [])
      .map((m) => `<tr><td>${esc(m.original)}</td><td><b>${esc(m.better)}</b></td><td>${esc(m.why)}</td></tr>`)
      .join('');
    return `<div class="pr-sec-fb ${fb.meets_target ? 'ok-box' : 'rev-box'}">
      <div class="row-between">
        <b>${fb.meets_target ? '✓ Memenuhi Target Band' : 'Perlu Revisi'} ${fb.estimated_band ? `(Est. Band ${esc(fb.estimated_band)})` : ''}</b>
      </div>
      <p class="rpt-qa-txt" style="margin-top:6px">${esc(fb.coaching_feedback || '')}</p>
      ${fb.next_revision_tip ? `<div class="m" style="margin-top:6px"><b>Saran Perbaikan:</b> ${esc(fb.next_revision_tip)}</div>` : ''}
      ${fixes ? `<table class="rpt-tbl" style="margin-top:8px"><thead><tr><th>Tertulis</th><th>Perbaikan</th><th>Alasan Detail</th></tr></thead><tbody>${fixes}</tbody></table>` : ''}
      ${renderFormulasTable(fb.grammar_formulas, 'Rumus Perbaikan untuk Bagian Ini')}
    </div>`;
  }

  function step3Html() {
    const chosenLabel = getSelectedOptionLabel();
    const overallBox = st.checkSummary
      ? `<div class="coach-box"><b>Evaluasi Keseluruhan (${st.checkSummary.ready_to_finish ? 'Siap Diselesaikan!' : 'Terus Poles Hingga Sesuai Target'} · Est. Band ${esc(st.checkSummary.estimated_overall_band || '-')}):</b> ${esc(st.checkSummary.overall_coaching || '')}</div>`
      : '';

    const sectionCards = st.sections
      .map((s, idx) => {
        const fb = s.feedback;
        const badgeCls = fb ? (fb.meets_target ? 'ok' : 'warn') : '';
        const badgeTxt = fb ? (fb.meets_target ? `✓ Memenuhi Target (${fb.estimated_band || '-'})` : `Perlu Revisi (${fb.estimated_band || '-'})`) : 'Belum Dicek';
        const formulas = (s.sentence_formulas || []).map((f) => `<li><code>${esc(f)}</code></li>`).join('');
        const isRecActive = st.activeRecKey === s.key;
        const recHtml = !isWriting
          ? `<div class="row" style="margin-top:8px">
              <button type="button" class="${isRecActive ? 'danger' : ''}" data-pr-rec="${esc(s.key)}">${isRecActive ? '■ Stop Rekam Bagian Ini' : s.audioBase64 ? '● Rekam Ulang Suara' : '● Rekam Suara Latihan (Opsional)'}</button>
              ${s.durationSec ? `<span class="m">Audio tersimpan (${s.durationSec} dtk)</span>` : ''}
            </div>
            ${s.clipUrl ? `<audio controls src="${esc(s.clipUrl)}"></audio>` : ''}`
          : '';

        return `<div class="card">
          <div class="row-between">
            <b>${idx + 1}. ${esc(s.title)}</b>
            <span class="pill ${badgeCls}">${esc(badgeTxt)}</span>
          </div>
          <p class="m" style="margin:6px 0">${esc(s.what_to_do)}</p>
          ${formulas ? `<details class="pr-hint"><summary>Lihat Rumus &amp; Starter Phrases</summary><ul class="rpt-list">${formulas}</ul></details>` : ''}
          <textarea data-pr-draft="${esc(s.key)}" style="min-height:115px;margin-top:8px" placeholder="${isWriting ? `Tulis ${s.title} di sini...` : `Ketik draf atau poin jawaban lisan untuk ${s.title}...`}">${esc(s.draft)}</textarea>
          ${recHtml}
          <div class="row" style="margin-top:10px">
            <button type="button" data-pr-check="${esc(s.key)}" ${st.busy ? 'disabled' : ''}>Cek Bagian Ini</button>
          </div>
          ${sectionFeedbackHtml(fb)}
        </div>`;
      })
      .join('');

    const hasDraft = st.sections.some((s) => s.draft.trim() || s.audioBase64);

    return `${promptBlockHtml()}
    <div class="card">
      <div class="row-between">
        <div>
          <h3 class="card-title">Langkah 3 — Bangun Jawaban Bagian per Bagian</h3>
          ${chosenLabel ? `<div class="m">Pendekatan dipilih: <b>${esc(chosenLabel)}</b></div>` : ''}
        </div>
        <button type="button" class="ghost" data-pr-step="2">← Lihat Kerangka &amp; Rumus</button>
      </div>
      ${overallBox}
    </div>
    ${sectionCards}
    <div class="card">
      <div class="row-between">
        <button type="button" data-pr-action="check_all" ${st.busy || !hasDraft ? 'disabled' : ''}>Cek Semua Bagian Sekaligus</button>
        <button type="button" class="p" data-pr-action="finalize" ${st.busy || !hasDraft ? 'disabled' : ''}>Selesaikan Latihan &amp; Lihat Panduan Akhir →</button>
      </div>
    </div>`;
  }

  function step4Html() {
    const r = st.finalReport;
    if (!r) return '';
    const reportHtml = renderReviewCard(r, `${st.part} · ${st.actualTopic || st.topic} (Latihan Terpandu)`, {
      modeLabel: isWriting ? 'IELTS Writing Guided Practice' : 'IELTS Speaking Guided Practice',
      questionText: st.question,
      candidateText: r.assembled_answer || st.sections.map((s) => s.draft).filter(Boolean).join('\n\n'),
      visual: st.imageDataUrl ? null : st.visual,
      sourceLabel: st.imageDataUrl ? 'Gambar Soal Kandidat' : st.sourceLabel,
      groundingSources: st.imageDataUrl ? [] : st.groundingSources,
      imageUrl: st.imageDataUrl || undefined,
    });
    return `${reportHtml}
    <div class="row no-print" style="margin-top:12px">
      <button type="button" class="p" data-pr-step="3">← Kembali Revisi Bagian</button>
      <button type="button" data-pr-action="new_prompt">Latihan Soal Baru</button>
      <button type="button" data-pr-action="print">Print / Simpan PDF</button>
    </div>`;
  }

  function render() {
    if (!container) return;
    const statusBar = st.busy
      ? `<div class="card m">Pelatih IELTS sedang menganalisis input kamu...</div>`
      : st.error
        ? `<div class="card del">${esc(st.error)}</div>`
        : '';

    let body = '';
    if (st.step === 0) body = setupCardHtml();
    else if (st.step === 1) body = setupCardHtml() + stepperHtml() + step1Html();
    else if (st.step === 2) body = stepperHtml() + step2Html();
    else if (st.step === 3) body = stepperHtml() + step3Html();
    else if (st.step === 4) body = stepperHtml() + step4Html();

    container.innerHTML = body + statusBar;
    bindEvents();
  }

  function syncDraftsFromDom() {
    container.querySelectorAll('[data-pr-draft]').forEach((el) => {
      const target = st.sections.find((s) => s.key === el.dataset.prDraft);
      if (target) target.draft = el.value;
    });
    const bsEl = container.querySelector(`#prBrainstorm_${type}`);
    if (bsEl) st.brainstorm = bsEl.value;
  }

  async function generatePrompt(useLocal = false) {
    st.busy = true;
    st.error = '';
    render();
    try {
      if (useLocal) {
        const Q = getLocalBank();
        if (isWriting) {
          const arr = Q.writing?.[st.part] || [];
          st.question = arr[Math.floor(Math.random() * arr.length)] || 'Some people think governments should invest more in public services. Discuss both views and give your opinion.';
          st.actualTopic = 'Bank Soal Lokal';
        } else {
          const list = Q.speaking?.[st.part] || [];
          const picked = list[Math.floor(Math.random() * list.length)];
          if (picked && typeof picked === 'object' && Array.isArray(picked.questions)) {
            st.actualTopic = picked.topic || 'Bank Soal Lokal';
            st.question = picked.questions[0] || '';
          } else {
            st.actualTopic = 'Bank Soal Lokal';
            st.question = String(picked || 'What do you enjoy doing in your free time and why?');
          }
        }
        st.visual = null;
        st.sourceLabel = '';
        st.groundingSources = [];
      } else {
        const j = await api.generateQuestion({ type, part: st.part, topic: st.topic, avoidQuestion: st.question });
        st.question = j.question || (j.questions && j.questions[0]) || '';
        st.actualTopic = j.topic || st.topic;
        st.visual = j.visual || null;
        st.sourceLabel = j.sourceLabel || '';
        st.groundingSources = j.groundingSources || [];
      }
      st.imageBase64 = '';
      st.imageMimeType = '';
      st.imageDataUrl = '';
      resetPracticeProgress({ keepPrompt: true });
      if (!isWriting && st.question) speakExaminer(st.question, false);
    } catch (e) {
      st.error = `Gagal menyiapkan soal: ${e.message}`;
    } finally {
      st.busy = false;
      render();
    }
  }

  async function runBrainstormAnalysis() {
    syncDraftsFromDom();
    st.busy = true;
    st.error = '';
    render();
    try {
      const res = await api.practiceBrainstorm({
        type,
        part: st.part,
        question: st.question,
        topic: st.actualTopic || st.topic,
        targetBand: st.targetBand || undefined,
        brainstorm: st.brainstorm,
        visual: st.imageBase64 ? undefined : st.visual || undefined,
        imageBase64: st.imageBase64 || undefined,
        imageMimeType: st.imageMimeType || undefined,
      });
      st.planData = res;
      st.selectedOptionId = res.response_options?.[0]?.id || '';
      st.sections = (res.framework || []).map((f, idx) => ({
        key: f.key || `sec_${idx + 1}`,
        title: f.title || `Bagian ${idx + 1}`,
        what_to_do: f.what_to_do || '',
        avoid_mistakes: f.avoid_mistakes || '',
        sentence_formulas: f.sentence_formulas || [],
        starter_phrases: f.starter_phrases || [],
        draft: '',
        feedback: null,
        audioBase64: '',
        audioMimeType: '',
        clipUrl: '',
        durationSec: 0,
      }));
      st.step = 2;
    } catch (e) {
      st.error = `Gagal menganalisis brainstorming: ${e.message}`;
    } finally {
      st.busy = false;
      render();
    }
  }

  async function checkSections(targetSectionKey = '') {
    syncDraftsFromDom();
    st.busy = true;
    st.error = '';
    render();
    try {
      const payloadSections = st.sections.map((s) => ({
        key: s.key,
        title: s.title,
        draft: s.draft,
        audioBase64: s.audioBase64 || undefined,
        audioMimeType: s.audioMimeType || undefined,
      }));
      const res = await api.practiceCheck({
        type,
        part: st.part,
        question: st.question,
        topic: st.actualTopic || st.topic,
        targetBand: st.targetBand || undefined,
        selectedOption: getSelectedOptionLabel(),
        sections: payloadSections,
        targetSectionKey: targetSectionKey || undefined,
        visual: st.imageBase64 ? undefined : st.visual || undefined,
        imageBase64: st.imageBase64 || undefined,
        imageMimeType: st.imageMimeType || undefined,
      });
      st.checkSummary = res;
      for (const fb of res.sections_feedback || []) {
        const match = st.sections.find((s) => s.key === fb.key) || st.sections.find((s) => s.title === fb.title);
        if (match) match.feedback = fb;
      }
    } catch (e) {
      st.error = `Gagal mengecek jawaban: ${e.message}`;
    } finally {
      st.busy = false;
      render();
    }
  }

  async function finalizeAll() {
    syncDraftsFromDom();
    st.busy = true;
    st.error = '';
    render();
    try {
      const payloadSections = st.sections.map((s) => ({
        key: s.key,
        title: s.title,
        draft: s.draft,
        audioBase64: s.audioBase64 || undefined,
        audioMimeType: s.audioMimeType || undefined,
      }));
      const res = await api.practiceFinalize({
        type,
        part: st.part,
        question: st.question,
        topic: st.actualTopic || st.topic,
        targetBand: st.targetBand || undefined,
        selectedOption: getSelectedOptionLabel(),
        sections: payloadSections,
        visual: st.imageBase64 ? undefined : st.visual || undefined,
        sourceLabel: st.sourceLabel || undefined,
        groundingSources: st.groundingSources || undefined,
        imageBase64: st.imageBase64 || undefined,
        imageMimeType: st.imageMimeType || undefined,
      });
      st.finalReport = res;
      st.step = 4;
    } catch (e) {
      st.error = `Gagal menyelesaikan latihan: ${e.message}`;
    } finally {
      st.busy = false;
      render();
    }
  }

  async function toggleSectionRecording(key) {
    if (st.activeRecKey === key && st.mediaRec) {
      st.mediaRec.stop();
      return;
    }
    if (st.activeRecKey && st.mediaRec) {
      st.mediaRec.stop();
      return;
    }
    try {
      if (!st.micStream) {
        st.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const chosen = mimes.find((m) => MediaRecorder.isTypeSupported(m));
      const rec = chosen ? new MediaRecorder(st.micStream, { mimeType: chosen }) : new MediaRecorder(st.micStream);
      st.mediaRec = rec;
      st.activeRecKey = key;
      st.chunks = [];
      st.recStart = Date.now();
      rec.ondataavailable = (e) => {
        if (e.data?.size) st.chunks.push(e.data);
      };
      rec.onstop = async () => {
        const dur = Math.max(1, Math.round((Date.now() - st.recStart) / 1000));
        const sec = st.sections.find((x) => x.key === key);
        st.activeRecKey = null;
        if (sec && st.chunks.length) {
          const { finalBlob, audioMimeType, audioBase64 } = await convertRecordedChunks(st.chunks, rec.mimeType);
          if (sec.clipUrl) URL.revokeObjectURL(sec.clipUrl);
          sec.audioBase64 = audioBase64;
          sec.audioMimeType = audioMimeType;
          sec.clipUrl = URL.createObjectURL(finalBlob);
          sec.durationSec = dur;
        }
        render();
      };
      rec.start();
      render();
    } catch (e) {
      st.error = `Mikrofon gagal: ${e.message}`;
      render();
    }
  }

  function bindEvents() {
    const partEl = container.querySelector(`#prPart_${type}`);
    const bandEl = container.querySelector(`#prBand_${type}`);
    const topicEl = container.querySelector(`#prTopic_${type}`);
    if (partEl) {
      partEl.onchange = () => {
        st.part = partEl.value;
        onSyncRoute();
        render();
      };
    }
    if (bandEl) {
      bandEl.onchange = () => {
        st.targetBand = bandEl.value;
        onSyncRoute();
      };
    }
    if (topicEl) {
      topicEl.onchange = () => {
        st.topic = topicEl.value;
        onSyncRoute();
      };
    }

    const imgInput = container.querySelector(`#prImg_${type}`);
    if (imgInput) {
      imgInput.onchange = () => {
        const file = imgInput.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = String(reader.result || '');
          st.imageDataUrl = dataUrl;
          st.imageBase64 = dataUrl.split(',')[1] || '';
          st.imageMimeType = file.type || 'image/png';
          st.busy = true;
          st.error = '';
          render();
          try {
            const res = await api.generateQuestionFromImage({
              imageBase64: st.imageBase64,
              imageMimeType: st.imageMimeType,
              part: st.part,
            });
            st.question = res.question;
            st.actualTopic = res.topic || 'Gambar Pilihan Kandidat';
          } catch (e) {
            st.question =
              'The visual information below presents data for IELTS Academic Writing Task 1.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.';
            st.actualTopic = 'Gambar Pilihan Kandidat';
          } finally {
            st.busy = false;
            resetPracticeProgress({ keepPrompt: true });
            render();
          }
        };
        reader.readAsDataURL(file);
      };
    }

    container.querySelectorAll('[data-pr-step]').forEach((btn) => {
      btn.onclick = () => {
        syncDraftsFromDom();
        st.step = Number(btn.dataset.prStep);
        render();
      };
    });

    container.querySelectorAll('[data-pr-opt]').forEach((btn) => {
      btn.onclick = () => {
        st.selectedOptionId = btn.dataset.prOpt;
        render();
      };
    });

    container.querySelectorAll('[data-pr-check]').forEach((btn) => {
      btn.onclick = () => checkSections(btn.dataset.prCheck);
    });

    container.querySelectorAll('[data-pr-rec]').forEach((btn) => {
      btn.onclick = () => toggleSectionRecording(btn.dataset.prRec);
    });

    container.querySelectorAll('[data-pr-action]').forEach((btn) => {
      const act = btn.dataset.prAction;
      btn.onclick = () => {
        if (act === 'gen_ai') generatePrompt(false);
        else if (act === 'gen_local') generatePrompt(true);
        else if (act === 'new_prompt') {
          resetPracticeProgress({ keepPrompt: false });
          render();
        } else if (act === 'upload_img') imgInput?.click();
        else if (act === 'clear_img') {
          st.imageBase64 = '';
          st.imageMimeType = '';
          st.imageDataUrl = '';
          render();
        } else if (act === 'analyze_brainstorm') runBrainstormAnalysis();
        else if (act === 'go_step3') {
          st.step = 3;
          render();
        } else if (act === 'check_all') checkSections('');
        else if (act === 'finalize') finalizeAll();
        else if (act === 'print') window.print();
      };
    });
  }

  return {
    render,
    setConfig: ({ part, topic, targetBand } = {}) => {
      if (part) st.part = part;
      if (topic) st.topic = topic;
      if (targetBand !== undefined) st.targetBand = targetBand;
      render();
    },
    getConfig: () => ({ part: st.part, topic: st.topic, targetBand: st.targetBand }),
  };
}
