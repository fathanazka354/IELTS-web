import { esc, formatReportDate } from './utils.js';
import { api } from './api.js';
import { playBtnHtml } from './audio.js';
import { renderTask1Visual } from './charts.js';
import { FEEDBACK_LANGUAGE_OPTIONS, getFeedbackLanguageState, icon, setFeedbackLanguage, spinnerHtml } from './ui.js';

let nextReportSeq = 1;
const reportRegistry = new Map();

function registerReportEntry({ baseData, title, opts, isOverall }) {
  const id = `rpt_${nextReportSeq++}`;
  if (reportRegistry.size >= 30) {
    const oldestKey = reportRegistry.keys().next().value;
    if (oldestKey) reportRegistry.delete(oldestKey);
  }
  reportRegistry.set(id, {
    baseData,
    title,
    opts,
    isOverall,
    translations: new Map(),
  });
  return id;
}

function reportLangBarHtml(activeLangState = null) {
  const state = activeLangState || getFeedbackLanguageState();
  const isCustom = state.selected === '__custom__';
  const optsHtml = FEEDBACK_LANGUAGE_OPTIONS.map(
    (o) => `<option value="${esc(o.value)}" ${state.selected === o.value ? 'selected' : ''}>${esc(o.label)}</option>`
  ).join('');
  return `<div class="rpt-lang-bar no-print">
    <div class="rpt-lang-controls">
      ${icon('globe', 15)}
      <span class="m" style="font-size:12.5px;font-weight:600">Review Language:</span>
      <select data-rpt-lang-sel="1" aria-label="Review Language">
        ${optsHtml}
        <option value="__custom__" ${isCustom ? 'selected' : ''}>Other / Custom Language...</option>
      </select>
      <input type="text" data-rpt-lang-custom="1" placeholder="e.g. Sundanese, Thai..." value="${esc(state.custom || '')}" ${isCustom ? '' : 'hidden'} />
      <button type="button" class="btn-sm p" data-rpt-lang-apply="1" ${isCustom ? '' : 'hidden'}>Apply</button>
    </div>
    <span class="m" data-rpt-lang-status="1" style="font-size:12px">Ganti bahasa untuk menerjemahkan ulasan ini secara langsung.</span>
  </div>`;
}

function renderHighlightedText(text, corrections = []) {
  const raw = String(text || '');
  if (!raw.trim()) return '-';
  const validCorrs = (corrections || []).filter(
    (c) => String(c?.original || '').trim().length >= 2 && String(c?.severity || 'error').toLowerCase() !== 'style'
  );
  if (!validCorrs.length) return esc(raw);

  const lower = raw.toLowerCase();
  const spans = [];
  for (const c of validCorrs) {
    const needle = String(c.original).trim();
    const idx = lower.indexOf(needle.toLowerCase());
    if (idx === -1) continue;
    const end = idx + needle.length;
    if (spans.some((s) => !(end <= s.start || idx >= s.end))) continue;
    spans.push({ start: idx, end, corr: c });
  }
  if (!spans.length) return esc(raw);
  spans.sort((a, b) => a.start - b.start);

  let out = '';
  let cursor = 0;
  for (const sp of spans) {
    if (sp.start > cursor) out += esc(raw.slice(cursor, sp.start));
    const tip = `${sp.corr.better ? `Fix: ${sp.corr.better}` : ''}${sp.corr.why ? ` — ${sp.corr.why}` : ''}`.trim();
    out += `<mark class="err-hl" title="${esc(tip)}">${esc(raw.slice(sp.start, sp.end))}</mark>`;
    cursor = sp.end;
  }
  if (cursor < raw.length) out += esc(raw.slice(cursor));
  return out;
}

export function renderVocabRecommendations(items = []) {
  const rows = (items || [])
    .filter((v) => v && (v.core_word || (Array.isArray(v.synonyms) && v.synonyms.length)))
    .map((v) => {
      const syns = (Array.isArray(v.synonyms) ? v.synonyms : [])
        .map((s) => String(s || '').trim())
        .filter(Boolean);
      const synPills = syns.length
        ? `<div class="row" style="gap:5px;flex-wrap:wrap">${syns
            .map((s) => `<span class="pill">${esc(s)}</span>`)
            .join('')}</div>`
        : '<span class="m">-</span>';
      return `<tr>
        <td><b>${esc(v.core_word || '-')}</b> ${v.core_word ? playBtnHtml(v.core_word, 'Play', 0.9) : ''}${v.replaces ? `<div class="m" style="margin-top:4px;font-size:12px">Ganti dari: <i>${esc(v.replaces)}</i></div>` : ''}</td>
        <td>${synPills}</td>
        <td>${esc(v.tutor_tip || '-')}${v.sample_sentence ? `<div class="m" style="margin-top:5px;font-size:12.5px"><b>Contoh:</b> ${esc(v.sample_sentence)} ${playBtnHtml(v.sample_sentence, 'Play', 0.92)}</div>` : ''}</td>
      </tr>`;
    })
    .join('');
  if (!rows) return '';
  return `<div class="rpt-sec">
    <h3>Tutor Vocabulary &amp; Synonym Pack (Untuk Retake &amp; Variasi Rewrite)</h3>
    <p class="m" style="margin:0 0 8px;font-size:12.5px">Pilih dan kombinasikan 2–3 persamaan kata di bawah saat mengulang tes atau menulis ulang agar bahasa tetap natural dan tidak terkesan menghafal satu pola.</p>
    <table class="rpt-tbl"><thead><tr><th>Kosakata Target</th><th>2–3 Persamaan / Variasi Alami</th><th>Catatan Tutor &amp; Contoh Retake</th></tr></thead><tbody>${rows}</tbody></table>
  </div>`;
}

export function renderFormulasTable(formulas = [], heading = 'Grammar &amp; Word-Combination Formulas') {
  const rows = (formulas || [])
    .filter((f) => f && (f.pattern || f.rule))
    .map(
      (f) => `<tr>
        <td><b>${esc(f.pattern || '-')}</b>${f.avoid ? `<div class="m" style="margin-top:4px"><span class="del">Avoid:</span> ${esc(f.avoid)}</div>` : ''}</td>
        <td>${esc(f.rule || '-')}</td>
        <td>${esc(f.example || '-')} ${f.example ? playBtnHtml(f.example, 'Play', 0.9) : ''}</td>
      </tr>`
    )
    .join('');
  if (!rows) return '';
  return `<div class="rpt-sec"><h3>${heading}</h3><table class="rpt-tbl"><thead><tr><th>Formula / Pattern</th><th>Usage Rule</th><th>Example Sentence</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export function renderMemorizationBox(advice) {
  if (!advice || typeof advice !== 'object') return '';
  const items = Array.isArray(advice.what_to_remember) ? advice.what_to_remember.filter(Boolean) : [];
  return `<div class="rpt-sec">
    <h3>Memorization vs. Natural Understanding Guide</h3>
    <div class="coach-box">
      ${advice.should_memorize ? `<div><b>Should You Memorize This?</b> ${esc(advice.should_memorize)}</div>` : ''}
      ${advice.what_not_to_memorize ? `<div style="margin-top:6px"><b class="del">Do NOT Memorize Word-for-Word:</b> ${esc(advice.what_not_to_memorize)}</div>` : ''}
      ${items.length ? `<div style="margin-top:6px"><b class="ok">What to Internalize &amp; Practice:</b><ul class="rpt-list">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${advice.practice_routine ? `<div style="margin-top:6px"><b>Recommended Practice Routine:</b> ${esc(advice.practice_routine)}</div>` : ''}
    </div>
  </div>`;
}

export function renderReadingRecommendations(recs = [], groundingSources = []) {
  const validUrl = (u) => (/^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '');
  const cards = (recs || [])
    .filter((r) => r && (r.article_title || r.site_name))
    .map((r) => {
      const safeUrl = validUrl(r.url);
      const vocab = Array.isArray(r.key_vocab) && r.key_vocab.length
        ? `<div class="row" style="gap:6px;margin-top:6px">${r.key_vocab.map((v) => `<span class="pill">${esc(v)}</span>`).join('')}</div>`
        : '';
      return `<div class="rpt-qa">
        <div class="rpt-qa-q">${esc(r.site_name || 'Academic Source')}${r.article_title ? ` — ${esc(r.article_title)}` : ''}</div>
        ${r.why_it_helps ? `<p class="rpt-qa-txt">${esc(r.why_it_helps)}</p>` : ''}
        ${safeUrl ? `<div class="m" style="margin-top:4px"><a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="ext-link">Open Website / Article ${icon('external-link', 13)}</a></div>` : ''}
        ${vocab}
      </div>`;
    })
    .join('');

  const extraGrounding = (groundingSources || [])
    .filter((g) => validUrl(g?.uri))
    .map((g) => `<a href="${esc(g.uri)}" target="_blank" rel="noopener noreferrer">${esc(g.title || g.uri)}</a>`)
    .join(' · ');

  if (!cards && !extraGrounding) return '';
  return `<div class="rpt-sec">
    <h3>Recommended Academic Websites &amp; Articles</h3>
    ${cards}
    ${extraGrounding ? `<div class="chart-src"><span>Related Web References:</span> ${extraGrounding}</div>` : ''}
  </div>`;
}

export function renderReportBody(j, opts = {}) {
  const listHtml = (arr) =>
    arr && arr.length ? `<ul class="rpt-list">${arr.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="m">-</p>';

  let verdictHtml = '';
  if (j.target_band_verdict || j.target_band_status) {
    const status = j.target_band_status;
    const targetLbl = j.target_band ? `Target Band ${j.target_band}` : 'Target Band';
    const diff = Number(j.target_band_diff);
    let badgeText = targetLbl;
    let boxClass = 'coach-box';
    let pillClass = 'pill';
    let ico = 'target';
    if (status === 'exceeded') {
      badgeText = `${targetLbl} Exceeded (${diff > 0 ? `+${diff}` : 'Above Target'})`;
      boxClass = 'pr-sec-fb ok-box';
      pillClass = 'pill ok';
      ico = 'award';
    } else if (status === 'met') {
      badgeText = `${targetLbl} Achieved`;
      boxClass = 'pr-sec-fb ok-box';
      pillClass = 'pill ok';
      ico = 'check';
    } else if (status === 'below') {
      badgeText = `${targetLbl} (${Number.isFinite(diff) ? `${diff}` : 'In Progress'})`;
      boxClass = 'pr-sec-fb rev-box';
      pillClass = 'pill warn';
    }
    verdictHtml = `<div class="rpt-sec"><div class="${boxClass}">
      <div class="row-between" style="gap:8px;margin-bottom:6px">
        <span class="row" style="gap:6px">${icon(ico, 16)}<b>Target Band Evaluation</b></span>
        <span class="${pillClass}">${esc(badgeText)}</span>
      </div>
      <div>${esc(j.target_band_verdict || '')}</div>
    </div></div>`;
  }

  const summaryHtml = j.examiner_summary
    ? `<div class="rpt-sec"><h3>Examiner Coaching Summary</h3><div class="coach-box">${esc(j.examiner_summary)}</div></div>`
    : '';

  let itemsHtml = '';
  if (j.items_feedback?.length) {
    itemsHtml =
      `<div class="rpt-sec"><h3>Question-by-Question Review &amp; Model Answers</h3>` +
      j.items_feedback
        .map((item, i) => {
          const pFocus = item.pronunciation_focus?.length
            ? `<div class="rpt-qa-lbl">Pronunciation Focus</div><div class="pron-list">` +
              item.pronunciation_focus
                .map(
                  (pf) => `
              <div class="pron-item">
                <div><b>${esc(pf.word)}</b> ${pf.ipa ? `<span class="ipa">${esc(pf.ipa)}</span>` : ''}<div class="m">${esc(pf.tip || '')}</div></div>
                <div class="row no-print" style="gap:5px">${playBtnHtml(pf.word, 'Play', 0.9)}${playBtnHtml(pf.word, 'Slow', 0.68)}</div>
              </div>`
                )
                .join('') +
              '</div>'
            : '';

          return `<div class="rpt-qa">
            <div class="rpt-qa-q">Question ${i + 1}: ${esc(item.question)}</div>
            <div class="rpt-qa-lbl">Candidate Response (Transcript)</div>
            <p class="rpt-qa-txt">${esc(item.transcript || '-')}</p>
            <div class="rpt-qa-lbl">Examiner Notes &amp; Improvements</div>
            <p class="rpt-qa-txt">${esc(item.what_to_improve || '-')}</p>
            <div class="rpt-qa-lbl" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <span>Recommended Answer (Band 7.5+)</span>
              ${playBtnHtml(item.recommended_answer, 'Listen', 0.94)}
              ${playBtnHtml(item.recommended_answer, 'Slow', 0.74)}
            </div>
            <p class="rpt-qa-txt">${esc(item.recommended_answer || '-')}</p>
            ${pFocus}
          </div>`;
        })
        .join('') +
      '</div>';
  } else if (j.transcripts?.length) {
    itemsHtml =
      `<div class="rpt-sec"><h3>Candidate Responses</h3>` +
      j.transcripts
        .map((t, i) => `<div class="rpt-qa"><div class="rpt-qa-q">Question ${i + 1}: ${esc(t.question)}</div><p class="rpt-qa-txt">${esc(t.transcript || '-')}</p></div>`)
        .join('') +
      '</div>';
  } else if (opts.questionText || opts.candidateText || j.transcript || opts.visual || opts.imageUrl) {
    const visualHtml = renderTask1Visual(opts.visual, opts.sourceLabel, opts.groundingSources, opts.imageUrl);
    const bodyText = j.transcript || opts.candidateText || '';
    const wc = bodyText.trim() ? bodyText.trim().split(/\s+/).length : 0;
    const highlighted = renderHighlightedText(bodyText, j.corrections);
    const hasPolished = Boolean(String(j.polished_original || '').trim());
    const a = j.audit && typeof j.audit === 'object' ? j.audit : null;
    const auditChips = [];
    if (a) {
      if (typeof a.has_clear_overview === 'boolean') {
        auditChips.push(`<span class="pill ${a.has_clear_overview ? 'ok' : 'del'}">Overview: ${a.has_clear_overview ? 'Present' : 'Missing/Unclear'}</span>`);
      }
      if (typeof a.has_accurate_figures === 'boolean') {
        auditChips.push(`<span class="pill ${a.has_accurate_figures ? 'ok' : 'del'}">Data/Figures: ${a.has_accurate_figures ? 'Accurate' : 'Incomplete/Inaccurate'}</span>`);
      }
      if (Number.isFinite(Number(a.error_free_sentence_ratio))) {
        auditChips.push(`<span class="pill">Error-Free Clauses: ${Math.round(Number(a.error_free_sentence_ratio) * 100)}%</span>`);
      }
    }
    itemsHtml = `<div class="rpt-sec"><h3>Task &amp; Candidate Response</h3>
      ${opts.questionText ? `<div class="rpt-qa"><div class="rpt-qa-lbl">Prompt</div><p class="rpt-qa-txt">${esc(opts.questionText)}</p>${visualHtml}</div>` : visualHtml}
      <div class="rpt-qa" data-rpt-resp-box="1">
        <div class="row-between" style="gap:8px">
          <div class="rpt-qa-lbl" style="margin-top:0">${j.transcript ? 'Transcript' : 'Candidate Response'}</div>
          <div class="row" style="gap:8px">
            ${wc ? `<span class="m" style="font-size:12px">Word Count: <b>${wc}</b>${(j.corrections || []).length ? ` · ${(j.corrections || []).length} issues` : ''}</span>` : ''}
            ${hasPolished ? `<button type="button" class="btn-sm no-print" data-rpt-polish-btn="1">${icon('sparkles', 13)} Show Polished Writing</button>` : ''}
          </div>
        </div>
        ${auditChips.length ? `<div class="row" style="gap:6px;margin:6px 0">${auditChips.join('')}</div>` : ''}
        <p class="rpt-qa-txt" data-rpt-orig="1">${highlighted}</p>
        ${hasPolished ? `<p class="rpt-qa-txt" data-rpt-polished="1" hidden>${esc(j.polished_original)}</p>` : ''}
      </div>
    </div>`;
  }

  const criteriaRows = (j.criteria || [])
    .map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="num">${esc(c.band)}</td><td>${esc(c.comment)}</td></tr>`)
    .join('');
  const criteriaTbl = criteriaRows
    ? `<div class="rpt-sec"><h3>Criteria Assessment</h3><table class="rpt-tbl"><thead><tr><th>Criterion</th><th style="width:72px;text-align:center">Band</th><th>Examiner Assessment</th></tr></thead><tbody>${criteriaRows}</tbody></table></div>`
    : '';

  const paraHtml = j.paragraph_feedback?.length
    ? `<div class="rpt-sec"><h3>Paragraph-by-Paragraph Coaching</h3>` +
      j.paragraph_feedback
        .map(
          (p) => `<div class="rpt-qa">
            <div class="rpt-qa-q">${esc(p.section)}</div>
            <div class="rpt-qa-lbl">Assessment</div>
            <p class="rpt-qa-txt">${esc(p.assessment || '-')}</p>
            <div class="rpt-qa-lbl">How to Improve</div>
            <p class="rpt-qa-txt">${esc(p.suggestion || '-')}</p>
          </div>`
        )
        .join('') +
      '</div>'
    : '';

  const hasCat = (j.corrections || []).some((c) => Boolean(c.category));
  const corrRows = (j.corrections || [])
    .map(
      (c) =>
        `<tr>${hasCat ? `<td><span class="pill">${esc(c.category || 'General')}</span></td>` : ''}<td>${esc(c.original)}</td><td><b>${esc(c.better)}</b></td><td>${esc(c.why)}</td></tr>`
    )
    .join('');
  const corrTbl = corrRows
    ? `<div class="rpt-sec"><h3>Detailed Language &amp; Collocation Corrections</h3><table class="rpt-tbl"><thead><tr>${hasCat ? '<th>Category</th>' : ''}<th>Original</th><th>Suggested Revision</th><th>Tutor Explanation</th></tr></thead><tbody>${corrRows}</tbody></table></div>`
    : '';

  const collRows = (j.collocation_tips || [])
    .map((c) => {
      const alts = Array.isArray(c.alternatives) ? c.alternatives.map((a) => String(a || '').trim()).filter(Boolean) : [];
      const altHtml = alts.length
        ? `<div class="row" style="gap:4px;flex-wrap:wrap;margin-top:5px"><span class="m" style="font-size:11.5px">Persamaan:</span>${alts
            .map((a) => `<span class="pill">${esc(a)}</span>`)
            .join('')}</div>`
        : '';
      return `<tr><td>${esc(c.weak_or_informal)}</td><td><b>${esc(c.natural_collocation)}</b> ${playBtnHtml(c.natural_collocation, 'Play', 0.9)}${altHtml}</td><td>${esc(c.usage_note)}</td></tr>`;
    })
    .join('');
  const collTbl = collRows
    ? `<div class="rpt-sec"><h3>Academic Collocations &amp; Register Upgrades</h3><table class="rpt-tbl"><thead><tr><th>Instead Of</th><th>Natural Band 7.5+ Collocation &amp; Alternatives</th><th>Tutor Note</th></tr></thead><tbody>${collRows}</tbody></table></div>`
    : '';

  const vocabRecHtml = renderVocabRecommendations(j.vocab_recommendations);
  const formulasTbl = renderFormulasTable(j.grammar_formulas);
  const memHtml = renderMemorizationBox(j.memorization_advice);
  const readHtml = renderReadingRecommendations(j.reading_recommendations, j._groundingSources);

  const drillRows = (j.pronunciation_drill || [])
    .map(
      (p) =>
        `<tr><td><b>${esc(p.word)}</b><br><span class="ipa">${esc(p.ipa || '')}</span></td><td>${esc(p.tip || '')}</td><td class="no-print" style="white-space:nowrap">${playBtnHtml(p.word, 'Play', 0.9)} ${playBtnHtml(p.word, 'Slow', 0.68)}</td></tr>`
    )
    .join('');
  const drillTbl = drillRows
    ? `<div class="rpt-sec"><h3>Pronunciation Practice &amp; Audio Guide</h3><table class="rpt-tbl"><thead><tr><th>Word / Phrase &amp; IPA</th><th>How to Pronounce Correctly</th><th class="no-print">Audio</th></tr></thead><tbody>${drillRows}</tbody></table></div>`
    : '';

  const pronHtml = j.pronunciation_note
    ? `<div class="rpt-sec"><h3>Delivery &amp; Pronunciation Notes</h3><p class="rpt-qa-txt">${esc(j.pronunciation_note)}</p></div>`
    : '';
  const swHtml = `<div class="rpt-sec rpt-cols"><div><h3>Key Strengths</h3>${listHtml(j.strengths)}</div><div><h3>Areas for Improvement</h3>${listHtml(j.weaknesses)}</div></div>`;
  const upgHtml = j.upgraded_version
    ? `<div class="rpt-sec"><h3 style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span>Model Rewrite</span> ${playBtnHtml(j.upgraded_version, 'Listen', 0.94)}</h3><div class="rpt-qa"><p class="rpt-qa-txt">${esc(j.upgraded_version)}</p></div></div>`
    : '';
  const nextHtml = j.next_steps?.length
    ? `<div class="rpt-sec"><h3>Action Plan</h3>${listHtml(j.next_steps)}</div>`
    : '';

  return (
    verdictHtml +
    summaryHtml +
    criteriaTbl +
    itemsHtml +
    paraHtml +
    pronHtml +
    drillTbl +
    swHtml +
    corrTbl +
    collTbl +
    vocabRecHtml +
    formulasTbl +
    upgHtml +
    memHtml +
    readHtml +
    nextHtml
  );
}

function buildReviewCardInner(j, title, opts = {}, langState = null) {
  const heading = opts.modeLabel || 'IELTS Mock Test Assessment Report';
  return `<header class="rpt-head">
      <div>
        <div class="rpt-kicker">${esc(heading)}</div>
        <h2 class="rpt-title">${esc(title || 'Assessment Summary')}</h2>
        <div class="rpt-meta">Date: ${esc(formatReportDate(opts.reportDate))}</div>
      </div>
      <div class="rpt-score"><div class="lbl">Overall Band</div><div class="val">${esc(j.overall)}</div></div>
    </header>
    ${reportLangBarHtml(langState)}
    ${renderReportBody(j, opts)}
    <footer class="rpt-foot">Mock test evaluation report for practice purposes. Official IELTS scores are awarded solely by certified IELTS examiners.</footer>`;
}

export function renderReviewCard(j, title, opts = {}) {
  const rptId = registerReportEntry({ baseData: j, title, opts, isOverall: false });
  return `<article class="rpt" data-rpt-id="${esc(rptId)}">
    ${buildReviewCardInner(j, title, opts)}
  </article>`;
}

function buildOverallReportInner(o, opts = {}, langState = null) {
  const criteriaRows = (o.criteria || [])
    .map((c) => `<tr><td><b>${esc(c.name)}</b></td><td class="num">${esc(c.band)}</td><td>${esc(c.comment)}</td></tr>`)
    .join('');

  const partsHtml = (o.partBreakdown || [])
    .map(
      (p) => `<section>
        <div class="rpt-part-hdr"><span>${esc(p.part)}${p.topic ? ` — ${esc(p.topic)}` : ''}</span><span>Part Band: ${esc(p.overall)}</span></div>
        ${renderReportBody(p)}
      </section>`
    )
    .join('');

  return `<header class="rpt-head">
      <div>
        <div class="rpt-kicker">IELTS Speaking Mock Test</div>
        <h2 class="rpt-title">Full Assessment Report (Part 1–3)</h2>
        <div class="rpt-meta">Date: ${esc(formatReportDate(opts.reportDate))} · Format: Full Speaking Simulation</div>
      </div>
      <div class="rpt-score"><div class="lbl">Overall Band</div><div class="val">${esc(o.overall)}</div></div>
    </header>
    ${reportLangBarHtml(langState)}
    <div class="rpt-sec">
      <h3>Overall Band Breakdown</h3>
      <table class="rpt-tbl"><thead><tr><th>Criterion</th><th style="width:72px;text-align:center">Band</th><th>Cross-Part Summary</th></tr></thead><tbody>${criteriaRows}</tbody></table>
    </div>
    ${partsHtml}
    <footer class="rpt-foot">Mock test evaluation report for practice purposes. Official IELTS scores are awarded solely by certified IELTS examiners.</footer>`;
}

let reportActionsBound = false;
async function translateAndRenderArticle(article, targetLang, langState) {
  const rptId = article?.dataset?.rptId;
  const entry = rptId ? reportRegistry.get(rptId) : null;
  if (!entry || !targetLang) return;

  const selEl = article.querySelector('[data-rpt-lang-sel]');
  const applyBtn = article.querySelector('[data-rpt-lang-apply]');
  const statusEl = article.querySelector('[data-rpt-lang-status]');
  if (selEl) selEl.disabled = true;
  if (applyBtn) applyBtn.disabled = true;
  if (statusEl) {
    statusEl.innerHTML = `<span class="loading-inline">${spinnerHtml('spinner-sm')}<span>Menerjemahkan ulasan ke <b>${esc(targetLang)}</b>...</span></span>`;
  }

  try {
    const cacheKey = targetLang.toLowerCase();
    let translated = entry.translations.get(cacheKey);
    if (!translated) {
      translated = await api.translateReview({ report: entry.baseData, feedbackLanguage: targetLang });
      entry.translations.set(cacheKey, translated);
    }
    article.innerHTML = entry.isOverall
      ? buildOverallReportInner(translated, entry.opts, langState)
      : buildReviewCardInner(translated, entry.title, entry.opts, langState);
    const nextStatus = article.querySelector('[data-rpt-lang-status]');
    if (nextStatus) {
      nextStatus.innerHTML = `<span class="ok">Ulasan ditampilkan dalam bahasa <b>${esc(targetLang)}</b>.</span>`;
    }
  } catch (err) {
    if (selEl) selEl.disabled = false;
    if (applyBtn) applyBtn.disabled = false;
    if (statusEl) {
      statusEl.innerHTML = `<span class="del">Gagal menerjemahkan (${esc(err.message)}).</span>`;
    }
  }
}

export function initReportActions() {
  if (reportActionsBound || typeof document === 'undefined') return;
  reportActionsBound = true;

  document.addEventListener('click', (e) => {
    const polishBtn = e.target.closest('[data-rpt-polish-btn]');
    if (polishBtn) {
      const box = polishBtn.closest('[data-rpt-resp-box]');
      if (!box) return;
      const orig = box.querySelector('[data-rpt-orig]');
      const polished = box.querySelector('[data-rpt-polished]');
      if (!orig || !polished) return;
      const showingPolished = !polished.hidden;
      polished.hidden = showingPolished;
      orig.hidden = !showingPolished;
      polishBtn.classList.toggle('on', !showingPolished);
      polishBtn.innerHTML = showingPolished
        ? `${icon('sparkles', 13)} Show Polished Writing`
        : `${icon('arrow-left', 13)} Show Highlighted Original`;
      return;
    }

    const applyBtn = e.target.closest('[data-rpt-lang-apply]');
    if (applyBtn) {
      const article = applyBtn.closest('.rpt[data-rpt-id]');
      const customEl = article?.querySelector('[data-rpt-lang-custom]');
      const customVal = (customEl?.value || '').trim();
      if (!customVal) {
        const statusEl = article?.querySelector('[data-rpt-lang-status]');
        if (statusEl) statusEl.innerHTML = '<span class="del">Ketik nama bahasa terlebih dahulu.</span>';
        customEl?.focus();
        return;
      }
      setFeedbackLanguage('__custom__', customVal);
      translateAndRenderArticle(article, customVal, { selected: '__custom__', custom: customVal, effective: customVal });
    }
  });

  document.addEventListener('change', (e) => {
    const selEl = e.target.closest('[data-rpt-lang-sel]');
    if (!selEl) return;
    const article = selEl.closest('.rpt[data-rpt-id]');
    if (!article) return;
    const customEl = article.querySelector('[data-rpt-lang-custom]');
    const applyBtn = article.querySelector('[data-rpt-lang-apply]');
    if (selEl.value === '__custom__') {
      if (customEl) {
        customEl.hidden = false;
        customEl.focus();
      }
      if (applyBtn) applyBtn.hidden = false;
      return;
    }
    if (customEl) customEl.hidden = true;
    if (applyBtn) applyBtn.hidden = true;
    setFeedbackLanguage(selEl.value, '');
    translateAndRenderArticle(article, selEl.value, { selected: selEl.value, custom: '', effective: selEl.value });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const customEl = e.target.closest('[data-rpt-lang-custom]');
    if (!customEl) return;
    e.preventDefault();
    customEl.closest('.rpt')?.querySelector('[data-rpt-lang-apply]')?.click();
  });
}

export function renderOverallReport(o, opts = {}) {
  const rptId = registerReportEntry({ baseData: o, title: 'Full Assessment Report (Part 1–3)', opts, isOverall: true });
  return `<article class="rpt" data-rpt-id="${esc(rptId)}">
    ${buildOverallReportInner(o, opts)}
  </article>`;
}
