const { config, getActiveModel } = require('../config/env');
const { IELTS_TOPICS, WRITING_SUBTYPES } = require('../constants/ielts');
const { readQuestionsRaw, saveCustomQuestion, readHistory, deleteHistoryById } = require('../storage/jsonStore');
const { createApiError } = require('../services/aiClient');
const { generateQuestion, generateSpeakingSession, generateQuestionFromImage, generateWritingGame } = require('../services/questionService');
const { reviewSingle, reviewSpeakingPart, summarizeFullSpeaking, translateReviewReport } = require('../services/reviewService');
const { analyzeBrainstorm, checkPracticeSections, finalizePractice } = require('../services/practiceService');
const { analyzeOrGenerateFastTrack, generateImitativePair, reviewImitativeAttempt } = require('../services/fastTrackService');

function sendJson(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
}

async function readJsonBody(req) {
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > config.maxBodyBytes) {
      throw createApiError(413, `Ukuran request melebihi batas (${Math.round(config.maxBodyBytes / 1048576)} MB)`);
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

async function handleApiRequest(req, res, pathname) {
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, provider: config.aiProvider, model: getActiveModel() });
  }
  if (pathname === '/api/questions' && req.method === 'GET') {
    return sendJson(res, 200, readQuestionsRaw());
  }
  if (pathname === '/api/questions/custom' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    if (!['speaking', 'writing'].includes(payload?.type) || !payload?.part) {
      throw createApiError(400, 'Tipe atau part soal tidak valid.');
    }
    const updated = saveCustomQuestion(payload);
    return sendJson(res, 200, { ok: true, questions: updated });
  }
  if (pathname === '/api/topics' && req.method === 'GET') {
    return sendJson(res, 200, { topics: IELTS_TOPICS, writingSubtypes: WRITING_SUBTYPES });
  }
  if (pathname === '/api/writing/game' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await generateWritingGame(payload));
  }
  if (pathname === '/api/writing/fasttrack/analyze' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await analyzeOrGenerateFastTrack(payload));
  }
  if (pathname === '/api/writing/fasttrack/imitate' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    if (payload?.action === 'review') {
      return sendJson(res, 200, await reviewImitativeAttempt(payload));
    }
    return sendJson(res, 200, await generateImitativePair(payload));
  }
  if (pathname === '/api/questions/generate' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await generateQuestion(payload));
  }
  if (pathname === '/api/questions/from-image' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await generateQuestionFromImage(payload));
  }
  if (pathname === '/api/speaking/session' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await generateSpeakingSession(payload));
  }
  if (pathname === '/api/review' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await reviewSingle(payload));
  }
  if (pathname === '/api/review/part' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await reviewSpeakingPart(payload));
  }
  if (pathname === '/api/review/overall' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, summarizeFullSpeaking(payload.partReports || []));
  }
  if (pathname === '/api/review/translate' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await translateReviewReport(payload));
  }
  if (pathname === '/api/practice/brainstorm' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await analyzeBrainstorm(payload));
  }
  if (pathname === '/api/practice/check' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await checkPracticeSections(payload));
  }
  if (pathname === '/api/practice/finalize' && req.method === 'POST') {
    const payload = await readJsonBody(req);
    return sendJson(res, 200, await finalizePractice(payload));
  }
  if (pathname === '/api/history' && req.method === 'GET') {
    return sendJson(res, 200, readHistory());
  }
  if (pathname === '/api/history' && req.method === 'DELETE') {
    const urlObj = new URL(req.url, 'http://localhost');
    const targetId = Number(urlObj.searchParams.get('id'));
    deleteHistoryById(targetId);
    return sendJson(res, 200, { ok: true });
  }

  sendJson(res, 404, { error: 'not found' });
}

module.exports = {
  handleApiRequest,
  sendJson,
};
