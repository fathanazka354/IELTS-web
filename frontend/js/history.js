import { $, esc } from './utils.js';
import { api } from './api.js';
import { renderReviewCard, renderOverallReport } from './report.js';
import { icon, loadingCardHtml } from './ui.js';

export function createHistoryModule(onRetest, onRouteChange = () => {}) {
  let histData = [];
  let histFilter = 'all';
  let activeDetailId = null;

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
        onRouteChange({ tab: 'history', filter: histFilter, detailId: null }, { replace: true });
        renderList();
      };
    });
    $('histList').querySelectorAll('[data-hid]').forEach((btn) => {
      btn.onclick = () => openDetail(Number(btn.dataset.hid));
    });
  }

  function showListView({ skipHistory = false, replace = false } = {}) {
    activeDetailId = null;
    $('histDetail').hidden = true;
    $('histList').hidden = false;
    if (!skipHistory) {
      onRouteChange({ tab: 'history', filter: histFilter, detailId: null }, { replace });
    }
  }

  function openDetail(id, { skipHistory = false } = {}) {
    const item = histData.find((x) => Number(x.id) === id);
    if (!item) return false;

    activeDetailId = Number(item.id);
    if (!skipHistory) {
      onRouteChange({ tab: 'history', filter: histFilter, detailId: activeDetailId }, { replace: false });
    }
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
      <button type="button" id="histBack">${icon('arrow-left', 15)} Kembali ke Riwayat</button>
      <div class="row">
        <button type="button" class="p" id="histRetest">${icon('rotate-ccw', 15)} Retest Soal yang Sama</button>
        <button type="button" id="histPrint">${icon('printer', 15)} Print / Simpan PDF</button>
        <button type="button" class="ghost del" id="histDel">${icon('trash', 15)} Hapus</button>
      </div>
    </div>${reportHtml}`;

    $('histBack').onclick = () => {
      showListView();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    $('histRetest').onclick = () => onRetest(item);
    $('histPrint').onclick = () => window.print();
    $('histDel').onclick = async () => {
      if (!confirm('Hapus riwayat tes ini?')) return;
      const res = await api.deleteHistory(item.id);
      if (res.ok) {
        histData = histData.filter((x) => Number(x.id) !== id);
        showListView({ replace: true });
        renderList();
      }
    };
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return true;
  }

  function syncFromRoute({ filter, detailId } = {}) {
    if (filter && ['all', 'speaking', 'writing'].includes(filter)) {
      histFilter = filter;
    }
    renderList();
    if (detailId) {
      const opened = openDetail(Number(detailId), { skipHistory: true });
      if (!opened) {
        showListView({ replace: true });
      }
    } else {
      showListView({ skipHistory: true });
    }
  }

  async function load({ filter, detailId } = {}) {
    if (filter && ['all', 'speaking', 'writing'].includes(filter)) {
      histFilter = filter;
    }
    activeDetailId = detailId ? Number(detailId) : null;
    $('histDetail').hidden = true;
    $('histList').hidden = false;
    $('histList').innerHTML = loadingCardHtml('Memuat riwayat tes...', 'Mengambil data sesi latihan dan simulasi tersimpan.');
    try {
      histData = await api.getHistory();
      renderList();
      if (activeDetailId) {
        const opened = openDetail(activeDetailId, { skipHistory: true });
        if (!opened) {
          showListView({ replace: true });
        }
      }
    } catch (e) {
      $('histList').innerHTML = `<div class="card del">Gagal memuat riwayat: ${esc(e.message)}</div>`;
    }
  }

  return {
    load,
    syncFromRoute,
    hasLoaded: () => histData.length > 0,
    getRouteState: () => ({ filter: histFilter, detailId: activeDetailId }),
  };
}
