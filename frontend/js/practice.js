import { esc } from './utils.js';
import { api } from './api.js';
import { convertRecordedChunks, playBtnHtml, speakExaminer } from './audio.js';
import { renderTask1Visual } from './charts.js';
import { renderFormulasTable, renderReviewCard } from './report.js';
import { cropImageByBox, focusBtnHtml, icon, isFocusMode, loadingCardHtml, renderBandOptions, setFocusMode, showTestExitModal, spinnerHtml } from './ui.js';
import { destroyEditorsIn, mountCKEditorsIn, setEditorValue } from './editor.js';

export function createPracticeController({
  type,
  container,
  getTopics,
  getSubtypes = () => ({}),
  getLocalBank,
  onLocalBankUpdated = () => {},
  onSyncRoute = () => {},
}) {
  const isWriting = type === 'writing';

  const st = {
    step: 0, // 0: setup, 1: brainstorm, 2: framework+options, 3: section builder, 4: final report
    sourceMode: 'ai', // 'ai' | 'local' | 'custom'
    localIndex: 'random',
    customLabel: '',
    customPrompt: '',
    customSave: true,
    part: isWriting ? 'Task 1' : 'Part 1',
    subType: '',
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
    croppedImageUrl: '',
    showRawImg: false,
    brainstorm: '',
    obsTheme: '',
    obsBridging: '',
    obsOw: '',
    obsRt: '',
    obsPromptType: '',
    obsPov: '',
    imIntro: '',
    imBody1Open: '',
    imBody1Mid: '',
    imBody2Open: '',
    imConclusion: '',
    imShowModel: true,
    imShowRef: false,
    imReview: null,
    imBusy: false,
    imError: '',
    planData: null,
    selectedOptionId: '',
    sections: [],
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
    st.obsTheme = '';
    st.obsBridging = '';
    st.obsOw = '';
    st.obsRt = '';
    st.obsPromptType = '';
    st.obsPov = '';
    st.imIntro = '';
    st.imBody1Open = '';
    st.imBody1Mid = '';
    st.imBody2Open = '';
    st.imConclusion = '';
    st.imShowModel = true;
    st.imShowRef = false;
    st.imReview = null;
    st.imBusy = false;
    st.imError = '';
    st.planData = null;
    st.selectedOptionId = '';
    st.sections = [];
    st.checkSummary = null;
    st.finalReport = null;
    st.error = '';
    if (!keepPrompt) {
      st.croppedImageUrl = '';
      st.showRawImg = false;
    }
  }

  function getSelectedOptionLabel() {
    const opts = st.planData?.response_options || [];
    const found = opts.find((o) => o.id === st.selectedOptionId) || opts[0];
    return found ? `${found.label}: ${found.angle_summary}` : '';
  }

  function promptBlockHtml() {
    if (!st.question) return '';
    const hasBothVisualAndCrop = Boolean(st.visual && (st.croppedImageUrl || st.imageDataUrl));
    const visHtml = isWriting
      ? st.visual && !st.showRawImg
        ? renderTask1Visual(st.visual, st.sourceLabel, st.groundingSources, undefined)
        : renderTask1Visual(null, st.sourceLabel, st.groundingSources, st.croppedImageUrl || st.imageDataUrl || undefined)
      : '';
    return `<div class="card">
      <div class="row-between">
        <span class="pill">${esc(st.part)} · Topic: ${esc(st.actualTopic || st.topic)}${st.targetBand ? ` · Target Band ${esc(st.targetBand)}` : ''}</span>
        <div class="row">
          <button type="button" class="ghost" data-pr-action="back">${icon('arrow-left', 15)} Back</button>
          ${focusBtnHtml()}
          ${!isWriting ? playBtnHtml(st.question, 'Read Prompt Aloud', 0.94) : ''}
          <button type="button" class="ghost gm-toolbar-controls" data-pr-action="new_prompt">Change Prompt</button>
        </div>
      </div>
      <p class="q">${esc(st.question)}</p>
      ${visHtml}
      ${
        isWriting && hasBothVisualAndCrop
          ? `<div class="row no-print" style="margin-top:8px"><button type="button" class="btn-sm ghost" data-pr-action="toggle_raw_img">${st.showRawImg ? 'Show Reconstructed Chart' : 'Compare Cropped Original'}</button></div>`
          : ''
      }
    </div>`;
  }

  function isTask2Flow() {
    return isWriting && st.part === 'Task 2';
  }

  function stepperHtml() {
    const isT2 = isTask2Flow();
    const finalN = isT2 ? 5 : 4;
    const steps = isT2
      ? [
          { n: 1, label: '1. Brainstorming' },
          { n: 2, label: '2. Feedback & Framework' },
          { n: 3, label: '3. Imitative Writing' },
          { n: 4, label: '4. Build & Rewrite' },
          { n: 5, label: '5. Review & Reading' },
        ]
      : [
          { n: 1, label: '1. Brainstorming' },
          { n: 2, label: '2. Feedback & Framework' },
          { n: 3, label: '3. Build Answer' },
          { n: 4, label: '4. Review & Reading' },
        ];
    return `<div class="pr-stepper no-print" style="grid-template-columns:repeat(${steps.length},1fr)">${steps
      .map((s) => {
        const cls = st.step === s.n ? 'on' : st.step > s.n ? 'done' : '';
        const clickable = s.n <= st.step && st.step < finalN ? `data-pr-step="${s.n}"` : '';
        return `<button type="button" class="pr-step ${cls}" ${clickable} ${clickable ? '' : 'disabled'}>${esc(s.label)}</button>`;
      })
      .join('')}</div>`;
  }

  function getLocalItemsForPart() {
    const Q = getLocalBank() || {};
    const list = (isWriting ? Q.writing?.[st.part] : Q.speaking?.[st.part]) || [];
    return list.map((item, idx) => {
      if (item && typeof item === 'object') {
        const text = Array.isArray(item.questions) ? item.questions[0] || '' : item.question || '';
        const src = item.source || item.topic || `Saved #${idx + 1}`;
        return { idx, label: `${src}: ${text.slice(0, 56)}...`, topic: src, text };
      }
      const str = String(item || '');
      return { idx, label: `Local #${idx + 1}: ${str.slice(0, 56)}...`, topic: 'Local Prompt Bank', text: str };
    });
  }

  function setupCardHtml() {
    const parts = isWriting ? ['Task 1', 'Task 2'] : ['Part 1', 'Part 2', 'Part 3'];
    const topics = getTopics() || [];
    const subtypes = isWriting ? (getSubtypes()?.[st.part] || []) : [];
    const localItems = getLocalItemsForPart();
    return `<div class="card no-print pr-setup-card">
      <h2 class="card-title">Guided Practice — ${isWriting ? 'Academic Writing' : 'IELTS Speaking'}</h2>
      <p class="m" style="margin:0 0 12px">Step-by-step coaching flow: Brainstorming → Coach Feedback &amp; Strategy Options → Section Framework &amp; Formulas → Build Answer Section by Section to Target Band → Delivery Advice &amp; Academic Reading.</p>
      <div class="form-grid">
        <div class="opt">
          <label for="prSource_${type}">Question Source</label>
          <select id="prSource_${type}">
            <option value="ai" ${st.sourceMode === 'ai' ? 'selected' : ''}>AI Generate (IELTS-Style)</option>
            <option value="local" ${st.sourceMode === 'local' ? 'selected' : ''}>Local / Saved Prompt Bank</option>
            <option value="custom" ${st.sourceMode === 'custom' ? 'selected' : ''}>Paste Official / Cambridge Prompt</option>
          </select>
        </div>
        <div class="opt">
          <label for="prPart_${type}">${isWriting ? 'Writing Task' : 'Speaking Part'}</label>
          <select id="prPart_${type}">
            ${parts.map((p) => `<option value="${esc(p)}" ${st.part === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
        </div>
        <div class="opt">
          <label for="prBand_${type}">Target Band (Optional)</label>
          <select id="prBand_${type}">
            ${renderBandOptions(st.targetBand, { includeEmpty: true, emptyLabel: 'General Standard (No Specific Target)', prefix: 'Target Band ' })}
          </select>
        </div>
        <div class="opt">
          <label for="prTopic_${type}">Practice Topic</label>
          <select id="prTopic_${type}">
            <option value="random" ${st.topic === 'random' ? 'selected' : ''}>Topic: Random</option>
            ${topics.map((t) => `<option value="${esc(t)}" ${st.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
          </select>
        </div>
        ${
          isWriting && subtypes.length
            ? `<div class="opt full">
                <label for="prSub_${type}">Category / Prompt Type</label>
                <select id="prSub_${type}">
                  <option value="" ${!st.subType ? 'selected' : ''}>All / Random Type</option>
                  ${subtypes.map((s) => `<option value="${esc(s.id)}" ${st.subType === s.id ? 'selected' : ''}>${esc(s.label)} — ${esc(s.desc)}</option>`).join('')}
                </select>
              </div>`
            : ''
        }
      </div>
      ${
        st.sourceMode === 'local'
          ? `<div class="opt" style="margin-bottom:10px">
              <label for="prLocalSel_${type}">Select from Local / Saved Bank</label>
              <select id="prLocalSel_${type}">
                <option value="random" ${st.localIndex === 'random' ? 'selected' : ''}>Random from Local Bank</option>
                ${localItems.map((it) => `<option value="${it.idx}" ${String(st.localIndex) === String(it.idx) ? 'selected' : ''}>${esc(it.label)}</option>`).join('')}
              </select>
            </div>`
          : ''
      }
      ${
        st.sourceMode === 'custom'
          ? `<div class="prefs" style="margin-bottom:10px">
              <div class="opt">
                <label for="prCustomLbl_${type}">Source Label (e.g. Cambridge IELTS 21 · Test 2)</label>
                <input id="prCustomLbl_${type}" type="text" value="${esc(st.customLabel)}" placeholder="e.g. Cambridge IELTS 21 · Test 2">
              </div>
              <div class="opt">
                <label for="prCustomTxt_${type}">Official / Cambridge Prompt Text</label>
                <textarea id="prCustomTxt_${type}" style="min-height:80px" placeholder="Paste the exact IELTS question prompt here...">${esc(st.customPrompt)}</textarea>
              </div>
              <label class="chk"><input type="checkbox" id="prCustomSave_${type}" ${st.customSave ? 'checked' : ''}> Save to Local Prompt Bank for future reuse</label>
            </div>`
          : ''
      }
      ${
        isWriting && st.part === 'Task 1'
          ? `<div class="row" style="margin-bottom:10px">
              <input type="file" id="prImg_${type}" accept="image/*" hidden>
              <button type="button" data-pr-action="upload_img">Upload Own Chart / Prompt Image (Optional)</button>
              ${st.imageDataUrl ? '<button type="button" class="ghost" data-pr-action="clear_img">Remove Image</button>' : ''}
            </div>`
          : ''
      }
      <div class="row">
        ${
          st.sourceMode === 'custom'
            ? `<button type="button" class="p" data-pr-action="use_custom" ${st.busy ? 'disabled' : ''}>Use This Official Prompt</button>`
            : st.sourceMode === 'local'
              ? `<button type="button" class="p" data-pr-action="gen_local" ${st.busy ? 'disabled' : ''}>Load Selected / Local Prompt</button>`
              : `<button type="button" class="p" data-pr-action="gen_ai" ${st.busy ? 'disabled' : ''}>${st.busy ? `${spinnerHtml('spinner-sm')} Preparing Prompt...` : st.question ? 'Generate New Prompt (AI)' : 'Start with AI Prompt'}</button>
                 <button type="button" data-pr-action="gen_local" ${st.busy ? 'disabled' : ''}>Use Local Prompt</button>`
        }
      </div>
    </div>`;
  }

  function step1Html() {
    const isTask2 = isWriting && st.part === 'Task 2';
    const task2ObsBlock = isTask2
      ? `<div class="prefs" style="margin-bottom:12px">
          <div style="font-weight:600;margin-bottom:8px">Initial Observation — 4 Aspek Soal Writing Task 2</div>
          <div class="form-grid">
            <div class="opt">
              <label for="prObsTheme">1. Penentuan Tema</label>
              <select id="prObsTheme">
                <option value="">-- Pilih Tema --</option>
                <option value="Opinion" ${st.obsTheme === 'Opinion' ? 'selected' : ''}>Opinion (Sudut pandang / pendapat)</option>
                <option value="Notion" ${st.obsTheme === 'Notion' ? 'selected' : ''}>Notion (Saran / anjuran implementasi)</option>
                <option value="Phenomenon" ${st.obsTheme === 'Phenomenon' ? 'selected' : ''}>Phenomenon (Tren / realisasi nyata)</option>
                <option value="Problem" ${st.obsTheme === 'Problem' ? 'selected' : ''}>Problem (Permasalahan / kekhawatiran)</option>
              </select>
            </div>
            <div class="opt">
              <label for="prObsBridging">Bridging Penanda Tema</label>
              <input id="prObsBridging" type="text" value="${esc(st.obsBridging)}" placeholder="e.g. Some people believe / It is suggested / Many people today find...">
            </div>
            <div class="opt">
              <label for="prObsOw">2. Organizing Words (OW — Subjek &amp; Predikat Inti)</label>
              <input id="prObsOw" type="text" value="${esc(st.obsOw)}" placeholder="e.g. the cost of education is high">
            </div>
            <div class="opt">
              <label for="prObsRt">Restricting Terms (RT — Modifier &amp; Pembatas)</label>
              <input id="prObsRt" type="text" value="${esc(st.obsRt)}" placeholder="e.g. university-level, extremely, students & families">
            </div>
            <div class="opt">
              <label for="prObsPrompt">3. Type of Prompt</label>
              <select id="prObsPrompt">
                <option value="">-- Pilih Type of Prompt --</option>
                <option value="Ideas Task — Causes & Effects" ${st.obsPromptType === 'Ideas Task — Causes & Effects' ? 'selected' : ''}>Ideas Task — Causes &amp; Effects</option>
                <option value="Ideas Task — Causes & Solutions to Causes" ${st.obsPromptType === 'Ideas Task — Causes & Solutions to Causes' ? 'selected' : ''}>Ideas Task — Causes &amp; Solutions to Causes</option>
                <option value="Ideas Task — Causes & Solutions to Issue" ${st.obsPromptType === 'Ideas Task — Causes & Solutions to Issue' ? 'selected' : ''}>Ideas Task — Causes &amp; Solutions to Issue</option>
                <option value="Ideas Task — Effects & Solutions to Effects" ${st.obsPromptType === 'Ideas Task — Effects & Solutions to Effects' ? 'selected' : ''}>Ideas Task — Effects &amp; Solutions to Effects</option>
                <option value="Ideas Task — Effects & Solutions to Issue" ${st.obsPromptType === 'Ideas Task — Effects & Solutions to Issue' ? 'selected' : ''}>Ideas Task — Effects &amp; Solutions to Issue</option>
                <option value="Ideas Task — Others (Benefits & Drawbacks)" ${st.obsPromptType === 'Ideas Task — Others (Benefits & Drawbacks)' ? 'selected' : ''}>Ideas Task — Others (Benefits &amp; Drawbacks)</option>
                <option value="Evaluation Task — Discussion (Both Views)" ${st.obsPromptType === 'Evaluation Task — Discussion (Both Views)' ? 'selected' : ''}>Evaluation Task — Discussion (Both Views)</option>
                <option value="Evaluation Task — Agree vs Disagree" ${st.obsPromptType === 'Evaluation Task — Agree vs Disagree' ? 'selected' : ''}>Evaluation Task — Agree vs Disagree</option>
                <option value="Evaluation Task — Advantages Outweigh Disadvantages" ${st.obsPromptType === 'Evaluation Task — Advantages Outweigh Disadvantages' ? 'selected' : ''}>Evaluation Task — Advantages Outweigh Disadvantages</option>
                <option value="Evaluation Task — Positive vs Negative Development" ${st.obsPromptType === 'Evaluation Task — Positive vs Negative Development' ? 'selected' : ''}>Evaluation Task — Positive vs Negative Development</option>
                <option value="Evaluation Task — Combination (Discuss Both Views + Opinion)" ${st.obsPromptType === 'Evaluation Task — Combination (Discuss Both Views + Opinion)' ? 'selected' : ''}>Evaluation Task — Combination (Discuss Both Views + Opinion)</option>
                <option value="Ideas – Evaluation Task" ${st.obsPromptType === 'Ideas – Evaluation Task' ? 'selected' : ''}>Ideas – Evaluation Task</option>
                <option value="Evaluation – Ideas Task" ${st.obsPromptType === 'Evaluation – Ideas Task' ? 'selected' : ''}>Evaluation – Ideas Task</option>
              </select>
            </div>
            <div class="opt">
              <label for="prObsPov">4. Point of View (POV)</label>
              <select id="prObsPov">
                <option value="">-- Pilih POV --</option>
                <option value="One Person's POV (Yours)" ${st.obsPov === "One Person's POV (Yours)" ? 'selected' : ''}>One Person's POV (Yours)</option>
                <option value="Two People's POV (Side A & Side B)" ${st.obsPov === "Two People's POV (Side A & Side B)" ? 'selected' : ''}>Two People's POV (Side A &amp; Side B)</option>
                <option value="Two People's POV (Yours & Opposing View)" ${st.obsPov === "Two People's POV (Yours & Opposing View)" ? 'selected' : ''}>Two People's POV (Yours &amp; Opposing View)</option>
                <option value="Three People's POV (Side A, Side B & Yours)" ${st.obsPov === "Three People's POV (Side A, Side B & Yours)" ? 'selected' : ''}>Three People's POV (Side A, Side B &amp; Yours)</option>
              </select>
            </div>
          </div>
        </div>`
      : '';

    return `${promptBlockHtml()}
    <div class="card">
      <h3 class="card-title">Step 1 — Brainstorming &amp; Initial Observations</h3>
      <p class="m" style="margin:0 0 10px">${
        isWriting
          ? st.part === 'Task 1'
            ? 'Note down the main trends, highest/lowest figures, key contrasts, or sequential stages you observe in the visual.'
            : 'Definisikan 4 aspek soal terlebih dahulu (Tema & Bridging, OW & RT, Type of Prompt, POV), lalu tuliskan ide awal Body 1, Body 2, dan contoh.'
          : 'Jot down bullet points, reasons, stories, or key vocabulary you plan to use when answering this prompt.'
      }</p>
      ${task2ObsBlock}
      <textarea id="prBrainstorm_${type}" ${isWriting ? 'data-ckeditor="1"' : ''} placeholder="Type your brainstorming notes in English here (bullet points or rough ideas)...">${esc(st.brainstorm)}</textarea>
      <div class="row" style="margin-top:12px">
        <button type="button" class="p" data-pr-action="analyze_brainstorm" ${st.busy ? 'disabled' : ''}>${st.busy ? `${spinnerHtml('spinner-sm')} Analyzing...` : `Analyze Brainstorming &amp; Get Coaching ${icon('arrow-right', 15)}`}</button>
      </div>
    </div>`;
  }

  function observationChecksHtml(checks = []) {
    if (!Array.isArray(checks) || !checks.length) return '';
    const rows = checks
      .map((c) => {
        const status = c.status === 'ok' ? 'ok' : c.status === 'warn' ? 'warn' : 'bad';
        const badgeCls = status === 'ok' ? 'badge-ok' : status === 'warn' ? 'badge-warn' : 'badge-bad';
        const badgeTxt = status === 'ok' ? '✓ Benar' : status === 'warn' ? '! Perlu Perbaikan' : '✗ Salah';
        return `<div class="ft-check-row ${status}">
          <div class="row-between" style="gap:8px">
            <b>${esc(c.aspect)}</b>
            <span class="${badgeCls}">${badgeTxt}</span>
          </div>
          <div class="m" style="margin-top:4px"><b>Jawaban Anda:</b> ${esc(c.user_answer || '(kosong)')}</div>
          ${status !== 'ok' && c.expected ? `<div style="margin-top:2px"><b>Seharusnya:</b> ${esc(c.expected)}</div>` : ''}
          ${c.feedback ? `<div class="m" style="margin-top:3px">${esc(c.feedback)}</div>` : ''}
        </div>`;
      })
      .join('');
    return `<div class="rpt-sec">
      <h3>Verifikasi Initial Observation (4 Aspek Soal Task 2)</h3>
      <div class="ft-checks-grid">${rows}</div>
    </div>`;
  }

  function step2Html() {
    const d = st.planData || {};
    const obsHtml = observationChecksHtml(d.observation_checks);
    const elevatedHtml = (d.elevated_ideas || []).map((x) => `<li>${esc(x)}</li>`).join('');
    const optsHtml = (d.response_options || [])
      .map((opt) => {
        const isSel = opt.id === st.selectedOptionId;
        const pts = (opt.key_points || []).map((k) => `<li>${esc(k)}</li>`).join('');
        return `<button type="button" class="pr-opt-card ${isSel ? 'on' : ''}" data-pr-opt="${esc(opt.id)}">
          <div class="row-between"><b>${esc(opt.label)}</b><span class="pill">${isSel ? `${icon('check', 13)} Selected` : 'Select Approach'}</span></div>
          <div style="margin-top:6px;font-size:14px">${esc(opt.angle_summary)}</div>
          ${opt.why_high_band ? `<div class="m" style="margin-top:4px"><b>Why it scores high:</b> ${esc(opt.why_high_band)}</div>` : ''}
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
          <div class="rpt-qa-lbl">What to Do in This Section</div>
          <p class="rpt-qa-txt">${esc(f.what_to_do)}</p>
          ${f.avoid_mistakes ? `<div class="rpt-qa-lbl">Common Mistakes to Avoid</div><p class="rpt-qa-txt del">${esc(f.avoid_mistakes)}</p>` : ''}
          ${formulas ? `<div class="rpt-qa-lbl">Sentence Formulas</div><ul class="rpt-list">${formulas}</ul>` : ''}
          ${starters ? `<div class="rpt-qa-lbl">Useful Starter Phrases</div><div class="row" style="gap:6px;margin-top:4px">${starters}</div>` : ''}
        </div>`;
      })
      .join('');

    const collRows = (d.key_collocations || [])
      .map((c) => `<tr><td><b>${esc(c.collocation)}</b> ${playBtnHtml(c.collocation, 'Play', 0.9)}</td><td>${esc(c.meaning_and_usage)}</td><td>${esc(c.example)}</td></tr>`)
      .join('');

    return `${promptBlockHtml()}
    <div class="card">
      <h3 class="card-title">Step 2 — Coach Feedback, Strategy Options, Framework &amp; Formulas</h3>
      ${obsHtml}
      <div class="coach-box">${esc(d.brainstorm_feedback || '')}</div>
      ${elevatedHtml ? `<div class="rpt-sec"><h3>Above-Average Ideas &amp; Angles</h3><ul class="rpt-list">${elevatedHtml}</ul></div>` : ''}
      <div class="rpt-sec">
        <h3>Choose the Answer Strategy You Want to Build</h3>
        <div class="pr-opt-grid">${optsHtml}</div>
      </div>
      <div class="rpt-sec">
        <h3>Detailed Section-by-Section Framework (Learn the Blueprint First)</h3>
        ${frameworkHtml}
      </div>
      ${renderFormulasTable(d.grammar_formulas, 'Grammar &amp; Word-Combination Formulas (Word X + Word Y)')}
      ${collRows ? `<div class="rpt-sec"><h3>Key Collocations &amp; Academic Vocabulary</h3><table class="rpt-tbl"><thead><tr><th>Collocation</th><th>Meaning &amp; Usage</th><th>Example</th></tr></thead><tbody>${collRows}</tbody></table></div>` : ''}
      <div class="row-between" style="margin-top:16px">
        <button type="button" class="ghost" data-pr-step="1">${icon('arrow-left', 15)} Edit Brainstorming</button>
        <button type="button" class="p" data-pr-action="go_step3">${
          isTask2Flow()
            ? `Proceed to Imitative Writing (Band ${esc(st.targetBand || d.imitative_exercise?.target_band || '7.5')})`
            : 'Proceed to Section-by-Section Builder'
        } ${icon('arrow-right', 15)}</button>
      </div>
    </div>`;
  }

  function renderImitativePreviewHtml(im) {
    if (!im) return '';
    const parts = String(im.body1_core || '').split('{{B1_MID}}');
    const b1OpenPreview = st.imBody1Open.trim() || '[Isi Opening / RV Body 1]';
    const b1MidPreview = st.imBody1Mid.trim() || '[Isi Mid Connector / RV]';
    const b2OpenPreview = st.imBody2Open.trim() || '[Isi Opening / RV / Eval Body 2]';
    const intro = st.imIntro.trim() || '[Isi Introduction di atas]';
    const concl = st.imConclusion.trim() || '[Isi Evaluation / Conclusion di atas]';
    return `<div id="prImPreview" class="ft-essay-preview">
      <p><mark class="ft-hl-intro">${esc(intro)}</mark></p>
      <p><mark class="ft-hl-coll">${esc(b1OpenPreview)}</mark> ${esc(parts[0] || '')} <mark class="ft-hl-coll">${esc(b1MidPreview)}</mark> ${esc(parts[1] || '')}</p>
      <p><mark class="ft-hl-coll">${esc(b2OpenPreview)}</mark> ${esc(im.body2_core || '')}</p>
      <p><mark class="ft-hl-eval">${esc(concl)}</mark></p>
    </div>`;
  }

  function stepImitativeHtml() {
    const d = st.planData || {};
    const im = d.imitative_exercise;
    if (!im) {
      return `${promptBlockHtml()}<div class="card">
        <p class="m">Latihan Imitative Writing belum tersedia untuk sesi ini. Anda dapat langsung melanjutkan ke penulisan per bagian.</p>
        <button type="button" class="p" data-pr-step="4">Lanjut ke Build &amp; Rewrite ${icon('arrow-right', 15)}</button>
      </div>`;
    }
    const bandLbl = st.targetBand || im.target_band || '7.5';
    const parts = String(im.body1_core || '').split('{{B1_MID}}');
    const ref = im.reference || {};

    const modelBlock = st.imShowModel
      ? `<div class="ft-model-essay">
          <div class="row-between" style="margin-bottom:6px">
            <b>Model Essay (Target Band ${esc(bandLbl)})</b>
            <span class="pill">Core Body 1 &amp; 2 Tetap Sama</span>
          </div>
          ${im.model_question ? `<div class="m" style="margin-bottom:8px"><b>Soal Model:</b> ${esc(im.model_question)}</div>` : ''}
          <p><mark class="ft-hl-intro">${esc(im.model_intro || '')}</mark></p>
          <p><mark class="ft-hl-coll">${esc(im.model_body1_open || '')}</mark> ${esc(parts[0] || '')} <mark class="ft-hl-coll">${esc(im.model_body1_mid || '')}</mark> ${esc(parts[1] || '')}</p>
          <p><mark class="ft-hl-coll">${esc(im.model_body2_open || '')}</mark> ${esc(im.body2_core || '')}</p>
          <p><mark class="ft-hl-eval">${esc(im.model_conclusion || '')}</mark></p>
        </div>`
      : '';

    const refBlock = st.imShowRef
      ? `<div class="card">
          <h3 class="card-title">Referensi Adaptasi (Target Band ${esc(bandLbl)})</h3>
          <div class="ft-essay-preview" style="margin-top:8px">
            <p><mark class="ft-hl-intro">${esc(ref.intro || '')}</mark></p>
            <p><mark class="ft-hl-coll">${esc(ref.body1_open || '')}</mark> ${esc(parts[0] || '')} <mark class="ft-hl-coll">${esc(ref.body1_mid || '')}</mark> ${esc(parts[1] || '')}</p>
            <p><mark class="ft-hl-coll">${esc(ref.body2_open || '')}</mark> ${esc(im.body2_core || '')}</p>
            <p><mark class="ft-hl-eval">${esc(ref.conclusion || '')}</mark></p>
          </div>
          ${Array.isArray(ref.notes) && ref.notes.length ? `<ul class="ft-notes-list">${ref.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        </div>`
      : '';

    let aiImHtml = '';
    if (st.imReview) {
      const rv = st.imReview;
      const checks = (rv.aspectChecks || [])
        .map(
          (c) => `<div class="ft-check-row ${esc(c.status || 'ok')}">
            <b>${c.status === 'ok' ? '✓' : c.status === 'warn' ? '!' : '✗'} ${esc(c.aspect)}</b>
            <span>${esc(c.comment)}</span>
          </div>`
        )
        .join('');
      aiImHtml = `<div class="card">
        <div class="row-between" style="margin-bottom:8px">
          <h3 class="card-title">Hasil Cek Imitative Writing (Target Band ${esc(bandLbl)})</h3>
          <span class="pill">${icon('award', 14)} Skor ${esc(rv.overallScore)}/100</span>
        </div>
        <p style="margin:0 0 8px">${esc(rv.verdict || '')}</p>
        <div class="ft-checks-grid">${checks}</div>
      </div>`;
    }

    return `${promptBlockHtml()}
    <div class="card">
      <div class="row-between" style="flex-wrap:wrap;gap:8px;margin-bottom:8px">
        <div>
          <h3 class="card-title">Step 3 — Imitative Writing (Target Band ${esc(bandLbl)})</h3>
          <p class="m" style="margin:0"><b>Cara Mengerjakan:</b> JANGAN menulis ulang isi Body 1 &amp; 2 (teks abu-abu di bawah sudah terkunci otomatis). Anda <b>HANYA mengganti 3 bagian</b> agar cocok dengan Tema, OW/RT, Prompt, dan POV soal Anda: <mark class="ft-hl-intro">1) Introduction</mark>, <mark class="ft-hl-coll">2) Frasa Pembuka/Penghubung (Collocation/RV/BR)</mark>, dan <mark class="ft-hl-eval">3) Evaluation/Conclusion</mark>.</p>
        </div>
        <div class="row">
          <button type="button" class="ghost" data-pr-step="2">${icon('arrow-left', 14)} Back to Framework</button>
          <button type="button" id="prImToggleModel" class="ghost">${st.imShowModel ? 'Hide' : 'Show'} Model</button>
        </div>
      </div>
      ${modelBlock}
    </div>

    <div class="card">
      <div class="row-between" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">
        <h3 class="card-title">Editor Adaptasi (CKEditor)</h3>
        <div class="row">
          <button type="button" id="prImFillRef" class="ghost">${icon('lightbulb', 13)} Isi Contoh Referensi</button>
          <button type="button" id="prImToggleRef" class="ghost">${icon('check', 13)} ${st.imShowRef ? 'Tutup' : 'Lihat'} Referensi</button>
        </div>
      </div>
      <div class="ft-slot intro">
        <label>1. Introduction (Tema + OW/RT + Thesis Statement sesuai soal target)</label>
        <div class="m" style="margin-bottom:6px">Tulis ulang Introduction saja (parafrase topik + thesis statement yang menjawab prompt soal Anda).</div>
        <textarea id="prImIntro" data-ckeditor="1" placeholder="Tulis adaptasi Introduction di sini...">${esc(st.imIntro)}</textarea>
      </div>
      <div class="ft-slot coll">
        <label>2. Collocation / Reporting View / Bridging (Cukup isi frasa penghubung singkat sebelum teks abu-abu!)</label>
        <div class="m" style="margin-bottom:6px">Ketik <b>frasa pembuka/penghubung saja</b> (4–12 kata) — jangan ketik ulang isi kalimat abu-abu di bawahnya.</div>
        <input id="prImB1Open" type="text" value="${esc(st.imBody1Open)}" placeholder="Frasa pembuka Body 1 (e.g. On the one hand, proponents argue that)..." style="margin-bottom:4px">
        <div class="m" style="font-size:12px;margin-bottom:4px">↳ Menyambung langsung ke teks terkunci:</div>
        <div class="ft-locked-text">${esc(parts[0] || '')}</div>
        <input id="prImB1Mid" type="text" value="${esc(st.imBody1Mid)}" placeholder="Penghubung tengah Body 1 (e.g. Moreover, it might be said that)..." style="margin:10px 0 4px">
        <div class="m" style="font-size:12px;margin-bottom:4px">↳ Menyambung langsung ke teks terkunci:</div>
        <div class="ft-locked-text">${esc(parts[1] || '')}</div>
        <input id="prImB2Open" type="text" value="${esc(st.imBody2Open)}" placeholder="Frasa pembuka Body 2 (e.g. Conversely, opponents contend that)..." style="margin:10px 0 4px">
        <div class="m" style="font-size:12px;margin-bottom:4px">↳ Menyambung langsung ke teks terkunci:</div>
        <div class="ft-locked-text">${esc(im.body2_core || '')}</div>
      </div>
      <div class="ft-slot eval">
        <label>3. Evaluation / Conclusion (Impersonal Style + Stance)</label>
        <textarea id="prImConcl" data-ckeditor="1" placeholder="Tulis adaptasi Evaluation / Conclusion di sini...">${esc(st.imConclusion)}</textarea>
      </div>
      ${st.imError ? `<div class="del" style="margin-top:8px">${esc(st.imError)}</div>` : ''}
      <div class="row-between" style="margin-top:12px;flex-wrap:wrap;gap:8px">
        <button type="button" id="prImCheckBtn" class="ghost" ${st.imBusy ? 'disabled' : ''}>${st.imBusy ? spinnerHtml('spinner-sm') : icon('sparkles', 14)} Cek Imitative Writing</button>
        <button type="button" class="p" data-pr-step="4">Lanjut Step 4: Build &amp; Rewrite Section by Section ${icon('arrow-right', 15)}</button>
      </div>
    </div>

    ${aiImHtml}
    ${refBlock}

    <div class="card">
      <h3 class="card-title">Live Preview Imitative Writing</h3>
      ${renderImitativePreviewHtml(im)}
    </div>`;
  }

  function sectionFeedbackHtml(fb) {
    if (!fb) return '';
    const fixes = (fb.micro_fixes || [])
      .map((m) => `<tr><td>${esc(m.original)}</td><td><b>${esc(m.better)}</b></td><td>${esc(m.why)}</td></tr>`)
      .join('');
    return `<div class="pr-sec-fb ${fb.meets_target ? 'ok-box' : 'rev-box'}">
      <div class="row-between">
        <div class="row" style="gap:6px">${icon(fb.meets_target ? 'check' : 'x', 15)}<b>${fb.meets_target ? 'Meets Target Band' : 'Needs Revision'} ${fb.estimated_band ? `(Est. Band ${esc(fb.estimated_band)})` : ''}</b></div>
      </div>
      <p class="rpt-qa-txt" style="margin-top:6px">${esc(fb.coaching_feedback || '')}</p>
      ${fb.next_revision_tip ? `<div class="m" style="margin-top:6px"><b>Revision Tip:</b> ${esc(fb.next_revision_tip)}</div>` : ''}
      ${fixes ? `<table class="rpt-tbl" style="margin-top:8px"><thead><tr><th>Original</th><th>Suggested Fix</th><th>Detailed Reason</th></tr></thead><tbody>${fixes}</tbody></table>` : ''}
      ${renderFormulasTable(fb.grammar_formulas, 'Grammar Formulas for This Section')}
    </div>`;
  }

  function step3Html() {
    const chosenLabel = getSelectedOptionLabel();
    const overallBox = st.checkSummary
      ? `<div class="coach-box"><b>Overall Progress (${st.checkSummary.ready_to_finish ? 'Ready to Finalize!' : 'Keep Refining Toward Target'} · Est. Band ${esc(st.checkSummary.estimated_overall_band || '-')}):</b> ${esc(st.checkSummary.overall_coaching || '')}</div>`
      : '';

    const sectionCards = st.sections
      .map((s, idx) => {
        const fb = s.feedback;
        const badgeCls = fb ? (fb.meets_target ? 'ok' : 'warn') : '';
        const badgeTxt = fb ? (fb.meets_target ? `${icon('check', 13)} Meets Target (${fb.estimated_band || '-'})` : `Needs Revision (${fb.estimated_band || '-'})`) : 'Not Checked Yet';
        const formulas = (s.sentence_formulas || []).map((f) => `<li><code>${esc(f)}</code></li>`).join('');
        const isRecActive = st.activeRecKey === s.key;
        const recHtml = !isWriting
          ? `<div class="row" style="margin-top:8px">
              <button type="button" class="${isRecActive ? 'danger' : ''}" data-pr-rec="${esc(s.key)}">${icon(isRecActive ? 'square' : 'mic', 15)} ${isRecActive ? 'Stop Recording' : s.audioBase64 ? 'Re-record Practice Audio' : 'Record Practice Audio (Optional)'}</button>
              ${s.durationSec ? `<span class="m">Audio saved (${s.durationSec}s)</span>` : ''}
            </div>
            ${s.clipUrl ? `<audio controls src="${esc(s.clipUrl)}"></audio>` : ''}`
          : '';

        return `<div class="card">
          <div class="row-between">
            <b>${idx + 1}. ${esc(s.title)}</b>
            <span class="pill ${badgeCls}">${badgeTxt}</span>
          </div>
          <p class="m" style="margin:6px 0">${esc(s.what_to_do)}</p>
          ${formulas ? `<details class="pr-hint"><summary>View Sentence Formulas &amp; Starters</summary><ul class="rpt-list">${formulas}</ul></details>` : ''}
          <textarea data-pr-draft="${esc(s.key)}" ${isWriting ? 'data-ckeditor="1"' : ''} style="min-height:115px;margin-top:8px" placeholder="${isWriting ? `Write your ${s.title} in English here...` : `Draft or outline your spoken response for ${s.title} in English...`}">${esc(s.draft)}</textarea>
          ${recHtml}
          <div class="row" style="margin-top:10px">
            <button type="button" data-pr-check="${esc(s.key)}" ${st.busy ? 'disabled' : ''}>Check This Section</button>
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
          <h3 class="card-title">Step ${isTask2Flow() ? '4' : '3'} — Build &amp; Rewrite Your Answer Section by Section</h3>
          ${chosenLabel ? `<div class="m">Selected strategy: <b>${esc(chosenLabel)}</b></div>` : ''}
        </div>
        <div class="row">
          ${isTask2Flow() ? `<button type="button" class="ghost" data-pr-step="3">${icon('arrow-left', 15)} Back to Imitative</button>` : ''}
          <button type="button" class="ghost" data-pr-step="2">${icon('arrow-left', 15)} Review Framework &amp; Formulas</button>
        </div>
      </div>
      ${overallBox}
    </div>
    ${sectionCards}
    <div class="card">
      <div class="row-between">
        <button type="button" data-pr-action="check_all" ${st.busy || !hasDraft ? 'disabled' : ''}>${st.busy ? `${spinnerHtml('spinner-sm')} Checking...` : `${icon('check', 15)} Check All Sections`}</button>
        <button type="button" class="p" data-pr-action="finalize" ${st.busy || !hasDraft ? 'disabled' : ''}>${st.busy ? `${spinnerHtml('spinner-sm')} Finalizing...` : `Finish Practice &amp; View Final Guide ${icon('arrow-right', 15)}`}</button>
      </div>
    </div>`;
  }

  function step4Html() {
    const r = st.finalReport;
    if (!r) return '';
    const reportHtml = renderReviewCard(r, `${st.part} · ${st.actualTopic || st.topic} (Guided Practice)`, {
      modeLabel: isWriting ? 'IELTS Writing Guided Practice' : 'IELTS Speaking Guided Practice',
      questionText: st.question,
      candidateText: r.assembled_answer || st.sections.map((s) => s.draft).filter(Boolean).join('\n\n'),
      visual: st.imageDataUrl ? null : st.visual,
      sourceLabel: st.imageDataUrl ? 'Uploaded Candidate Chart' : st.sourceLabel,
      groundingSources: st.imageDataUrl ? [] : st.groundingSources,
      imageUrl: st.imageDataUrl || undefined,
    });
    return `${reportHtml}
    <div class="row no-print" style="margin-top:12px">
      <button type="button" class="p" data-pr-step="${isTask2Flow() ? '4' : '3'}">${icon('arrow-left', 15)} Back to Revise Sections</button>
      <button type="button" data-pr-action="new_prompt">${icon('rotate-ccw', 14)} Practice New Prompt</button>
      <button type="button" data-pr-action="print">${icon('printer', 14)} Print / Save PDF</button>
    </div>`;
  }

  async function render() {
    if (!container) return;
    await destroyEditorsIn(container);
    const statusBar = st.busy
      ? loadingCardHtml('Your IELTS Coach is analyzing your input...', 'Checking structure, Target Band accuracy, collocations & grammar formulas.')
      : st.error
        ? `<div class="card del">${esc(st.error)}</div>`
        : '';

    let body = '';
    if (st.step === 0) body = setupCardHtml();
    else if (st.step === 1) body = setupCardHtml() + stepperHtml() + step1Html();
    else if (st.step === 2) body = stepperHtml() + step2Html();
    else if (st.step === 3) body = stepperHtml() + (isTask2Flow() ? stepImitativeHtml() : step3Html());
    else if (st.step === 4) body = stepperHtml() + (isTask2Flow() ? step3Html() : step4Html());
    else if (st.step === 5) body = stepperHtml() + step4Html();

    container.innerHTML = statusBar + body;
    bindEvents();
    mountCKEditorsIn(container, (ta, plain) => {
      if (ta.id === `prBrainstorm_${type}`) st.brainstorm = plain;
      else if (ta.id === 'prImIntro') {
        st.imIntro = plain;
        const p = container.querySelector('#prImPreview');
        if (p) p.outerHTML = renderImitativePreviewHtml(st.planData?.imitative_exercise);
      } else if (ta.id === 'prImConcl') {
        st.imConclusion = plain;
        const p = container.querySelector('#prImPreview');
        if (p) p.outerHTML = renderImitativePreviewHtml(st.planData?.imitative_exercise);
      } else if (ta.dataset.prDraft) {
        const target = st.sections.find((s) => s.key === ta.dataset.prDraft);
        if (target) target.draft = plain;
      }
    });
  }

  function syncDraftsFromDom() {
    container.querySelectorAll('[data-pr-draft]').forEach((el) => {
      const target = st.sections.find((s) => s.key === el.dataset.prDraft);
      if (target) target.draft = el.value;
    });
    const bsEl = container.querySelector(`#prBrainstorm_${type}`);
    if (bsEl) st.brainstorm = bsEl.value;
    const thEl = container.querySelector('#prObsTheme');
    if (thEl) st.obsTheme = thEl.value;
    const brEl = container.querySelector('#prObsBridging');
    if (brEl) st.obsBridging = brEl.value;
    const owEl = container.querySelector('#prObsOw');
    if (owEl) st.obsOw = owEl.value;
    const rtEl = container.querySelector('#prObsRt');
    if (rtEl) st.obsRt = rtEl.value;
    const ptEl = container.querySelector('#prObsPrompt');
    if (ptEl) st.obsPromptType = ptEl.value;
    const pvEl = container.querySelector('#prObsPov');
    if (pvEl) st.obsPov = pvEl.value;
    const imIntroEl = container.querySelector('#prImIntro');
    if (imIntroEl) st.imIntro = imIntroEl.value;
    const imB1OEl = container.querySelector('#prImB1Open');
    if (imB1OEl) st.imBody1Open = imB1OEl.value;
    const imB1MEl = container.querySelector('#prImB1Mid');
    if (imB1MEl) st.imBody1Mid = imB1MEl.value;
    const imB2OEl = container.querySelector('#prImB2Open');
    if (imB2OEl) st.imBody2Open = imB2OEl.value;
    const imConclEl = container.querySelector('#prImConcl');
    if (imConclEl) st.imConclusion = imConclEl.value;
  }

  async function generatePrompt(useLocal = false) {
    st.busy = true;
    st.error = '';
    render();
    try {
      if (useLocal) {
        const items = getLocalItemsForPart();
        const picked =
          st.localIndex !== 'random' && items[Number(st.localIndex)]
            ? items[Number(st.localIndex)]
            : items[Math.floor(Math.random() * items.length)];
        st.question =
          picked?.text ||
          (isWriting
            ? 'Some people think governments should invest more in public services. Discuss both views and give your opinion.'
            : 'What do you enjoy doing in your free time and why?');
        st.actualTopic = picked?.topic || 'Local Prompt Bank';
        st.visual = null;
        st.sourceLabel = '';
        st.groundingSources = [];
      } else {
        const j = await api.generateQuestion({
          type,
          part: st.part,
          topic: st.topic,
          subType: isWriting && st.subType ? st.subType : undefined,
          avoidQuestion: st.question,
        });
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
      st.error = `Failed to prepare prompt: ${e.message}`;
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
      const obsLines =
        isWriting && st.part === 'Task 2'
          ? [
              st.obsTheme || st.obsBridging
                ? `1) Theme & Bridging: ${st.obsTheme || '-'} | Bridging: ${st.obsBridging || '-'}`
                : '',
              st.obsOw || st.obsRt ? `2) Organizing Words: ${st.obsOw || '-'} | Restricting Terms: ${st.obsRt || '-'}` : '',
              st.obsPromptType ? `3) Type of Prompt: ${st.obsPromptType}` : '',
              st.obsPov ? `4) Point of View (POV): ${st.obsPov}` : '',
            ]
              .filter(Boolean)
              .join('\n')
          : '';
      const combinedBrainstorm = [obsLines ? `Initial Observation (4 Aspects):\n${obsLines}` : '', st.brainstorm]
        .filter(Boolean)
        .join('\n\n');

      const res = await api.practiceBrainstorm({
        type,
        part: st.part,
        question: st.question,
        topic: st.actualTopic || st.topic,
        targetBand: st.targetBand || undefined,
        brainstorm: combinedBrainstorm,
        visual: st.imageBase64 ? undefined : st.visual || undefined,
        imageBase64: st.imageBase64 || undefined,
        imageMimeType: st.imageMimeType || undefined,
      });
      st.planData = res;
      st.selectedOptionId = res.response_options?.[0]?.id || '';
      st.sections = (res.framework || []).map((f, idx) => ({
        key: f.key || `sec_${idx + 1}`,
        title: f.title || `Section ${idx + 1}`,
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
      st.error = `Failed to analyze brainstorming: ${e.message}`;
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
      st.error = `Failed to check draft: ${e.message}`;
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
      st.step = isTask2Flow() ? 5 : 4;
      setFocusMode(false);
    } catch (e) {
      st.error = `Failed to finalize practice: ${e.message}`;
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
      st.error = `Microphone error: ${e.message}`;
      render();
    }
  }

  async function useCustomPrompt() {
    const lblEl = container.querySelector(`#prCustomLbl_${type}`);
    const txtEl = container.querySelector(`#prCustomTxt_${type}`);
    const saveEl = container.querySelector(`#prCustomSave_${type}`);
    st.customLabel = lblEl ? lblEl.value.trim() : st.customLabel;
    st.customPrompt = txtEl ? txtEl.value.trim() : st.customPrompt;
    st.customSave = saveEl ? saveEl.checked : st.customSave;

    if (!st.customPrompt) {
      st.error = 'Please paste or enter an IELTS prompt before continuing.';
      render();
      return;
    }

    const label = st.customLabel || 'Official / Cambridge Prompt';
    const splitLines = st.customPrompt
      .split(/\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const useMultiLines = !isWriting && (st.part === 'Part 1' || st.part === 'Part 3') && splitLines.length > 1;
    if (st.customSave) {
      try {
        const res = await api.saveCustomQuestion({
          type,
          part: st.part,
          source: label,
          topic: label,
          question: useMultiLines ? splitLines[0] : st.customPrompt,
          questions: useMultiLines ? splitLines : [st.customPrompt],
        });
        if (res?.questions) onLocalBankUpdated(res.questions);
      } catch {}
    }

    st.question = useMultiLines ? splitLines[0] : st.customPrompt;
    st.actualTopic = label;
    st.visual = null;
    st.sourceLabel = label;
    st.groundingSources = [];
    resetPracticeProgress({ keepPrompt: true });
    render();
  }

  function hasUnsavedWork() {
    syncDraftsFromDom();
    const maxEditStep = isTask2Flow() ? 4 : 3;
    return (
      st.step >= 1 &&
      st.step <= maxEditStep &&
      (Boolean(st.brainstorm.trim()) ||
        Boolean(st.imIntro.trim() || st.imConclusion.trim()) ||
        st.sections.some((s) => Boolean(s.draft.trim() || s.audioBase64)))
    );
  }

  function bindEvents() {
    const srcEl = container.querySelector(`#prSource_${type}`);
    const partEl = container.querySelector(`#prPart_${type}`);
    const subEl = container.querySelector(`#prSub_${type}`);
    const bandEl = container.querySelector(`#prBand_${type}`);
    const topicEl = container.querySelector(`#prTopic_${type}`);
    const localSelEl = container.querySelector(`#prLocalSel_${type}`);
    if (srcEl) {
      srcEl.onchange = () => {
        st.sourceMode = srcEl.value;
        st.error = '';
        render();
      };
    }
    if (localSelEl) {
      localSelEl.onchange = () => {
        st.localIndex = localSelEl.value;
      };
    }
    if (partEl) {
      partEl.onchange = () => {
        st.part = partEl.value;
        st.subType = '';
        st.localIndex = 'random';
        onSyncRoute();
        render();
      };
    }
    if (subEl) {
      subEl.onchange = () => {
        st.subType = subEl.value;
        onSyncRoute();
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
            const cropped = res.chartCropBox ? await cropImageByBox(dataUrl, res.chartCropBox) : dataUrl;
            st.croppedImageUrl = cropped;
            st.showRawImg = false;
            st.question = res.question;
            st.actualTopic = res.topic || 'Uploaded Candidate Chart';
            st.visual = !res.preferCroppedImage && res.visual ? res.visual : null;
            st.sourceLabel = 'Scanned Question Image';
          } catch {
            st.croppedImageUrl = dataUrl;
            st.showRawImg = false;
            st.visual = null;
            st.question =
              'The visual information below presents data for IELTS Academic Writing Task 1.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.';
            st.actualTopic = 'Uploaded Candidate Chart';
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
      btn.onclick = async () => {
        if (act === 'gen_ai') generatePrompt(false);
        else if (act === 'gen_local') generatePrompt(true);
        else if (act === 'use_custom') useCustomPrompt();
        else if (act === 'back' || act === 'new_prompt') {
          if (isFocusMode() || hasUnsavedWork()) {
            const choice = await showTestExitModal({
              title: 'End Practice Session?',
              message: 'Are you sure you want to end this Guided Practice session? Unsaved brainstorming notes or recordings will be lost.',
              canFinishAndGrade: false,
              stayLabel: 'Continue Practice',
              leaveLabel: 'End Session',
            });
            if (choice === 'stay') return;
          }
          setFocusMode(false);
          resetPracticeProgress({ keepPrompt: false });
          render();
        } else if (act === 'upload_img') imgInput?.click();
        else if (act === 'clear_img') {
          st.imageBase64 = '';
          st.imageMimeType = '';
          st.imageDataUrl = '';
          st.croppedImageUrl = '';
          st.showRawImg = false;
          render();
        } else if (act === 'toggle_raw_img') {
          syncDraftsFromDom();
          st.showRawImg = !st.showRawImg;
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

    const imToggleModel = container.querySelector('#prImToggleModel');
    if (imToggleModel) {
      imToggleModel.onclick = () => {
        syncDraftsFromDom();
        st.imShowModel = !st.imShowModel;
        render();
      };
    }
    const imToggleRef = container.querySelector('#prImToggleRef');
    if (imToggleRef) {
      imToggleRef.onclick = () => {
        syncDraftsFromDom();
        st.imShowRef = !st.imShowRef;
        render();
      };
    }
    const imFillRef = container.querySelector('#prImFillRef');
    if (imFillRef) {
      imFillRef.onclick = () => {
        const ref = st.planData?.imitative_exercise?.reference || {};
        st.imIntro = ref.intro || '';
        st.imBody1Open = ref.body1_open || '';
        st.imBody1Mid = ref.body1_mid || '';
        st.imBody2Open = ref.body2_open || '';
        st.imConclusion = ref.conclusion || '';
        setEditorValue(container.querySelector('#prImIntro'), st.imIntro);
        setEditorValue(container.querySelector('#prImConcl'), st.imConclusion);
        render();
      };
    }
    const bindImInput = (sel, key) => {
      const el = container.querySelector(sel);
      if (!el) return;
      el.oninput = () => {
        st[key] = el.value;
        const p = container.querySelector('#prImPreview');
        if (p) p.outerHTML = renderImitativePreviewHtml(st.planData?.imitative_exercise);
      };
    };
    bindImInput('#prImB1Open', 'imBody1Open');
    bindImInput('#prImB1Mid', 'imBody1Mid');
    bindImInput('#prImB2Open', 'imBody2Open');

    const imCheckBtn = container.querySelector('#prImCheckBtn');
    if (imCheckBtn) {
      imCheckBtn.onclick = async () => {
        syncDraftsFromDom();
        const im = st.planData?.imitative_exercise;
        if (!im) return;
        st.imBusy = true;
        st.imError = '';
        st.imReview = null;
        render();
        try {
          const obs = st.planData?.observation_checks || [];
          const findExp = (idx) => obs[idx]?.expected || '';
          const pairObj = {
            targetQuestion: st.question,
            targetAspects: {
              theme: findExp(0),
              owRt: findExp(1),
              promptType: findExp(2),
              pov: findExp(3),
            },
            reference: {
              intro: im.reference?.intro || '',
              body1Open: im.reference?.body1_open || '',
              body1Mid: im.reference?.body1_mid || '',
              body2Open: im.reference?.body2_open || '',
              conclusion: im.reference?.conclusion || '',
            },
          };
          const res = await api.fastTrackImitate({
            action: 'review',
            pair: pairObj,
            attempt: {
              intro: st.imIntro,
              body1Open: st.imBody1Open,
              body1Mid: st.imBody1Mid,
              body2Open: st.imBody2Open,
              conclusion: st.imConclusion,
            },
          });
          st.imReview = res;
        } catch (e) {
          st.imError = `Gagal memeriksa Imitative Writing: ${e.message}`;
        } finally {
          st.imBusy = false;
          render();
        }
      };
    }
  }

  return {
    render,
    hasUnsavedWork,
    discardSession: () => {
      setFocusMode(false);
      resetPracticeProgress({ keepPrompt: false });
      render();
    },
    setConfig: ({ part, subType, topic, targetBand } = {}) => {
      if (part) st.part = part;
      if (subType !== undefined) st.subType = subType;
      if (topic) st.topic = topic;
      if (targetBand !== undefined) st.targetBand = targetBand;
      render();
    },
    getConfig: () => ({ part: st.part, subType: st.subType, topic: st.topic, targetBand: st.targetBand }),
  };
}
