/**
 * CourtSide Radar - 纯原生交互式 SVG 历史成交价图表引擎（零外部依赖，离线秒开）
 */
(function (global) {
  function renderPriceHistoryChart(container, card, stats, platforms) {
    if (!container) return;
    const sales = (stats && stats.sales) || [];
    if (!sales.length) {
      container.innerHTML = `<div class="empty-chart">暂无历史成交记录，点击右上角「录入成交价」添加数据</div>`;
      return;
    }

    const width = 760;
    const height = 270;
    const pad = { top: 24, right: 24, bottom: 38, left: 68 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const prices = sales.map((s) => s.effectiveCny);
    const refTarget = Number(card.targetPriceCny) || stats.trimmedMedian;
    const allVals = [...prices, stats.trimmedMedian, refTarget].filter((v) => v > 0);
    const rawMin = Math.min(...allVals);
    const rawMax = Math.max(...allVals);
    const span = Math.max(rawMax - rawMin, rawMax * 0.18, 100);
    const minY = Math.max(0, Math.floor((rawMin - span * 0.16) / 50) * 50);
    const maxY = Math.ceil((rawMax + span * 0.16) / 50) * 50;

    const times = sales.map((s) => new Date(s.date).getTime());
    const minT = Math.min(...times);
    const maxT = Math.max(...times);
    const timeSpan = Math.max(maxT - minT, 86400000);

    const xOf = (t) => pad.left + ((t - minT) / timeSpan) * plotW;
    const yOf = (p) => pad.top + plotH - ((p - minY) / Math.max(maxY - minY, 1)) * plotH;

    // Y轴网格线 (5级)
    let gridLines = "";
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const val = Math.round(minY + ((maxY - minY) * i) / steps);
      const y = yOf(val);
      gridLines += `
        <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="rgba(148,163,184,0.14)" stroke-dasharray="3 3" />
        <text x="${pad.left - 10}" y="${y + 4}" text-anchor="end" fill="#94a3b8" font-size="11" font-variant-numeric="tabular-nums">¥${val.toLocaleString("zh-CN")}</text>
      `;
    }

    // X轴日期刻度
    let xTicks = "";
    const xCount = Math.min(5, sales.length);
    for (let i = 0; i < xCount; i++) {
      const t = minT + (timeSpan * i) / Math.max(xCount - 1, 1);
      const x = xOf(t);
      const label = new Date(t).toISOString().slice(5, 10);
      xTicks += `<text x="${x}" y="${height - 12}" text-anchor="middle" fill="#94a3b8" font-size="11">${label}</text>`;
    }

    // 趋势折线与面积
    const points = sales.map((s) => `${xOf(new Date(s.date).getTime()).toFixed(1)},${yOf(s.effectiveCny).toFixed(1)}`);
    const linePath = `M ${points.join(" L ")}`;
    const firstX = xOf(times[0]).toFixed(1);
    const lastX = xOf(times[times.length - 1]).toFixed(1);
    const bottomY = (pad.top + plotH).toFixed(1);
    const areaPath = `${linePath} L ${lastX},${bottomY} L ${firstX},${bottomY} Z`;

    // 中位数基线 & 目标入手线
    const medY = yOf(stats.trimmedMedian);
    const tgtY = yOf(refTarget);

    // 平台散点
    const circles = sales
      .map((s, idx) => {
        const cx = xOf(new Date(s.date).getTime()).toFixed(1);
        const cy = yOf(s.effectiveCny).toFixed(1);
        const plat = platforms[s.platform] || { name: s.platform, color: "#38bdf8" };
        return `
          <g class="chart-dot-group" data-idx="${idx}">
            <circle cx="${cx}" cy="${cy}" r="11" fill="transparent" class="chart-hit" />
            <circle cx="${cx}" cy="${cy}" r="5.2" fill="${plat.color}" stroke="#0b101b" stroke-width="2" class="chart-dot" />
          </g>
        `;
      })
      .join("");

    // 图例
    const usedPlatforms = [...new Set(sales.map((s) => s.platform))];
    const legendHtml = usedPlatforms
      .map((pid) => {
        const p = platforms[pid] || { name: pid, color: "#38bdf8" };
        return `<span class="chart-legend-item"><i style="background:${p.color}"></i>${p.name}</span>`;
      })
      .join("");

    container.innerHTML = `
      <div class="chart-wrapper">
        <div class="chart-legend-bar">
          <div class="chart-legend-left">${legendHtml}</div>
          <div class="chart-legend-right">
            <span class="chart-legend-item"><i class="dash-orange"></i>去极值中位数 ¥${stats.trimmedMedian.toLocaleString("zh-CN")}</span>
            <span class="chart-legend-item"><i class="dash-green"></i>目标捡漏线 ¥${refTarget.toLocaleString("zh-CN")}</span>
          </div>
        </div>
        <div class="chart-svg-box">
          <svg viewBox="0 0 ${width} ${height}" class="price-svg" preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#f97316" stop-opacity="0.26" />
                <stop offset="100%" stop-color="#f97316" stop-opacity="0.01" />
              </linearGradient>
            </defs>
            ${gridLines}
            ${xTicks}
            <path d="${areaPath}" fill="url(#areaGrad)" />
            <path d="${linePath}" fill="none" stroke="rgba(249,115,22,0.72)" stroke-width="2.2" stroke-linejoin="round" />
            <line x1="${pad.left}" y1="${medY}" x2="${width - pad.right}" y2="${medY}" stroke="#f97316" stroke-width="1.5" stroke-dasharray="6 4" />
            <line x1="${pad.left}" y1="${tgtY}" x2="${width - pad.right}" y2="${tgtY}" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 4" />
            ${circles}
          </svg>
          <div class="chart-tooltip" id="chartTooltip" style="display:none;"></div>
        </div>
      </div>
    `;

    // 绑定悬浮提示
    const tooltip = container.querySelector("#chartTooltip");
    const svgBox = container.querySelector(".chart-svg-box");
    container.querySelectorAll(".chart-dot-group").forEach((g) => {
      g.addEventListener("mouseenter", (e) => {
        const idx = Number(g.dataset.idx);
        const s = sales[idx];
        const plat = platforms[s.platform] || { name: s.platform, color: "#38bdf8" };
        const origText = s.currency === "USD" ? `（原价 $${s.originalPrice} USD）` : "";
        tooltip.innerHTML = `
          <div class="tt-date">${s.date} · <span style="color:${plat.color}">${plat.name}</span></div>
          <div class="tt-price">¥${s.effectiveCny.toLocaleString("zh-CN")} <small>${origText}</small></div>
          <div class="tt-note">${s.grade || card.grade} · ${s.note || "历史成交"}</div>
        `;
        tooltip.style.display = "block";
        const boxRect = svgBox.getBoundingClientRect();
        const relX = e.clientX - boxRect.left;
        const relY = e.clientY - boxRect.top;
        tooltip.style.left = Math.min(Math.max(12, relX + 14), boxRect.width - 230) + "px";
        tooltip.style.top = Math.max(8, relY - 68) + "px";
      });
      g.addEventListener("mouseleave", () => {
        tooltip.style.display = "none";
      });
    });
  }

  function renderGradeComparison(container, card) {
    if (!container || !card || !card.gradeRef) return;
    const entries = Object.entries(card.gradeRef);
    const maxVal = Math.max(...entries.map(([, v]) => v), 1);
    container.innerHTML = entries
      .map(([grade, price]) => {
        const pct = Math.max(8, Math.round((price / maxVal) * 100));
        const active = grade === card.grade ? "active" : "";
        return `
          <div class="grade-bar-row ${active}">
            <span class="grade-bar-label">${grade}${active ? " (当前)" : ""}</span>
            <div class="grade-bar-track">
              <div class="grade-bar-fill" style="width:${pct}%"></div>
            </div>
            <span class="grade-bar-price">¥${price.toLocaleString("zh-CN")}</span>
          </div>
        `;
      })
      .join("");
  }

  global.CardRadarCharts = {
    renderPriceHistoryChart,
    renderGradeComparison
  };
})(window);
