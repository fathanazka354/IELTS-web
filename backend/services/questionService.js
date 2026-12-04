const { config, getActiveModel } = require('../config/env');
const { CRITERIA, pickRandomTopics, pickRandomTopic } = require('../constants/ielts');
const { createApiError, runPrompt } = require('./aiClient');
const { buildQuestionPrompt, buildSpeakingSessionPrompt, buildQuestionFromImagePrompt, buildWritingGamePrompt } = require('./prompts');

function normalizeFrames(raw, fallbackTopic) {
  const rawList = Array.isArray(raw)
    ? raw
    : [
        {
          topic: raw?.topic || fallbackTopic,
          questions: Array.isArray(raw?.questions) ? raw.questions : raw?.question ? [raw.question] : [],
        },
      ];

  const merged = [];
  const byTopic = new Map();

  for (const item of rawList) {
    const topic = String(item?.topic || fallbackTopic || 'General').trim();
    const qs = (Array.isArray(item?.questions) ? item.questions : [])
      .map((q) => String(q || '').trim())
      .filter(Boolean);
    if (!qs.length) continue;

    const key = topic.toLowerCase();
    const existing = byTopic.get(key);
    if (existing) {
      existing.questions.push(...qs);
    } else {
      const frame = { topic, questions: qs };
      byTopic.set(key, frame);
      merged.push(frame);
    }
  }

  return merged;
}

async function generateQuestion({ type, part, topic, subType, avoidQuestion, excludeTopics = [] }) {
  if (!CRITERIA[type]) {
    throw createApiError(400, `Tipe tes tidak valid: ${type}`);
  }

  const isRandomTopic = !topic || topic === 'random';
  const chosenTopic = isRandomTopic ? pickRandomTopics(1, excludeTopics)[0] : topic;
  const frameCount =
    type === 'speaking' && isRandomTopic ? (part === 'Part 1' ? 3 : part === 'Part 3' ? 2 : 1) : 1;
  const extraTopics = frameCount > 1 ? pickRandomTopics(frameCount - 1, [...excludeTopics, chosenTopic]) : [];
  const topics = [chosenTopic, ...extraTopics];
  const useSearch = type === 'writing' && part === 'Task 1' && !['map', 'process'].includes(subType) && config.aiProvider === 'gemini';

  const out = await runPrompt(buildQuestionPrompt({ type, part, topics, subType, avoidQuestion }), { useSearch });
  const frames = out?.frames ? normalizeFrames(out.frames, chosenTopic) : normalizeFrames(out, chosenTopic);
  const questions = frames.flatMap((f) => f.questions);

  if (questions.length === 0) {
    throw new Error('AI gagal menghasilkan soal yang valid');
  }

  return {
    topic: frames[0].topic || chosenTopic,
    question: questions[0],
    questions,
    frames,
    visual: out.visual || null,
    sourceLabel: out.sourceLabel || '',
    groundingSources: out._groundingSources || [],
    source: 'ai',
    provider: config.aiProvider,
    model: getActiveModel(),
  };
}

async function generateSpeakingSession({ topic }) {
  const mainTopic = !topic || topic === 'random' ? pickRandomTopic() : topic;
  const part1Topics = pickRandomTopics(3, [mainTopic]);
  const part3ExtraTopic = pickRandomTopics(1, [mainTopic, ...part1Topics])[0];

  const out = await runPrompt(buildSpeakingSessionPrompt(part1Topics, mainTopic, part3ExtraTopic));
  const part1Frames = normalizeFrames(out?.part1, part1Topics[0]);
  const part2Q = out?.part2?.question;
  const part3Frames = normalizeFrames(out?.part3, mainTopic);

  if (!part1Frames.length || !part2Q || !part3Frames.length) {
    throw new Error('AI gagal menyiapkan paket soal Speaking lengkap');
  }

  return {
    source: 'ai',
    provider: config.aiProvider,
    model: getActiveModel(),
    parts: {
      'Part 1': {
        topic: part1Frames.map((f) => f.topic).join(', '),
        frames: part1Frames,
        questions: part1Frames.flatMap((f) => f.questions),
      },
      'Part 2': {
        topic: out.part2.topic || mainTopic,
        frames: [{ topic: out.part2.topic || mainTopic, questions: [part2Q] }],
        questions: [part2Q],
      },
      'Part 3': {
        topic: part3Frames.map((f) => f.topic).join(', '),
        frames: part3Frames,
        questions: part3Frames.flatMap((f) => f.questions),
      },
    },
  };
}

async function generateQuestionFromImage({ imageBase64, imageMimeType, part = 'Task 1' }) {
  if (!imageBase64) {
    throw createApiError(400, 'Gambar grafik belum di-upload.');
  }
  const cleanMime = (imageMimeType || 'image/png').split(';')[0].trim().toLowerCase();
  const promptText = buildQuestionFromImagePrompt(part);
  const inlineParts = [{ text: promptText }, { inlineData: { mimeType: cleanMime, data: imageBase64 } }];

  const out = await runPrompt(promptText, { inlineParts });
  if (!out?.question) {
    throw new Error('AI gagal membaca soal dari gambar');
  }
  const box =
    Array.isArray(out.chartCropBox) &&
    out.chartCropBox.length === 4 &&
    out.chartCropBox.every((n) => Number.isFinite(Number(n)))
      ? out.chartCropBox.map((n) => Math.max(0, Math.min(1000, Math.round(Number(n)))))
      : null;

  const visual = out.visual && typeof out.visual === 'object' ? { ...out.visual, reconstructed: true } : null;

  return {
    topic: out.topic || 'Uploaded Chart',
    question: out.question,
    visual,
    chartCropBox: box,
    preferCroppedImage: Boolean(out.preferCroppedImage),
    source: 'uploaded_image',
    provider: config.aiProvider,
    model: getActiveModel(),
  };
}

async function generateWritingGame({
  type = 'writing',
  part = 'Task 1',
  subType = '',
  topic = 'random',
  gameType = 'gap_fill',
  targetBand = '7.5',
  customPrompt = '',
  customCategory = '',
  customTags = [],
}) {
  const cleanPrompt = String(customPrompt || '').trim();
  const cleanCat = String(customCategory || '').trim();
  const normalizedTags = Array.isArray(customTags)
    ? customTags.map((t) => String(t || '').trim()).filter(Boolean)
    : String(customTags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
  const chosenTopic =
    cleanCat || (cleanPrompt ? cleanPrompt.slice(0, 72) : '') || (!topic || topic === 'random' ? pickRandomTopic() : topic);
  const out = await runPrompt(
    buildWritingGamePrompt({
      type,
      part,
      subType,
      topic: chosenTopic,
      gameType,
      targetBand,
      customPrompt: cleanPrompt,
      customCategory: cleanCat,
      customTags: normalizedTags,
    })
  );
  const mergedTags = Array.isArray(out?.tags) && out.tags.length ? out.tags : normalizedTags;
  const recs = Array.isArray(out?.promptRecommendations) ? out.promptRecommendations.filter((r) => r && (r.prompt || r.label)) : [];
  return {
    ...out,
    topic: out?.topic || chosenTopic,
    category: out?.category || cleanCat || chosenTopic,
    tags: mergedTags,
    promptRecommendations: recs,
    targetBand: out?.targetBand || targetBand,
    source: cleanPrompt || cleanCat ? 'custom_ai' : 'ai',
    provider: config.aiProvider,
    model: getActiveModel(),
  };
}

module.exports = {
  generateQuestion,
  generateSpeakingSession,
  generateQuestionFromImage,
  generateWritingGame,
};
