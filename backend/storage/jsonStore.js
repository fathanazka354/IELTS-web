const fs = require('fs');
const path = require('path');
const { config } = require('../config/env');

function readJson(filePath, fallback = []) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 1));
}

function readQuestionsRaw() {
  return fs.readFileSync(config.questionsFile, 'utf8');
}

function saveCustomQuestion({ type, part, source = '', topic = '', question = '', questions = [] }) {
  const data = readJson(config.questionsFile, { speaking: {}, writing: {} });
  if (!data[type]) data[type] = {};
  if (!Array.isArray(data[type][part])) data[type][part] = [];

  const cleanSource = String(source || '').trim() || 'Soal Asli / Custom';
  const cleanTopic = String(topic || '').trim() || cleanSource;

  if (type === 'speaking' && (part === 'Part 1' || part === 'Part 3')) {
    const cleanQs = (Array.isArray(questions) ? questions : [question])
      .map((q) => String(q || '').trim())
      .filter(Boolean);
    if (!cleanQs.length) return data;
    data[type][part].unshift({ source: cleanSource, topic: cleanTopic, questions: cleanQs });
  } else {
    const cleanQ = String(question || (Array.isArray(questions) ? questions[0] : '') || '').trim();
    if (!cleanQ) return data;
    data[type][part].unshift({ source: cleanSource, topic: cleanTopic, question: cleanQ });
  }

  writeJson(config.questionsFile, data);
  return data;
}

function readHistory() {
  const data = readJson(config.historyFile, []);
  return Array.isArray(data) ? data : [];
}

function prependHistory(entry) {
  const history = readHistory();
  history.unshift(entry);
  writeJson(config.historyFile, history.slice(0, config.maxHistory));
}

function deleteHistoryById(id) {
  const history = readHistory();
  const next = Number.isFinite(id) ? history.filter((item) => item.id !== id) : history;
  writeJson(config.historyFile, next);
}

module.exports = {
  readQuestionsRaw,
  saveCustomQuestion,
  readHistory,
  prependHistory,
  deleteHistoryById,
};
