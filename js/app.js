/**
 * CourtSide Radar - 主应用控制器
 */
(function (global) {
  const Storage = global.CardRadarStorage;
  const Engine = global.CardRadarEngine;
  const Charts = global.CardRadarCharts;
  const Notifier = global.CardRadarNotifier;
  const Seed = global.CardRadarSeed;

  let state = Storage.loadState();
  let ui = {
    tab: "radar", // radar | comps | parser | watchlist | settings
    playerFilter: "all", // all | spurs | jordan | kobe | ...
    gradeFilter: "all", // all | raw | graded | PSA 10 | PSA 9 | BGS 9.5
    categoryFilter: "all", // all | rc | parallel | insert | auto | base
    platformFilter: "all",
    onlyDeals: false,
    searchQuery: "",
    selectedCardId: state.cards[0] ? state.cards[0].id : null,
    simCursor: 0,
    parserInput: {
      title: "",
      desc: "",
      price: ""
    },
    parserResult: null
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, type = "info") {
    const container = document.getElementById("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type === "success" ? "toast-success" : type === "danger" ? "toast-danger" : ""}`;
    el.innerHTML = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 4200);
  }

  function persist() {
    Storage.saveState(state);
    updateSidebarBadges();
  }

  function getPlayerById(id) {
    return state.players.find((p) => p.id === id) || { shortZh: id, nameZh: id, color: "#94a3b8", team: "" };
  }

  function getEvaluatedListings() {
    return state.listings
      .filter((l) => l.status !== "ignored")
      .map((l) => Engine.evaluateListing(l, state.cards, state.sales, state.settings, state.noiseRules));
  }

  function applyTheme() {
    document.body.classList.toggle("theme-light", state.settings.theme === "light");
  }

  function updateSidebarBadges() {
    const evaluated = getEvaluatedListings();
    const dealCount = evaluated.filter((x) => x.isDeal).length;
    const badge = document.getElementById("navDealCount");
    if (badge) badge.textContent = String(dealCount);

    const fxEl = document.getElementById("sidebarFx");
    if (fxEl) fxEl.textContent = Number(state.settings.fxRate).toFixed(2);

    const rosterEl = document.getElementById("sidebarRoster");
    if (rosterEl) {
      rosterEl.innerHTML = state.players
        .map(
          (p) => `
          <span class="roster-chip" data-roster-player="${p.id}" title="筛选 ${p.nameZh}">
            <span class="roster-dot" style="background:${p.color}"></span>
            ${esc(p.shortZh)}
          </span>
        `
        )
        .join("");
      rosterEl.querySelectorAll("[data-roster-player]").forEach((chip) => {
        chip.addEventListener("click", () => {
          ui.playerFilter = chip.dataset.rosterPlayer;
          if (ui.tab !== "radar" && ui.tab !== "comps") ui.tab = "radar";
          render();
        });
      });
    }

    document.querySelectorAll("#navMenu .nav-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === ui.tab);
    });
  }

  function playerFilterMatches(playerId) {
    if (ui.playerFilter === "all") return true;
    if (ui.playerFilter === "spurs") {
      return ["duncan", "ginobili", "parker", "kawhi"].includes(playerId);
    }
    return playerId === ui.playerFilter;
  }

  function gradeFilterMatches(card) {
    if (!card || ui.gradeFilter === "all") return true;
    const isRaw = card.isRaw || String(card.grade || "").includes("Raw");
    if (ui.gradeFilter === "raw") return isRaw;
    if (ui.gradeFilter === "graded") return !isRaw;
    return card.grade === ui.gradeFilter;
  }

  function categoryFilterMatches(card) {
    if (!card || ui.categoryFilter === "all") return true;
    return card.category === ui.categoryFilter;
  }

  function renderGradeBadge(grade) {
    const g = String(grade || "");
    if (g.includes("Raw")) return `<span class="tag tag-raw">🃏 ${esc(g)}</span>`;
    if (g === "PSA 10") return `<span class="tag tag-psa10">⭐ ${esc(g)}</span>`;
    return `<span class="tag tag-grade">${esc(g)}</span>`;
  }

  function renderCategoryBadge(category) {
    const map = Seed.CARD_CATEGORIES || {};
    const cat = map[category];
    if (!cat || category === "all") return "";
    return `<span class="tag tag-cat">${esc(cat.label)}</span>`;
  }

  function renderGradeAndCategoryPills(showCategory = true) {
    const grades = [
      { id: "all", label: "全部品相" },
      { id: "raw", label: "🃏 仅看裸卡 (Raw)" },
      { id: "graded", label: "🛡️ 仅看评级卡" },
      { id: "PSA 10", label: "PSA 10" },
      { id: "PSA 9", label: "PSA 9" },
      { id: "BGS 9.5", label: "BGS 9.5" }
    ];
    const cats = Object.values(Seed.CARD_CATEGORIES || {});
    return `
      <div class="pill-row">
        ${grades
          .map(
            (g) => `<button class="pill ${ui.gradeFilter === g.id ? "active" : ""}" data-gfilter="${g.id}">${esc(g.label)}</button>`
          )
          .join("")}
        ${
          showCategory
            ? `<span style="color:var(--border-strong);margin:0 2px;">|</span>` +
              cats
                .map(
                  (c) => `<button class="pill ${ui.categoryFilter === c.id ? "active" : ""}" data-cfilter="${c.id}">${esc(c.label)}</button>`
                )
                .join("")
            : ""
        }
      </div>
    `;
  }

  function renderPlayerPills() {
    return `
      <div class="pill-row">
        <button class="pill ${ui.playerFilter === "all" ? "active" : ""}" data-pfilter="all">全部球星 (7)</button>
        <button class="pill spurs-pill ${ui.playerFilter === "spurs" ? "active" : ""}" data-pfilter="spurs">🖤 马刺系 (GDP + 小卡)</button>
        ${state.players
          .map(
            (p) => `
            <button class="pill ${ui.playerFilter === p.id ? "active" : ""}" data-pfilter="${p.id}">
              <span class="roster-dot" style="background:${p.color}"></span>${esc(p.shortZh)}
            </button>
          `
          )
          .join("")}
      </div>
    `;
  }

  function bindPlayerPills(root) {
    root.querySelectorAll("[data-pfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.playerFilter = btn.dataset.pfilter;
        render();
      });
    });
    root.querySelectorAll("[data-gfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.gradeFilter = btn.dataset.gfilter;
        render();
      });
    });
    root.querySelectorAll("[data-cfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.categoryFilter = btn.dataset.cfilter;
        render();
      });
    });
  }

  // ==================== 视图 1：闲鱼捡漏雷达 ====================
  function renderRadarView() {
    const allEval = getEvaluatedListings();
    const totalDeals = allEval.filter((e) => e.isDeal).length;
    const totalSteals = allEval.filter((e) => e.dealTier === "steal").length;
    const blockedCount = allEval.filter((e) => e.noise.isBlocked).length;
    const watchedCards = state.cards.filter((c) => c.watchEnabled).length;
    const rawCardCount = state.cards.filter((c) => c.isRaw || String(c.grade || "").includes("Raw")).length;
    const gradedCardCount = state.cards.length - rawCardCount;

    const filtered = allEval
      .filter((e) => {
        if (e.card && !playerFilterMatches(e.card.playerId)) return false;
        if (e.card && !gradeFilterMatches(e.card)) return false;
        if (ui.platformFilter !== "all" && e.listing.platform !== ui.platformFilter) return false;
        if (ui.onlyDeals && !e.isDeal) return false;
        if (state.settings.hideBlockedNoise && e.noise.isBlocked) return false;
        if (ui.searchQuery.trim()) {
          const q = ui.searchQuery.trim().toLowerCase();
          const hay = `${e.listing.title} ${e.listing.description} ${e.card ? e.card.setName : ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        // 排序：真捡漏优先 -> 折扣大优先 -> 噪音置底
        if (a.noise.isBlocked !== b.noise.isBlocked) return a.noise.isBlocked ? 1 : -1;
        if (a.isDeal !== b.isDeal) return a.isDeal ? -1 : 1;
        return b.discountPct - a.discountPct;
      });

    const pctThreshold = Math.round((Number(state.settings.globalAlertRatio) || 1.0) * 100);

    const cardsHtml = filtered.length
      ? filtered
          .map((item) => {
            const l = item.listing;
            const c = item.card;
            const player = c ? getPlayerById(c.playerId) : null;
            const plat = Seed.PLATFORMS[l.platform] || { name: l.platform };
            const platClass = l.platform === "xianyu" ? "tag-xianyu" : l.platform === "cardhobby" ? "tag-cardhobby" : "tag-ebay";

            let statusTag = `<span class="tag tag-grade">略高于均价</span>`;
            if (item.dealTier === "blocked") {
              statusTag = `<span class="tag tag-blocked">⛔ 已拦截噪音</span>`;
            } else if (item.dealTier === "steal") {
              statusTag = `<span class="tag tag-steal">🔥 强力捡漏 (-${item.discountPct}%)</span>`;
            } else if (item.dealTier === "good") {
              statusTag = `<span class="tag tag-good">🎯 命中提醒 (≤历史价 ${item.discountPct >= 0 ? `-${item.discountPct}%` : ""})</span>`;
            }

            const flagsHtml = item.noise.flags.length
              ? `<div class="noise-flags">
                  ${item.noise.flags
                    .map(
                      (f) =>
                        `<span class="tag ${f.level === "blocked" ? "tag-blocked" : "tag-warning"}" title="${esc(f.detail)}">⚠ ${esc(f.label)}：${esc(f.detail)}</span>`
                    )
                    .join("")}
                </div>`
              : "";

            const diffText =
              item.diffCny <= 0
                ? `<span class="discount-badge tag-steal">低于历史中位数 ¥${Math.abs(item.diffCny).toLocaleString("zh-CN")} (-${item.discountPct}%)</span>`
                : `<span class="discount-badge tag-grade">高于历史中位数 +¥${item.diffCny.toLocaleString("zh-CN")} (+${Math.abs(item.discountPct)}%)</span>`;

            return `
              <div class="deal-card tier-${item.dealTier}">
                <div>
                  <div class="deal-meta">
                    <span class="tag ${platClass}">${esc(plat.name)}</span>
                    ${statusTag}
                    ${c ? renderGradeBadge(c.grade) : ""}
                    ${c && c.isRookie ? `<span class="tag tag-rc">RC 新秀</span>` : ""}
                    <span class="text-muted">卖家：${esc(l.sellerName || "个人卖家")} (${esc(l.sellerCredit || "未知")})</span>
                    <span class="text-muted">· ${esc(l.listedAt || "刚刚")}</span>
                  </div>
                  <div class="deal-title">${esc(l.title)}</div>
                  <div class="deal-sub">${esc(l.description || "")}</div>
                  ${
                    c
                      ? `<div class="deal-match-line">
                          <span class="roster-dot" style="background:${player.color}"></span>
                          <strong>${esc(player.shortZh)}</strong>
                          <span>${esc(c.year)} ${esc(c.setName)} · ${esc(c.parallel)} ${esc(c.serial)}</span>
                          <span class="text-muted">| 样本 ${item.stats.count} 笔</span>
                          ${
                            (c.isRaw || String(c.grade).includes("Raw")) && c.gradeRef && (c.gradeRef["PSA 10"] || c.gradeRef["PSA 9"] || c.gradeRef["BGS 9.5"])
                              ? `<span class="text-accent">| 送评参考：${c.gradeRef["PSA 10"] ? `PSA 10 约 ${Engine.formatCny(c.gradeRef["PSA 10"])}` : c.gradeRef["BGS 9.5"] ? `BGS 9.5 约 ${Engine.formatCny(c.gradeRef["BGS 9.5"])}` : `PSA 9 约 ${Engine.formatCny(c.gradeRef["PSA 9"])}`}</span>`
                              : ""
                          }
                        </div>`
                      : ""
                  }
                  ${flagsHtml}
                </div>
                <div class="deal-right">
                  <div class="price-block">
                    <div class="price-main ${item.isDeal ? "text-green" : item.noise.isBlocked ? "text-red" : ""}">
                      ${Engine.formatCny(l.effectivePriceCny)}
                    </div>
                    <div class="price-ref">
                      历史去极值中位数：<strong>${Engine.formatCny(item.median)}</strong>
                    </div>
                    ${item.noise.isBlocked ? `<span class="discount-badge tag-blocked">非真实成交价，已拦截</span>` : diffText}
                  </div>
                  <div class="deal-actions">
                    ${c ? `<button class="btn btn-sm" data-open-card="${c.id}">📈 历史走势</button>` : ""}
                    ${item.isDeal ? `<button class="btn btn-sm btn-green" data-push-deal="${l.id}">🔔 推送手机</button>` : ""}
                    ${l.url ? `<a class="btn btn-sm btn-primary" href="${esc(l.url)}" target="_blank" rel="noopener">直达查看 ↗</a>` : ""}
                    <button class="btn btn-sm" data-ignore-listing="${l.id}" title="忽略此条">✕</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">当前筛选条件下暂无上架线索。点击上方「模拟扫描新上架」或「录入闲鱼线索」测试捡漏提醒！</div>`;

    return `
      <div class="topbar">
        <div>
          <div class="page-title">🎯 闲鱼与多平台捡漏雷达</div>
          <div class="page-desc">实时比对全平台历史成交中位数，低于阈值自动高亮并支持手机强提醒，同时自动拦截引流价与复刻卡</div>
        </div>
        <div class="topbar-actions">
          <button class="btn btn-green" id="btnSimulateScan">📡 扫描新上架（触发演示）</button>
          <button class="btn btn-primary" id="btnAddListing">＋ 手动录入上架线索</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label"><span>命中捡漏提醒</span><span>🎯</span></div>
          <div class="kpi-value text-green">${totalDeals}</div>
          <div class="kpi-sub">其中低于均价 15%+ 强力捡漏 ${totalSteals} 条</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>已自动拦截噪音</span><span>🛡️</span></div>
          <div class="kpi-value text-red">${blockedCount}</div>
          <div class="kpi-sub">引流占位价 / DIY 复刻 / 异常低价</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>监控中全系列卡种</span><span>🃏</span></div>
          <div class="kpi-value text-accent">${watchedCards}</div>
          <div class="kpi-sub">含裸卡 ${rawCardCount} 款 + 评级卡 ${gradedCardCount} 款</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>当前触发门槛</span><span>⚖️</span></div>
          <div class="kpi-value">≤ ${pctThreshold}%</div>
          <div class="kpi-sub">${pctThreshold === 100 ? "等于或小于历史成交价即提醒" : `低于历史成交价 ${100 - pctThreshold}% 即提醒`}</div>
        </div>
      </div>

      <div class="filter-bar">
        ${renderPlayerPills()}
        ${renderGradeAndCategoryPills(false)}
        <div class="controls-row">
          <div class="control-group">
            <span>平台：</span>
            <select class="select" id="selPlatformFilter">
              <option value="all" ${ui.platformFilter === "all" ? "selected" : ""}>全部平台</option>
              <option value="xianyu" ${ui.platformFilter === "xianyu" ? "selected" : ""}>闲鱼</option>
              <option value="cardhobby" ${ui.platformFilter === "cardhobby" ? "selected" : ""}>卡淘 CardHobby</option>
              <option value="ebay" ${ui.platformFilter === "ebay" ? "selected" : ""}>eBay</option>
            </select>
            <input class="input" id="inpRadarSearch" placeholder="搜索卡名/年份/关键词..." value="${esc(ui.searchQuery)}" />
          </div>
          <div class="control-group">
            <span>提醒门槛：<strong>≤ ${pctThreshold}% 历史价</strong></span>
            <input type="range" id="rngThreshold" min="70" max="105" step="5" value="${pctThreshold}" />
            <label class="switch-label">
              <input type="checkbox" id="chkOnlyDeals" ${ui.onlyDeals ? "checked" : ""} /> 只看命中捡漏
            </label>
            <label class="switch-label">
              <input type="checkbox" id="chkHideNoise" ${state.settings.hideBlockedNoise ? "checked" : ""} /> 隐藏已拦截噪音
            </label>
          </div>
        </div>
      </div>

      <div class="deal-list">${cardsHtml}</div>
    `;
  }

  // ==================== 视图 2：全系列历史成交价 ====================
  function renderCompsView() {
    const filteredCards = state.cards.filter((c) => {
      if (!playerFilterMatches(c.playerId)) return false;
      if (!gradeFilterMatches(c)) return false;
      if (!categoryFilterMatches(c)) return false;
      if (ui.searchQuery.trim()) {
        const q = ui.searchQuery.trim().toLowerCase();
        const p = getPlayerById(c.playerId);
        const hay = `${p.shortZh} ${p.nameEn} ${c.year} ${c.brand} ${c.setName} ${c.parallel} ${c.grade}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filteredCards.find((c) => c.id === ui.selectedCardId) && filteredCards.length) {
      ui.selectedCardId = filteredCards[0].id;
    }
    const selectedCard = state.cards.find((c) => c.id === ui.selectedCardId) || null;
    const selectedStats = selectedCard ? Engine.computeCardStats(selectedCard, state.sales, state.settings) : null;

    const rowsHtml = filteredCards
      .map((c) => {
        const p = getPlayerById(c.playerId);
        const st = Engine.computeCardStats(c, state.sales, state.settings);
        const trendCls = st.trend30dPct > 0 ? "text-green" : st.trend30dPct < 0 ? "text-red" : "text-muted";
        const trendStr = st.trend30dPct > 0 ? `+${st.trend30dPct}%` : `${st.trend30dPct}%`;
        const ebayAvg = st.platformStats.ebay ? Engine.formatCny(st.platformStats.ebay.avg) : "-";
        const chAvg = st.platformStats.cardhobby ? Engine.formatCny(st.platformStats.cardhobby.avg) : "-";
        return `
          <tr class="${c.id === ui.selectedCardId ? "selected-row" : ""}" data-select-card="${c.id}">
            <td>
              <div style="display:flex;align-items:center;gap:7px;">
                <span class="roster-dot" style="background:${p.color}"></span>
                <strong>${esc(p.shortZh)}</strong>
              </div>
            </td>
            <td>
              <div><strong>${esc(c.year)} ${esc(c.setName)}</strong></div>
              <div class="text-muted" style="font-size:11.5px;">${esc(c.parallel)} ${esc(c.serial)} ${renderCategoryBadge(c.category)}</div>
            </td>
            <td>${renderGradeBadge(c.grade)}</td>
            <td><strong>${Engine.formatCny(st.trimmedMedian)}</strong></td>
            <td class="text-muted">${Engine.formatCny(st.minPrice)} ~ ${Engine.formatCny(st.maxPrice)}</td>
            <td>${ebayAvg}</td>
            <td>${chAvg}</td>
            <td class="${trendCls}"><strong>${trendStr}</strong></td>
            <td>${st.count} 笔</td>
            <td>
              <button class="btn btn-sm" data-open-card="${c.id}">详情</button>
            </td>
          </tr>
        `;
      })
      .join("");

    const detailPanelHtml = selectedCard
      ? `
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">
                📈 ${esc(getPlayerById(selectedCard.playerId).shortZh)} · ${esc(selectedCard.year)} ${esc(selectedCard.setName)}
                <span class="tag tag-grade" style="margin-left:6px;">${esc(selectedCard.grade)}</span>
              </div>
              <div class="text-muted" style="font-size:12px;margin-top:3px;">
                去极值中位数 <strong class="text-accent">${Engine.formatCny(selectedStats.trimmedMedian)}</strong> ·
                区间 ${Engine.formatCny(selectedStats.minPrice)} ~ ${Engine.formatCny(selectedStats.maxPrice)} ·
                共 ${selectedStats.count} 笔跨平台成交
              </div>
            </div>
            <div class="topbar-actions">
              <button class="btn btn-sm btn-primary" data-add-sale-for="${selectedCard.id}">＋ 录入真实成交价</button>
              <a class="btn btn-sm" href="https://130point.com/sales/" target="_blank" rel="noopener">查 130point ↗</a>
              <a class="btn btn-sm" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(selectedCard.searchKeywords[1] || selectedCard.setName)}&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener">查 eBay Sold ↗</a>
            </div>
          </div>

          <div id="compsMainChart"></div>

          <div class="two-col" style="margin-top:16px;">
            <div>
              <div style="font-size:13px;font-weight:600;margin-bottom:10px;">不同评级价格锚点参考（防裸卡误报）</div>
              <div id="compsGradeBars"></div>
            </div>
            <div>
              <div style="font-size:13px;font-weight:600;margin-bottom:10px;">最近成交明细（可随时新增）</div>
              <div class="table-wrap" style="max-height:190px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>日期</th><th>平台</th><th>折合人民币</th><th>备注</th></tr></thead>
                  <tbody>
                    ${selectedStats.sales
                      .slice()
                      .reverse()
                      .slice(0, 8)
                      .map((s) => {
                        const plat = Seed.PLATFORMS[s.platform] || { name: s.platform, color: "#94a3b8" };
                        return `<tr>
                          <td>${esc(s.date)}</td>
                          <td style="color:${plat.color};font-weight:600;">${esc(plat.name)}</td>
                          <td><strong>${Engine.formatCny(s.effectiveCny)}</strong>${s.currency === "USD" ? ` <small class="text-muted">($${s.originalPrice})</small>` : ""}</td>
                          <td class="text-muted">${esc(s.note || "")}</td>
                        </tr>`;
                      })
                      .join("")}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      `
      : "";

    return `
      <div class="topbar">
        <div>
          <div class="page-title">📊 全系列历史成交价数据库</div>
          <div class="page-desc">聚合 eBay / 130point / 卡淘 / PWCC 历史成交记录，点击任意球星卡查看跨平台走势与评级价差</div>
        </div>
        <div class="topbar-actions">
          <button class="btn btn-primary" id="btnAddNewCard">＋ 新增球星卡到监控库</button>
          <button class="btn" id="btnAddSaleGlobal">＋ 录入成交记录</button>
        </div>
      </div>

      <div class="filter-bar">
        ${renderPlayerPills()}
        ${renderGradeAndCategoryPills(true)}
        <div class="controls-row">
          <div class="control-group">
            <input class="input" style="min-width:260px;" id="inpCompsSearch" placeholder="按年份 / 系列 / 折射 / 裸卡 / 评级搜索..." value="${esc(ui.searchQuery)}" />
          </div>
          <div class="control-group">
            <label class="switch-label">
              <input type="checkbox" id="chkLandedCost" ${state.settings.includeLandedCost ? "checked" : ""} />
              海淘美元成交计入运费 (+¥${state.settings.intlShippingCny})
            </label>
          </div>
        </div>
      </div>

      ${detailPanelHtml}

      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">球星卡行情总览（共 ${filteredCards.length} 张）</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>球员</th>
                <th>年份与系列</th>
                <th>评级</th>
                <th>去极值中位数</th>
                <th>历史成交区间</th>
                <th>eBay 均价</th>
                <th>卡淘均价</th>
                <th>近期趋势</th>
                <th>样本量</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== 视图 3：闲鱼文案瞬时比价器 ====================
  function renderParserView() {
    const res = ui.parserResult;
    let resultHtml = `
      <div class="empty-state">
        在左侧粘贴任意闲鱼商品标题、描述和标价，或点击上方「填入测试样例」，系统将自动翻译球星卡黑话、过滤引流/DIY陷阱，并与历史成交中位数比价。
      </div>
    `;

    if (res) {
      const bm = res.bestMatch;
      let verdictClass = "verdict-fair";
      let verdictTitle = "🟡 未匹配到精确标准卡（请核对系列/评级或补充卡库）";
      let verdictSub = "建议前往「全系列历史成交价」新增此张卡后再进行比价。";

      if (bm.noise.isBlocked) {
        verdictClass = "verdict-blocked";
        verdictTitle = "⛔ 高危噪音拦截：不建议交易 / 非真实成交标价";
        verdictSub = bm.noise.flags.map((f) => `${f.label}（${f.detail}）`).join("；");
      } else if (bm.card) {
        if (bm.dealTier === "steal") {
          verdictClass = "verdict-steal";
          verdictTitle = `🔥 强烈建议捡漏！低于历史成交中位数 ${bm.discountPct}%（省 ¥${Math.abs(bm.diffCny).toLocaleString("zh-CN")}）`;
          verdictSub = `历史中位数 ¥${bm.median.toLocaleString("zh-CN")}，当前标价 ¥${bm.listing.effectivePriceCny.toLocaleString("zh-CN")}。请重点核实 PSA/BGS 官网编号与卖家芝麻信用！`;
        } else if (bm.dealTier === "good") {
          verdictClass = "verdict-good";
          verdictTitle = `🎯 命中入手区间！等于或低于历史成交中位数（-${bm.discountPct}%）`;
          verdictSub = `历史中位数 ¥${bm.median.toLocaleString("zh-CN")}，当前标价 ¥${bm.listing.effectivePriceCny.toLocaleString("zh-CN")}，可尝试直接沟通小刀包邮。`;
        } else {
          verdictClass = "verdict-fair";
          verdictTitle = `🔴 当前标价偏贵（高于历史中位数 +${Math.abs(bm.discountPct)}%）`;
          verdictSub = `历史中位数 ¥${bm.median.toLocaleString("zh-CN")}，建议还价至 ¥${Math.round(bm.median * 0.92).toLocaleString("zh-CN")} 左右或继续观望。`;
        }
      }

      resultHtml = `
        <div class="verdict-box ${verdictClass}">
          <div style="font-size:15px;font-weight:700;margin-bottom:5px;">${verdictTitle}</div>
          <div style="font-size:13px;opacity:0.92;">${esc(verdictSub)}</div>
        </div>

        <div class="panel" style="margin-bottom:12px;">
          <div style="font-size:13px;font-weight:700;margin-bottom:10px;">1. 黑话词典结构化提取结果</div>
          <div class="form-grid" style="font-size:13px;">
            <div><span class="text-muted">识别球星：</span><strong>${esc(res.extracted.player)}</strong></div>
            <div><span class="text-muted">识别年份：</span><strong>${esc(res.extracted.year)}</strong></div>
            <div><span class="text-muted">识别系列：</span><strong>${esc(res.extracted.series)}</strong></div>
            <div><span class="text-muted">版本折射：</span><strong>${esc(res.extracted.parallel)}</strong></div>
            <div><span class="text-muted">识别评级：</span><strong>${esc(res.extracted.grade)}</strong></div>
          </div>
          ${
            bm.noise.flags.length
              ? `<div class="noise-flags" style="margin-top:10px;">
                  ${bm.noise.flags
                    .map((f) => `<span class="tag ${f.level === "blocked" ? "tag-blocked" : "tag-warning"}">⚠ ${esc(f.label)}：${esc(f.detail)}</span>`)
                    .join("")}
                </div>`
              : `<div style="margin-top:10px;"><span class="tag tag-steal">✓ 未触发引流/复刻/瑕疵风险词</span></div>`
          }
        </div>

        ${
          bm.card
            ? `<div class="panel">
                <div style="font-size:13px;font-weight:700;margin-bottom:8px;">2. 最佳匹配标准卡与操作</div>
                <div style="font-size:14px;font-weight:600;">${esc(bm.card.year)} ${esc(bm.card.setName)} · ${esc(bm.card.parallel)} (${esc(bm.card.grade)})</div>
                <div class="text-muted" style="font-size:12.5px;margin:4px 0 12px;">
                  历史去极值中位数：<strong>${Engine.formatCny(bm.median)}</strong>（区间 ${Engine.formatCny(bm.stats.minPrice)} ~ ${Engine.formatCny(bm.stats.maxPrice)}）
                </div>
                <div class="topbar-actions">
                  <button class="btn btn-sm btn-primary" id="btnSaveParsedToRadar">＋ 加入捡漏雷达监控</button>
                  <button class="btn btn-sm" data-open-card="${bm.card.id}">📈 查看该卡历史走势</button>
                </div>
              </div>`
            : ""
        }
      `;
    }

    return `
      <div class="topbar">
        <div>
          <div class="page-title">⚡ 闲鱼文案瞬时比价与防坑解析器</div>
          <div class="page-desc">逛闲鱼看到心仪卡片不确定值不值？直接复制标题、描述和标价，1 秒完成黑话识别 + 防坑排查 + 历史价对标</div>
        </div>
        <div class="topbar-actions">
          <button class="btn btn-sm" data-sample="steal">样例1：小卡银折PSA9捡漏</button>
          <button class="btn btn-sm" data-sample="rawsteal">样例2：邓肯97 TC裸卡捡漏</button>
          <button class="btn btn-sm" data-sample="bait">样例3：乔丹1元引流陷阱</button>
          <button class="btn btn-sm" data-sample="diy">样例4：科比DIY复刻拦截</button>
        </div>
      </div>

      <div class="two-col">
        <div class="panel">
          <div class="panel-title" style="margin-bottom:12px;">粘贴闲鱼商品信息</div>
          <div class="field">
            <label>商品标题</label>
            <input class="input" id="inpParseTitle" placeholder="例如：回血出 2012 prizm 小卡 莱昂纳德 209 银折 psa9 保真" value="${esc(ui.parserInput.title)}" />
          </div>
          <div class="field">
            <label>商品正文描述（可选，用于识别引流价/瑕疵/DIY）</label>
            <textarea class="textarea" id="inpParseDesc" placeholder="粘贴闲鱼正文描述...">${esc(ui.parserInput.desc)}</textarea>
          </div>
          <div class="field">
            <label>卖家标价（人民币 ¥）</label>
            <input class="input" type="number" id="inpParsePrice" placeholder="例如：9800" value="${esc(ui.parserInput.price)}" />
          </div>
          <button class="btn btn-primary" style="width:100%;margin-top:6px;" id="btnRunParser">⚡ 立即解析并比对历史成交价</button>
        </div>

        <div>${resultHtml}</div>
      </div>
    `;
  }

  // ==================== 视图 4：预警规则与黑话库 ====================
  function renderWatchlistView() {
    const filteredWatch = state.cards.filter((c) => {
      if (!playerFilterMatches(c.playerId)) return false;
      if (!gradeFilterMatches(c)) return false;
      if (!categoryFilterMatches(c)) return false;
      if (ui.searchQuery.trim()) {
        const q = ui.searchQuery.trim().toLowerCase();
        const p = getPlayerById(c.playerId);
        const hay = `${p.shortZh} ${p.nameEn} ${c.year} ${c.brand} ${c.setName} ${c.parallel} ${c.grade}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const rows = filteredWatch
      .map((c) => {
        const p = getPlayerById(c.playerId);
        const st = Engine.computeCardStats(c, state.sales, state.settings);
        return `
          <tr>
            <td>
              <label class="switch-label">
                <input type="checkbox" data-toggle-watch="${c.id}" ${c.watchEnabled ? "checked" : ""} />
                <span>${c.watchEnabled ? "监控中" : "暂停"}</span>
              </label>
            </td>
            <td><strong>${esc(p.shortZh)}</strong></td>
            <td>${esc(c.year)} ${esc(c.setName)} · ${esc(c.parallel)} ${renderGradeBadge(c.grade)}</td>
            <td>${Engine.formatCny(st.trimmedMedian)}</td>
            <td>
              <input class="input" style="width:100px;padding:4px 8px;" type="number" data-edit-target="${c.id}" value="${c.targetPriceCny}" />
            </td>
            <td>
              <select class="select" style="padding:4px 8px;" data-edit-ratio="${c.id}">
                ${[1.0, 0.95, 0.9, 0.85, 0.8]
                  .map((r) => `<option value="${r}" ${Number(c.alertRatio) === r ? "selected" : ""}>≤ ${Math.round(r * 100)}% 历史价</option>`)
                  .join("")}
              </select>
            </td>
          </tr>
        `;
      })
      .join("");

    return `
      <div class="topbar">
        <div>
          <div class="page-title">🔔 自选预警规则与球星黑话词典</div>
          <div class="page-desc">精细控制每张裸卡与评级卡的监控开关与理想入手价（共 ${state.cards.length} 款），同时维护中英文黑话与噪音拦截词库</div>
        </div>
      </div>

      <div class="filter-bar">
        ${renderPlayerPills()}
        ${renderGradeAndCategoryPills(true)}
        <div class="controls-row">
          <div class="control-group">
            <input class="input" style="min-width:260px;" id="inpWatchSearch" placeholder="按卡名/年份/裸卡/PSA搜索..." value="${esc(ui.searchQuery)}" />
          </div>
          <div class="text-muted" style="font-size:12.5px;">当前显示 ${filteredWatch.length} / ${state.cards.length} 款</div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <div class="panel-title">单卡监控阈值设置（修改自动保存）</div>
        </div>
        <div class="table-wrap" style="max-height:480px;overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr><th>状态</th><th>球星</th><th>球星卡与评级</th><th>历史中位数</th><th>心理目标价(¥)</th><th>触发折扣阈值</th></tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>

      <div class="two-col">
        <div class="panel">
          <div class="panel-title" style="margin-bottom:10px;">7 大球星中英文黑话映射</div>
          <div style="display:flex;flex-direction:column;gap:8px;font-size:13px;">
            ${state.players
              .map(
                (p) => `
                <div style="padding:8px 10px;background:var(--bg);border:1px solid var(--border);border-radius:8px;">
                  <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
                    <span class="roster-dot" style="background:${p.color}"></span>
                    <strong>${esc(p.nameZh)} (${esc(p.nameEn)})</strong>
                  </div>
                  <div class="text-muted" style="font-size:12px;">匹配词：${esc(p.aliases.join(" / "))}</div>
                </div>
              `
              )
              .join("")}
          </div>
        </div>

        <div class="panel">
          <div class="panel-title" style="margin-bottom:10px;">闲鱼防误报拦截词库（逗号分隔，可自定义）</div>
          <div class="field">
            <label>引流占位关键词（命中直接拦截）</label>
            <textarea class="textarea" id="txtBaitKw">${esc(state.noiseRules.baitKeywords.join("，"))}</textarea>
          </div>
          <div class="field">
            <label>DIY / 复刻 / 周边拦截词（命中直接拦截）</label>
            <textarea class="textarea" id="txtFakeKw">${esc(state.noiseRules.fakeOrAccessoryKeywords.join("，"))}</textarea>
          </div>
          <div class="field">
            <label>品相瑕疵提示词（命中标黄预警）</label>
            <textarea class="textarea" id="txtDamageKw">${esc(state.noiseRules.damageKeywords.join("，"))}</textarea>
          </div>
          <button class="btn btn-primary" id="btnSaveNoiseRules">💾 保存拦截词库</button>
        </div>
      </div>
    `;
  }

  // ==================== 视图 5：推送通知与双端同步 ====================
  function renderSettingsView() {
    const s = state.settings;
    const ch = s.channels;
    const perm = "Notification" in window ? Notification.permission : "unsupported";

    return `
      <div class="topbar">
        <div>
          <div class="page-title">☁️ 实时推送通知与公司/家里双端同步</div>
          <div class="page-desc">配置手机强提醒渠道（Bark / 微信 / Telegram），以及 GitHub 中转站 + Google Drive 同步工作流</div>
        </div>
        <div class="topbar-actions">
          <button class="btn btn-green" id="btnTestAllNotify">🔔 发送测试提醒</button>
        </div>
      </div>

      <div class="two-col">
        <div class="panel">
          <div class="panel-title" style="margin-bottom:12px;">1. 手机与桌面实时提醒渠道</div>
          <div class="field">
            <label class="switch-label">
              <input type="checkbox" id="chkSound" ${s.soundEnabled ? "checked" : ""} /> 发现捡漏时播放提示音
            </label>
          </div>
          <div class="field">
            <label class="switch-label">
              <input type="checkbox" id="chkBrowserNotify" ${s.browserNotifyEnabled ? "checked" : ""} /> 开启浏览器桌面通知（当前权限：${perm}）
            </label>
            ${perm !== "granted" ? `<button class="btn btn-sm" style="width:fit-content;margin-top:4px;" id="btnReqNotifyPerm">授权桌面通知</button>` : ""}
          </div>
          <div class="field">
            <label>iOS Bark 推送地址（推荐，手机毫秒级强提醒）</label>
            <input class="input" id="inpBarkUrl" placeholder="例如：https://api.day.app/你的Key" value="${esc(ch.barkUrl)}" />
          </div>
          <div class="field">
            <label>Server酱 SendKey（微信公众号推送）</label>
            <input class="input" id="inpServerChan" placeholder="SCTxxxxxxxx" value="${esc(ch.serverChanKey)}" />
          </div>
          <div class="field">
            <label>企业微信机器人 Webhook</label>
            <input class="input" id="inpWecom" placeholder="https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=..." value="${esc(ch.wecomWebhook)}" />
          </div>
          <div class="field">
            <label>钉钉机器人 Webhook</label>
            <input class="input" id="inpDingtalk" placeholder="https://oapi.dingtalk.com/robot/send?access_token=..." value="${esc(ch.dingtalkWebhook)}" />
          </div>
          <div class="form-grid">
            <div class="field">
              <label>Telegram Bot Token</label>
              <input class="input" id="inpTgToken" placeholder="123456:ABC..." value="${esc(ch.telegramBotToken)}" />
            </div>
            <div class="field">
              <label>Telegram Chat ID</label>
              <input class="input" id="inpTgChat" placeholder="例如：987654321" value="${esc(ch.telegramChatId)}" />
            </div>
          </div>

          <div class="form-grid" style="margin-top:8px;">
            <div class="field">
              <label>USD/CNY 换算汇率</label>
              <input class="input" type="number" step="0.01" id="inpFxRate" value="${s.fxRate}" />
            </div>
            <div class="field">
              <label>海淘平均运费/转运（¥）</label>
              <input class="input" type="number" id="inpIntlShip" value="${s.intlShippingCny}" />
            </div>
          </div>
          <button class="btn btn-primary" id="btnSaveSettings">💾 保存推送与汇率设置</button>
        </div>

        <div>
          <div class="panel">
            <div class="panel-title" style="margin-bottom:10px;">2. 公司电脑 & 家里笔记本 · 双端数据同步</div>
            <p class="text-muted" style="font-size:12.5px;margin-bottom:12px;">
              你在网页中录入的自定义球星卡、真实成交价、预警阈值都可导出为 JSON 文件保存到项目目录的 <code>data/</code> 或 Google Drive，另一台电脑直接导入即可无缝衔接。
            </p>
            <div class="topbar-actions" style="margin-bottom:14px;">
              <button class="btn btn-primary" id="btnExportJson">⬇️ 导出完整数据备份 (.json)</button>
              <label class="btn" style="cursor:pointer;">
                ⬆️ 导入备份文件
                <input type="file" id="inpImportJson" accept=".json" style="display:none;" />
              </label>
              <button class="btn btn-danger" id="btnResetAll">重置初始数据</button>
            </div>

            <div class="field">
              <label>你的 GitHub 仓库地址 / 中转站地址（记录备忘）</label>
              <input class="input" id="inpGithubUrl" placeholder="例如：https://你的中转站域名/你的用户名/nba-card-radar.git" value="${esc(s.sync.githubRepoUrl)}" />
            </div>
            <div class="field">
              <label>本机 Google Drive 同步目录</label>
              <input class="input" id="inpGdrivePath" value="${esc(s.sync.googleDrivePath)}" />
            </div>
          </div>

          <div class="panel">
            <div class="panel-title" style="margin-bottom:8px;">3. 推荐双端协同命令（防冲突最佳实践）</div>
            <p class="text-muted" style="font-size:12px;margin-bottom:8px;">
              💡 <strong>黄金法则</strong>：代码修改通过 <strong>GitHub（含中转站）</strong>同步版本，防止公司与家里同时改文件损坏 <code>.git</code>；项目目录随时一键镜像备份到 <strong>Google Drive</strong>。
            </p>
            <div class="code-block">
# 1) 每天开工前（拉取另一台电脑的改动）
git pull origin main

# 2) 修改完代码/数据后一键推送到 GitHub 中转站
.\\scripts\\push-github.ps1 -Message "更新球星卡监控列表"

# 3) 一键安全备份到 Google Drive（自动排除 .git）
.\\scripts\\sync-to-gdrive.ps1
            </div>
          </div>
        </div>
      </div>
    `;
  }

  // ==================== 模态框：卡片详情 / 录入成交 / 新增卡片 / 录入线索 ====================
  function openModal(html) {
    const backdrop = document.getElementById("modalBackdrop");
    const content = document.getElementById("modalContent");
    content.innerHTML = html;
    backdrop.classList.add("open");
  }

  function closeModal() {
    document.getElementById("modalBackdrop").classList.remove("open");
  }

  function openCardDetailModal(cardId) {
    const card = state.cards.find((c) => c.id === cardId);
    if (!card) return;
    const p = getPlayerById(card.playerId);
    const stats = Engine.computeCardStats(card, state.sales, state.settings);

    openModal(`
      <div class="modal-header">
        <div>
          <div style="font-size:18px;font-weight:700;">
            ${esc(p.nameZh)} · ${esc(card.year)} ${esc(card.setName)}
            <span class="tag tag-grade">${esc(card.grade)}</span>
          </div>
          <div class="text-muted" style="font-size:12.5px;margin-top:3px;">
            ${esc(card.brand)} · ${esc(card.parallel)} ${esc(card.serial)} · 去极值中位数 <strong class="text-accent">${Engine.formatCny(stats.trimmedMedian)}</strong>
          </div>
        </div>
        <button class="btn btn-sm" id="btnCloseModal">✕ 关闭</button>
      </div>
      <div id="modalChartBox" style="margin-bottom:16px;"></div>
      <div style="font-size:13px;font-weight:700;margin-bottom:8px;">不同评级价值对比</div>
      <div id="modalGradeBars" style="margin-bottom:16px;"></div>
      <div class="topbar-actions">
        <button class="btn btn-primary btn-sm" id="btnModalAddSale">＋ 为此卡录入新成交价</button>
        <a class="btn btn-sm" href="https://www.goofish.com/search?q=${encodeURIComponent(card.searchKeywords[0] || card.setName)}" target="_blank" rel="noopener">去闲鱼搜此卡 ↗</a>
        <a class="btn btn-sm" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(card.searchKeywords[1] || card.setName)}&LH_Sold=1" target="_blank" rel="noopener">去 eBay 查已成交 ↗</a>
      </div>
    `);

    Charts.renderPriceHistoryChart(document.getElementById("modalChartBox"), card, stats, Seed.PLATFORMS);
    Charts.renderGradeComparison(document.getElementById("modalGradeBars"), card);
    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnModalAddSale").onclick = () => openAddSaleModal(card.id);
  }

  function openAddSaleModal(defaultCardId) {
    const today = new Date().toISOString().slice(0, 10);
    openModal(`
      <div class="modal-header">
        <div style="font-size:17px;font-weight:700;">＋ 录入真实历史成交记录</div>
        <button class="btn btn-sm" id="btnCloseModal">✕</button>
      </div>
      <div class="field">
        <label>选择球星卡</label>
        <select class="select" id="mSaleCard">
          ${state.cards
            .map(
              (c) =>
                `<option value="${c.id}" ${c.id === defaultCardId ? "selected" : ""}>[${esc(getPlayerById(c.playerId).shortZh)}] ${esc(c.year)} ${esc(c.setName)} (${esc(c.grade)})</option>`
            )
            .join("")}
        </select>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>成交平台</label>
          <select class="select" id="mSalePlat">
            <option value="cardhobby">卡淘 CardHobby (CNY)</option>
            <option value="ebay">eBay (USD)</option>
            <option value="point130">130point 议价成交 (USD)</option>
            <option value="xianyu">闲鱼 (CNY)</option>
            <option value="pwcc">Fanatics / PWCC (USD)</option>
            <option value="goldin">Goldin (USD)</option>
          </select>
        </div>
        <div class="field">
          <label>成交日期</label>
          <input class="input" type="date" id="mSaleDate" value="${today}" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>成交价格（按平台对应币种填写）</label>
          <input class="input" type="number" id="mSalePrice" placeholder="例如：2800 或 390" />
        </div>
        <div class="field">
          <label>备注（如：拍卖/一口价/带编码）</label>
          <input class="input" id="mSaleNote" placeholder="例如：卡淘周末拍成交" />
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:6px;" id="btnSubmitSale">保存成交记录并重算中位数</button>
    `);

    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnSubmitSale").onclick = () => {
      const cardId = document.getElementById("mSaleCard").value;
      const platform = document.getElementById("mSalePlat").value;
      const date = document.getElementById("mSaleDate").value || today;
      const rawPrice = Number(document.getElementById("mSalePrice").value);
      const note = document.getElementById("mSaleNote").value.trim() || "手动录入成交";
      if (!rawPrice || rawPrice <= 0) {
        showToast("请输入有效的成交价格", "danger");
        return;
      }
      const isUsd = Seed.PLATFORMS[platform] && Seed.PLATFORMS[platform].currency === "USD";
      const card = state.cards.find((c) => c.id === cardId);
      state.sales.push({
        id: "sale-" + Date.now(),
        cardId,
        platform,
        date,
        grade: card ? card.grade : "",
        currency: isUsd ? "USD" : "CNY",
        originalPrice: rawPrice,
        cnyPrice: isUsd ? Math.round(rawPrice * state.settings.fxRate) : rawPrice,
        note
      });
      persist();
      closeModal();
      showToast("已录入新成交记录，历史中位数已自动重算！", "success");
      render();
    };
  }

  function openAddCardModal() {
    openModal(`
      <div class="modal-header">
        <div style="font-size:17px;font-weight:700;">＋ 新增球星卡到监控库</div>
        <button class="btn btn-sm" id="btnCloseModal">✕</button>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>球员</label>
          <select class="select" id="mCardPlayer">
            ${state.players.map((p) => `<option value="${p.id}">${esc(p.nameZh)} (${esc(p.nameEn)})</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label>年份</label>
          <input class="input" id="mCardYear" placeholder="例如：2013-14" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>品牌</label>
          <input class="input" id="mCardBrand" placeholder="例如：Panini Prizm / Topps Chrome" />
        </div>
        <div class="field">
          <label>系列与卡号</label>
          <input class="input" id="mCardSet" placeholder="例如：Prizm #102" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>折射/版本</label>
          <input class="input" id="mCardParallel" placeholder="例如：Silver Prizm / Base / Auto" value="Base" />
        </div>
        <div class="field">
          <label>限编（可选）</label>
          <input class="input" id="mCardSerial" placeholder="例如：/99 或留空" />
        </div>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>目标评级</label>
          <select class="select" id="mCardGrade">
            <option value="PSA 10">PSA 10</option>
            <option value="PSA 9">PSA 9</option>
            <option value="BGS 9.5">BGS 9.5</option>
            <option value="PSA 8">PSA 8</option>
            <option value="Raw 裸卡">Raw 裸卡</option>
          </select>
        </div>
        <div class="field">
          <label>参考目标价（¥ 人民币）</label>
          <input class="input" type="number" id="mCardTarget" placeholder="例如：3500" />
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:6px;" id="btnSubmitCard">添加到监控卡库</button>
    `);

    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnSubmitCard").onclick = () => {
      const playerId = document.getElementById("mCardPlayer").value;
      const year = document.getElementById("mCardYear").value.trim() || "2023-24";
      const brand = document.getElementById("mCardBrand").value.trim() || "Panini";
      const setName = document.getElementById("mCardSet").value.trim();
      const parallel = document.getElementById("mCardParallel").value.trim() || "Base";
      const serial = document.getElementById("mCardSerial").value.trim();
      const grade = document.getElementById("mCardGrade").value;
      const targetPriceCny = Number(document.getElementById("mCardTarget").value) || 2000;
      if (!setName) {
        showToast("请填写系列与卡号", "danger");
        return;
      }
      const p = getPlayerById(playerId);
      const id = `custom-${Date.now()}`;
      const isRookie = /rc|rookie|新秀/i.test(setName);
      const isRaw = grade.includes("Raw");
      const category = isRookie ? "rc" : /auto|rpa|签|patch/i.test(`${setName} ${parallel}`) ? "auto" : /silver|ref|银|折/i.test(parallel) ? "parallel" : "base";
      state.cards.unshift({
        id,
        playerId,
        year,
        brand,
        setName,
        parallel,
        serial,
        category,
        grade,
        isRaw,
        isRookie,
        watchEnabled: true,
        alertRatio: 1.0,
        targetPriceCny,
        searchKeywords: [`${p.shortZh} ${year} ${setName} ${grade}`, `${p.nameEn} ${year} ${setName} ${grade}`],
        gradeRef: { [grade]: targetPriceCny }
      });
      ui.selectedCardId = id;
      persist();
      closeModal();
      showToast(`已新增 ${p.shortZh} · ${year} ${setName}`, "success");
      render();
    };
  }

  function openAddListingModal() {
    openModal(`
      <div class="modal-header">
        <div style="font-size:17px;font-weight:700;">＋ 手动录入闲鱼/多平台上架线索</div>
        <button class="btn btn-sm" id="btnCloseModal">✕</button>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>来源平台</label>
          <select class="select" id="mLstPlat">
            <option value="xianyu">闲鱼</option>
            <option value="cardhobby">卡淘 CardHobby</option>
            <option value="ebay">eBay</option>
          </select>
        </div>
        <div class="field">
          <label>对应监控球星卡</label>
          <select class="select" id="mLstCard">
            ${state.cards
              .map((c) => `<option value="${c.id}">[${esc(getPlayerById(c.playerId).shortZh)}] ${esc(c.year)} ${esc(c.setName)} (${esc(c.grade)})</option>`)
              .join("")}
          </select>
        </div>
      </div>
      <div class="field">
        <label>商品标题</label>
        <input class="input" id="mLstTitle" placeholder="粘贴卖家标题..." />
      </div>
      <div class="field">
        <label>商品描述</label>
        <textarea class="textarea" id="mLstDesc" placeholder="粘贴卖家描述，系统将自动进行防误报检查..."></textarea>
      </div>
      <div class="form-grid">
        <div class="field">
          <label>标价（人民币 ¥）</label>
          <input class="input" type="number" id="mLstPrice" placeholder="例如：2600" />
        </div>
        <div class="field">
          <label>商品链接（可选）</label>
          <input class="input" id="mLstUrl" placeholder="https://..." />
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:6px;" id="btnSubmitListing">加入雷达并检查是否触发捡漏提醒</button>
    `);

    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnSubmitListing").onclick = async () => {
      const platform = document.getElementById("mLstPlat").value;
      const cardId = document.getElementById("mLstCard").value;
      const title = document.getElementById("mLstTitle").value.trim();
      const description = document.getElementById("mLstDesc").value.trim();
      const priceCny = Number(document.getElementById("mLstPrice").value);
      const url = document.getElementById("mLstUrl").value.trim();
      if (!title || !priceCny) {
        showToast("请填写标题和有效标价", "danger");
        return;
      }
      const newListing = {
        id: "lst-" + Date.now(),
        platform,
        cardId,
        title,
        description,
        priceCny,
        currency: "CNY",
        originalPrice: priceCny,
        sellerName: "手动录入",
        sellerCredit: "待核实",
        listedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
        url,
        status: "new"
      };
      state.listings.unshift(newListing);
      persist();
      closeModal();

      const ev = Engine.evaluateListing(newListing, state.cards, state.sales, state.settings, state.noiseRules);
      if (ev.isDeal) {
        showToast(`🔥 捡漏命中！低于历史成交价 ${ev.discountPct}%`, "success");
        await Notifier.notifyDeal(ev, state.settings);
      } else if (ev.noise.isBlocked) {
        showToast(`🛡️ 已入库但被防误报引擎拦截：${ev.noise.flags.map((f) => f.label).join("、")}`, "danger");
      } else {
        showToast("已加入监控列表（当前标价高于设定阈值）");
      }
      render();
    };
  }

  // ==================== 绑定各视图事件 ====================
  function bindViewEvents() {
    const main = document.getElementById("mainArea");
    bindPlayerPills(main);

    // 通用：打开卡片历史详情
    main.querySelectorAll("[data-open-card]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        openCardDetailModal(btn.dataset.openCard);
      });
    });

    if (ui.tab === "radar") {
      document.getElementById("btnAddListing").onclick = openAddListingModal;
      document.getElementById("btnSimulateScan").onclick = async () => {
        const pool = Seed.SIMULATED_INCOMING;
        const sample = pool[ui.simCursor % pool.length];
        ui.simCursor += 1;
        const item = {
          id: "lst-sim-" + Date.now(),
          ...sample,
          currency: "CNY",
          originalPrice: sample.priceCny,
          listedAt: "刚刚扫描发现",
          url: `https://www.goofish.com/search?q=${encodeURIComponent(sample.title.slice(0, 26))}`,
          status: "new"
        };
        state.listings.unshift(item);
        persist();
        const ev = Engine.evaluateListing(item, state.cards, state.sales, state.settings, state.noiseRules);
        if (ev.isDeal) {
          showToast(`🔥 发现新捡漏！${ev.card.year} ${ev.card.setName} 标价 ¥${ev.listing.effectivePriceCny}（-${ev.discountPct}%）`, "success");
          await Notifier.notifyDeal(ev, state.settings);
        } else if (ev.noise.isBlocked) {
          showToast(`🛡️ 扫描到异常上架并自动拦截：${ev.noise.flags[0].label}`, "danger");
        }
        render();
      };

      document.getElementById("selPlatformFilter").onchange = (e) => {
        ui.platformFilter = e.target.value;
        render();
      };
      document.getElementById("inpRadarSearch").oninput = (e) => {
        ui.searchQuery = e.target.value;
        render();
      };
      document.getElementById("rngThreshold").oninput = (e) => {
        state.settings.globalAlertRatio = Number(e.target.value) / 100;
        persist();
        render();
      };
      document.getElementById("chkOnlyDeals").onchange = (e) => {
        ui.onlyDeals = e.target.checked;
        render();
      };
      document.getElementById("chkHideNoise").onchange = (e) => {
        state.settings.hideBlockedNoise = e.target.checked;
        persist();
        render();
      };

      main.querySelectorAll("[data-ignore-listing]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = state.listings.find((x) => x.id === btn.dataset.ignoreListing);
          if (item) {
            item.status = "ignored";
            persist();
            render();
          }
        });
      });

      main.querySelectorAll("[data-push-deal]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const item = state.listings.find((x) => x.id === btn.dataset.pushDeal);
          if (!item) return;
          const ev = Engine.evaluateListing(item, state.cards, state.sales, state.settings, state.noiseRules);
          const res = await Notifier.notifyDeal(ev, state.settings);
          const summary = res.length ? res.map((r) => `${r.channel}:${r.msg}`).join("；") : "已触发桌面提示音/通知（可在推送中心绑定 Bark/微信）";
          showToast(`🔔 ${summary}`, "success");
        });
      });
    }

    if (ui.tab === "comps") {
      const selectedCard = state.cards.find((c) => c.id === ui.selectedCardId);
      if (selectedCard) {
        const stats = Engine.computeCardStats(selectedCard, state.sales, state.settings);
        Charts.renderPriceHistoryChart(document.getElementById("compsMainChart"), selectedCard, stats, Seed.PLATFORMS);
        Charts.renderGradeComparison(document.getElementById("compsGradeBars"), selectedCard);
      }

      document.getElementById("btnAddNewCard").onclick = openAddCardModal;
      document.getElementById("btnAddSaleGlobal").onclick = () => openAddSaleModal(ui.selectedCardId);
      main.querySelectorAll("[data-add-sale-for]").forEach((btn) => {
        btn.onclick = () => openAddSaleModal(btn.dataset.addSaleFor);
      });
      document.getElementById("inpCompsSearch").oninput = (e) => {
        ui.searchQuery = e.target.value;
        render();
      };
      document.getElementById("chkLandedCost").onchange = (e) => {
        state.settings.includeLandedCost = e.target.checked;
        persist();
        render();
      };
      main.querySelectorAll("[data-select-card]").forEach((tr) => {
        tr.onclick = () => {
          ui.selectedCardId = tr.dataset.selectCard;
          render();
        };
      });
    }

    if (ui.tab === "parser") {
      const SAMPLES = {
        steal: {
          title: "回血急出 2012-13 Prizm 209 小卡 莱昂纳德 银折 Silver RC PSA9 保真",
          desc: "马刺元年银折新秀，官网可查编码，顺丰保价包邮，今天拍9900直接发。",
          price: "9900"
        },
        rawsteal: {
          title: "出 97-98 Topps Chrome 115 邓肯 石佛 新秀卡 RC 裸卡 无绿化",
          desc: "个人自藏多年，无折痕四角锐利，420元包邮直接出。",
          price: "420"
        },
        bait: {
          title: "乔丹 86 Fleer 57 新秀 RC 非此价 自带价来聊",
          desc: "标价1元仅供展示，诚心要私聊报价，鸽子记者勿扰。",
          price: "1"
        },
        diy: {
          title: "科比 2012 Prizm 银折 PSA10 精致DIY自制复刻收藏卡 附卡砖",
          desc: "高颜值工艺复刻摆件，非官方正版。",
          price: "68"
        }
      };

      main.querySelectorAll("[data-sample]").forEach((btn) => {
        btn.onclick = () => {
          const s = SAMPLES[btn.dataset.sample];
          ui.parserInput = { ...s };
          ui.parserResult = Engine.parseListingText(s.title, s.desc, Number(s.price), state.cards, state.players, state.noiseRules, state.sales, state.settings);
          render();
        };
      });

      document.getElementById("btnRunParser").onclick = () => {
        const title = document.getElementById("inpParseTitle").value.trim();
        const desc = document.getElementById("inpParseDesc").value.trim();
        const price = document.getElementById("inpParsePrice").value.trim();
        ui.parserInput = { title, desc, price };
        if (!title) {
          showToast("请先输入或粘贴闲鱼商品标题", "danger");
          return;
        }
        ui.parserResult = Engine.parseListingText(title, desc, Number(price) || 0, state.cards, state.players, state.noiseRules, state.sales, state.settings);
        render();
      };

      const saveBtn = document.getElementById("btnSaveParsedToRadar");
      if (saveBtn && ui.parserResult && ui.parserResult.bestMatch.card) {
        saveBtn.onclick = () => {
          state.listings.unshift({
            id: "lst-parsed-" + Date.now(),
            platform: "xianyu",
            cardId: ui.parserResult.bestMatch.card.id,
            title: ui.parserInput.title,
            description: ui.parserInput.desc,
            priceCny: Number(ui.parserInput.price) || 0,
            currency: "CNY",
            originalPrice: Number(ui.parserInput.price) || 0,
            sellerName: "文案解析录入",
            sellerCredit: "待核实",
            listedAt: "刚刚",
            url: `https://www.goofish.com/search?q=${encodeURIComponent(ui.parserInput.title.slice(0, 24))}`,
            status: "new"
          });
          persist();
          ui.tab = "radar";
          showToast("已成功添加到捡漏雷达！", "success");
          render();
        };
      }
    }

    if (ui.tab === "watchlist") {
      const watchSearch = document.getElementById("inpWatchSearch");
      if (watchSearch) {
        watchSearch.oninput = (e) => {
          ui.searchQuery = e.target.value;
          render();
        };
      }
      main.querySelectorAll("[data-toggle-watch]").forEach((chk) => {
        chk.onchange = () => {
          const c = state.cards.find((x) => x.id === chk.dataset.toggleWatch);
          if (c) {
            c.watchEnabled = chk.checked;
            persist();
            render();
          }
        };
      });
      main.querySelectorAll("[data-edit-target]").forEach((inp) => {
        inp.onchange = () => {
          const c = state.cards.find((x) => x.id === inp.dataset.editTarget);
          if (c) {
            c.targetPriceCny = Number(inp.value) || c.targetPriceCny;
            persist();
            showToast(`已更新 ${c.setName} 目标价为 ¥${c.targetPriceCny}`, "success");
          }
        };
      });
      main.querySelectorAll("[data-edit-ratio]").forEach((sel) => {
        sel.onchange = () => {
          const c = state.cards.find((x) => x.id === sel.dataset.editRatio);
          if (c) {
            c.alertRatio = Number(sel.value);
            persist();
            showToast(`已更新 ${c.setName} 提醒阈值`, "success");
          }
        };
      });

      document.getElementById("btnSaveNoiseRules").onclick = () => {
        const split = (str) =>
          str
            .split(/[,，\n]+/)
            .map((x) => x.trim())
            .filter(Boolean);
        state.noiseRules.baitKeywords = split(document.getElementById("txtBaitKw").value);
        state.noiseRules.fakeOrAccessoryKeywords = split(document.getElementById("txtFakeKw").value);
        state.noiseRules.damageKeywords = split(document.getElementById("txtDamageKw").value);
        persist();
        showToast("防误报拦截词库已保存并即时生效！", "success");
      };
    }

    if (ui.tab === "settings") {
      const reqBtn = document.getElementById("btnReqNotifyPerm");
      if (reqBtn) {
        reqBtn.onclick = async () => {
          const p = await Notifier.requestBrowserPermission();
          showToast(`浏览器通知权限状态：${p}`, p === "granted" ? "success" : "danger");
          render();
        };
      }

      document.getElementById("btnSaveSettings").onclick = () => {
        state.settings.soundEnabled = document.getElementById("chkSound").checked;
        state.settings.browserNotifyEnabled = document.getElementById("chkBrowserNotify").checked;
        state.settings.channels.barkUrl = document.getElementById("inpBarkUrl").value.trim();
        state.settings.channels.serverChanKey = document.getElementById("inpServerChan").value.trim();
        state.settings.channels.wecomWebhook = document.getElementById("inpWecom").value.trim();
        state.settings.channels.dingtalkWebhook = document.getElementById("inpDingtalk").value.trim();
        state.settings.channels.telegramBotToken = document.getElementById("inpTgToken").value.trim();
        state.settings.channels.telegramChatId = document.getElementById("inpTgChat").value.trim();
        state.settings.fxRate = Number(document.getElementById("inpFxRate").value) || 7.25;
        state.settings.intlShippingCny = Number(document.getElementById("inpIntlShip").value) || 0;
        state.settings.sync.githubRepoUrl = document.getElementById("inpGithubUrl").value.trim();
        state.settings.sync.googleDrivePath = document.getElementById("inpGdrivePath").value.trim();
        persist();
        showToast("所有通知渠道与汇率配置已保存！", "success");
      };

      document.getElementById("btnTestAllNotify").onclick = async () => {
        if (state.settings.soundEnabled) Notifier.playAlertChime();
        Notifier.sendBrowserNotification("CourtSide Radar 测试提醒", "发现模拟捡漏：2012 Prizm 莱昂纳德 RC PSA10 标价 ¥2,580（低于历史价 18%）");
        const results = await Notifier.dispatchExternalAlerts(
          "CourtSide Radar 测试提醒",
          "推送通道测试成功！当闲鱼出现低于历史成交价的球星卡时将第一时间通知你。",
          "",
          state.settings
        );
        const msg = results.length ? results.map((r) => `${r.channel}: ${r.msg}`).join("<br/>") : "已触发浏览器提示音/桌面通知；填入 Bark 或微信配置后可推送到手机。";
        showToast(msg, "success");
      };

      document.getElementById("btnExportJson").onclick = () => {
        Storage.exportBackupFile(state);
        showToast("备份文件已下载，可存入 Google Drive 在另一台电脑导入！", "success");
      };

      document.getElementById("inpImportJson").onchange = (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            state = Storage.parseImportedBackup(reader.result);
            persist();
            showToast("备份数据导入成功！", "success");
            render();
          } catch (err) {
            showToast("导入失败：" + err.message, "danger");
          }
        };
        reader.readAsText(file, "utf-8");
      };

      document.getElementById("btnResetAll").onclick = () => {
        if (confirm("确定重置为初始7大球星卡库吗？你手动录入的数据将被清除（建议先导出备份）。")) {
          state = Storage.resetState();
          showToast("已重置为初始默认数据");
          render();
        }
      };
    }
  }

  function render() {
    const active = document.activeElement;
    const activeId = active && active.id ? active.id : null;
    const selStart = active && typeof active.selectionStart === "number" ? active.selectionStart : null;
    const selEnd = active && typeof active.selectionEnd === "number" ? active.selectionEnd : null;

    applyTheme();
    updateSidebarBadges();
    const main = document.getElementById("mainArea");
    if (ui.tab === "radar") main.innerHTML = renderRadarView();
    else if (ui.tab === "comps") main.innerHTML = renderCompsView();
    else if (ui.tab === "parser") main.innerHTML = renderParserView();
    else if (ui.tab === "watchlist") main.innerHTML = renderWatchlistView();
    else if (ui.tab === "settings") main.innerHTML = renderSettingsView();
    bindViewEvents();

    if (activeId) {
      const nextEl = document.getElementById(activeId);
      if (nextEl && typeof nextEl.focus === "function") {
        nextEl.focus();
        if (selStart !== null && typeof nextEl.setSelectionRange === "function") {
          try {
            nextEl.setSelectionRange(selStart, selEnd);
          } catch (_) {}
        }
      }
    }
  }

  function init() {
    document.querySelectorAll("#navMenu .nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        ui.tab = btn.dataset.tab;
        ui.searchQuery = "";
        render();
      });
    });

    document.getElementById("btnToggleTheme").addEventListener("click", () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      persist();
      render();
    });

    document.getElementById("modalBackdrop").addEventListener("click", (e) => {
      if (e.target.id === "modalBackdrop") closeModal();
    });

    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
