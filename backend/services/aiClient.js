const { config } = require('../config/env');

function createApiError(status, message) {
  const err = new Error(message || String(status));
  err.status = status;
  return err;
}

function extractJson(text) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) {
    throw new Error('Respons AI tidak mengandung JSON yang valid');
  }
  return JSON.parse(text.slice(start, end + 1));
}

function isQuotaError(err) {
  return err.status === 429 && /exceeded your current quota|quota/i.test(err.message || '');
}

function isRetryableError(err) {
  if (isQuotaError(err)) return false;
  if ([429, 503, 529].includes(err.status)) return true;
  return /high demand|overloaded|try again|rate limit|temporarily unavailable|ECONNRESET|ETIMEDOUT/i.test(err.message || '');
}

async function safeFetch(url, options) {
  try {
    return await fetch(url, options);
  } catch (err) {
    const cause = err.cause;
    const nested = Array.isArray(cause?.errors)
      ? cause.errors.map((e) => e.code || e.message).filter(Boolean).join(', ')
      : '';
    const detail = nested || cause?.code || cause?.message || err.message;
    const wrapped = new Error(`Koneksi ke AI gagal (${detail})`);
    wrapped.cause = cause;
    throw wrapped;
  }
}

function shouldFallbackModel(err) {
  return isRetryableError(err) || isQuotaError(err) || [404, 429, 503, 529].includes(err.status);
}

async function withRetry(fn) {
  let lastErr;
  for (let attempt = 0; attempt <= config.retryCount; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (!isRetryableError(err) || attempt === config.retryCount) throw err;
      await new Promise((r) => setTimeout(r, config.retryDelayMs * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function callAnthropic(promptText, options = {}) {
  if (options.inlineParts?.length) {
    throw createApiError(
      400,
      'Penilaian audio/gambar langsung saat ini hanya mendukung AI_PROVIDER=gemini. Ubah AI_PROVIDER=gemini di .env atau gunakan input teks.'
    );
  }
  const { apiKey, apiUrl, version, model } = config.anthropic;
  if (!apiKey) {
    throw createApiError(400, 'ANTHROPIC_API_KEY belum di-set di .env atau environment');
  }

  return withRetry(async () => {
    const res = await safeFetch(apiUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': version,
      },
      body: JSON.stringify({
        model,
        max_tokens: config.maxTokens,
        messages: [{ role: 'user', content: promptText }],
      }),
    });

    const data = await res.json();
    if (!res.ok) throw createApiError(res.status, data.error?.message);
    const txt = (data.content || []).map((c) => c.text || '').join('');
    return extractJson(txt);
  });
}

async function requestGeminiModel(model, parts, options = {}) {
  const { apiKey, apiUrl } = config.gemini;
  const endpoint = `${apiUrl}/${encodeURIComponent(model)}:generateContent`;

  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      maxOutputTokens: config.maxTokens,
      responseMimeType: 'application/json',
    },
  };
  if (options.useSearch) {
    body.tools = [{ google_search: {} }];
  }

  const res = await safeFetch(endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) throw createApiError(res.status, data.error?.message);

  const candidate = data.candidates?.[0];
  const txt = (candidate?.content?.parts || []).map((p) => p.text || '').join('');
  if (!txt) {
    const reason = candidate?.finishReason || data.promptFeedback?.blockReason || 'empty response';
    throw new Error(`Gemini tidak mengembalikan teks (${reason})`);
  }

  const parsed = extractJson(txt);
  const groundingSources = (candidate?.groundingMetadata?.groundingChunks || [])
    .map((c) => c.web)
    .filter((w) => w && w.uri)
    .slice(0, 4)
    .map((w) => ({ title: w.title || w.uri, uri: w.uri }));

  if (groundingSources.length) {
    parsed._groundingSources = groundingSources;
  }
  return parsed;
}

async function callGemini(promptText, options = {}) {
  const { apiKey, model, fallbackModels } = config.gemini;
  if (!apiKey) {
    throw createApiError(400, 'GEMINI_API_KEY belum di-set di .env atau environment');
  }

  const parts = options.inlineParts?.length ? options.inlineParts : [{ text: promptText }];
  const candidates = [model, ...fallbackModels.filter((m) => m !== model)];
  let firstErr;

  for (let i = 0; i < candidates.length; i++) {
    const candidateModel = candidates[i];
    try {
      return await withRetry(() => requestGeminiModel(candidateModel, parts, { useSearch: options.useSearch }));
    } catch (err) {
      if (options.useSearch && [400, 403, 429].includes(err.status)) {
        try {
          return await withRetry(() => requestGeminiModel(candidateModel, parts, { useSearch: false }));
        } catch (fallbackErr) {
          err = fallbackErr;
        }
      }
      if (!firstErr) firstErr = err;
      const canFallback = i < candidates.length - 1 && shouldFallbackModel(err);
      if (!canFallback) throw firstErr;
      console.warn(`[AI] Model "${candidateModel}" gagal (${err.status || ''} ${err.message}); pindah ke "${candidates[i + 1]}"`);
    }
  }
  throw firstErr;
}

const PROVIDERS = {
  gemini: callGemini,
  anthropic: callAnthropic,
};

function runPrompt(promptText, options = {}) {
  const runner = PROVIDERS[config.aiProvider];
  if (!runner) {
    throw createApiError(400, `AI_PROVIDER "${config.aiProvider}" tidak dikenal. Gunakan "gemini" atau "anthropic".`);
  }
  return runner(promptText, options);
}

module.exports = {
  createApiError,
  runPrompt,
};
