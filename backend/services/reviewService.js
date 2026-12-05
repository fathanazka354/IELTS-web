const { config, getActiveModel } = require('../config/env');
const { CRITERIA, roundIeltsBand } = require('../constants/ielts');
const { prependHistory } = require('../storage/jsonStore');
const { createApiError, runPrompt } = require('./aiClient');
const { buildReviewPrompt, buildSpeakingPartReviewPrompt, buildReportTranslationPrompt, resolveFeedbackLanguage } = require('./prompts');

function cleanMime(mimeType, fallback = 'audio/webm') {
  return (mimeType || fallback).split(';')[0].trim().toLowerCase();
}

function clampBand(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1;
  return Math.max(1, Math.min(9, roundIeltsBand(num)));
}

function capCriterion(criteria, namePattern, maxBand) {
  for (const c of criteria || []) {
    if (namePattern.test(String(c.name || ''))) {
      c.band = Math.min(clampBand(c.band), maxBand);
    }
  }
}

function calibrateEvaluationResult(
  result,
  { type, part, response = '', items = [], hasReferenceVisual = true, targetBand = '', feedbackLanguage = config.feedbackLanguage }
) {
  if (!result || typeof result !== 'object' || !Array.isArray(result.criteria) || !result.criteria.length) {
    return result;
  }

  for (const c of result.criteria) {
    c.band = clampBand(c.band);
  }

  if (type === 'writing') {
    const cleanText = String(response || '').trim();
    const words = cleanText ? cleanText.split(/\s+/).length : 0;
    const minWords = part === 'Task 1' ? 150 : 250;
    const allCorrs = Array.isArray(result.corrections) ? result.corrections : [];
    const realErrCount = allCorrs.filter((c) => String(c?.severity || 'error').toLowerCase() !== 'style').length;

    const audit = result.audit && typeof result.audit === 'object' ? result.audit : null;

    // Enforce objective IELTS / Engnovate-grade length ceilings on Task Achievement & Coherence
    if (words < Math.round(minWords * 0.4)) {
      capCriterion(result.criteria, /task/i, 2.5);
      capCriterion(result.criteria, /coherence/i, 3.0);
      capCriterion(result.criteria, /lexical|gramma/i, 4.0);
    } else if (words < Math.round(minWords * 0.6)) {
      capCriterion(result.criteria, /task/i, 3.5);
      capCriterion(result.criteria, /coherence/i, 4.0);
    } else if (words < Math.round(minWords * 0.85)) {
      capCriterion(result.criteria, /task/i, 4.5);
      capCriterion(result.criteria, /coherence/i, 5.0);
    } else if (words < minWords) {
      capCriterion(result.criteria, /task/i, 5.5);
    }

    // Enforce official IELTS audit caps without unfairly penalizing clean Band 8-9 essays
    if (audit) {
      if (audit.off_topic === true) {
        capCriterion(result.criteria, /task/i, 2.0);
        capCriterion(result.criteria, /coherence/i, 3.0);
      }
      if (audit.memorised_template === true && (audit.off_topic === true || Number(audit.error_free_sentence_ratio || 0) < 0.6)) {
        capCriterion(result.criteria, /task/i, 3.5);
        capCriterion(result.criteria, /lexical|gramma/i, 4.0);
      }
      if (part === 'Task 1') {
        if (audit.has_clear_overview === false) capCriterion(result.criteria, /task/i, 5.0);
        if (hasReferenceVisual) {
          if (audit.covers_all_visuals === false) capCriterion(result.criteria, /task/i, 4.5);
          if (audit.has_accurate_figures === false) capCriterion(result.criteria, /task/i, 4.5);
        }
      }
      if (Number.isFinite(Number(audit.paragraph_count)) && Number(audit.paragraph_count) <= 2) {
        capCriterion(result.criteria, /coherence/i, 4.5);
      }
      if (Number.isFinite(Number(audit.error_free_sentence_ratio))) {
        const ratio = Number(audit.error_free_sentence_ratio);
        if (ratio <= 0.15) {
          capCriterion(result.criteria, /gramma/i, 3.0);
          capCriterion(result.criteria, /lexical/i, 3.5);
        } else if (ratio <= 0.3) {
          capCriterion(result.criteria, /gramma/i, 3.5);
          capCriterion(result.criteria, /lexical/i, 4.0);
        } else if (ratio <= 0.5) {
          capCriterion(result.criteria, /gramma/i, 4.5);
        } else if (ratio <= 0.7) {
          capCriterion(result.criteria, /gramma/i, 5.5);
        }
      }
    }

    // Enforce error-density ceiling ONLY on genuine errors (not optional style tweaks) when sentence ratio isn't already high
    const sentenceRatioHigh = audit && Number.isFinite(Number(audit.error_free_sentence_ratio)) && Number(audit.error_free_sentence_ratio) >= 0.75;
    if (!sentenceRatioHigh) {
      if (words < 100 && realErrCount >= 6) {
        capCriterion(result.criteria, /lexical|gramma/i, 3.5);
      } else if (realErrCount >= Math.max(8, Math.ceil(words / 14))) {
        capCriterion(result.criteria, /lexical|gramma/i, 4.5);
      }
    }
  } else if (type === 'speaking') {
    const audit = result.audit && typeof result.audit === 'object' ? result.audit : null;
    if (Array.isArray(items) && items.length > 0) {
      const answeredCount = items.filter((it) => Boolean(it.audioBase64) || (it.response && it.response.trim())).length;
      if (answeredCount / items.length <= 0.5) {
        capCriterion(result.criteria, /fluency/i, 3.5);
      }
    }
    if (audit) {
      if (Number.isFinite(Number(audit.underdeveloped_turns_ratio)) && Number(audit.underdeveloped_turns_ratio) >= 0.6) {
        capCriterion(result.criteria, /fluency/i, 4.5);
      }
      if (Number.isFinite(Number(audit.error_free_sentence_ratio))) {
        const ratio = Number(audit.error_free_sentence_ratio);
        if (ratio <= 0.2) capCriterion(result.criteria, /gramma/i, 3.5);
        else if (ratio <= 0.45) capCriterion(result.criteria, /gramma/i, 4.5);
      }
    }
  }

  const avg = result.criteria.reduce((sum, c) => sum + Number(c.band || 0), 0) / result.criteria.length;
  result.overall = clampBand(avg);

  const cleanTarget = String(targetBand || '').trim();
  const targetNum = Number(cleanTarget);
  if (cleanTarget && Number.isFinite(targetNum) && targetNum > 0) {
    const diff = Number((result.overall - targetNum).toFixed(1));
    const status = diff > 0 ? 'exceeded' : diff === 0 ? 'met' : 'below';
    result.target_band = cleanTarget;
    result.target_band_diff = diff;
    result.target_band_status = status;

    const rawVerdict = String(result.target_band_verdict || '').trim();
    const contradicted =
      (status === 'exceeded' && /belum mencapai|kurang dari target|below target|not yet met|short of/i.test(rawVerdict)) ||
      (status === 'below' && /melampaui|melebihi target|exceeded|sudah mencapai/i.test(rawVerdict));

    if (!rawVerdict || contradicted) {
      const isIndo = /indonesi|melayu|malay/i.test(String(feedbackLanguage || config.feedbackLanguage));
      if (status === 'exceeded') {
        const nextGoal = result.overall < 9 ? Math.min(9, result.overall + 0.5) : 9;
        if (isIndo) {
          result.target_band_verdict =
            result.overall >= 9
              ? `Luar biasa! Skor kamu (Band ${result.overall}) sudah melampaui target Band ${cleanTarget} sebesar +${diff} poin dan mencapai standar tertinggi Band 9.0. Pertahankan presisi kosakata, kohesi paragraf, serta keakuratan analisis ini di topik-topik lain.`
              : `Hebat! Jawaban kamu sudah melampaui target Band ${cleanTarget} (skor aktual: Band ${result.overall}, +${diff} di atas target). Jika ingin naik lebih lanjut menuju Band ${nextGoal}, perhatikan catatan detail di bawah untuk menyempurnakan variasi struktur kompleks dan ketajaman kolokasi akademik.`;
        } else {
          result.target_band_verdict =
            result.overall >= 9
              ? `Outstanding! Your score (Band ${result.overall}) exceeded your Target Band ${cleanTarget} by +${diff} and reached the top Band 9.0 standard. Maintain this precision across other prompts.`
              : `Great job! Your score (Band ${result.overall}) exceeded your Target Band ${cleanTarget} by +${diff}. To push further toward Band ${nextGoal}, review the detailed notes below on syntactic variety and academic precision.`;
        }
      } else if (status === 'met') {
        const nextGoal = Math.min(9, result.overall + 0.5);
        result.target_band_verdict = isIndo
          ? `Selamat! Jawaban kamu sudah tepat mencapai target Band ${cleanTarget} (Band ${result.overall}). Untuk naik ke Band ${nextGoal}, fokuskan perbaikan pada variasi struktur kalimat dan kehalusan pilihan kata di tabel koreksi.`
          : `Congratulations! Your response achieved Target Band ${cleanTarget} (Band ${result.overall}). To advance toward Band ${nextGoal}, refine sentence variety and lexical precision using the corrections below.`;
      } else {
        result.target_band_verdict = isIndo
          ? `Skor aktual kamu saat ini berada di Band ${result.overall} (${Math.abs(diff)} poin di bawah target Band ${cleanTarget}). Perhatikan kriteria yang nilainya masih di bawah ${cleanTarget} serta rincian koreksi di bawah untuk mengejar target tersebut.`
          : `Your actual score is currently Band ${result.overall} (${Math.abs(diff)} below Target Band ${cleanTarget}). Focus on the criteria below ${cleanTarget} and apply the corrections below to close the gap.`;
      }
    }
  }
  return result;
}

async function reviewSingle(payload) {
  const { type, part, question, response, audioBase64, audioMimeType, imageBase64, imageMimeType, visual, targetBand, feedbackLanguage } = payload;

  if (!CRITERIA[type]) {
    throw createApiError(400, `Tipe tes tidak valid: ${type}`);
  }
  const hasAudio = Boolean(audioBase64);
  const hasImage = Boolean(imageBase64);
  if (!hasAudio && (!response || response.trim().split(/\s+/).length < 5)) {
    throw createApiError(400, 'Rekam audio atau tulis jawaban minimal 5 kata.');
  }

  const promptText = buildReviewPrompt({ type, part, question, response, hasAudio, visual, hasImage, targetBand, feedbackLanguage });
  let inlineParts;
  if (hasAudio) {
    inlineParts = [{ text: promptText }, { inlineData: { mimeType: cleanMime(audioMimeType), data: audioBase64 } }];
  } else if (hasImage) {
    inlineParts = [{ text: promptText }, { inlineData: { mimeType: cleanMime(imageMimeType, 'image/png'), data: imageBase64 } }];
  }

  const rawResult = await runPrompt(promptText, { inlineParts, temperature: 0.1 });
  const result = calibrateEvaluationResult(rawResult, {
    type,
    part,
    response,
    hasReferenceVisual: Boolean(hasImage || visual),
    targetBand,
    feedbackLanguage,
  });
  const { audioBase64: _a, audioMimeType: _am, imageBase64: _i, imageMimeType: _im, ...rest } = payload;

  prependHistory({
    id: Date.now(),
    date: new Date().toISOString(),
    provider: config.aiProvider,
    model: getActiveModel(),
    hasAudio,
    hasImage,
    ...rest,
    response: result.transcript || rest.response || '',
    result,
  });

  return result;
}

async function reviewSpeakingPart({ part, topic, items, targetBand, feedbackLanguage }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createApiError(400, 'Daftar pertanyaan/jawaban kosong.');
  }
  const answered = items.filter((it) => Boolean(it.audioBase64) || (it.response && it.response.trim()));
  if (answered.length === 0) {
    throw createApiError(400, `Belum ada jawaban yang terekam atau tertulis pada ${part}.`);
  }

  const hasAnyAudio = items.some((it) => Boolean(it.audioBase64));
  const promptText = buildSpeakingPartReviewPrompt(part, items, hasAnyAudio, targetBand, feedbackLanguage);

  let inlineParts;
  if (hasAnyAudio) {
    inlineParts = [{ text: promptText }];
    items.forEach((item, idx) => {
      if (item.audioBase64) {
        inlineParts.push({ text: `Audio clip #${idx + 1} for Question ${idx + 1}: "${item.question}"` });
        inlineParts.push({
          inlineData: { mimeType: cleanMime(item.audioMimeType), data: item.audioBase64 },
        });
      }
    });
  }

  const rawResult = await runPrompt(promptText, { inlineParts, temperature: 0.1 });
  const result = calibrateEvaluationResult(rawResult, { type: 'speaking', part, items, targetBand, feedbackLanguage });
  const feedbackTexts = (result.items_feedback || result.transcripts || [])
    .map((t) => t.transcript)
    .filter(Boolean)
    .join('\n');

  prependHistory({
    id: Date.now(),
    date: new Date().toISOString(),
    type: 'speaking',
    part,
    topic: topic || '',
    provider: config.aiProvider,
    model: getActiveModel(),
    hasAudio: hasAnyAudio,
    question: items.map((i) => i.question).join(' | '),
    response: feedbackTexts,
    result,
  });

  return result;
}

function summarizeFullSpeaking(partReports = []) {
  const criteriaTotals = new Map();
  for (const report of partReports) {
    for (const c of report.result?.criteria || []) {
      const prev = criteriaTotals.get(c.name) || [];
      if (Number.isFinite(Number(c.band))) prev.push(Number(c.band));
      criteriaTotals.set(c.name, prev);
    }
  }

  const criteria = Array.from(criteriaTotals.entries()).map(([name, bands]) => {
    const avg = bands.reduce((a, b) => a + b, 0) / Math.max(1, bands.length);
    return {
      name,
      band: roundIeltsBand(avg),
      comment: partReports
        .map((r) => {
          const match = (r.result?.criteria || []).find((c) => c.name === name);
          return match ? `${r.part} (${match.band}): ${match.comment}` : '';
        })
        .filter(Boolean)
        .join(' | '),
    };
  });

  const overall = criteria.length
    ? roundIeltsBand(criteria.reduce((s, c) => s + c.band, 0) / criteria.length)
    : roundIeltsBand(
        partReports.reduce((s, r) => s + Number(r.result?.overall || 0), 0) / Math.max(1, partReports.length)
      );

  const overallReport = {
    overall,
    criteria,
    partBreakdown: partReports.map((r) => ({
      part: r.part,
      topic: r.topic || '',
      overall: r.result?.overall,
      examiner_summary: r.result?.examiner_summary || '',
      pronunciation_note: r.result?.pronunciation_note || '',
      pronunciation_drill: r.result?.pronunciation_drill || [],
      items_feedback: r.result?.items_feedback || [],
      transcripts: r.result?.transcripts || [],
      strengths: r.result?.strengths || [],
      weaknesses: r.result?.weaknesses || [],
      corrections: r.result?.corrections || [],
      collocation_tips: r.result?.collocation_tips || [],
      vocab_recommendations: r.result?.vocab_recommendations || [],
      grammar_formulas: r.result?.grammar_formulas || [],
      audit: r.result?.audit || undefined,
      target_band: r.result?.target_band,
      target_band_diff: r.result?.target_band_diff,
      target_band_status: r.result?.target_band_status,
      target_band_verdict: r.result?.target_band_verdict || '',
      next_steps: r.result?.next_steps || [],
    })),
  };

  prependHistory({
    id: Date.now(),
    date: new Date().toISOString(),
    type: 'speaking',
    part: 'Full Test (Part 1-3)',
    topic: partReports.map((r) => r.topic).filter(Boolean).join(' / '),
    provider: config.aiProvider,
    model: getActiveModel(),
    hasAudio: partReports.some((r) => r.hasAudio),
    question: partReports.map((r) => `${r.part}: ${r.topic || '-'}`).join(' | '),
    result: overallReport,
  });

  return overallReport;
}

function extractTranslatableSlice(r) {
  if (!r || typeof r !== 'object') return {};
  const slice = {};
  if (r.target_band_verdict) slice.target_band_verdict = r.target_band_verdict;
  if (r.examiner_summary) slice.examiner_summary = r.examiner_summary;
  if (r.pronunciation_note) slice.pronunciation_note = r.pronunciation_note;
  if (Array.isArray(r.strengths) && r.strengths.length) slice.strengths = r.strengths;
  if (Array.isArray(r.weaknesses) && r.weaknesses.length) slice.weaknesses = r.weaknesses;
  if (Array.isArray(r.next_steps) && r.next_steps.length) slice.next_steps = r.next_steps;
  if (Array.isArray(r.criteria) && r.criteria.length) {
    slice.criteria_comments = r.criteria.map((c) => c.comment || '');
  }
  if (Array.isArray(r.paragraph_feedback) && r.paragraph_feedback.length) {
    slice.paragraph_feedback = r.paragraph_feedback.map((p) => ({
      assessment: p.assessment || '',
      suggestion: p.suggestion || '',
    }));
  }
  if (Array.isArray(r.corrections) && r.corrections.length) {
    slice.corrections_why = r.corrections.map((c) => c.why || '');
  }
  if (Array.isArray(r.collocation_tips) && r.collocation_tips.length) {
    slice.collocation_usage = r.collocation_tips.map((c) => c.usage_note || '');
  }
  if (Array.isArray(r.vocab_recommendations) && r.vocab_recommendations.length) {
    slice.vocab_tips = r.vocab_recommendations.map((v) => v.tutor_tip || '');
  }
  if (Array.isArray(r.grammar_formulas) && r.grammar_formulas.length) {
    slice.grammar_rules = r.grammar_formulas.map((f) => f.rule || '');
  }
  if (Array.isArray(r.items_feedback) && r.items_feedback.length) {
    slice.items_feedback = r.items_feedback.map((it) => ({
      what_to_improve: it.what_to_improve || '',
      pronunciation_tips: (it.pronunciation_focus || []).map((pf) => pf.tip || ''),
    }));
  }
  if (Array.isArray(r.pronunciation_drill) && r.pronunciation_drill.length) {
    slice.pronunciation_drill_tips = r.pronunciation_drill.map((d) => d.tip || '');
  }
  if (r.memorization_advice && typeof r.memorization_advice === 'object') {
    slice.memorization_advice = {
      should_memorize: r.memorization_advice.should_memorize || '',
      what_not_to_memorize: r.memorization_advice.what_not_to_memorize || '',
      what_to_remember: Array.isArray(r.memorization_advice.what_to_remember) ? r.memorization_advice.what_to_remember : [],
      practice_routine: r.memorization_advice.practice_routine || '',
    };
  }
  if (Array.isArray(r.reading_recommendations) && r.reading_recommendations.length) {
    slice.reading_why = r.reading_recommendations.map((rec) => rec.why_it_helps || '');
  }
  if (Array.isArray(r.partBreakdown) && r.partBreakdown.length) {
    slice.partBreakdown = r.partBreakdown.map((pb) => extractTranslatableSlice(pb));
  }
  return slice;
}

function mergeTranslatedSlice(orig, tr) {
  if (!orig || typeof orig !== 'object') return orig;
  const out = JSON.parse(JSON.stringify(orig));
  if (!tr || typeof tr !== 'object') return out;

  if (typeof tr.target_band_verdict === 'string') out.target_band_verdict = tr.target_band_verdict;
  if (typeof tr.examiner_summary === 'string') out.examiner_summary = tr.examiner_summary;
  if (typeof tr.pronunciation_note === 'string') out.pronunciation_note = tr.pronunciation_note;
  if (Array.isArray(tr.strengths)) out.strengths = tr.strengths;
  if (Array.isArray(tr.weaknesses)) out.weaknesses = tr.weaknesses;
  if (Array.isArray(tr.next_steps)) out.next_steps = tr.next_steps;

  if (Array.isArray(tr.criteria_comments) && Array.isArray(out.criteria)) {
    out.criteria.forEach((c, i) => {
      if (typeof tr.criteria_comments[i] === 'string') c.comment = tr.criteria_comments[i];
    });
  }
  if (Array.isArray(tr.paragraph_feedback) && Array.isArray(out.paragraph_feedback)) {
    out.paragraph_feedback.forEach((p, i) => {
      const tp = tr.paragraph_feedback[i];
      if (!tp) return;
      if (typeof tp.assessment === 'string') p.assessment = tp.assessment;
      if (typeof tp.suggestion === 'string') p.suggestion = tp.suggestion;
    });
  }
  if (Array.isArray(tr.corrections_why) && Array.isArray(out.corrections)) {
    out.corrections.forEach((c, i) => {
      if (typeof tr.corrections_why[i] === 'string') c.why = tr.corrections_why[i];
    });
  }
  if (Array.isArray(tr.collocation_usage) && Array.isArray(out.collocation_tips)) {
    out.collocation_tips.forEach((c, i) => {
      if (typeof tr.collocation_usage[i] === 'string') c.usage_note = tr.collocation_usage[i];
    });
  }
  if (Array.isArray(tr.vocab_tips) && Array.isArray(out.vocab_recommendations)) {
    out.vocab_recommendations.forEach((v, i) => {
      if (typeof tr.vocab_tips[i] === 'string') v.tutor_tip = tr.vocab_tips[i];
    });
  }
  if (Array.isArray(tr.grammar_rules) && Array.isArray(out.grammar_formulas)) {
    out.grammar_formulas.forEach((f, i) => {
      if (typeof tr.grammar_rules[i] === 'string') f.rule = tr.grammar_rules[i];
    });
  }
  if (Array.isArray(tr.items_feedback) && Array.isArray(out.items_feedback)) {
    out.items_feedback.forEach((it, i) => {
      const ti = tr.items_feedback[i];
      if (!ti) return;
      if (typeof ti.what_to_improve === 'string') it.what_to_improve = ti.what_to_improve;
      if (Array.isArray(ti.pronunciation_tips) && Array.isArray(it.pronunciation_focus)) {
        it.pronunciation_focus.forEach((pf, j) => {
          if (typeof ti.pronunciation_tips[j] === 'string') pf.tip = ti.pronunciation_tips[j];
        });
      }
    });
  }
  if (Array.isArray(tr.pronunciation_drill_tips) && Array.isArray(out.pronunciation_drill)) {
    out.pronunciation_drill.forEach((d, i) => {
      if (typeof tr.pronunciation_drill_tips[i] === 'string') d.tip = tr.pronunciation_drill_tips[i];
    });
  }
  if (tr.memorization_advice && out.memorization_advice) {
    const tm = tr.memorization_advice;
    if (typeof tm.should_memorize === 'string') out.memorization_advice.should_memorize = tm.should_memorize;
    if (typeof tm.what_not_to_memorize === 'string') out.memorization_advice.what_not_to_memorize = tm.what_not_to_memorize;
    if (Array.isArray(tm.what_to_remember)) out.memorization_advice.what_to_remember = tm.what_to_remember;
    if (typeof tm.practice_routine === 'string') out.memorization_advice.practice_routine = tm.practice_routine;
  }
  if (Array.isArray(tr.reading_why) && Array.isArray(out.reading_recommendations)) {
    out.reading_recommendations.forEach((rec, i) => {
      if (typeof tr.reading_why[i] === 'string') rec.why_it_helps = tr.reading_why[i];
    });
  }
  if (Array.isArray(tr.partBreakdown) && Array.isArray(out.partBreakdown)) {
    out.partBreakdown = out.partBreakdown.map((pb, i) => mergeTranslatedSlice(pb, tr.partBreakdown[i]));
  }
  return out;
}

async function translateReviewReport({ report, feedbackLanguage }) {
  if (!report || typeof report !== 'object') {
    throw createApiError(400, 'Data laporan tidak valid.');
  }
  const lang = resolveFeedbackLanguage(feedbackLanguage);
  const slice = extractTranslatableSlice(report);
  if (!Object.keys(slice).length) return report;
  const translated = await runPrompt(buildReportTranslationPrompt(slice, lang), { temperature: 0.1 });
  return mergeTranslatedSlice(report, translated);
}

module.exports = {
  reviewSingle,
  reviewSpeakingPart,
  summarizeFullSpeaking,
  calibrateEvaluationResult,
  translateReviewReport,
  extractTranslatableSlice,
  mergeTranslatedSlice,
};
