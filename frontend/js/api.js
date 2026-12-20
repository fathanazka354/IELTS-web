import { getFeedbackLanguage } from './ui.js';

async function requestJson(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function postJson(url, body) {
  return requestJson(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export const api = {
  getQuestions: () => requestJson('/api/questions'),
  saveCustomQuestion: (payload) => postJson('/api/questions/custom', payload),
  getTopics: () => requestJson('/api/topics'),
  generateQuestion: (payload) => postJson('/api/questions/generate', payload),
  generateQuestionFromImage: (payload) => postJson('/api/questions/from-image', payload),
  generateWritingGame: (payload) => postJson('/api/writing/game', payload),
  fastTrackAnalyze: (payload) => postJson('/api/writing/fasttrack/analyze', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  fastTrackImitate: (payload) => postJson('/api/writing/fasttrack/imitate', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  generateSpeakingSession: (payload) => postJson('/api/speaking/session', payload),
  reviewSingle: (payload) => postJson('/api/review', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  reviewSpeakingPart: (payload) => postJson('/api/review/part', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  reviewOverall: (partReports) => postJson('/api/review/overall', { partReports }),
  translateReview: (payload) => postJson('/api/review/translate', payload),
  practiceBrainstorm: (payload) => postJson('/api/practice/brainstorm', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  practiceCheck: (payload) => postJson('/api/practice/check', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  practiceFinalize: (payload) => postJson('/api/practice/finalize', { feedbackLanguage: getFeedbackLanguage(), ...payload }),
  getHistory: () => requestJson('/api/history'),
  deleteHistory: (id) => requestJson(`/api/history?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
