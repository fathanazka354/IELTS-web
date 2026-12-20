const CKEDITOR_CDN = 'https://cdn.ckeditor.com/ckeditor5/41.4.2/classic/ckeditor.js';

let loadPromise = null;
const activeEditors = new Map();

export function htmlToPlainText(html) {
  const raw = String(html || '');
  if (!raw.includes('<')) return raw.trim();
  const tmp = document.createElement('div');
  tmp.innerHTML = raw
    .replace(/<\/(p|div|li|h[1-6]|blockquote)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n');
  return (tmp.textContent || tmp.innerText || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function plainTextToHtml(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (/^<(p|ul|ol|div|h[1-6]|blockquote)\b/i.test(clean)) return clean;
  return clean
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`)
    .join('');
}

export function ensureCKEditorLoaded() {
  if (window.ClassicEditor) return Promise.resolve(window.ClassicEditor);
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve) => {
    const existing = document.querySelector('script[data-ckeditor-cdn="1"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.ClassicEditor || null));
      existing.addEventListener('error', () => resolve(null));
      return;
    }
    const script = document.createElement('script');
    script.src = CKEDITOR_CDN;
    script.async = true;
    script.dataset.ckeditorCdn = '1';
    script.onload = () => resolve(window.ClassicEditor || null);
    script.onerror = () => resolve(null);
    document.head.appendChild(script);
  });

  return loadPromise;
}

export async function destroyEditorsIn(container) {
  if (!container) return;
  const tasks = [];
  for (const [el, editor] of activeEditors.entries()) {
    if (container.contains(el) || !document.body.contains(el)) {
      activeEditors.delete(el);
      tasks.push(editor.destroy().catch(() => {}));
    }
  }
  await Promise.all(tasks);
}

export async function mountCKEditorsIn(container, onDataChange = () => {}) {
  if (!container) return;
  const ClassicEditor = await ensureCKEditorLoaded();
  if (!ClassicEditor) return; // Graceful fallback to native textarea if offline/blocked

  const textareas = Array.from(container.querySelectorAll('textarea[data-ckeditor]'));
  for (const ta of textareas) {
    if (activeEditors.has(ta) || !document.body.contains(ta)) continue;
    try {
      const editor = await ClassicEditor.create(ta, {
        toolbar: ['bold', 'italic', 'underline', '|', 'bulletedList', 'numberedList', '|', 'undo', 'redo'],
        placeholder: ta.getAttribute('placeholder') || '',
      });
      if (!document.body.contains(ta)) {
        await editor.destroy().catch(() => {});
        continue;
      }
      const initialVal = ta.value || '';
      if (initialVal) {
        editor.setData(plainTextToHtml(initialVal));
      }
      activeEditors.set(ta, editor);
      editor.model.document.on('change:data', () => {
        const plain = htmlToPlainText(editor.getData());
        ta.value = plain;
        onDataChange(ta, plain);
      });
    } catch {
      // Keep native textarea on any editor init failure
    }
  }
}

export function setEditorValue(textareaEl, plainText) {
  if (!textareaEl) return;
  textareaEl.value = plainText;
  const editor = activeEditors.get(textareaEl);
  if (editor) {
    editor.setData(plainTextToHtml(plainText));
  }
}
