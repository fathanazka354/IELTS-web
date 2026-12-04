const http = require('http');
const https = require('https');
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
  if (err.isNetworkError || isQuotaError(err)) return false;
  if ([429, 503, 529].includes(err.status)) return true;
  return /high demand|overloaded|try again|rate limit|temporarily unavailable/i.test(err.message || '');
}

function postJsonIpv4(urlString, headers, payloadObj) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString);
    const client = url.protocol === 'http:' ? http : https;
    const body = JSON.stringify(payloadObj);

    const req = client.request(
      url,
      {
        method: 'POST',
        family: 4,
        timeout: config.aiTimeoutMs,
        headers: {
          ...headers,
          'content-length': Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let data;
          try {
            data = raw ? JSON.parse(raw) : {};
          } catch {
            data = { error: { message: raw || `HTTP ${res.statusCode}` } };
          }
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, data });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Timeout setelah ${Math.round(config.aiTimeoutMs / 1000)} detik`));
    });
    req.on('error', (err) => {
      const wrapped = new Error(`Koneksi ke AI gagal (${err.code || err.message})`);
      wrapped.isNetworkError = true;
      wrapped.cause = err;
      reject(wrapped);
    });

    req.write(body);
    req.end();
  });
}

function shouldFallbackModel(err) {
  if (err.isNetworkError) return false;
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
    const body = {
      model,
      max_tokens: config.maxTokens,
      messages: [{ role: 'user', content: promptText }],
    };
    if (Number.isFinite(options.temperature)) {
      body.temperature = options.temperature;
    }

    const res = await postJsonIpv4(
      apiUrl,
      {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': version,
      },
      body
    );

    if (!res.ok) throw createApiError(res.status, res.data.error?.message);
    const txt = (res.data.content || []).map((c) => c.text || '').join('');
    return extractJson(txt);
  });
}

async function requestGeminiModel(model, parts, options = {}) {
  const { apiKey, apiUrl } = config.gemini;
  const endpoint = `${apiUrl}/${encodeURIComponent(model)}:generateContent`;

  const genConfig = {
    maxOutputTokens: config.maxTokens,
    responseMimeType: 'application/json',
  };
  if (Number.isFinite(options.temperature)) {
    genConfig.temperature = options.temperature;
  }

  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: genConfig,
  };
  if (options.useSearch) {
    body.tools = [{ google_search: {} }];
  }

  const res = await postJsonIpv4(
    endpoint,
    {
      'content-type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body
  );

  const data = res.data;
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
      return await withRetry(() =>
        requestGeminiModel(candidateModel, parts, {
          useSearch: options.useSearch,
          temperature: options.temperature,
        })
      );
    } catch (err) {
      if (options.useSearch && [400, 403, 429].includes(err.status)) {
        try {
          return await withRetry(() =>
            requestGeminiModel(candidateModel, parts, {
              useSearch: false,
              temperature: options.temperature,
            })
          );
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
