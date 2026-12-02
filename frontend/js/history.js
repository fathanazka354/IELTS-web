import { $, esc } from './utils.js';
import { api } from './api.js';
import { renderReviewCard, renderOverallReport } from './report.js';

export function createHistoryModule(onRetest) {
  let histData = [];
  let histFilter = 'all';

  function renderList() {
    const filtered = histData.filter((x) => histFilter === 'all' || x.type === histFilter);
    const bands = filtered.map((x) => Number(x.result?.overall)).filter(Number.isFinite);
    const avgBand = bands.length ? Math.round((bands.reduce((a, b) => a + b, 0) / bands.length) * 2) / 2 : '-';

    const statsHtml = `<div class="hist-stats">
      <div class="tbox"><div class="lbl">Total Sesi</div><div class="big">${filtered.length}</div></div>
      <div class="tbox"><div class="lbl">Rata-Rata Band</div><div class="big">${esc(avgBand)}</div></div>
      <div class="tbox"><div class="lbl">Filter</div><div class="row" style="margin-top:4px;gap:6px">
        <button type="button" class="${histFilter === 'all' ? 'p' : ''}" data-hf="all" style="padding:4px 10px;font-size:12px">Semua</button>
        <button type="button" class="${histFilter === 'speaking' ? 'p' : ''}" data-hf="speaking" style="padding:4px 10px;font-size:12px">Speaking</button>
        <button type="button" class="${histFilter === 'writing' ? 'p' : ''}" data-hf="writing" style="padding:4px 10px;font-size:12px">Writing</button>
      </div></div>
    </div>`;

    const itemsHtml =
      filtered
        .map((x) => {
          const typeLabel = x.type === 'writing' ? 'Writing' : 'Speaking';
          const dt = new Date(x.date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
          return `<button type="button" class="hist-item" data-hid="${esc(x.id)}">
            <div style="min-width:0;flex:1">
              <div class="row" style="gap:6px">
                <b>${esc(typeLabel)} · ${esc(x.part)}</b>
                ${x.topic ? `<span class="pill">${esc(x.topic)}</span>` : ''}
                ${x.hasAudio ? '<span class="pill">Audio</span>' : ''}
              </div>
              <div class="m" style="margin-top:3px">${esc(dt)}${x.model ? ` · ${esc(x.model)}` : ''}</div>
              <div class="hist-q">${esc(x.question || '')}</div>
            </div>
            <div class="hist-band"><span class="lbl">Band</span><span class="val">${esc(x.result?.overall ?? '-')}</span></div>
          </button>`;
        })
        .join('') || '<div class="card m">Belum ada riwayat untuk filter ini.</div>';

    $('histList').innerHTML = statsHtml + itemsHtml;
    $('histList').querySelectorAll('[data-hf]').forEach((btn) => {
      btn.onclick = () => {
        histFilter = btn.dataset.hf;
        renderList();
      };
    });
    $('histList').querySelectorAll('[data-hid]').forEach((btn) => {
      btn.onclick = () => openDetail(Number(btn.dataset.hid));
    });
  }

  function openDetail(id) {
    const item = histData.find((x) => Number(x.id) === id);
    if (!item) return;

    $('histList').hidden = true;
    $('histDetail').hidden = false;

    const isFull = Boolean(item.result?.partBreakdown);
    const reportHtml = isFull
      ? renderOverallReport(item.result, { reportDate: item.date })
      : renderReviewCard(item.result, `${item.part}${item.topic ? ` · ${item.topic}` : ''}`, {
          modeLabel: item.type === 'writing' ? 'IELTS Writing Assessment' : 'IELTS Speaking Assessment',
          questionText: item.question,
          candidateText: item.response,
          visual: item.visual,
          sourceLabel: item.sourceLabel,
          groundingSources: item.groundingSources,
          reportDate: item.date,
        });

    $('histDetail').innerHTML = `<div class="row-between no-print" style="margin-bottom:8px">
      <button type="button" id="histBack">← Kembali ke Riwayat</button>
      <div class="row">
        <button type="button" class="p" id="histRetest">Retest Soal yang Sama</button>
        <button type="button" id="histPrint">Print / Simpan PDF</button>
        <button type="button" class="ghost del" id="histDel">Hapus</button>
      </div>
    </div>${reportHtml}`;

    $('histBack').onclick = () => {
      $('histDetail').hidden = true;
      $('histList').hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    $('histRetest').onclick = () => onRetest(item);
    $('histPrint').onclick = () => window.print();
    $('histDel').onclick = async () => {
      if (!confirm('Hapus riwayat tes ini?')) return;
      const res = await api.deleteHistory(item.id);
      if (res.ok) {
        histData = histData.filter((x) => Number(x.id) !== id);
        $('histDetail').hidden = true;
        $('histList').hidden = false;
        renderList();
      }
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function load() {
    $('histDetail').hidden = true;
    $('histList').hidden = false;
    $('histList').innerHTML = '<div class="card">Memuat riwayat tes...</div>';
    try {
      histData = await api.getHistory();
      renderList();
    } catch (e) {
      $('histList').innerHTML = `<div class="card del">Gagal memuat riwayat: ${esc(e.message)}</div>`;
    }
  }

  return { load };
}
