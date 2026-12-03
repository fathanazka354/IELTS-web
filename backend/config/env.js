const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '../..');

/**
 * Load key=value pairs from a .env file without overriding existing environment variables.
 */
function loadEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const cleaned = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = cleaned.indexOf('=');
    if (eqIndex <= 0) continue;

    const key = cleaned.slice(0, eqIndex).trim();
    let value = cleaned.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIndex = value.indexOf(' #');
      if (commentIndex !== -1) value = value.slice(0, commentIndex).trim();
    }

    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function resolvePath(envValue, fallbacks) {
  if (envValue && envValue.trim()) {
    return path.resolve(ROOT_DIR, envValue.trim());
  }
  for (const candidate of fallbacks) {
    const fullPath = path.resolve(ROOT_DIR, candidate);
    if (fs.existsSync(fullPath)) return fullPath;
  }
  return path.resolve(ROOT_DIR, fallbacks[0]);
}

function toPositiveInt(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

loadEnv(path.join(ROOT_DIR, '.env'));

const config = {
  rootDir: ROOT_DIR,
  port: toPositiveInt(process.env.PORT, 3000),
  host: process.env.HOST ? process.env.HOST.trim() : undefined,
  maxBodyBytes: toPositiveInt(process.env.MAX_BODY_MB, 15) * 1024 * 1024,
  aiProvider: (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase(),
  maxTokens: toPositiveInt(process.env.MAX_TOKENS, 6000),
  retryCount: toPositiveInt(process.env.AI_RETRY_COUNT, 2),
  retryDelayMs: toPositiveInt(process.env.AI_RETRY_DELAY_MS, 1500),
  aiTimeoutMs: toPositiveInt(process.env.AI_TIMEOUT_MS, 45000),
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    apiUrl: (process.env.GEMINI_API_URL || 'https://generativelanguage.googleapis.com/v1beta/models').replace(/\/+$/, ''),
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    fallbackModels: (process.env.GEMINI_FALLBACK_MODELS || '')
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean),
  },
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    apiUrl: process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages',
    version: process.env.ANTHROPIC_VERSION || '2023-06-01',
    model: process.env.ANTHROPIC_MODEL || process.env.MODEL || 'claude-sonnet-5-5',
  },
  questionsFile: resolvePath(process.env.QUESTIONS_FILE, ['data/questions.json', 'questions.json']),
  historyFile: resolvePath(process.env.HISTORY_FILE, ['data/history.json', 'history.json']),
  frontendDir: resolvePath(process.env.FRONTEND_DIR, ['frontend', 'public']),
  maxHistory: toPositiveInt(process.env.MAX_HISTORY, 200),
  feedbackLanguage: process.env.FEEDBACK_LANGUAGE || 'Indonesian',
  targetUpgradeBand: process.env.TARGET_UPGRADE_BAND || '7.5',
};

function getActiveModel() {
  return config[config.aiProvider]?.model || 'unknown';
}

module.exports = {
  config,
  getActiveModel,
};
