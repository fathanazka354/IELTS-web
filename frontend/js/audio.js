import { esc } from './utils.js';
import { icon } from './ui.js';

const TTS_BANK = [];
let activePlayBtn = null;

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Gagal membaca audio'));
    reader.readAsDataURL(blob);
  });
}

function encodeWav(samples, rate) {
  const len = samples.length;
  const buf = new ArrayBuffer(44 + len * 2);
  const view = new DataView(buf);
  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + len * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, len * 2, true);

  let off = 44;
  for (let i = 0; i < len; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(off, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    off += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export async function normalizeAudioBlob(blob) {
  const base = (blob.type || '').split(';')[0].toLowerCase();
  if (base === 'audio/webm' || base === 'audio/ogg' || base === 'audio/wav') return blob;

  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return blob;
  const ctx = new Ctx();
  try {
    const arr = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arr);
    const rate = 16000;
    const outLen = Math.max(1, Math.round(decoded.duration * rate));
    const offline = new OfflineAudioContext(1, outLen, rate);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return encodeWav(rendered.getChannelData(0), rate);
  } finally {
    ctx.close().catch(() => {});
  }
}

export async function convertRecordedChunks(chunks, rawMimeType) {
  const raw = new Blob(chunks, { type: rawMimeType || 'audio/webm' });
  const finalBlob = await normalizeAudioBlob(raw);
  const audioMimeType = (finalBlob.type || 'audio/webm').split(';')[0];
  const audioBase64 = await blobToBase64(finalBlob);
  return { finalBlob, audioMimeType, audioBase64 };
}

export function speakExaminer(text, enabled = true) {
  if (!enabled || !('speechSynthesis' in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.rate = 0.96;
    const voices = window.speechSynthesis.getVoices();
    const en = voices.find((v) => /^en[-_](GB|AU|US)/i.test(v.lang));
    if (en) u.voice = en;
    window.speechSynthesis.speak(u);
  } catch {}
}

export function stopSpeech() {
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}

export function playBtnHtml(text, label = 'Play', rate = 0.94) {
  const t = String(text || '').trim();
  if (!t) return '';
  const cleanLabel = String(label || 'Play').replace(/^🔊\s*/u, '').trim() || 'Play';
  TTS_BANK.push(t);
  const idx = TTS_BANK.length - 1;
  return `<button type="button" class="play-btn no-print js-play" data-tts-idx="${idx}" data-rate="${rate}" data-lbl="${esc(cleanLabel)}">${icon('volume', 13)}<span>${esc(cleanLabel)}</span></button>`;
}

export function initAudioPlayButtons() {
  const renderIdle = (b) => {
    b.classList.remove('playing');
    b.innerHTML = `${icon('volume', 13)}<span>${esc(b.dataset.lbl || 'Play')}</span>`;
  };

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.js-play');
    if (!btn) return;
    if (!('speechSynthesis' in window)) {
      alert('Browser tidak mendukung audio Text-to-Speech.');
      return;
    }

    const text = TTS_BANK[Number(btn.dataset.ttsIdx)];
    if (!text) return;

    if (activePlayBtn === btn && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      renderIdle(btn);
      activePlayBtn = null;
      return;
    }

    window.speechSynthesis.cancel();
    if (activePlayBtn) renderIdle(activePlayBtn);

    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.rate = Number(btn.dataset.rate) || 0.94;
    const voices = window.speechSynthesis.getVoices();
    const en = voices.find((v) => /^en[-_](GB|AU|US)/i.test(v.lang));
    if (en) u.voice = en;

    activePlayBtn = btn;
    btn.classList.add('playing');
    btn.innerHTML = `${icon('square', 12)}<span>Stop</span>`;

    const reset = () => {
      renderIdle(btn);
      if (activePlayBtn === btn) activePlayBtn = null;
    };
    u.onend = reset;
    u.onerror = reset;
    window.speechSynthesis.speak(u);
  });
}
