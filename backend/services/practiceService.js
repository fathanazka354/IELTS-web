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
  return runPrompt(promptText, { inlineParts });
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
