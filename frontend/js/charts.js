import { esc } from './utils.js';
import { icon } from './ui.js';

const CHART_COLORS = ['#1e3a5f', '#b45309', '#15803d', '#7c3aed', '#b91c1c', '#0369a1'];

function renderPieSvg(labels, vals, unit) {
  const total = vals.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) || 1;
  let angle = -Math.PI / 2;
  const cx = 105;
  const cy = 105;
  const r = 86;

  const slices = vals
    .map((v, i) => {
      const pct = Math.max(0, v) / total;
      const next = angle + pct * Math.PI * 2;
      const x1 = cx + r * Math.cos(angle);
      const y1 = cy + r * Math.sin(angle);
      const x2 = cx + r * Math.cos(next);
      const y2 = cy + r * Math.sin(next);
      const large = pct > 0.5 ? 1 : 0;
      const d =
        pct >= 0.999
          ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
          : `M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
      angle = next;
      return `<path d="${d}" fill="${CHART_COLORS[i % CHART_COLORS.length]}" stroke="#fff" stroke-width="1.5"/>`;
    })
    .join('');

  const leg = labels
    .map(
      (lb, i) =>
        `<tr><td><span class="chart-dot" style="background:${CHART_COLORS[i % CHART_COLORS.length]};margin-right:6px"></span>${esc(lb)}</td><td class="num">${esc(vals[i])}${unit ? esc(unit) : '%'}</td></tr>`
    )
    .join('');

  return `<div class="row" style="align-items:center;justify-content:center;gap:20px">
    <svg viewBox="0 0 210 210" style="width:200px;height:200px;flex-shrink:0">${slices}</svg>
    <table class="rpt-tbl" style="width:auto;min-width:220px"><thead><tr><th>Category</th><th style="text-align:center">Value</th></tr></thead><tbody>${leg}</tbody></table>
  </div>`;
}

function renderCartesianSvg(type, labels, series) {
  const allVals = series.flatMap((s) => (s.values || []).map(Number)).filter(Number.isFinite);
  const maxV = Math.max(1, ...allVals);
  const minV = Math.min(0, ...allVals);
  const span = maxV - minV || 1;
  const W = 640;
  const H = 270;
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 44;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const yOf = (v) => padT + plotH - ((v - minV) / span) * plotH;

  let grid = '';
  for (let g = 0; g <= 4; g++) {
    const val = minV + (span * g) / 4;
    const y = yOf(val);
    grid += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#cbd5e1" stroke-dasharray="3,3"/>`;
    grid += `<text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#64748b">${Number(val.toFixed(1))}</text>`;
  }

  const axes = `<line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#64748b"/><line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#64748b"/>`;
  let shapes = '';
  let xLbls = '';

  if (type === 'line') {
    const stepX = labels.length > 1 ? plotW / (labels.length - 1) : 0;
    labels.forEach((lb, i) => {
      const x = labels.length > 1 ? padL + i * stepX : padL + plotW / 2;
      xLbls += `<text x="${x.toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="11" fill="#475569">${esc(lb)}</text>`;
    });
    series.forEach((s, si) => {
      const col = CHART_COLORS[si % CHART_COLORS.length];
      const pts = (s.values || []).map((v, i) => {
        const x = labels.length > 1 ? padL + i * stepX : padL + plotW / 2;
        return `${x.toFixed(1)},${yOf(Number(v) || 0).toFixed(1)}`;
      });
      shapes += `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${pts.join(' ')}"/>`;
      pts.forEach((pt, i) => {
        const [cx, cy] = pt.split(',');
        shapes += `<circle cx="${cx}" cy="${cy}" r="3.8" fill="${col}" stroke="#fff" stroke-width="1.2"/>`;
        shapes += `<text x="${cx}" y="${(Number(cy) - 7).toFixed(1)}" text-anchor="middle" font-size="10" fill="${col}">${esc((s.values || [])[i])}</text>`;
      });
    });
  } else {
    const grpW = plotW / labels.length;
    const barW = Math.min(28, (grpW * 0.72) / series.length);
    const totalGrp = barW * series.length;
    const baseY = yOf(0);

    labels.forEach((lb, i) => {
      const gx = padL + i * grpW + (grpW - totalGrp) / 2;
      xLbls += `<text x="${(padL + i * grpW + grpW / 2).toFixed(1)}" y="${H - 16}" text-anchor="middle" font-size="11" fill="#475569">${esc(lb)}</text>`;
      series.forEach((s, si) => {
        const val = Number((s.values || [])[i]) || 0;
        const col = CHART_COLORS[si % CHART_COLORS.length];
        const y = yOf(val);
        const h = Math.max(1, Math.abs(baseY - y));
        const x = gx + si * barW;
        shapes += `<rect x="${x.toFixed(1)}" y="${Math.min(y, baseY).toFixed(1)}" width="${(barW - 2).toFixed(1)}" height="${h.toFixed(1)}" fill="${col}" rx="2"/>`;
        shapes += `<text x="${(x + (barW - 2) / 2).toFixed(1)}" y="${(Math.min(y, baseY) - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#475569">${esc(val)}</text>`;
      });
    });
  }

  const legend =
    '<div class="chart-legend">' +
    series
      .map((s, si) => `<span class="chart-leg-item"><span class="chart-dot" style="background:${CHART_COLORS[si % CHART_COLORS.length]}"></span>${esc(s.name)}</span>`)
      .join('') +
    '</div>';

  return `<svg class="chart-svg" viewBox="0 0 ${W} ${H}">${grid}${axes}${shapes}${xLbls}</svg>${legend}`;
}

function renderSingleVisualBody(visual) {
  const type = (visual.type || 'table').toLowerCase();
  const labels = Array.isArray(visual.labels) ? visual.labels : [];
  const series = Array.isArray(visual.series) ? visual.series : [];
  const steps = Array.isArray(visual.steps) ? visual.steps : [];

  if (type === 'map' && (Array.isArray(visual.beforeFeatures) || Array.isArray(visual.afterFeatures))) {
    const beforeItems = (visual.beforeFeatures || []).map((f) => `<li>${esc(f)}</li>`).join('') || '<li>-</li>';
    const afterItems = (visual.afterFeatures || []).map((f) => `<li>${esc(f)}</li>`).join('') || '<li>-</li>';
    return `<div class="rpt-cols" style="margin-top:8px">
      <div class="proc-step"><b>${esc(visual.beforeLabel || 'Before')}</b><ul class="rpt-list">${beforeItems}</ul></div>
      <div class="proc-step"><b>${esc(visual.afterLabel || 'After')}</b><ul class="rpt-list">${afterItems}</ul></div>
    </div>`;
  }
  if (type === 'mixed' && Array.isArray(visual.charts) && visual.charts.length) {
    return visual.charts
      .map((sub) => {
        const subBody = renderSingleVisualBody(sub);
        if (!subBody) return '';
        return `<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--b-soft)">
          ${sub.title ? `<div class="chart-title" style="font-size:13px">${esc(sub.title)}</div>` : ''}
          ${sub.unit ? `<div class="chart-unit">Unit: ${esc(sub.unit)}</div>` : ''}
          ${subBody}
        </div>`;
      })
      .join('');
  }
  if (type === 'process' && steps.length) {
    return (
      '<div class="proc-flow">' +
      steps
        .map(
          (st, i) =>
            `<div class="proc-step"><b>Stage ${i + 1}</b><div style="margin-top:2px">${esc(st)}</div></div>${i < steps.length - 1 ? `<span class="proc-arr">${icon('arrow-right', 15)}</span>` : ''}`
        )
        .join('') +
      '</div>'
    );
  }
  if (type === 'pie' && labels.length && series[0]?.values?.length) {
    return renderPieSvg(labels, series[0].values.map(Number), visual.unit);
  }
  if ((type === 'line' || type === 'bar') && labels.length && series.length) {
    return renderCartesianSvg(type, labels, series);
  }
  if (labels.length && series.length) {
    const hdrs = `<tr><th>Category</th>${series.map((s) => `<th style="text-align:center">${esc(s.name)}</th>`).join('')}</tr>`;
    const rows = labels
      .map(
        (lb, i) =>
          `<tr><td><b>${esc(lb)}</b></td>${series.map((s) => `<td class="num">${esc((s.values || [])[i] ?? '-')}</td>`).join('')}</tr>`
      )
      .join('');
    return `<table class="rpt-tbl"><thead>${hdrs}</thead><tbody>${rows}</tbody></table>`;
  }
  return '';
}

export function renderTask1Visual(visual, sourceLabel, groundingSources, uploadedDataUrl) {
  if (uploadedDataUrl) {
    return `<div class="chart-box"><div class="chart-title">Uploaded Task 1 Chart / Diagram</div><img src="${esc(uploadedDataUrl)}" class="wr-img-prev" alt="Task 1 chart"></div>`;
  }
  if (!visual || typeof visual !== 'object') return '';

  const body = renderSingleVisualBody(visual);
  if (!body) return '';

  const links = (groundingSources || [])
    .filter((g) => g?.uri)
    .map((g) => `<a href="${esc(g.uri)}" target="_blank" rel="noopener noreferrer">${esc(g.title || g.uri)}</a>`)
    .join(' · ');

  const srcText = links
    ? `<span><b>Sumber Terverifikasi:</b> ${sourceLabel ? `${esc(sourceLabel)} — ` : ''}${links}</span>`
    : visual.reconstructed
      ? `<span><b>Sumber Grafik:</b> Direkonstruksi otomatis dari gambar yang Anda upload (teks soal dipisah di atas)</span>`
      : `<span><b>Sumber Data:</b> ${sourceLabel ? `${esc(sourceLabel)} (data simulasi/AI)` : 'Simulasi data latihan (AI)'}</span>`;

  return `<div class="chart-box">
    ${visual.title ? `<div class="chart-title">${esc(visual.title)}</div>` : ''}
    ${visual.unit ? `<div class="chart-unit">Unit: ${esc(visual.unit)}</div>` : ''}
    ${body}
    <div class="chart-src">${srcText}</div>
  </div>`;
}
