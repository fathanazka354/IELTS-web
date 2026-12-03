const { config, getActiveModel } = require('../config/env');
const { CRITERIA, roundIeltsBand } = require('../constants/ielts');
const { prependHistory } = require('../storage/jsonStore');
const { createApiError, runPrompt } = require('./aiClient');
const { buildReviewPrompt, buildSpeakingPartReviewPrompt } = require('./prompts');

function cleanMime(mimeType, fallback = 'audio/webm') {
  return (mimeType || fallback).split(';')[0].trim().toLowerCase();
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

  const result = await runPrompt(promptText, { inlineParts });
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

  const result = await runPrompt(promptText, { inlineParts });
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
};
