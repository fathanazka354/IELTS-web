const { config, getActiveModel } = require('../config/env');
const { CRITERIA } = require('../constants/ielts');
const { prependHistory } = require('../storage/jsonStore');
const { createApiError, runPrompt } = require('./aiClient');
const {
  buildPracticeBrainstormPrompt,
  buildPracticeCheckPrompt,
  buildPracticeFinalizePrompt,
} = require('./practicePrompts');

function cleanMime(mimeType, fallback = 'audio/webm') {
  return (mimeType || fallback).split(';')[0].trim().toLowerCase();
}

function buildPracticeInlineParts(promptText, { imageBase64, imageMimeType, sections = [] }) {
  const parts = [{ text: promptText }];
  let hasImage = false;
  let hasAudio = false;

  if (imageBase64) {
    hasImage = true;
    parts.push({ inlineData: { mimeType: cleanMime(imageMimeType, 'image/png'), data: imageBase64 } });
  }

  sections.forEach((s) => {
    if (s?.audioBase64) {
      hasAudio = true;
      parts.push({ text: `Audio recording for section "${s.title || s.key}":` });
      parts.push({ inlineData: { mimeType: cleanMime(s.audioMimeType, 'audio/webm'), data: s.audioBase64 } });
    }
  });

  return {
    hasImage,
    hasAudio,
    inlineParts: hasImage || hasAudio ? parts : undefined,
  };
}

function validatePracticeType(type) {
  if (!CRITERIA[type]) {
    throw createApiError(400, `Tipe latihan tidak valid: ${type}`);
  }
}

function stripDuplicatePrefix(prefix, core) {
  const p = String(prefix || '').replace(/\{\{B1_MID\}\}/g, '').trim();
  let c = String(core || '').trim();
  if (!p || !c) return { prefix: p, core: c };

  const pLow = p.toLowerCase();
  const cLow = c.toLowerCase();
  if (cLow.startsWith(pLow)) {
    c = c.slice(p.length).replace(/^[\s,.:;]+/, '').trim();
  } else {
    // Check if prefix ends with a full sentence that also starts core
    const firstSentence = p.split(/(?<=[.!?])\s+/)[0];
    if (firstSentence && firstSentence.length > 20 && cLow.startsWith(firstSentence.toLowerCase())) {
      c = c.slice(firstSentence.length).replace(/^[\s,.:;]+/, '').trim();
    }
  }
  return { prefix: p, core: c };
}

function sanitizeImitativeExercise(im) {
  if (!im || typeof im !== 'object') return im;
  const clean = { ...im };
  clean.model_body1_open = String(clean.model_body1_open || '').replace(/\{\{B1_MID\}\}/g, '').trim();
  clean.model_body1_mid = String(clean.model_body1_mid || '').replace(/\{\{B1_MID\}\}/g, '').trim();
  clean.model_body2_open = String(clean.model_body2_open || '').replace(/\{\{B1_MID\}\}/g, '').trim();

  // If AI accidentally put a whole paragraph into model_body1_open (>22 words), trim to first framing clause
  if (clean.model_body1_open.split(/\s+/).length > 22) {
    const m = clean.model_body1_open.match(/^(.{15,90}?\bthat\b|.{15,90}?,)/i);
    if (m) clean.model_body1_open = m[1].trim();
  }
  if (clean.model_body2_open.split(/\s+/).length > 22) {
    const m = clean.model_body2_open.match(/^(.{15,90}?\bthat\b|.{15,90}?,)/i);
    if (m) clean.model_body2_open = m[1].trim();
  }

  let [b1Part1 = '', b1Part2 = ''] = String(clean.body1_core || '').split('{{B1_MID}}');
  b1Part1 = stripDuplicatePrefix(clean.model_body1_open, b1Part1).core;
  b1Part2 = stripDuplicatePrefix(clean.model_body1_mid, b1Part2).core;
  if (b1Part2) {
    clean.body1_core = `${b1Part1} {{B1_MID}} ${b1Part2}`.trim();
  } else {
    clean.body1_core = `${b1Part1} {{B1_MID}}`.trim();
  }

  clean.body2_core = stripDuplicatePrefix(clean.model_body2_open, clean.body2_core).core;

  if (clean.reference && typeof clean.reference === 'object') {
    clean.reference = {
      ...clean.reference,
      body1_open: String(clean.reference.body1_open || '').replace(/\{\{B1_MID\}\}/g, '').trim(),
      body1_mid: String(clean.reference.body1_mid || '').replace(/\{\{B1_MID\}\}/g, '').trim(),
      body2_open: String(clean.reference.body2_open || '').replace(/\{\{B1_MID\}\}/g, '').trim(),
    };
  }
  return clean;
}

async function analyzeBrainstorm(payload) {
  const { type, part, question, topic, targetBand, brainstorm, visual, imageBase64, imageMimeType, feedbackLanguage } = payload;
  validatePracticeType(type);
  if (!question || !String(question).trim()) {
    throw createApiError(400, 'Soal latihan belum tersedia.');
  }

  const hasImage = Boolean(imageBase64);
  const promptText = buildPracticeBrainstormPrompt({
    type,
    part,
    question,
    topic,
    targetBand,
    brainstorm,
    visual,
    hasImage,
    feedbackLanguage,
  });
  const { inlineParts } = buildPracticeInlineParts(promptText, { imageBase64, imageMimeType });
  const out = await runPrompt(promptText, { inlineParts });
  if (out?.imitative_exercise) {
    out.imitative_exercise = sanitizeImitativeExercise(out.imitative_exercise);
  }
  return out;
}

async function checkPracticeSections(payload) {
  const {
    type,
    part,
    question,
    topic,
    targetBand,
    selectedOption,
    sections = [],
    targetSectionKey,
    visual,
    imageBase64,
    imageMimeType,
    feedbackLanguage,
  } = payload;
  validatePracticeType(type);

  const hasAnyContent = sections.some((s) => (s?.draft && s.draft.trim()) || s?.audioBase64);
  if (!hasAnyContent) {
    throw createApiError(400, 'Isi minimal satu bagian jawaban terlebih dahulu sebelum dicek.');
  }

  const hasImage = Boolean(imageBase64);
  const hasAudio = sections.some((s) => Boolean(s?.audioBase64));
  const promptText = buildPracticeCheckPrompt({
    type,
    part,
    question,
    topic,
    targetBand,
    selectedOption,
    sections,
    targetSectionKey,
    visual,
    hasImage,
    hasAudio,
    feedbackLanguage,
  });

  const { inlineParts } = buildPracticeInlineParts(promptText, { imageBase64, imageMimeType, sections });
  return runPrompt(promptText, { inlineParts });
}

async function finalizePractice(payload) {
  const {
    type,
    part,
    question,
    topic,
    targetBand,
    selectedOption,
    sections = [],
    visual,
    sourceLabel,
    groundingSources,
    imageBase64,
    imageMimeType,
    feedbackLanguage,
  } = payload;
  validatePracticeType(type);

  const hasAnyContent = sections.some((s) => (s?.draft && s.draft.trim()) || s?.audioBase64);
  if (!hasAnyContent) {
    throw createApiError(400, 'Bangun minimal satu bagian jawaban sebelum menyelesaikan latihan.');
  }

  const hasImage = Boolean(imageBase64);
  const hasAudio = sections.some((s) => Boolean(s?.audioBase64));
  const promptText = buildPracticeFinalizePrompt({
    type,
    part,
    question,
    topic,
    targetBand,
    selectedOption,
    sections,
    visual,
    hasImage,
    hasAudio,
    feedbackLanguage,
  });

  const { inlineParts } = buildPracticeInlineParts(promptText, { imageBase64, imageMimeType, sections });
  const useSearch = config.aiProvider === 'gemini';
  const result = await runPrompt(promptText, { inlineParts, useSearch });

  const assembledText =
    result.assembled_answer ||
    sections
      .map((s) => (s?.draft || '').trim())
      .filter(Boolean)
      .join('\n\n');

  prependHistory({
    id: Date.now(),
    date: new Date().toISOString(),
    type,
    part: `${part} (Guided Practice)`,
    topic: topic || '',
    targetBand: targetBand || '',
    provider: config.aiProvider,
    model: getActiveModel(),
    hasAudio,
    hasImage,
    question,
    visual: hasImage ? undefined : visual,
    sourceLabel: hasImage ? 'Gambar Soal Kandidat' : sourceLabel,
    groundingSources,
    response: assembledText,
    result,
  });

  return result;
}

module.exports = {
  analyzeBrainstorm,
  checkPracticeSections,
  finalizePractice,
};
