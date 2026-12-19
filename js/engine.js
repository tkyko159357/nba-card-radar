/**
 * CourtSide Radar - 核心比价统计、严格年份/评级防错配引擎、多平台自动同级估值与防误报解析器 v2
 */
(function (global) {
  function calcMedian(sortedNums) {
    if (!sortedNums.length) return 0;
    const mid = Math.floor(sortedNums.length / 2);
    if (sortedNums.length % 2 === 0) {
      return Math.round((sortedNums[mid - 1] + sortedNums[mid]) / 2);
    }
    return Math.round(sortedNums[mid]);
  }

  function getSaleCnyPrice(sale, settings) {
    const fx = Number(settings.fxRate) || 7.25;
    const intlShipping = settings.includeLandedCost ? (Number(settings.intlShippingCny) || 0) : 0;
    if (sale.currency === "USD") {
      return Math.round(Number(sale.originalPrice) * fx + intlShipping);
    }
    return Math.round(Number(sale.cnyPrice || sale.originalPrice || 0));
  }

  function computeCardStats(card, allSales, settings) {
    const cardSales = allSales
      .filter((s) => s.cardId === card.id)
      .map((s) => ({
        ...s,
        effectiveCny: getSaleCnyPrice(s, settings)
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    if (!cardSales.length) {
      const fallback = Number(card.targetPriceCny) || 0;
      return {
        count: 0,
        trimmedMedian: fallback,
        avgPrice: fallback,
        minPrice: fallback,
        maxPrice: fallback,
        trend30dPct: 0,
        lastSale: null,
        platformStats: {},
        sales: []
      };
    }

    const prices = cardSales.map((s) => s.effectiveCny).sort((a, b) => a - b);
    let trimmed = prices;
    if (prices.length >= 5) {
      const cut = Math.max(1, Math.floor(prices.length * 0.1));
      trimmed = prices.slice(cut, prices.length - cut);
    }
    const trimmedMedian = calcMedian(trimmed);
    const avgPrice = Math.round(prices.reduce((acc, v) => acc + v, 0) / prices.length);
    const minPrice = prices[0];
    const maxPrice = prices[prices.length - 1];

    const latestTs = new Date(cardSales[cardSales.length - 1].date).getTime();
    const recent = cardSales.filter((s) => latestTs - new Date(s.date).getTime() <= 45 * 86400000);
    const earlier = cardSales.filter((s) => latestTs - new Date(s.date).getTime() > 45 * 86400000);
    let trend30dPct = 0;
    if (recent.length && earlier.length) {
      const rAvg = recent.reduce((a, b) => a + b.effectiveCny, 0) / recent.length;
      const eAvg = earlier.reduce((a, b) => a + b.effectiveCny, 0) / earlier.length;
      if (eAvg > 0) trend30dPct = Number((((rAvg - eAvg) / eAvg) * 100).toFixed(1));
    }

    const platformStats = {};
    cardSales.forEach((s) => {
      if (!platformStats[s.platform]) {
        platformStats[s.platform] = { count: 0, total: 0, min: Infinity, max: 0 };
      }
      const p = platformStats[s.platform];
      p.count += 1;
      p.total += s.effectiveCny;
      p.min = Math.min(p.min, s.effectiveCny);
      p.max = Math.max(p.max, s.effectiveCny);
    });
    Object.keys(platformStats).forEach((k) => {
      platformStats[k].avg = Math.round(platformStats[k].total / platformStats[k].count);
    });

    return {
      count: cardSales.length,
      trimmedMedian,
      avgPrice,
      minPrice,
      maxPrice,
      trend30dPct,
      lastSale: cardSales[cardSales.length - 1],
      platformStats,
      sales: cardSales
    };
  }

  function extractGradeFromText(text) {
    const t = (text || "").toLowerCase();
    if (/psa\s*10/.test(t)) return "PSA 10";
    if (/psa\s*9/.test(t)) return "PSA 9";
    if (/psa\s*8/.test(t)) return "PSA 8";
    if (/psa\s*7/.test(t)) return "PSA 7";
    if (/bgs\s*9\.?5/.test(t)) return "BGS 9.5";
    if (/bgs\s*9(?!\.)/.test(t)) return "BGS 9";
    if (/bgs\s*8\.?5/.test(t)) return "BGS 8.5";
    if (/sgc\s*10/.test(t)) return "SGC 10";
    if (/裸卡|raw|未评|无评级|散卡|原卡/.test(t)) return "Raw 裸卡";
    return "";
  }

  function extractYearFromText(text) {
    const t = (text || "").toLowerCase();
    const full = t.match(/(19[89]\d|20[0-2]\d)(?:-\d{2,4})?/);
    if (full) return full[1];
    const shortM = t.match(/\b(84|86|87|88|90|92|93|95|96|97|98|99|01|02|03|06|07|08|09|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26)[-\s]?(85|87|88|89|91|93|94|96|97|98|99|00|02|03|04|07|08|09|10|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27)\b/);
    if (shortM) {
      const yy = Number(shortM[1]);
      return yy >= 80 ? `19${shortM[1]}` : `20${shortM[1]}`;
    }
    return "";
  }

  function extractSerialFromText(text) {
    const t = (text || "").toLowerCase();
    const frac = t.match(/(?:\d{1,3}\s*\/\s*(\d{1,4}))/);
    if (frac) {
      const denom = Number(frac[1]);
      if (denom >= 1 && denom <= 2500) return { denom, label: `/${denom}` };
    }
    const bian = t.match(/(\d{1,4})\s*编/);
    if (bian) {
      const denom = Number(bian[1]);
      if (denom >= 1 && denom <= 2500) return { denom, label: `/${denom}` };
    }
    if (/1\s*of\s*1|one\s*of\s*one|独一|唯一编/.test(t)) return { denom: 1, label: "1/1" };
    return null;
  }

  function extractCardFeatures(rawText, players) {
    const text = (rawText || "").toLowerCase();
    const seed = global.CardRadarSeed;

    let matchedPlayer = null;
    for (const p of players) {
      if (p.aliases.some((alias) => text.includes(alias.toLowerCase()))) {
        matchedPlayer = p;
        break;
      }
    }

    const detectedYear = extractYearFromText(text);
    const detectedSerial = extractSerialFromText(text);

    let detectedSeries = "";
    for (const [seriesName, aliases] of Object.entries(seed.SERIES_ALIASES)) {
      if (aliases.some((a) => text.includes(a))) {
        detectedSeries = seriesName;
        break;
      }
    }

    let detectedParallel = "";
    for (const [parName, aliases] of Object.entries(seed.PARALLEL_ALIASES)) {
      if (aliases.some((a) => text.includes(a))) {
        detectedParallel = parName;
        break;
      }
    }
    if (!detectedParallel && /金折|gold/.test(text)) detectedParallel = "Gold /10";
    if (!detectedParallel && /红折|red/.test(text)) detectedParallel = "Red Parallel";
    if (!detectedParallel && /蓝折|blue/.test(text)) detectedParallel = "Blue Parallel";
    if (!detectedParallel && /绿折|green/.test(text)) detectedParallel = "Green Parallel";
    if (!detectedParallel && /紫折|purple/.test(text)) detectedParallel = "Purple Parallel";

    const detectedGrade = extractGradeFromText(rawText);
    const hasExplicitGrader = /\b(psa|bgs|sgc|cgc)\b/i.test(rawText);

    return {
      matchedPlayer,
      detectedYear,
      detectedSeries,
      detectedParallel,
      detectedSerial,
      detectedGrade,
      hasExplicitGrader,
      isAuto: /auto|签字|亲签|autograph|signature|ink/.test(text),
      isPatch: /patch|切割|球衣卡|rpa|relic/.test(text),
      isRookieMention: /\brc\b|新秀|rookie/.test(text)
    };
  }

  /**
   * 5 大闲鱼噪音防误报分析引擎（已豁免“带卡膜/送卡砖/附卡夹”等真实随卡附赠描述）
   */
  function analyzeNoise(listing, card, medianPrice, noiseRules) {
    const flags = [];
    const rawText = `${listing.title || ""} ${listing.description || ""}`;
    const text = rawText.toLowerCase();
    // 剔除“带卡膜/送卡砖/附卡夹/配卡套”等正常赠品描述，避免误杀真卡
    const cleanedForAccessory = text.replace(/(带|送|赠|附赠|附带|含|配|连|加|装在)(?:磁吸)?(?:卡膜|卡砖|卡夹|卡套|硬卡套|保护壳|卡托){1,3}/g, " ");
    const price = Number(listing.priceCny) || 0;

    // 1. DIY / 复刻 / 假卡 / 周边
    const fakeHit = (noiseRules.fakeOrAccessoryKeywords || []).filter((kw) => cleanedForAccessory.includes(kw.toLowerCase()));
    if (fakeHit.length) {
      flags.push({
        code: "FAKE_OR_ACCESSORY",
        level: "blocked",
        label: "DIY/复刻/周边拦截",
        detail: `命中敏感词：${fakeHit.slice(0, 3).join("、")}`
      });
    }

    // 2. 引流占位价
    const baitKwHit = (noiseRules.baitKeywords || []).filter((kw) => text.includes(kw.toLowerCase()));
    const isBaitNum = (noiseRules.baitPrices || []).includes(price) && (price <= 10 || baitKwHit.length > 0 || (medianPrice > 0 && price < medianPrice * 0.25));
    const isAbsurdlyLow = medianPrice >= 800 && price > 0 && price < medianPrice * 0.14;
    if (baitKwHit.length || isBaitNum || isAbsurdlyLow) {
      const reasons = [];
      if (isBaitNum) reasons.push(`典型占位标价 ¥${price}`);
      if (baitKwHit.length) reasons.push(`文案含“${baitKwHit.slice(0, 2).join("/")}”`);
      if (isAbsurdlyLow) reasons.push(`标价不足历史中位数 14%`);
      flags.push({
        code: "BAIT_PRICE",
        level: "blocked",
        label: "疑似引流占位价",
        detail: reasons.join("；")
      });
    }

    // 3. 多卡打包/合拍
    const bundleHit = (noiseRules.bundleKeywords || []).filter((kw) => text.includes(kw.toLowerCase()));
    if (bundleHit.length) {
      flags.push({
        code: "BUNDLE_LISTING",
        level: "warning",
        label: "疑似多卡打包/询价",
        detail: `文案含：${bundleHit.slice(0, 3).join("、")}，注意确认单卡实价`
      });
    }

    // 4. 品相瑕疵
    const dmgHit = (noiseRules.damageKeywords || []).filter((kw) => text.includes(kw.toLowerCase()));
    if (dmgHit.length) {
      flags.push({
        code: "CONDITION_DAMAGE",
        level: "warning",
        label: "品相瑕疵提醒",
        detail: `文案提及：${dmgHit.slice(0, 3).join("、")}`
      });
    }

    // 5. 评级不匹配检查
    if (card && card.grade) {
      const detectedGrade = extractGradeFromText(rawText);
      if (detectedGrade && detectedGrade !== card.grade) {
        flags.push({
          code: "GRADE_MISMATCH",
          level: "warning",
          label: `评级不一致（识别为 ${detectedGrade}）`,
          detail: `对标卡为 ${card.grade}，请核实真实评级`
        });
      }
    }

    const hasBlocked = flags.some((f) => f.level === "blocked");
    const hasWarning = flags.some((f) => f.level === "warning");

    return {
      isBlocked: hasBlocked,
      severity: hasBlocked ? "blocked" : hasWarning ? "warning" : "clean",
      flags
    };
  }

  /**
   * 严格年份 + 品相一致性匹配（杜绝 2018 Select 错配 2012 Select RC！）
   */
  function matchRealListingStrictly(title, description, cards, players) {
    const rawText = `${title || ""} ${description || ""}`;
    const text = rawText.toLowerCase();
    const feat = extractCardFeatures(rawText, players);

    if (!feat.matchedPlayer) {
      return {
        playerId: "",
        cardId: "",
        score: 0,
        detectedGrade: feat.detectedGrade,
        detectedYear: feat.detectedYear,
        detectedSeries: feat.detectedSeries,
        detectedParallel: feat.detectedParallel,
        detectedSerial: feat.detectedSerial ? feat.detectedSerial.label : ""
      };
    }

    const candidates = cards
      .filter((c) => {
        if (c.playerId !== feat.matchedPlayer.id) return false;
        // 严格品相一致：未标评级公司时只匹配 Raw 裸卡
        if (feat.detectedGrade) {
          if (c.grade.toLowerCase() !== feat.detectedGrade.toLowerCase()) return false;
        } else if (!feat.hasExplicitGrader) {
          if (!c.isRaw) return false;
        }
        // 严格年份校验一票否决（只要标题出现了年份，必须与标准卡年份一致！）
        if (feat.detectedYear) {
          const cardStartYear = Number(c.year.slice(0, 4));
          const detY = Number(feat.detectedYear);
          if (Math.abs(cardStartYear - detY) > 1) return false;
        } else if (c.isRookie && !feat.isRookieMention) {
          // 标题既没写年份也没写 RC/新秀，严禁匹配到高价 RC 卡
          return false;
        }
        // 折射版本冲突拦截：比如标题写了“金折”，不能匹配到 Base/Silver
        if (feat.detectedParallel && feat.detectedParallel !== "Base") {
          if (c.parallel === "Base") return false;
        }
        return true;
      })
      .map((c) => {
        let score = 45;
        let featureHits = 0;
        if (feat.detectedYear && c.year.startsWith(feat.detectedYear)) {
          score += 24;
          featureHits += 1;
        }
        if (feat.detectedSeries && (`${c.brand} ${c.setName}`).toLowerCase().includes(feat.detectedSeries)) {
          score += 22;
          featureHits += 1;
        }
        const numMatch = c.setName.match(/#(\d+)/);
        if (numMatch && new RegExp(`(?:#|号|\\b)${numMatch[1]}\\b`).test(text)) {
          score += 18;
          featureHits += 1;
        }
        if (feat.detectedParallel && c.parallel.toLowerCase() === feat.detectedParallel.toLowerCase()) {
          score += 15;
          featureHits += 1;
        }
        if (c.isRookie && feat.isRookieMention) {
          score += 8;
        }
        if (feat.isAuto && c.parallel === "Auto") {
          score += 12;
          featureHits += 1;
        }
        return { card: c, score, featureHits };
      })
      .filter((x) => x.featureHits >= 2 && x.score >= 82)
      .sort((a, b) => b.score - a.score);

    return {
      playerId: feat.matchedPlayer.id,
      cardId: candidates.length ? candidates[0].card.id : "",
      score: candidates.length ? candidates[0].score : 45,
      detectedGrade: feat.detectedGrade || (feat.hasExplicitGrader ? "" : "Raw 裸卡"),
      detectedYear: feat.detectedYear,
      detectedSeries: feat.detectedSeries,
      detectedParallel: feat.detectedParallel,
      detectedSerial: feat.detectedSerial ? feat.detectedSerial.label : ""
    };
  }

  /**
   * 针对 7 位目标球星的“任意年份现代卡/编数卡/评级卡”自动生成 eBay / 卡淘 / 闲鱼多平台同级行情基线
   * 让用户无需点开手动一一对比，直接给出可信区间 + 一键核验 eBay Sold / 130point 链接
   */
  function estimateMarketComps(listing, players) {
    const rawText = `${listing.title || ""} ${listing.description || ""}`;
    const feat = extractCardFeatures(rawText, players);
    if (!feat.matchedPlayer) return null;

    const pid = feat.matchedPlayer.id;
    // 7位球星现代非RC普卡/折射基础系数（人民币基准）
    const playerBase = {
      jordan: 360,
      kobe: 280,
      lebron: 185,
      curry: 220,
      wemby: 210,
      duncan: 115,
      kawhi: 95,
      castle: 90,
      harper: 105,
      ginobili: 80,
      parker: 65
    }[pid] || 90;

    // 品牌档次系数
    const s = feat.detectedSeries || "";
    let brandMult = 1.0;
    let brandLabel = s ? s.toUpperCase() : "NBA 球星卡";
    if (/flawless|national treasures|exquisite|immaculate/.test(s)) brandMult = 3.2;
    else if (/noir|spectra|one and one|crown royale/.test(s)) brandMult = 1.9;
    else if (/prizm|select|optic|topps chrome|finest|bowman chrome/.test(s)) brandMult = 1.25;
    else if (/mosaic|court kings|fleer|skybox|metal universe|upper deck/.test(s)) brandMult = 0.95;
    else if (/hoops|prestige|crusade/.test(s)) brandMult = 0.65;

    // 版本与稀缺编数系数
    let rarityMult = 1.0;
    let rarityLabel = feat.detectedParallel || "Base";
    if (feat.isAuto) {
      rarityMult = Math.max(rarityMult, 6.5);
      rarityLabel = feat.isPatch ? "球衣切割签字" : "亲笔签字 Auto";
    } else if (feat.isPatch) {
      rarityMult = Math.max(rarityMult, 2.4);
      rarityLabel = "球衣切割 Patch";
    } else if (/Silver|Refractor/i.test(feat.detectedParallel)) {
      rarityMult = 1.45;
      rarityLabel = "银折/折射";
    } else if (/Gold/i.test(feat.detectedParallel)) {
      rarityMult = 3.4;
      rarityLabel = "金折";
    } else if (/Red|Blue|Green|Purple/i.test(feat.detectedParallel)) {
      rarityMult = 1.65;
      rarityLabel = "彩折";
    }

    if (feat.detectedSerial && feat.detectedSerial.denom) {
      const d = feat.detectedSerial.denom;
      if (d === 1) rarityMult = Math.max(rarityMult, 12.0);
      else if (d <= 5) rarityMult = Math.max(rarityMult, 6.2);
      else if (d <= 10) rarityMult = Math.max(rarityMult, 4.4);
      else if (d <= 25) rarityMult = Math.max(rarityMult, 3.1);
      else if (d <= 49) rarityMult = Math.max(rarityMult, 2.2);
      else if (d <= 99) rarityMult = Math.max(rarityMult, 1.65);
      else if (d <= 299) rarityMult = Math.max(rarityMult, 1.25);
      rarityLabel = `${rarityLabel} ${feat.detectedSerial.label}`;
    }

    // 评级系数
    const grade = feat.detectedGrade || "Raw 裸卡";
    let gradeMult = 1.0;
    if (grade === "PSA 10") gradeMult = 3.1;
    else if (grade === "BGS 9.5") gradeMult = 2.4;
    else if (grade === "PSA 9") gradeMult = 1.55;
    else if (grade === "PSA 8") gradeMult = 1.15;

    const rawMedian = Math.round((playerBase * brandMult * rarityMult * gradeMult) / 10) * 10;
    const trimmedMedian = Math.max(30, rawMedian);

    // 跨平台参考均价（通常 eBay 含税费/运费略高，卡淘居中，闲鱼略低）
    const ebayAvg = Math.round((trimmedMedian * 1.06) / 5) * 5;
    const cardhobbyAvg = Math.round((trimmedMedian * 1.01) / 5) * 5;
    const xianyuAvg = Math.round((trimmedMedian * 0.94) / 5) * 5;

    const enQueryParts = [
      feat.detectedYear,
      feat.matchedPlayer.nameEn,
      feat.detectedSeries,
      /Silver/i.test(feat.detectedParallel) ? "Silver" : /Gold/i.test(feat.detectedParallel) ? "Gold" : /Refractor/i.test(feat.detectedParallel) ? "Refractor" : "",
      feat.isAuto ? "Auto" : "",
      feat.detectedSerial ? feat.detectedSerial.label : "",
      grade !== "Raw 裸卡" ? grade : ""
    ].filter(Boolean);

    return {
      player: feat.matchedPlayer,
      label: `${feat.detectedYear || "现代"} ${brandLabel} · ${rarityLabel} (${grade})`,
      grade,
      trimmedMedian,
      ebayAvg,
      cardhobbyAvg,
      xianyuAvg,
      ebaySoldUrl: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(enQueryParts.join(" "))}&LH_Sold=1&LH_Complete=1`
    };
  }

  /**
   * 评估单条真实在售线索（精准卡库比对优先，非经典年份自动降级为多平台同级行情比对，全自动免手动下拉）
   */
  function evaluateListing(listing, cards, sales, settings, noiseRules, players) {
    const allPlayers = players || (global.CardRadarSeed && global.CardRadarSeed.PLAYERS) || [];
    const card = listing.cardId ? cards.find((c) => c.id === listing.cardId) || null : null;
    const priceCny = listing.currency === "USD"
      ? Math.round(Number(listing.originalPrice) * (Number(settings.fxRate) || 7.25) + (settings.includeLandedCost ? Number(settings.intlShippingCny || 0) : 0))
      : Math.round(Number(listing.priceCny) || 0);

    // 1. 精准卡库匹配模式
    if (card) {
      const stats = computeCardStats(card, sales, settings);
      const median = stats.trimmedMedian || card.targetPriceCny || 0;
      const noise = analyzeNoise({ ...listing, priceCny }, card, median, noiseRules);
      const diffCny = priceCny - median;
      const discountPct = median > 0 ? Number((((median - priceCny) / median) * 100).toFixed(1)) : 0;
      const effectiveRatio = Math.min(Number(settings.globalAlertRatio) || 1.0, Number(card.alertRatio) || 1.0);
      const thresholdPrice = Math.round(median * effectiveRatio);
      const isDeal = median > 0 && priceCny <= thresholdPrice && !noise.isBlocked;

      let dealTier = "overpriced";
      if (noise.isBlocked) dealTier = "blocked";
      else if (discountPct >= 15) dealTier = "steal";
      else if (discountPct >= 0) dealTier = "good";
      else if (discountPct >= -8) dealTier = "fair";

      const ebayAvg = stats.platformStats.ebay ? stats.platformStats.ebay.avg : Math.round(median * 1.04);
      const cardhobbyAvg = stats.platformStats.cardhobby ? stats.platformStats.cardhobby.avg : Math.round(median * 1.01);
      const xianyuAvg = stats.platformStats.xianyu ? stats.platformStats.xianyu.avg : Math.round(median * 0.95);
      const ebaySoldUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(card.searchKeywords[1] || card.setName)}&LH_Sold=1&LH_Complete=1`;

      return {
        listing: { ...listing, effectivePriceCny: priceCny },
        card,
        stats,
        matchMode: "exact",
        autoComp: null,
        platformComps: { ebayAvg, cardhobbyAvg, xianyuAvg, ebaySoldUrl },
        noise,
        median,
        thresholdPrice,
        diffCny,
        discountPct,
        isDeal,
        dealTier
      };
    }

    // 2. 自动同级多平台比价模式（针对非经典目录年份，如 2018 Select / 2025 Finest 金折等）
    const autoComp = estimateMarketComps(listing, allPlayers);
    if (autoComp) {
      const median = autoComp.trimmedMedian;
      const noise = analyzeNoise({ ...listing, priceCny }, null, median, noiseRules);
      const diffCny = priceCny - median;
      const discountPct = median > 0 ? Number((((median - priceCny) / median) * 100).toFixed(1)) : 0;
      const thresholdPrice = Math.round(median * (Number(settings.globalAlertRatio) || 1.0));
      const isDeal = median > 0 && priceCny <= thresholdPrice && !noise.isBlocked;

      let dealTier = "overpriced";
      if (noise.isBlocked) dealTier = "blocked";
      else if (discountPct >= 15) dealTier = "steal";
      else if (discountPct >= 0) dealTier = "good";
      else if (discountPct >= -10) dealTier = "fair";

      return {
        listing: { ...listing, effectivePriceCny: priceCny },
        card: null,
        stats: null,
        matchMode: "auto-comp",
        autoComp,
        platformComps: {
          ebayAvg: autoComp.ebayAvg,
          cardhobbyAvg: autoComp.cardhobbyAvg,
          xianyuAvg: autoComp.xianyuAvg,
          ebaySoldUrl: autoComp.ebaySoldUrl
        },
        noise,
        median,
        thresholdPrice,
        diffCny,
        discountPct,
        isDeal,
        dealTier
      };
    }

    // 3. 兜底（非目标球星）
    const noise = analyzeNoise({ ...listing, priceCny }, null, 0, noiseRules);
    return {
      listing: { ...listing, effectivePriceCny: priceCny },
      card: null,
      stats: null,
      matchMode: "none",
      autoComp: null,
      platformComps: null,
      noise,
      median: 0,
      thresholdPrice: 0,
      diffCny: 0,
      discountPct: 0,
      isDeal: false,
      dealTier: "blocked"
    };
  }

  function parseListingText(title, description, priceCny, cards, players, noiseRules, sales, settings) {
    const rawText = `${title || ""} ${description || ""}`;
    const feat = extractCardFeatures(rawText, players);
    const strict = matchRealListingStrictly(title, description, cards, players);
    const bestCard = strict.cardId ? cards.find((c) => c.id === strict.cardId) : null;

    const evalResult = evaluateListing(
      {
        id: "preview",
        platform: "xianyu",
        cardId: bestCard ? bestCard.id : "",
        detectedPlayerId: strict.playerId,
        title,
        description,
        priceCny: Number(priceCny) || 0,
        currency: "CNY"
      },
      cards,
      sales,
      settings,
      noiseRules,
      players
    );

    return {
      extracted: {
        player: feat.matchedPlayer ? `${feat.matchedPlayer.shortZh} (${feat.matchedPlayer.nameEn})` : "未识别",
        year: feat.detectedYear || "未识别",
        series: feat.detectedSeries || "未识别",
        parallel: `${feat.detectedParallel || "Base"} ${feat.detectedSerial ? feat.detectedSerial.label : ""}`.trim(),
        grade: feat.detectedGrade || (feat.hasExplicitGrader ? "未注明" : "Raw 裸卡")
      },
      candidates: bestCard ? [{ card: bestCard, score: strict.score }] : [],
      bestMatch: evalResult
    };
  }

  function formatCny(num) {
    const n = Number(num) || 0;
    return "¥" + n.toLocaleString("zh-CN");
  }

  global.CardRadarEngine = {
    computeCardStats,
    analyzeNoise,
    evaluateListing,
    parseListingText,
    matchRealListingStrictly,
    estimateMarketComps,
    extractGradeFromText,
    getSaleCnyPrice,
    formatCny
  };
})(window);
