/**
 * CourtSide Radar - 主应用控制器
 */
(function (global) {
  const Storage = global.CardRadarStorage;
  const Engine = global.CardRadarEngine;
  const Charts = global.CardRadarCharts;
  const CardArt = global.CardRadarArt;
  const Scanner = global.CardRadarScanner;
  const Notifier = global.CardRadarNotifier;
  const Importer = global.CardRadarImporter;
  const Seed = global.CardRadarSeed;

  let state = Storage.loadState();
  let ui = {
    tab: "radar", // radar | scan | comps | parser | watchlist | settings
    compsViewMode: "gallery", // gallery | table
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
      price: "",
      url: ""
    },
    parserResult: null,
    scan: {
      imageDataUrl: "",
      loading: false,
      progressPct: 0,
      progressMsg: "",
      error: "",
      aiInfo: null,
      matchedCardId: "",
      manualPlayerId: "wemby",
      manualGrade: "Raw 裸卡",
      manualQuery: "",
      askingPrice: ""
    }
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
      .map((l) => Engine.evaluateListing(l, state.cards, state.sales, state.settings, state.noiseRules, state.players));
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
            ${CardArt.renderPlayerAvatar(p)}
            ${esc(p.shortZh)}
          </span>
        `
        )
        .join("");
      rosterEl.querySelectorAll("[data-roster-player]").forEach((chip) => {
        chip.addEventListener("click", () => {
          ui.playerFilter = chip.dataset.rosterPlayer;
          if (ui.tab !== "radar" && ui.tab !== "comps") ui.tab = "comps";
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
      return ["duncan", "ginobili", "parker", "kawhi", "wemby", "castle", "harper"].includes(playerId);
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
        <button class="pill ${ui.playerFilter === "all" ? "active" : ""}" data-pfilter="all">全部球星 (${state.players.length})</button>
        <button class="pill spurs-pill ${ui.playerFilter === "spurs" ? "active" : ""}" data-pfilter="spurs">🖤 马刺全系 (7将)</button>
        ${state.players
          .map(
            (p) => `
            <button class="pill ${ui.playerFilter === p.id ? "active" : ""}" data-pfilter="${p.id}">
              ${CardArt.renderPlayerAvatar(p)}${esc(p.shortZh)}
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

  // ==================== 真实在售商品批量入库与去重 ====================
  async function ingestRealItems(rawItems, sourceLabel, skippedCount = 0) {
    if (!Array.isArray(rawItems) || !rawItems.length) return 0;
    const normalized = Importer.normalizeRealItems(rawItems, state.cards, state.players, state.settings);
    const filteredOutCount = (rawItems.length - normalized.length) + (Number(skippedCount) || 0);
    if (!normalized.length) {
      showToast(`已自动过滤 ${filteredOutCount} 条非目标 7 位球星或无关周边商品，未发现有效目标卡。`, "info");
      return 0;
    }

    const existingUrlMap = {};
    state.listings.forEach((l) => {
      if (l.url) existingUrlMap[l.url] = l;
    });

    let added = 0;
    let updated = 0;
    let dealHits = 0;
    let blockedHits = 0;
    let firstDealEval = null;

    normalized.forEach((item) => {
      const prev = existingUrlMap[item.url];
      if (prev) {
        if (prev.priceCny !== item.priceCny || prev.title !== item.title || prev.status === "ignored") {
          prev.priceCny = item.priceCny;
          prev.originalPrice = item.originalPrice;
          prev.title = item.title;
          prev.cardId = item.cardId;
          prev.detectedPlayerId = item.detectedPlayerId;
          prev.detectedGrade = item.detectedGrade;
          prev.listedAt = item.listedAt;
          prev.status = "new";
          updated += 1;
        }
        return;
      }
      state.listings.unshift(item);
      existingUrlMap[item.url] = item;
      added += 1;

      const ev = Engine.evaluateListing(item, state.cards, state.sales, state.settings, state.noiseRules, state.players);
      if (ev.isDeal) {
        dealHits += 1;
        if (!firstDealEval) firstDealEval = ev;
      } else if (ev.noise.isBlocked) {
        blockedHits += 1;
      }

      // 自动回填实卡图：若真实商品带卖家实拍图且精准匹配卡库（非噪音），同步补充到同系列所有评级卡图鉴中
      if (!ev.noise.isBlocked && item.imageUrl && ev.card) {
        const targetModelId = ev.card.modelId || ev.card.id;
        state.cards.forEach((c) => {
          if ((c.modelId === targetModelId || c.id === ev.card.id) && !c.customImageUrl) {
            c.customImageUrl = item.imageUrl;
          }
        });
      }
    });

    if (added > 0 || updated > 0) {
      persist();
      ui.tab = "radar";
      render();
      showToast(
        `✅ 已自动完成多平台比价：入库 <strong>${added}</strong> 条目标球星卡${updated ? `（更新 ${updated} 条）` : ""}` +
          (filteredOutCount ? `，已剔除 ${filteredOutCount} 条非目标球星/球衣` : "") +
          (dealHits ? `<br/>🔥 发现 <strong>${dealHits}</strong> 条低于历史成交价的好价！` : "") +
          (blockedHits ? ` · 🛡️ 隐藏 ${blockedHits} 条引流/复刻噪音` : ""),
        dealHits ? "success" : "info"
      );
      if (firstDealEval) {
        await Notifier.notifyDeal(firstDealEval, state.settings);
      }
    }
    return added;
  }

  // ==================== 视图 1：真实在售比价与捡漏雷达 ====================
  function renderRadarView() {
    const allEval = getEvaluatedListings();
    const validEval = allEval.filter((e) => !e.noise.isBlocked && e.matchMode !== "none");
    const totalDeals = allEval.filter((e) => e.isDeal).length;
    const totalSteals = allEval.filter((e) => e.dealTier === "steal").length;
    const blockedCount = allEval.filter((e) => e.noise.isBlocked || e.matchMode === "none").length;
    const watchedCards = state.cards.filter((c) => c.watchEnabled).length;
    const rawCardCount = state.cards.filter((c) => c.isRaw || String(c.grade || "").includes("Raw")).length;
    const gradedCardCount = state.cards.length - rawCardCount;
    const bookmarkletHref = Importer.buildBookmarkletCode();

    const filtered = allEval
      .filter((e) => {
        if (e.matchMode === "none") return false;
        const pid = e.card ? e.card.playerId : e.autoComp ? e.autoComp.player.id : e.listing.detectedPlayerId;
        if (pid && !playerFilterMatches(pid)) return false;
        if (!pid && ui.playerFilter !== "all") return false;

        // 同时支持精准卡库和智能同级比价的裸卡/评级筛选
        const effGrade = e.card ? e.card.grade : e.autoComp ? e.autoComp.grade : e.listing.detectedGrade || "Raw 裸卡";
        const pseudoCard = { grade: effGrade, isRaw: String(effGrade).includes("Raw") };
        if (!gradeFilterMatches(pseudoCard)) return false;

        if (ui.platformFilter !== "all" && e.listing.platform !== ui.platformFilter) return false;
        if (ui.onlyDeals && !e.isDeal) return false;
        if (state.settings.hideBlockedNoise && e.noise.isBlocked) return false;
        if (ui.searchQuery.trim()) {
          const q = ui.searchQuery.trim().toLowerCase();
          const hay = `${e.listing.title} ${e.listing.description} ${e.card ? e.card.setName : e.autoComp ? e.autoComp.label : ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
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
            const ac = item.autoComp;
            const pc = item.platformComps;
            const playerId = c ? c.playerId : ac ? ac.player.id : l.detectedPlayerId;
            const player = playerId ? getPlayerById(playerId) : null;
            const effGrade = c ? c.grade : ac ? ac.grade : l.detectedGrade || "Raw 裸卡";
            const plat = Seed.PLATFORMS[l.platform] || { name: l.platform };
            const platClass = l.platform === "xianyu" ? "tag-xianyu" : l.platform === "cardhobby" ? "tag-cardhobby" : "tag-ebay";

            let statusTag = `<span class="tag tag-grade">略高于历史均价</span>`;
            if (item.dealTier === "blocked") {
              statusTag = `<span class="tag tag-blocked">⛔ 已拦截噪音</span>`;
            } else if (item.dealTier === "steal") {
              statusTag = `<span class="tag tag-steal">🔥 强力捡漏 (-${item.discountPct}%)</span>`;
            } else if (item.dealTier === "good") {
              statusTag = `<span class="tag tag-good">🎯 低于历史价 (-${item.discountPct}%)</span>`;
            } else if (item.dealTier === "fair") {
              statusTag = `<span class="tag tag-unmatched">接近市场行情</span>`;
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
                ? `<span class="discount-badge tag-steal">低于综合中位数 ¥${Math.abs(item.diffCny).toLocaleString("zh-CN")} (-${item.discountPct}%)</span>`
                : `<span class="discount-badge tag-grade">高于综合中位数 +¥${item.diffCny.toLocaleString("zh-CN")} (+${Math.abs(item.discountPct)}%)</span>`;

            // 直接展示 eBay / 卡淘 / 闲鱼三平台历史成交对比条（无需点开再手动对比！）
            const compsStripHtml = pc
              ? `<div class="comps-strip">
                  <span class="tag ${item.matchMode === "exact" ? "tag-good" : "tag-unmatched"}" style="font-size:11px;">
                    ${item.matchMode === "exact" ? "📌 精准同款历史价" : "🤖 智能同级多平台参考"}
                  </span>
                  <span class="comp-chip"><i class="comp-dot" style="background:#3b82f6"></i>eBay 均价 <strong>${Engine.formatCny(pc.ebayAvg)}</strong></span>
                  <span class="comp-chip"><i class="comp-dot" style="background:#f97316"></i>卡淘均价 <strong>${Engine.formatCny(pc.cardhobbyAvg)}</strong></span>
                  <span class="comp-chip"><i class="comp-dot" style="background:#facc15"></i>闲鱼均价 <strong>${Engine.formatCny(pc.xianyuAvg)}</strong></span>
                  <span class="comp-chip">综合中位数 <strong class="text-accent">${Engine.formatCny(item.median)}</strong></span>
                </div>`
              : "";

            const matchLineHtml = c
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
              : ac
              ? `<div class="deal-match-line">
                  <span class="roster-dot" style="background:${ac.player.color}"></span>
                  <strong>${esc(ac.player.shortZh)}</strong>
                  <span>自动识别：${esc(ac.label)}</span>
                </div>`
              : "";

            const thumbCard = c || {
              year: l.detectedYear || "现代",
              brand: l.detectedSeries || "NBA",
              setName: l.title.slice(0, 20),
              parallel: l.detectedParallel || "Base",
              serial: l.detectedSerial || "",
              grade: effGrade,
              isRookie: /rc|新秀/i.test(l.title)
            };
            const thumbHtml = CardArt.renderCardThumbHtml(thumbCard, player, l.imageUrl, "md");

            return `
              <div class="deal-card tier-${item.dealTier}">
                <div class="deal-left-flex">
                  ${thumbHtml}
                  <div style="flex:1;min-width:0;">
                    <div class="deal-meta">
                      <span class="tag tag-real">✓ 真实在售</span>
                      <span class="tag ${platClass}">${esc(plat.name)}</span>
                      ${statusTag}
                      ${renderGradeBadge(effGrade)}
                      ${c && c.isRookie ? `<span class="tag tag-rc">RC 新秀</span>` : ""}
                      <span class="text-muted">· ${esc(l.listedAt || "刚刚采集")}</span>
                    </div>
                    <div class="deal-title">${esc(l.title)}</div>
                    ${l.description ? `<div class="deal-sub">${esc(l.description)}</div>` : ""}
                    ${matchLineHtml}
                    ${compsStripHtml}
                    ${flagsHtml}
                  </div>
                </div>
                <div class="deal-right">
                  <div class="price-block">
                    <div class="price-main ${item.isDeal ? "text-green" : item.noise.isBlocked ? "text-red" : ""}">
                      ${Engine.formatCny(l.effectivePriceCny)}
                    </div>
                    <div class="price-ref">
                      多平台综合中位数：<strong>${Engine.formatCny(item.median)}</strong>
                    </div>
                    ${item.noise.isBlocked ? `<span class="discount-badge tag-blocked">非真实成交价，已拦截</span>` : diffText}
                  </div>
                  <div class="deal-actions">
                    ${c ? `<button class="btn btn-sm" data-open-card="${c.id}">📈 历史走势</button>` : ""}
                    ${pc && pc.ebaySoldUrl ? `<a class="btn btn-sm" href="${esc(pc.ebaySoldUrl)}" target="_blank" rel="noopener">核验 eBay 成交 ↗</a>` : ""}
                    ${item.isDeal ? `<button class="btn btn-sm btn-green" data-push-deal="${l.id}">🔔 推送手机</button>` : ""}
                    ${l.url ? `<a class="btn btn-sm btn-primary" href="${esc(l.url)}" target="_blank" rel="noopener">直达购买 ↗</a>` : ""}
                    <button class="btn btn-sm" data-ignore-listing="${l.id}" title="移除此条">✕</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join("")
      : `<div class="empty-state">
          <div style="font-size:16px;font-weight:700;color:var(--text);margin-bottom:8px;">
            ${allEval.length ? "当前筛选下暂无命中项（可取消勾选「只看命中捡漏」或「隐藏已拦截噪音」查看全部）" : "等待一键采入真实在售商品（已升级 v2 精准提取与三平台自动比价）"}
          </div>
          <div style="font-size:13px;max-width:650px;margin:0 auto 14px;">
            请将上方全新的 <strong>「🏀 闲鱼/eBay 一键比价 v2」</strong> 拖到书签栏（覆盖旧版）→ 点击任一球星去已登录的闲鱼搜索页 → 点一下书签，系统将<strong>自动剔除非目标球星/球衣、自动比对 eBay/卡淘/闲鱼三平台历史价</strong>并直接把结果排好序呈现给你！
          </div>
          <div class="topbar-actions" style="justify-content:center;">
            <button class="btn btn-primary" id="btnEmptyBatchImport">📥 批量粘贴真实商品链接</button>
            <button class="btn" id="btnEmptySingleAdd">＋ 录入单条真实链接</button>
          </div>
        </div>`;

    return `
      <div class="topbar">
        <div>
          <div class="page-title">🎯 真实在售比价与捡漏雷达</div>
          <div class="page-desc">全自动过滤无关商品并直接呈现 eBay / 卡淘 / 闲鱼三平台历史成交价对比，低于行情一眼锁定直达购买</div>
        </div>
        <div class="topbar-actions">
          <button class="btn btn-green" id="btnBatchImport">📥 批量粘贴导入</button>
          <button class="btn btn-primary" id="btnAddListing">＋ 录入真实链接</button>
          ${allEval.length ? `<button class="btn btn-danger" id="btnClearListings">🗑️ 清空列表</button>` : ""}
        </div>
      </div>

      <!-- 一键采入闲鱼/eBay真实在售商品工作区 v4 -->
      <div class="bookmarklet-panel">
        <div class="bookmarklet-head">
          <div>
            <div style="font-size:15px;font-weight:700;">⚡ 闲鱼 / eBay 真实商品「一键比价 v4」（已加入文班/卡斯尔/哈珀/库里共 11 位球星）</div>
            <div class="text-muted" style="font-size:12px;">请删掉旧书签并将下方橙色 v4 按钮拖到书签栏；提取时自动抓实拍图、精准识别 11 位球星并直出三平台历史价</div>
          </div>
          <div class="topbar-actions">
            <a class="bookmarklet-drag" id="bookmarkletDragBtn" href="${esc(bookmarkletHref)}" title="按住鼠标左键拖到浏览器顶部书签栏！">🏀 闲鱼/eBay 一键比价 v4</a>
            <button class="btn btn-sm" id="btnCopyBookmarklet">📋 复制 v4 书签代码</button>
          </div>
        </div>

        <div class="step-strip">
          <div class="step-box">
            <strong>第 1 步 · 更新为 v4 书签</strong>
            删掉书签栏里的旧版，按住右侧橙色 <strong>v4 按钮</strong>拖到书签栏（支持全部 11 位球星）。
          </div>
          <div class="step-box">
            <strong>第 2 步 · 打开已登录的闲鱼/eBay</strong>
            点下方任意球星链接打开搜索页（确认闲鱼已登录且刷出商品）。
          </div>
          <div class="step-box">
            <strong>第 3 步 · 点击书签一键比价</strong>
            点击书签栏 <strong>v4 按钮</strong>，自动带回实拍主图、真实商品链接及 eBay/卡淘/闲鱼三平台历史价！
          </div>
        </div>

        <div class="quick-hunt-row">
          <span style="font-size:12px;color:var(--text-muted);font-weight:600;">去闲鱼搜真货：</span>
          ${state.players
            .map(
              (p) =>
                `<a class="hunt-link" href="https://www.goofish.com/search?q=${encodeURIComponent(p.shortZh + " 球星卡")}" target="_blank" rel="noopener">${CardArt.renderPlayerAvatar(p)}${esc(p.shortZh)} ↗</a>`
            )
            .join("")}
          <span style="color:var(--border-strong);margin:0 2px;">|</span>
          <a class="hunt-link" href="https://www.ebay.com/sch/i.html?_nkw=Victor+Wembanyama+Prizm+Silver&_sop=15&LH_BIN=1" target="_blank" rel="noopener">eBay 文班最低价 ↗</a>
          <a class="hunt-link" href="https://www.ebay.com/sch/i.html?_nkw=Stephon+Castle+Rookie+Silver&_sop=15&LH_BIN=1" target="_blank" rel="noopener">eBay 卡斯尔最低价 ↗</a>
          <a class="hunt-link" href="https://www.ebay.com/sch/i.html?_nkw=Dylan+Harper+Topps+Chrome+Rookie&_sop=15&LH_BIN=1" target="_blank" rel="noopener">eBay 哈珀最低价 ↗</a>
          <a class="hunt-link" href="https://www.ebay.com/sch/i.html?_nkw=Stephen+Curry+Prizm+Silver&_sop=15&LH_BIN=1" target="_blank" rel="noopener">eBay 库里最低价 ↗</a>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label"><span>真实在售命中捡漏</span><span>🎯</span></div>
          <div class="kpi-value text-green">${totalDeals}</div>
          <div class="kpi-sub">有效已比价真卡 ${validEval.length} 条（强力捡漏 ${totalSteals} 条）</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>已自动隐藏噪音</span><span>🛡️</span></div>
          <div class="kpi-value text-red">${blockedCount}</div>
          <div class="kpi-sub">引流占位价 / DIY 复刻（默认已隐藏）</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label"><span>基准比价卡库</span><span>🃏</span></div>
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
            <input class="input" id="inpRadarSearch" placeholder="搜索标题/年份/关键词..." value="${esc(ui.searchQuery)}" />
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

  // ==================== 视图 1.5：手机端免 API Key 实时拍照 / 传图识卡比价 ====================
  function renderScanView() {
    const sc = ui.scan;

    const matchedCard = sc.matchedCardId ? state.cards.find((c) => c.id === sc.matchedCardId) : null;
    let activeInfo = null;
    let activeStats = null;
    let activeEval = null;
    let universalComp = null;

    if (matchedCard) {
      const p = getPlayerById(matchedCard.playerId);
      activeStats = Engine.computeCardStats(matchedCard, state.sales, state.settings);
      activeInfo = {
        playerZh: p.shortZh,
        playerEn: p.nameEn,
        year: matchedCard.year,
        brand: matchedCard.brand,
        setName: matchedCard.setName,
        parallel: matchedCard.parallel,
        serial: matchedCard.serial,
        grade: matchedCard.grade,
        certNumber: (sc.aiInfo && sc.aiInfo.certNumber) || "",
        searchEn: (sc.aiInfo && sc.aiInfo.searchEn) || matchedCard.searchKeywords[1],
        searchZh: (sc.aiInfo && sc.aiInfo.searchZh) || `${p.shortZh} ${matchedCard.brand.split(" ")[0]}`,
        ocrRawText: (sc.aiInfo && sc.aiInfo.ocrRawText) || "",
        notes: (sc.aiInfo && sc.aiInfo.notes) || "已精准匹配全系列基准卡库"
      };
    } else if (sc.aiInfo) {
      activeInfo = sc.aiInfo;
      if (sc.aiInfo.focusPlayerId) {
        const synthTitle = `${sc.aiInfo.year || ""} ${sc.aiInfo.playerZh || sc.aiInfo.playerEn || ""} ${sc.aiInfo.brand || ""} ${sc.aiInfo.setName || ""} ${sc.aiInfo.parallel || ""} ${sc.aiInfo.serial || ""} ${sc.aiInfo.grade || ""}`;
        activeEval = Engine.evaluateListing(
          { id: "scan-tmp", platform: "xianyu", title: synthTitle, description: "", priceCny: Number(sc.askingPrice) || 0, currency: "CNY" },
          state.cards,
          state.sales,
          state.settings,
          state.noiseRules,
          state.players
        );
      } else {
        universalComp = Scanner.estimateUniversalCardPrice(sc.aiInfo);
      }
    }

    const liveMatches = matchedCard
      ? getEvaluatedListings()
          .filter((e) => !e.noise.isBlocked && e.card && e.card.id === matchedCard.id)
          .sort((a, b) => a.listing.effectivePriceCny - b.listing.effectivePriceCny)
      : [];

    const playerCardsForManual = state.cards.filter(
      (c) => c.playerId === sc.manualPlayerId && (!sc.manualGrade || c.grade === sc.manualGrade)
    );
    const filteredManualCards = sc.manualQuery.trim()
      ? playerCardsForManual.filter((c) => `${c.year} ${c.brand} ${c.setName} ${c.parallel} ${c.serial}`.toLowerCase().includes(sc.manualQuery.trim().toLowerCase()))
      : playerCardsForManual;

    let rightResultHtml = `
      <div class="empty-state">
        <div style="font-size:16px;font-weight:700;color:var(--text);margin-bottom:8px;">📷 免 API Key · 拍完照直接自动识卡比价</div>
        <div style="font-size:13px;max-width:520px;margin:0 auto;">
          采用<strong>手机浏览器本机 OCR 引擎（WebAssembly）</strong>，完全免费、无需注册或填任何 API Key！<br/>
          点击左侧<strong>「📸 手机实时拍照」</strong>或<strong>「🖼️ 从相册上传图片」</strong>，拍完自动读取卡面球员名、品牌系列、年份、签字/RC 与 PSA/BGS 评级壳标签，直接展示各平台最低价链接与历史成交价！
        </div>
      </div>
    `;

    if (activeInfo) {
      const built = Scanner.buildLowestPriceLinks(activeInfo);
      const lowestLinks = built.links;
      const cleanEnQuery = built.cleanEn;
      const cleanZhQuery = built.cleanZh;
      const medianCny = activeStats
        ? activeStats.trimmedMedian
        : activeEval && activeEval.median
        ? activeEval.median
        : universalComp
        ? universalComp.trimmedMedian
        : 0;
      const ebayAvg =
        activeStats && activeStats.platformStats.ebay
          ? activeStats.platformStats.ebay.avg
          : activeEval && activeEval.platformComps
          ? activeEval.platformComps.ebayAvg
          : universalComp
          ? universalComp.ebayAvg
          : Math.round(medianCny * 1.05);
      const chAvg =
        activeStats && activeStats.platformStats.cardhobby
          ? activeStats.platformStats.cardhobby.avg
          : activeEval && activeEval.platformComps
          ? activeEval.platformComps.cardhobbyAvg
          : universalComp
          ? universalComp.cardhobbyAvg
          : Math.round(medianCny * 1.01);
      const xyAvg =
        activeStats && activeStats.platformStats.xianyu
          ? activeStats.platformStats.xianyu.avg
          : activeEval && activeEval.platformComps
          ? activeEval.platformComps.xianyuAvg
          : universalComp
          ? universalComp.xianyuAvg
          : Math.round(medianCny * 0.94);

      const ask = Number(sc.askingPrice) || 0;
      let askVerdictHtml = "";
      if (ask > 0 && medianCny > 0) {
        const diff = ask - medianCny;
        const pct = Number((((medianCny - ask) / medianCny) * 100).toFixed(1));
        if (pct >= 15) {
          askVerdictHtml = `<div class="verdict-box verdict-steal" style="margin-top:10px;"><strong>🔥 强力捡漏价！</strong>当前报价 ¥${ask.toLocaleString("zh-CN")} 低于历史中位数 ¥${Math.abs(diff).toLocaleString("zh-CN")}（-${pct}%），建议果断入手！</div>`;
        } else if (pct >= 0) {
          askVerdictHtml = `<div class="verdict-box verdict-good" style="margin-top:10px;"><strong>🎯 划算好价！</strong>当前报价 ¥${ask.toLocaleString("zh-CN")} 等于或低于历史中位数（-${pct}%），可尝试小刀包邮。</div>`;
        } else {
          askVerdictHtml = `<div class="verdict-box verdict-blocked" style="margin-top:10px;"><strong>🔴 偏贵提醒：</strong>当前报价 ¥${ask.toLocaleString("zh-CN")} 高于历史中位数 +¥${diff.toLocaleString("zh-CN")}（+${Math.abs(pct)}%），建议还价至 ¥${Math.round(medianCny * 0.92).toLocaleString("zh-CN")} 左右。</div>`;
        }
      }

      rightResultHtml = `
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">
                ✅ 识别结果：${esc(activeInfo.playerZh || activeInfo.playerEn)} · ${esc(activeInfo.year || "")} ${esc(activeInfo.setName || activeInfo.brand || "")}
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;">
                <span class="tag tag-real">免 Key 本机识别</span>
                ${renderGradeBadge(activeInfo.grade || "Raw 裸卡")}
                ${activeInfo.parallel ? `<span class="tag tag-cat">${esc(activeInfo.parallel)} ${esc(activeInfo.serial || "")}</span>` : ""}
                ${activeInfo.certNumber ? `<span class="tag tag-psa10">编码 #${esc(activeInfo.certNumber)}</span>` : ""}
              </div>
            </div>
            ${matchedCard ? `<button class="btn btn-sm" data-open-card="${matchedCard.id}">📈 卡库详情</button>` : ""}
          </div>

          <div class="comps-strip" style="margin-bottom:12px;">
            <span class="tag ${matchedCard ? "tag-good" : "tag-unmatched"}" style="font-size:11px;">
              ${matchedCard ? "📌 精准同款历史成交" : "🤖 同级多平台参考行情"}
            </span>
            <span class="comp-chip"><i class="comp-dot" style="background:#3b82f6"></i>eBay 均价 <strong>${Engine.formatCny(ebayAvg)}</strong></span>
            <span class="comp-chip"><i class="comp-dot" style="background:#f97316"></i>卡淘均价 <strong>${Engine.formatCny(chAvg)}</strong></span>
            <span class="comp-chip"><i class="comp-dot" style="background:#facc15"></i>闲鱼均价 <strong>${Engine.formatCny(xyAvg)}</strong></span>
            <span class="comp-chip">参考中位数 <strong class="text-accent" style="font-size:15px;">${Engine.formatCny(medianCny)}</strong></span>
          </div>

          <div class="form-grid">
            <div class="field">
              <label>英文检索词（已自动净化防空结果，可随时微调）</label>
              <div style="display:flex;gap:6px;">
                <input class="input" style="flex:1;" id="inpScanEditEn" value="${esc(cleanEnQuery)}" placeholder="如：Jett Howard Auto" />
                <button class="btn btn-sm btn-primary" id="btnApplyScanEdit">刷新最低价</button>
              </div>
            </div>
            <div class="field">
              <label>卖家现场报价（¥ 人民币，判断值不值得买）</label>
              <input class="input" type="number" id="inpScanAskPrice" placeholder="例如：380" value="${esc(sc.askingPrice)}" />
            </div>
          </div>

          <!-- 1键切换手写签字/折射/评级标签（解决 OCR 无法识别手写蓝笔签名问题） -->
          <div class="pill-row" style="margin:6px 0 10px;">
            <span style="font-size:11.5px;color:var(--text-muted);">快速修正特征：</span>
            <button class="pill ${activeInfo.isAuto || activeInfo.parallel === "Auto" ? "active" : ""}" data-scan-attr="auto">✍️ 签字 Auto</button>
            <button class="pill ${activeInfo.parallel === "Silver Prizm" ? "active" : ""}" data-scan-attr="silver">✨ 银折 Silver</button>
            <button class="pill ${activeInfo.isRookie ? "active" : ""}" data-scan-attr="rc">🌟 新秀 RC</button>
            <button class="pill ${activeInfo.grade === "Raw 裸卡" ? "active" : ""}" data-scan-grade="Raw 裸卡">🃏 裸卡</button>
            <button class="pill ${activeInfo.grade === "PSA 9" ? "active" : ""}" data-scan-grade="PSA 9">PSA 9</button>
            <button class="pill ${activeInfo.grade === "PSA 10" ? "active" : ""}" data-scan-grade="PSA 10">⭐ PSA 10</button>
          </div>
          ${askVerdictHtml}

          ${
            liveMatches.length
              ? `<div class="verdict-box verdict-steal" style="margin-top:12px;">
                  <div style="font-weight:700;margin-bottom:6px;">🎯 你雷达中已采入的同款真实最低在售：</div>
                  ${liveMatches
                    .slice(0, 2)
                    .map(
                      (m) => `
                      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap;">
                        <span><strong>${Engine.formatCny(m.listing.effectivePriceCny)}</strong> · ${esc(m.listing.title.slice(0, 42))}</span>
                        <a class="btn btn-sm btn-primary" href="${esc(m.listing.url)}" target="_blank" rel="noopener">直达最低价购买 ↗</a>
                      </div>
                    `
                    )
                    .join("")}
                </div>`
              : ""
          }

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:14px 0 6px;">
            <div style="font-size:13.5px;font-weight:700;">🛒 各大平台最低价直达链接与历史成交核验</div>
            <div class="topbar-actions">
              <button class="btn btn-sm" id="btnCopyScanZh" data-copy-txt="${esc(cleanZhQuery)}">📋 复制闲鱼/卡淘词</button>
              <button class="btn btn-sm" id="btnCopyScanEn" data-copy-txt="${esc(cleanEnQuery)}">📋 复制 eBay 英文词</button>
              ${matchedCard && sc.imageDataUrl ? `<button class="btn btn-sm btn-green" id="btnSaveScanToCardArt">📸 设为该卡实拍图鉴</button>` : ""}
            </div>
          </div>
          <div class="lowest-link-grid">
            ${lowestLinks
              .map(
                (lk) => `
                <a class="lowest-link-card" href="${esc(lk.url)}" target="_blank" rel="noopener">
                  <div style="display:flex;justify-content:space-between;align-items:center;">
                    <span class="tag ${lk.badgeClass}">${esc(lk.badge)}</span>
                    <span style="color:var(--accent);font-size:12px;font-weight:700;">去比价 ↗</span>
                  </div>
                  <strong>${esc(lk.platform)}</strong>
                  <span>${esc(lk.desc)}</span>
                </a>
              `
              )
              .join("")}
          </div>

          ${
            activeInfo.ocrRawText
              ? `<div class="text-muted" style="font-size:11px;margin-top:10px;opacity:0.75;">OCR 读取原文：${esc(activeInfo.ocrRawText.slice(0, 140))}</div>`
              : ""
          }

          ${matchedCard ? `<div style="margin-top:16px;"><div style="font-size:13px;font-weight:700;margin-bottom:8px;">📈 该卡跨平台历史成交走势</div><div id="scanHistoryChart"></div></div>` : ""}
        </div>
      `;
    }

    return `
      <div class="topbar">
        <div>
          <div class="page-title">📷 手机拍照 / 上传图片识卡比价</div>
          <div class="page-desc">无需 API Key、无需登录：拍完球星卡自动在手机本机识别卡面，直接给出各平台最低价链接并对比历史成交价</div>
        </div>
      </div>

      <div class="two-col">
        <div class="panel">
          <div class="scan-dropzone">
            ${
              sc.imageDataUrl
                ? `<img class="scan-preview-img" src="${sc.imageDataUrl}" alt="上传的球星卡" />`
                : `<div style="font-size:40px;margin-bottom:6px;">📸</div>
                   <div style="font-size:15px;font-weight:700;margin-bottom:4px;">直接拍照或上传球星卡图片</div>
                   <div class="text-muted" style="font-size:12px;margin-bottom:14px;">拍完自动识别（支持全部 NBA 球星、裸卡与 PSA/BGS 评级壳，完全免费免 Key）</div>`
            }
            <div class="topbar-actions" style="justify-content:center;">
              <label class="btn btn-primary" style="cursor:pointer;padding:10px 18px;font-size:14px;">
                📸 立即拍照识卡
                <input type="file" id="inpCameraCapture" accept="image/*" capture="environment" style="display:none;" />
              </label>
              <label class="btn btn-green" style="cursor:pointer;padding:10px 18px;font-size:14px;">
                🖼️ 从相册选图
                <input type="file" id="inpAlbumUpload" accept="image/*" style="display:none;" />
              </label>
            </div>
            ${
              sc.loading
                ? `<div class="ocr-progress-box">
                    <div style="display:flex;justify-content:space-between;font-size:12px;">
                      <strong id="ocrProgressMsg">${esc(sc.progressMsg || "正在本机识别卡面文字...")}</strong>
                      <span id="ocrProgressPct">${sc.progressPct || 10}%</span>
                    </div>
                    <div class="ocr-progress-track">
                      <div class="ocr-progress-fill" id="ocrProgressFill" style="width:${sc.progressPct || 10}%"></div>
                    </div>
                  </div>`
                : sc.imageDataUrl
                ? `<div style="margin-top:10px;">
                    <button class="btn btn-sm" id="btnRunLocalOcr">🔄 重新识别此图片</button>
                  </div>`
                : ""
            }
            ${sc.error ? `<div class="text-red" style="font-size:12px;margin-top:8px;">${esc(sc.error)}</div>` : ""}
          </div>

          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border);">
            <div style="font-size:13px;font-weight:700;margin-bottom:8px;">⚡ 光线反光辅助：从 11 位重点球星卡库快速直选</div>
            <div class="form-grid">
              <div class="field">
                <label>球员</label>
                <select class="select" id="selScanPlayer">
                  ${state.players.map((p) => `<option value="${p.id}" ${p.id === sc.manualPlayerId ? "selected" : ""}>${esc(p.shortZh)} (${esc(p.nameEn)})</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label>品相/评级</label>
                <select class="select" id="selScanGrade">
                  ${["Raw 裸卡", "PSA 10", "PSA 9", "BGS 9.5", "PSA 8"]
                    .map((g) => `<option value="${g}" ${g === sc.manualGrade ? "selected" : ""}>${g}</option>`)
                    .join("")}
                </select>
              </div>
            </div>
            <div class="field">
              <label>关键词过滤（如 prizm / 银折 / rc / 签字 / 2023）</label>
              <input class="input" id="inpScanQuickFilter" placeholder="输入系列或年份快速定位..." value="${esc(sc.manualQuery)}" />
            </div>
            <div class="field">
              <label>选择对应球星卡（共 ${filteredManualCards.length} 款）</label>
              <select class="select" id="selScanExactCard">
                <option value="">-- 点击选择具体球星卡 --</option>
                ${filteredManualCards
                  .map((c) => `<option value="${c.id}" ${c.id === sc.matchedCardId ? "selected" : ""}>${esc(c.year)} ${esc(c.setName)} · ${esc(c.parallel)} ${esc(c.serial)} (${esc(c.grade)})</option>`)
                  .join("")}
              </select>
            </div>
          </div>
        </div>

        <div>${rightResultHtml}</div>
      </div>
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
            <td>${CardArt.renderCardThumbHtml(c, p, "", "xs")}</td>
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
            <td>
              <button class="btn btn-sm" data-open-card="${c.id}">详情</button>
            </td>
          </tr>
        `;
      })
      .join("");

    const galleryHtml = filteredCards
      .map((c) => {
        const p = getPlayerById(c.playerId);
        const st = Engine.computeCardStats(c, state.sales, state.settings);
        return `
          <div class="gallery-card ${c.id === ui.selectedCardId ? "selected-row" : ""}" data-select-card="${c.id}">
            ${CardArt.renderCardThumbHtml(c, p, "", "md")}
            <div style="font-size:12px;font-weight:700;line-height:1.35;">${esc(c.year)} ${esc(c.setName)}</div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;justify-content:center;">
              ${renderGradeBadge(c.grade)}
              ${renderCategoryBadge(c.category)}
            </div>
            <div style="font-size:16px;font-weight:800;color:var(--accent);">${Engine.formatCny(st.trimmedMedian)}</div>
            <div class="text-muted" style="font-size:11px;">区间 ${Engine.formatCny(st.minPrice)} ~ ${Engine.formatCny(st.maxPrice)}</div>
            <div style="display:flex;gap:5px;width:100%;">
              <button class="btn btn-sm" style="flex:1;" data-open-card="${c.id}">📈 走势</button>
              <a class="btn btn-sm" style="flex:1;" href="${esc(CardArt.buildRealCardPhotoSearchUrl(c, p))}" target="_blank" rel="noopener" onclick="event.stopPropagation();">🔍 实卡图 ↗</a>
            </div>
          </div>
        `;
      })
      .join("");

    const selectedPlayer = selectedCard ? getPlayerById(selectedCard.playerId) : null;
    const detailPanelHtml = selectedCard
      ? `
        <div class="panel">
          <div class="panel-header">
            <div>
              <div class="panel-title">
                📈 ${esc(selectedPlayer.shortZh)} · ${esc(selectedCard.year)} ${esc(selectedCard.setName)}
                ${renderGradeBadge(selectedCard.grade)}
              </div>
              <div class="text-muted" style="font-size:12px;margin-top:3px;">
                去极值中位数 <strong class="text-accent">${Engine.formatCny(selectedStats.trimmedMedian)}</strong> ·
                区间 ${Engine.formatCny(selectedStats.minPrice)} ~ ${Engine.formatCny(selectedStats.maxPrice)} ·
                共 ${selectedStats.count} 笔跨平台成交
              </div>
            </div>
            <div class="topbar-actions">
              <button class="btn btn-sm btn-primary" data-add-sale-for="${selectedCard.id}">＋ 录入真实成交价</button>
              <a class="btn btn-sm" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(selectedCard.searchKeywords[1] || selectedCard.setName)}&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener">查 eBay 实卡图与成交 ↗</a>
              <a class="btn btn-sm" href="https://130point.com/sales/" target="_blank" rel="noopener">查 130point ↗</a>
            </div>
          </div>

          <div class="comps-hero-layout">
            <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
              ${CardArt.renderCardThumbHtml(selectedCard, selectedPlayer, "", "lg")}
              <button class="btn btn-sm" style="width:100%;" data-open-card="${selectedCard.id}">🖼️ 放大 / 自定义实卡图</button>
            </div>
            <div id="compsMainChart"></div>
          </div>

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
          <div class="panel-title">球星卡图鉴与行情总览（共 ${filteredCards.length} 张）</div>
          <div class="topbar-actions">
            <button class="btn btn-sm ${ui.compsViewMode === "gallery" ? "btn-primary" : ""}" id="btnModeGallery">🖼️ 图鉴画廊视图</button>
            <button class="btn btn-sm ${ui.compsViewMode === "table" ? "btn-primary" : ""}" id="btnModeTable">📋 表格视图</button>
          </div>
        </div>
        ${
          ui.compsViewMode === "gallery"
            ? `<div class="card-gallery-grid">${galleryHtml}</div>`
            : `<div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>图鉴</th>
                      <th>球员</th>
                      <th>年份与系列</th>
                      <th>评级</th>
                      <th>去极值中位数</th>
                      <th>历史成交区间</th>
                      <th>eBay 均价</th>
                      <th>卡淘均价</th>
                      <th>近期趋势</th>
                      <th>操作</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>`
        }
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
          <div class="form-grid">
            <div class="field">
              <label>卖家标价（人民币 ¥）</label>
              <input class="input" type="number" id="inpParsePrice" placeholder="例如：9800" value="${esc(ui.parserInput.price)}" />
            </div>
            <div class="field">
              <label>真实商品详情页链接（如需加入雷达请粘贴）</label>
              <input class="input" id="inpParseUrl" placeholder="https://www.goofish.com/item?id=..." value="${esc(ui.parserInput.url || "")}" />
            </div>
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
            ${renderGradeBadge(card.grade)}
          </div>
          <div class="text-muted" style="font-size:12.5px;margin-top:3px;">
            ${esc(card.brand)} · ${esc(card.parallel)} ${esc(card.serial)} · 去极值中位数 <strong class="text-accent">${Engine.formatCny(stats.trimmedMedian)}</strong>
          </div>
        </div>
        <button class="btn btn-sm" id="btnCloseModal">✕ 关闭</button>
      </div>
      <div class="comps-hero-layout" style="margin-bottom:16px;">
        <div style="display:flex;flex-direction:column;align-items:center;gap:8px;">
          ${CardArt.renderCardThumbHtml(card, p, "", "lg")}
          <a class="btn btn-sm btn-primary" style="width:100%;" href="${esc(CardArt.buildRealCardPhotoSearchUrl(card, p))}" target="_blank" rel="noopener">🔍 看真卡实拍大图 ↗</a>
        </div>
        <div id="modalChartBox"></div>
      </div>
      <div class="field" style="margin-bottom:14px;">
        <label>替换此系列的真实球星卡图片（支持手机/电脑直接传图，或粘贴图片网址，自动同步该系列所有评级版本）</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <label class="btn btn-sm btn-green" style="cursor:pointer;">
            📷 上传真卡照片
            <input type="file" id="inpUploadCardArt" accept="image/*" style="display:none;" />
          </label>
          <input class="input" style="flex:1;min-width:180px;" id="inpCustomCardImg" placeholder="或粘贴图片网址 https://..." value="${esc(card.customImageUrl && card.customImageUrl.startsWith("http") ? card.customImageUrl : "")}" />
          <button class="btn btn-sm btn-primary" id="btnSaveCustomCardImg">保存网址</button>
        </div>
      </div>
      <div style="font-size:13px;font-weight:700;margin-bottom:8px;">不同评级价值对比</div>
      <div id="modalGradeBars" style="margin-bottom:16px;"></div>
      <div class="topbar-actions">
        <button class="btn btn-primary btn-sm" id="btnModalAddSale">＋ 为此卡录入新成交价</button>
        <a class="btn btn-sm" href="https://www.goofish.com/search?q=${encodeURIComponent(p.shortZh.replace(/·/g, "") + " 球星卡")}" target="_blank" rel="noopener">去闲鱼搜真货 ↗</a>
        <a class="btn btn-sm" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(card.searchKeywords[1] || card.setName)}&_sop=15&LH_BIN=1" target="_blank" rel="noopener">去 eBay 看最低一口价 ↗</a>
        <a class="btn btn-sm" href="https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(card.searchKeywords[1] || card.setName)}&LH_Sold=1&LH_Complete=1" target="_blank" rel="noopener">去 eBay 查已成交 ↗</a>
      </div>
    `);

    Charts.renderPriceHistoryChart(document.getElementById("modalChartBox"), card, stats, Seed.PLATFORMS);
    Charts.renderGradeComparison(document.getElementById("modalGradeBars"), card);
    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnModalAddSale").onclick = () => openAddSaleModal(card.id);

    const applyImageToSeries = (imgSrc) => {
      const targetModelId = card.modelId || card.id;
      state.cards.forEach((c) => {
        if (c.modelId === targetModelId || c.id === card.id) {
          c.customImageUrl = imgSrc;
        }
      });
      persist();
      showToast("✅ 已保存真卡实拍图，并同步应用到该系列的裸卡/评级卡图鉴！", "success");
      openCardDetailModal(card.id);
      render();
    };

    document.getElementById("btnSaveCustomCardImg").onclick = () => {
      applyImageToSeries(document.getElementById("inpCustomCardImg").value.trim());
    };
    document.getElementById("inpUploadCardArt").onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const compressed = await Scanner.compressImageFile(file, 460);
        applyImageToSeries(compressed);
      } catch (err) {
        showToast("图片保存失败：" + err.message, "danger");
      }
    };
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
          <label>真实商品详情页链接（必填，https://...）</label>
          <input class="input" id="mLstUrl" placeholder="https://www.goofish.com/item?id=..." />
        </div>
      </div>
      <button class="btn btn-primary" style="width:100%;margin-top:6px;" id="btnSubmitListing">加入真实雷达并比价</button>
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
      if (!/^https?:\/\//i.test(url)) {
        showToast("请填写有效的真实商品直达链接（以 https:// 开头）", "danger");
        return;
      }
      const newListing = {
        id: "lst-real-" + Date.now(),
        platform,
        cardId,
        title,
        description,
        priceCny,
        currency: "CNY",
        originalPrice: priceCny,
        sellerName: "手动录入",
        sellerCredit: "真实在售",
        listedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
        url,
        isVerifiedReal: true,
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
        showToast("已加入真实监控列表（当前标价高于设定阈值）");
      }
      render();
    };
  }

  function openBatchImportModal() {
    openModal(`
      <div class="modal-header">
        <div>
          <div style="font-size:17px;font-weight:700;">📥 批量粘贴导入真实在售商品</div>
          <div class="text-muted" style="font-size:12px;margin-top:2px;">支持直接粘贴「一键比价书签」复制的 JSON，或按行粘贴：<code>真实链接 价格 标题</code></div>
        </div>
        <button class="btn btn-sm" id="btnCloseModal">✕</button>
      </div>
      <div class="field">
        <label>粘贴真实商品数据</label>
        <textarea class="textarea" id="mBatchText" style="min-height:170px;" placeholder='格式1：直接粘贴书签复制的 JSON&#10;格式2（每行一条真实商品）：&#10;https://www.goofish.com/item?id=123456789 ¥450 97-98 Topps Chrome 115 邓肯 RC 裸卡'></textarea>
      </div>
      <button class="btn btn-primary" style="width:100%;" id="btnRunBatchImport">⚡ 一键解析并对比历史成交价</button>
    `);

    document.getElementById("btnCloseModal").onclick = closeModal;
    document.getElementById("btnRunBatchImport").onclick = async () => {
      const raw = document.getElementById("mBatchText").value.trim();
      if (!raw) {
        showToast("请先粘贴商品数据", "danger");
        return;
      }
      try {
        const items = Importer.parsePastedBatch(raw);
        if (!items.length) {
          showToast("未识别到含真实 https 链接与标价的商品，请检查格式", "danger");
          return;
        }
        closeModal();
        await ingestRealItems(items, "批量粘贴");
      } catch (err) {
        showToast("解析失败：" + err.message, "danger");
      }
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
      document.getElementById("btnBatchImport").onclick = openBatchImportModal;

      const emptyBatch = document.getElementById("btnEmptyBatchImport");
      if (emptyBatch) emptyBatch.onclick = openBatchImportModal;
      const emptySingle = document.getElementById("btnEmptySingleAdd");
      if (emptySingle) emptySingle.onclick = openAddListingModal;

      const clearBtn = document.getElementById("btnClearListings");
      if (clearBtn) {
        clearBtn.onclick = () => {
          if (confirm("确定清空当前雷达列表里的所有商品，准备采集新一轮真实在售商品吗？")) {
            state.listings = [];
            persist();
            showToast("已清空雷达列表");
            render();
          }
        };
      }

      const bmBtn = document.getElementById("bookmarkletDragBtn");
      if (bmBtn) {
        bmBtn.addEventListener("click", (e) => {
          e.preventDefault();
          showToast("💡 请<strong>按住鼠标左键</strong>将此橙色按钮直接<strong>拖到浏览器顶部书签栏</strong>！或者点右侧「复制书签代码」手动新建书签。", "info");
        });
      }

      const copyBm = document.getElementById("btnCopyBookmarklet");
      if (copyBm) {
        copyBm.onclick = async () => {
          const code = Importer.buildBookmarkletCode();
          try {
            await navigator.clipboard.writeText(code);
            showToast("✅ 已复制书签代码！在浏览器书签栏右键「添加网页」，名称填【闲鱼一键比价】，网址粘贴此代码即可。", "success");
          } catch (_) {
            prompt("请复制以下书签代码并保存为浏览器书签网址：", code);
          }
        };
      }

      main.querySelectorAll("[data-bind-card]").forEach((sel) => {
        sel.onchange = () => {
          const item = state.listings.find((x) => x.id === sel.dataset.bindCard);
          if (item && sel.value) {
            item.cardId = sel.value;
            persist();
            showToast("已绑定标准卡并自动完成历史价对比！", "success");
            render();
          }
        };
      });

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

    if (ui.tab === "scan") {
      const matchedCard = ui.scan.matchedCardId ? state.cards.find((c) => c.id === ui.scan.matchedCardId) : null;
      if (matchedCard && document.getElementById("scanHistoryChart")) {
        const st = Engine.computeCardStats(matchedCard, state.sales, state.settings);
        Charts.renderPriceHistoryChart(document.getElementById("scanHistoryChart"), matchedCard, st, Seed.PLATFORMS);
      }

      const runLocalOcrNow = async () => {
        if (!ui.scan.imageDataUrl) return;
        ui.scan.loading = true;
        ui.scan.error = "";
        ui.scan.progressPct = 8;
        ui.scan.progressMsg = "正在启动本机免 Key OCR 识别引擎...";
        render();

        try {
          const info = await Scanner.recognizeCardLocally(ui.scan.imageDataUrl, state.players, (pct, msg) => {
            ui.scan.progressPct = pct;
            ui.scan.progressMsg = msg;
            const msgEl = document.getElementById("ocrProgressMsg");
            const pctEl = document.getElementById("ocrProgressPct");
            const fillEl = document.getElementById("ocrProgressFill");
            if (msgEl) msgEl.textContent = msg;
            if (pctEl) pctEl.textContent = pct + "%";
            if (fillEl) fillEl.style.width = pct + "%";
          });

          ui.scan.aiInfo = info;
          const synth = `${info.year || ""} ${info.playerZh || ""} ${info.playerEn || ""} ${info.brand || ""} ${info.setName || ""} ${info.parallel || ""} ${info.serial || ""} ${info.grade || ""}`;
          const strict = Engine.matchRealListingStrictly(synth, "", state.cards, state.players);
          ui.scan.matchedCardId = strict.cardId || "";
          if (strict.playerId) ui.scan.manualPlayerId = strict.playerId;
          if (strict.detectedGrade) ui.scan.manualGrade = strict.detectedGrade;

          showToast(
            info.playerEn
              ? `✅ 识卡完成：<strong>${esc(info.playerZh)}</strong> · ${esc(info.brand)} (${esc(info.grade)})`
              : "已读取卡面文字，可在右侧微调关键词立即查看各平台最低价！",
            info.playerEn ? "success" : "info"
          );
        } catch (err) {
          ui.scan.error = "本地识别遇到网络或图片问题：" + err.message + "（可在下方直接快选球星卡）";
        } finally {
          ui.scan.loading = false;
          render();
        }
      };

      const handlePhotoFile = async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        try {
          ui.scan.error = "";
          ui.scan.aiInfo = null;
          ui.scan.matchedCardId = "";
          ui.scan.imageDataUrl = await Scanner.compressImageFile(file, 1200);
          await runLocalOcrNow();
        } catch (err) {
          showToast("图片处理失败：" + err.message, "danger");
        }
      };

      document.getElementById("inpCameraCapture").onchange = handlePhotoFile;
      document.getElementById("inpAlbumUpload").onchange = handlePhotoFile;

      const rerunBtn = document.getElementById("btnRunLocalOcr");
      if (rerunBtn) rerunBtn.onclick = runLocalOcrNow;

      const applyEditBtn = document.getElementById("btnApplyScanEdit");
      if (applyEditBtn) {
        applyEditBtn.onclick = () => {
          const edited = (document.getElementById("inpScanEditEn").value || "").trim();
          if (!edited) return;
          const reParsed = Scanner.parseOcrTextToCardInfo(edited, "", state.players);
          reParsed.searchEn = edited;
          ui.scan.aiInfo = reParsed;
          const strict = Engine.matchRealListingStrictly(edited, "", state.cards, state.players);
          ui.scan.matchedCardId = strict.cardId || "";
          showToast("✅ 已按新关键词刷新全平台最低价与历史成交对比！", "success");
          render();
        };
      }

      main.querySelectorAll("[data-scan-attr]").forEach((btn) => {
        btn.onclick = () => {
          const attr = btn.dataset.scanAttr;
          const baseInfo = ui.scan.aiInfo
            ? { ...ui.scan.aiInfo }
            : matchedCard
            ? {
                playerEn: getPlayerById(matchedCard.playerId).nameEn,
                playerZh: getPlayerById(matchedCard.playerId).shortZh,
                brand: matchedCard.brand,
                year: matchedCard.year,
                setName: matchedCard.setName,
                parallel: matchedCard.parallel,
                grade: matchedCard.grade,
                isRookie: matchedCard.isRookie,
                isAuto: matchedCard.parallel === "Auto"
              }
            : null;
          if (!baseInfo) return;
          if (attr === "auto") {
            baseInfo.isAuto = !baseInfo.isAuto;
            baseInfo.parallel = baseInfo.isAuto ? "Auto" : "Base";
          } else if (attr === "silver") {
            baseInfo.parallel = baseInfo.parallel === "Silver Prizm" ? "Base" : "Silver Prizm";
          } else if (attr === "rc") {
            baseInfo.isRookie = !baseInfo.isRookie;
          }
          baseInfo.searchEn = "";
          ui.scan.aiInfo = baseInfo;
          ui.scan.matchedCardId = "";
          render();
        };
      });

      main.querySelectorAll("[data-scan-grade]").forEach((btn) => {
        btn.onclick = () => {
          const g = btn.dataset.scanGrade;
          if (ui.scan.aiInfo) {
            ui.scan.aiInfo.grade = g;
            ui.scan.aiInfo.searchEn = "";
          }
          ui.scan.manualGrade = g;
          if (matchedCard && matchedCard.modelId) {
            const sib = state.cards.find((x) => x.modelId === matchedCard.modelId && x.grade === g);
            ui.scan.matchedCardId = sib ? sib.id : "";
          }
          render();
        };
      });

      ["btnCopyScanZh", "btnCopyScanEn"].forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.onclick = async () => {
          const txt = el.dataset.copyTxt || "";
          try {
            await navigator.clipboard.writeText(txt);
            showToast(`✅ 已复制「${esc(txt)}」，可直接切到闲鱼/卡淘/130point 粘贴搜索！`, "success");
          } catch (_) {
            prompt("请复制以下搜索词：", txt);
          }
        };
      });

      const saveArtBtn = document.getElementById("btnSaveScanToCardArt");
      if (saveArtBtn && matchedCard && ui.scan.imageDataUrl) {
        saveArtBtn.onclick = () => {
          const targetModelId = matchedCard.modelId || matchedCard.id;
          state.cards.forEach((c) => {
            if (c.modelId === targetModelId || c.id === matchedCard.id) {
              c.customImageUrl = ui.scan.imageDataUrl;
            }
          });
          persist();
          showToast("✅ 已把这张实拍图设为该系列的真实卡面图鉴！", "success");
          render();
        };
      }

      document.getElementById("selScanPlayer").onchange = (e) => {
        ui.scan.manualPlayerId = e.target.value;
        ui.scan.matchedCardId = "";
        render();
      };
      document.getElementById("selScanGrade").onchange = (e) => {
        ui.scan.manualGrade = e.target.value;
        ui.scan.matchedCardId = "";
        render();
      };
      document.getElementById("inpScanQuickFilter").oninput = (e) => {
        ui.scan.manualQuery = e.target.value;
        render();
      };
      document.getElementById("selScanExactCard").onchange = (e) => {
        ui.scan.matchedCardId = e.target.value;
        ui.scan.aiInfo = null;
        render();
      };
      const askInp = document.getElementById("inpScanAskPrice");
      if (askInp) {
        askInp.oninput = (e) => {
          ui.scan.askingPrice = e.target.value;
          render();
        };
      }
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
      const btnGal = document.getElementById("btnModeGallery");
      const btnTab = document.getElementById("btnModeTable");
      if (btnGal) btnGal.onclick = () => { ui.compsViewMode = "gallery"; render(); };
      if (btnTab) btnTab.onclick = () => { ui.compsViewMode = "table"; render(); };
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
        const url = (document.getElementById("inpParseUrl") ? document.getElementById("inpParseUrl").value : "").trim();
        ui.parserInput = { title, desc, price, url };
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
          const urlVal = (document.getElementById("inpParseUrl") ? document.getElementById("inpParseUrl").value : ui.parserInput.url || "").trim();
          if (!/^https?:\/\//i.test(urlVal)) {
            showToast("请先在左侧粘贴该商品的真实详情页链接（https://...）再加入真实雷达！", "danger");
            return;
          }
          state.listings.unshift({
            id: "lst-real-" + Date.now(),
            platform: urlVal.includes("ebay.") ? "ebay" : urlVal.includes("cardhobby") ? "cardhobby" : "xianyu",
            cardId: ui.parserResult.bestMatch.card.id,
            title: ui.parserInput.title,
            description: ui.parserInput.desc,
            priceCny: Number(ui.parserInput.price) || 0,
            currency: "CNY",
            originalPrice: Number(ui.parserInput.price) || 0,
            sellerName: "文案解析录入",
            sellerCredit: "真实在售",
            listedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
            url: urlVal,
            isVerifiedReal: true,
            status: "new"
          });
          persist();
          ui.tab = "radar";
          showToast("已带真实链接添加到雷达！", "success");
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
    else if (ui.tab === "scan") main.innerHTML = renderScanView();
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

  async function handleIncomingHash() {
    const imported = Importer.consumeHashImport();
    if (imported && imported.items && imported.items.length) {
      await ingestRealItems(imported.items, "闲鱼/eBay一键比价 v4", imported.skipped || 0);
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

    window.addEventListener("hashchange", () => {
      handleIncomingHash();
    });

    render();

    // 1) 自动接收书签一键采入的真实商品
    handleIncomingHash();

    // 2) 自动拉取云端 eBay 官方 API 同步的真实在售商品（如已配置 Secrets）
    Importer.fetchCloudLiveListings().then((cloudItems) => {
      if (cloudItems && cloudItems.length) {
        ingestRealItems(cloudItems, "eBay 云端实时巡检");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
