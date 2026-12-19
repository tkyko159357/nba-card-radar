/**
 * CourtSide Radar - NBA 球星卡全系列真人图鉴与评级壳渲染引擎 v2
 * 结合官方 NBA 高清透明球星肖像（cdn.nba.com）+ 20+ 经典系列卡面边框 + PSA红标壳 / BGS金标壳 / Raw裸卡外观
 */
(function (global) {
  function escXml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function getPlayerPortraitUrl(player, size) {
    if (!player || !player.nbaId) return "";
    const dim = size === "xs" || size === "avatar" ? "260x190" : "1040x760";
    return `https://cdn.nba.com/headshots/nba/latest/${dim}/${player.nbaId}.png`;
  }

  function detectSeriesSkin(card) {
    const hay = `${card.year || ""} ${card.brand || ""} ${card.setName || ""} ${card.parallel || ""}`.toLowerCase();
    if (hay.includes("kaboom")) return { id: "kaboom", bg1: "#7f1d1d", bg2: "#f59e0b", accent: "#fde047", badge: "KABOOM!", motif: "burst" };
    if (hay.includes("downtown")) return { id: "downtown", bg1: "#1e1b4b", bg2: "#db2777", accent: "#38bdf8", badge: "DOWNTOWN", motif: "skyline" };
    if (hay.includes("stained glass")) return { id: "stainedGlass", bg1: "#0f172a", bg2: "#4f46e5", accent: "#22d3ee", badge: "STAINED GLASS", motif: "mosaic" };
    if (hay.includes("jambalaya")) return { id: "jambalaya", bg1: "#312e81", bg2: "#ec4899", accent: "#fde047", badge: "JAMBALAYA", motif: "burst" };
    if (hay.includes("scoring kings")) return { id: "scoringKings", bg1: "#2e1065", bg2: "#6d28d9", accent: "#facc15", badge: "SCORING KINGS", motif: "lightning" };
    if (hay.includes("beam team")) return { id: "beamTeam", bg1: "#09090b", bg2: "#1e293b", accent: "#38bdf8", badge: "BEAM TEAM", motif: "beams" };
    if (hay.includes("national treasures")) return { id: "nt", bg1: "#1c1917", bg2: "#44403c", accent: "#eab308", badge: "NATIONAL TREASURES", motif: "luxury" };
    if (hay.includes("flawless")) return { id: "flawless", bg1: "#0c1222", bg2: "#1e293b", accent: "#fbbf24", badge: "FLAWLESS", motif: "diamond" };
    if (hay.includes("immaculate")) return { id: "immaculate", bg1: "#1e293b", bg2: "#334155", accent: "#f8fafc", badge: "IMMACULATE", motif: "luxury" };
    if (hay.includes("exquisite")) return { id: "exquisite", bg1: "#09090b", bg2: "#292524", accent: "#d4af37", badge: "EXQUISITE", motif: "luxury" };
    if (hay.includes("noir")) return { id: "noir", bg1: "#030712", bg2: "#18181b", accent: "#e2e8f0", badge: "NOIR", motif: "spotlight" };
    if (hay.includes("mercury")) return { id: "mercury", bg1: "#0f172a", bg2: "#312e81", accent: "#38bdf8", badge: "TOPPS MERCURY", motif: "prism" };
    if (hay.includes("cosmic")) return { id: "cosmic", bg1: "#1e1b4b", bg2: "#701a75", accent: "#f472b6", badge: "COSMIC CHROME", motif: "burst" };
    if (hay.includes("prizm")) return { id: "prizm", bg1: "#0f172a", bg2: "#334155", accent: "#e2e8f0", badge: "PRIZM", motif: "prism" };
    if (hay.includes("select")) return { id: "select", bg1: "#090d16", bg2: "#1e293b", accent: "#38bdf8", badge: "SELECT", motif: "prism" };
    if (hay.includes("optic")) return { id: "optic", bg1: "#0c1e3d", bg2: "#1d4ed8", accent: "#e0f2fe", badge: "OPTIC", motif: "prism" };
    if (hay.includes("topps chrome") || hay.includes("bowman chrome") || hay.includes("finest")) {
      return { id: "chrome", bg1: "#111827", bg2: "#374151", accent: "#cbd5e1", badge: (card.brand || "CHROME").toUpperCase(), motif: "chrome" };
    }
    if (hay.includes("1986-87") && hay.includes("fleer")) {
      return { id: "fleer86", bg1: "#1d4ed8", bg2: "#dc2626", accent: "#facc15", badge: "86 FLEER", motif: "vintage86" };
    }
    if (hay.includes("metal")) return { id: "metal", bg1: "#09090b", bg2: "#312e81", accent: "#a5b4fc", badge: "METAL UNIVERSE", motif: "lightning" };
    if (hay.includes("sp authentic")) return { id: "spa", bg1: "#0f172a", bg2: "#1e3a8a", accent: "#fbbf24", badge: "SP AUTHENTIC", motif: "chrome" };
    return { id: "classic", bg1: "#111827", bg2: "#1f2937", accent: "#f97316", badge: (card.brand || "NBA").toUpperCase(), motif: "classic" };
  }

  function buildMotifSvg(skin, playerColor, isHolo) {
    const holoOverlay = isHolo
      ? `<rect x="8" y="8" width="164" height="236" rx="8" fill="url(#holoGrad)" opacity="0.24" />`
      : "";

    if (skin.motif === "vintage86") {
      return `
        <rect x="6" y="6" width="168" height="240" rx="8" fill="#ffffff" />
        <rect x="11" y="11" width="158" height="114" fill="#dc2626" />
        <rect x="11" y="125" width="158" height="116" fill="#1d4ed8" />
        <rect x="17" y="17" width="146" height="218" fill="#0f172a" />
        <polygon points="17,17 95,17 17,56" fill="#facc15" opacity="0.9" />
      `;
    }
    if (skin.motif === "prism") {
      return `
        <polygon points="8,8 172,8 156,34 24,34" fill="${skin.accent}" opacity="0.18" />
        <polygon points="8,244 172,244 156,216 24,216" fill="${playerColor}" opacity="0.28" />
        <path d="M8,64 L36,38 L36,214 L8,186 Z" fill="#ffffff" opacity="0.09" />
        <path d="M172,64 L144,38 L144,214 L172,186 Z" fill="#ffffff" opacity="0.09" />
        ${holoOverlay}
      `;
    }
    if (skin.motif === "luxury" || skin.motif === "diamond") {
      return `
        <rect x="13" y="13" width="154" height="226" rx="6" fill="none" stroke="${skin.accent}" stroke-width="1.6" opacity="0.85" />
        <rect x="18" y="18" width="144" height="216" rx="4" fill="none" stroke="${skin.accent}" stroke-width="0.6" opacity="0.45" />
      `;
    }
    if (skin.motif === "burst") {
      return `
        <g opacity="0.26" stroke="#fde047" stroke-width="6">
          <line x1="90" y1="115" x2="10" y2="20" /><line x1="90" y1="115" x2="90" y2="8" />
          <line x1="90" y1="115" x2="170" y2="20" /><line x1="90" y1="115" x2="170" y2="115" />
          <line x1="90" y1="115" x2="170" y2="230" /><line x1="90" y1="115" x2="10" y2="230" />
        </g>
      `;
    }
    if (skin.motif === "skyline") {
      return `<path d="M10,188 L10,150 L26,150 L26,162 L38,162 L38,132 L54,132 L54,154 L70,154 L70,122 L88,122 L88,148 L106,148 L106,128 L124,128 L124,156 L142,156 L142,140 L160,140 L160,162 L170,162 L170,188 Z" fill="#0f172a" opacity="0.65" />`;
    }
    if (skin.motif === "mosaic") {
      return `
        <polygon points="10,10 90,60 10,120" fill="#f43f5e" opacity="0.26" />
        <polygon points="170,10 90,60 170,120" fill="#38bdf8" opacity="0.26" />
        <polygon points="10,120 90,170 10,240" fill="#f59e0b" opacity="0.26" />
        <polygon points="170,120 90,170 170,240" fill="#10b981" opacity="0.26" />
      `;
    }
    if (skin.motif === "spotlight") {
      return `<polygon points="90,10 24,225 156,225" fill="url(#spotGrad)" opacity="0.35" />`;
    }
    if (skin.motif === "lightning") {
      return `<polyline points="26,35 66,92 48,102 102,168" fill="none" stroke="${skin.accent}" stroke-width="3" opacity="0.6" />`;
    }
    if (skin.motif === "beams") {
      return `
        <line x1="0" y1="40" x2="180" y2="175" stroke="#38bdf8" stroke-width="5" opacity="0.38" />
        <line x1="180" y1="55" x2="0" y2="195" stroke="#f97316" stroke-width="4" opacity="0.38" />
      `;
    }
    return holoOverlay;
  }

  function generateCardFrameDataUri(card, player) {
    const p = player || { shortZh: "NBA", nameEn: "LEGEND", jersey: "#23", team: "NBA", color: "#f97316" };
    const skin = detectSeriesSkin(card);
    const grade = String(card.grade || "Raw 裸卡");
    const isPSA = /^PSA/i.test(grade);
    const isBGS = /^BGS/i.test(grade);
    const isRaw = !isPSA && !isBGS;
    const isHolo = /silver|ref|holo|gold|prizm|chrome|finest|cracked/i.test(`${card.parallel} ${card.brand}`);
    const isAuto = /auto|rpa/i.test(`${card.parallel} ${card.setName}`);
    const isPatch = /patch|rpa/i.test(`${card.parallel} ${card.setName}`);

    const totalH = isRaw ? 252 : 306;
    const cardOffsetY = isRaw ? 0 : 54;

    let slabHeader = "";
    let slabOuter = "";
    if (isPSA) {
      const gradeLabel = grade === "PSA 10" ? "GEM MT 10" : grade === "PSA 9" ? "MINT 9" : grade === "PSA 8" ? "NM-MT 8" : grade;
      slabOuter = `<rect x="1" y="1" width="178" height="304" rx="12" fill="rgba(226,232,240,0.12)" stroke="rgba(226,232,240,0.45)" stroke-width="2" />`;
      slabHeader = `
        <rect x="8" y="8" width="164" height="40" rx="5" fill="#f8fafc" stroke="#dc2626" stroke-width="2.6" />
        <rect x="10" y="10" width="38" height="36" rx="3" fill="#dc2626" />
        <text x="29" y="32" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="900" font-family="Arial,sans-serif">PSA</text>
        <text x="54" y="24" fill="#0f172a" font-size="9" font-weight="700" font-family="Arial,sans-serif">${escXml((card.year || "") + " " + p.shortZh)}</text>
        <text x="54" y="39" fill="#dc2626" font-size="11.5" font-weight="900" font-family="Arial,sans-serif">${escXml(gradeLabel)}</text>
      `;
    } else if (isBGS) {
      slabOuter = `<rect x="1" y="1" width="178" height="304" rx="12" fill="rgba(226,232,240,0.12)" stroke="rgba(251,191,36,0.55)" stroke-width="2" />`;
      slabHeader = `
        <rect x="8" y="8" width="164" height="40" rx="5" fill="url(#goldLabel)" stroke="#b45309" stroke-width="2" />
        <text x="16" y="23" fill="#1c1917" font-size="9" font-weight="800" font-family="Arial,sans-serif">${escXml((card.year || "") + " " + p.shortZh)}</text>
        <text x="16" y="38" fill="#451a03" font-size="10" font-weight="700" font-family="Arial,sans-serif">BECKETT GRADING</text>
        <rect x="122" y="12" width="44" height="32" rx="4" fill="#1c1917" />
        <text x="144" y="33" text-anchor="middle" fill="#fbbf24" font-size="14" font-weight="900" font-family="Arial,sans-serif">${escXml(grade.replace(/BGS\s*/i, ""))}</text>
      `;
    }

    const jerseyNum = (p.jersey || "#23").split("/")[0].trim();
    const setShort = (card.setName || card.brand || "").slice(0, 22);
    const parBadge = `${card.parallel || "Base"}${card.serial ? " " + card.serial : ""}`.slice(0, 18);

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 ${totalH}" width="180" height="${totalH}">
        <defs>
          <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${skin.bg1}" />
            <stop offset="100%" stop-color="${skin.bg2}" />
          </linearGradient>
          <linearGradient id="holoGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#38bdf8" />
            <stop offset="35%" stop-color="#f472b6" />
            <stop offset="70%" stop-color="#facc15" />
            <stop offset="100%" stop-color="#34d399" />
          </linearGradient>
          <linearGradient id="goldLabel" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#fde68a" />
            <stop offset="50%" stop-color="#f59e0b" />
            <stop offset="100%" stop-color="#fcd34d" />
          </linearGradient>
          <linearGradient id="spotGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.8" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
          </linearGradient>
        </defs>
        ${slabOuter}
        ${slabHeader}
        <g transform="translate(0,${cardOffsetY})">
          <rect x="6" y="6" width="168" height="240" rx="10" fill="url(#bgGrad)" stroke="${skin.accent}" stroke-width="2" />
          ${buildMotifSvg(skin, p.color, isHolo)}

          <!-- 背底球衣号水印（肖像图叠加在其上，断网时自动露出） -->
          <text x="90" y="136" text-anchor="middle" fill="${p.color}" opacity="0.22" font-size="64" font-weight="900" font-family="Arial,sans-serif">${escXml(jerseyNum)}</text>

          <!-- 顶部年份与品牌徽章 -->
          <rect x="14" y="14" width="152" height="22" rx="5" fill="rgba(2,6,23,0.72)" />
          <text x="21" y="29" fill="${skin.accent}" font-size="9.5" font-weight="800" font-family="Arial,sans-serif">${escXml(skin.badge.slice(0, 16))}</text>
          <text x="159" y="29" text-anchor="end" fill="#e2e8f0" font-size="9" font-weight="700" font-family="Arial,sans-serif">${escXml(card.year || "")}</text>

          ${card.isRookie ? `<rect x="132" y="42" width="30" height="16" rx="4" fill="#a855f7" /><text x="147" y="53.5" text-anchor="middle" fill="#ffffff" font-size="9.5" font-weight="900" font-family="Arial,sans-serif">RC</text>` : ""}
          ${isPatch ? `<rect x="18" y="42" width="42" height="16" rx="4" fill="#0ea5e9" /><text x="39" y="53.5" text-anchor="middle" fill="#ffffff" font-size="8.5" font-weight="800" font-family="Arial,sans-serif">PATCH</text>` : ""}
          ${isAuto ? `<rect x="20" y="164" width="140" height="16" rx="4" fill="rgba(255,255,255,0.92)" /><text x="90" y="175.5" text-anchor="middle" fill="#1d4ed8" font-size="9" font-style="italic" font-weight="700" font-family="Georgia,serif">✦ Authentic Autograph ✦</text>` : ""}

          <!-- 底部球员与系列铭牌 -->
          <rect x="14" y="185" width="152" height="49" rx="6" fill="rgba(2,6,23,0.86)" stroke="${p.color}" stroke-width="1.2" />
          <text x="90" y="202" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="800" font-family="PingFang SC,Microsoft YaHei,sans-serif">${escXml(p.shortZh)} · ${escXml(p.nameEn.split(" ").pop())}</text>
          <text x="90" y="216" text-anchor="middle" fill="#cbd5e1" font-size="8.5" font-family="Arial,sans-serif">${escXml(setShort)}</text>
          <text x="90" y="228" text-anchor="middle" fill="${skin.accent}" font-size="8.5" font-weight="700" font-family="Arial,sans-serif">${escXml(parBadge)}</text>

          ${isRaw ? `<rect x="114" y="230" width="54" height="14" rx="4" fill="#0891b2" /><text x="141" y="240" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="800" font-family="Arial,sans-serif">RAW 裸卡</text>` : ""}
        </g>
      </svg>
    `.replace(/\s+/g, " ").trim();

    return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
  }

  /**
   * 渲染卡片图鉴（若有自定义实卡图或卖家实拍图则直出实拍；否则渲染「系列金属边框/评级壳 + NBA官方高清球星真人肖像」）
   */
  function renderCardThumbHtml(card, player, realPhotoUrl, size = "sm") {
    const safeCard = card || { brand: "NBA", setName: "球星卡", grade: "Raw 裸卡" };
    const frameUri = generateCardFrameDataUri(safeCard, player);
    const customOrReal = (safeCard && safeCard.customImageUrl) || realPhotoUrl || "";

    if (customOrReal) {
      return `
        <div class="card-thumb-box card-thumb-${size}">
          <img class="card-full-img" src="${customOrReal}" alt="${escXml(safeCard.setName || "NBA Card")}" loading="lazy"
               onerror="this.onerror=null;this.src='${frameUri}';" />
          <span class="thumb-real-dot" title="实拍图">实拍</span>
        </div>
      `;
    }

    const grade = String(safeCard.grade || "Raw 裸卡");
    const isSlab = /^(PSA|BGS)/i.test(grade);
    const portraitUrl = getPlayerPortraitUrl(player, size);

    return `
      <div class="card-thumb-box card-thumb-${size} ${isSlab ? "is-slab-card" : "is-raw-card"}">
        <img class="card-frame-bg" src="${frameUri}" alt="${escXml(safeCard.setName || "NBA Card")}" loading="lazy" />
        ${
          portraitUrl
            ? `<img class="card-player-portrait ${isSlab ? "portrait-slab" : "portrait-raw"}" src="${portraitUrl}" alt="${escXml((player && player.shortZh) || "")}" loading="lazy" onerror="this.style.display='none'" />`
            : ""
        }
      </div>
    `;
  }

  function renderPlayerAvatar(player) {
    const url = getPlayerPortraitUrl(player, "avatar");
    if (!url) return `<span class="roster-dot" style="background:${(player && player.color) || "#94a3b8"}"></span>`;
    return `<img class="player-mini-avatar" src="${url}" alt="${escXml(player.shortZh)}" loading="lazy" onerror="this.style.display='none'" />`;
  }

  function buildRealCardPhotoSearchUrl(card, player) {
    const p = player || { nameEn: "" };
    const cleanBrand = String((card && card.brand) || "")
      .replace(/\b(Panini|NBA|Upper Deck|Donruss|SkyBox)\b/gi, "")
      .trim();
    const numM = String((card && card.setName) || "").match(/#\d+/);
    const par = card && card.parallel && card.parallel !== "Base" ? card.parallel : "";
    const parts = [card && card.year, p.nameEn, cleanBrand || (card && card.brand), numM ? numM[0] : "", par, "basketball card"].filter(Boolean);
    return `https://www.bing.com/images/search?q=${encodeURIComponent(parts.join(" ").replace(/\s+/g, " ").trim())}`;
  }

  global.CardRadarArt = {
    getPlayerPortraitUrl,
    generateCardSvgDataUri: generateCardFrameDataUri,
    renderCardThumbHtml,
    renderPlayerAvatar,
    buildRealCardPhotoSearchUrl
  };
})(window);
