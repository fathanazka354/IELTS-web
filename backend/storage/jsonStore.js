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
  readHistory,
  prependHistory,
  deleteHistoryById,
};
