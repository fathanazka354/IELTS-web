const { config, getActiveModel } = require('../config/env');
const { CRITERIA, roundIeltsBand } = require('../constants/ielts');
const { prependHistory } = require('../storage/jsonStore');
const { createApiError, runPrompt } = require('./aiClient');
const { buildReviewPrompt, buildSpeakingPartReviewPrompt } = require('./prompts');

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

function calibrateEvaluationResult(result, { type, part, response = '', items = [], hasReferenceVisual = true }) {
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
  return result;
}

async function reviewSingle(payload) {
  const { type, part, question, response, audioBase64, audioMimeType, imageBase64, imageMimeType, visual, targetBand } = payload;

  if (!CRITERIA[type]) {
    throw createApiError(400, `Tipe tes tidak valid: ${type}`);
  }
  const hasAudio = Boolean(audioBase64);
  const hasImage = Boolean(imageBase64);
  if (!hasAudio && (!response || response.trim().split(/\s+/).length < 5)) {
    throw createApiError(400, 'Rekam audio atau tulis jawaban minimal 5 kata.');
  }

  const promptText = buildReviewPrompt({ type, part, question, response, hasAudio, visual, hasImage, targetBand });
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

async function reviewSpeakingPart({ part, topic, items, targetBand }) {
  if (!Array.isArray(items) || items.length === 0) {
    throw createApiError(400, 'Daftar pertanyaan/jawaban kosong.');
  }
  const answered = items.filter((it) => Boolean(it.audioBase64) || (it.response && it.response.trim()));
  if (answered.length === 0) {
    throw createApiError(400, `Belum ada jawaban yang terekam atau tertulis pada ${part}.`);
  }

  const hasAnyAudio = items.some((it) => Boolean(it.audioBase64));
  const promptText = buildSpeakingPartReviewPrompt(part, items, hasAnyAudio, targetBand);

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
  const result = calibrateEvaluationResult(rawResult, { type: 'speaking', part, items });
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

module.exports = {
  reviewSingle,
  reviewSpeakingPart,
  summarizeFullSpeaking,
  calibrateEvaluationResult,
};
