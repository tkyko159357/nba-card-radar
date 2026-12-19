/**
 * CourtSide Radar - 核心比价统计、防误报引擎与闲鱼文案解析器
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

  /**
   * 计算单张卡的历史成交统计（去极值中位数、均值、近30天涨跌、平台分布）
   */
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
    // 去极值：>=5笔时去掉首尾各10%
    let trimmed = prices;
    if (prices.length >= 5) {
      const cut = Math.max(1, Math.floor(prices.length * 0.1));
      trimmed = prices.slice(cut, prices.length - cut);
    }
    const trimmedMedian = calcMedian(trimmed);
    const avgPrice = Math.round(prices.reduce((acc, v) => acc + v, 0) / prices.length);
    const minPrice = prices[0];
    const maxPrice = prices[prices.length - 1];

    // 近 45 天 vs 更早 90 天涨跌趋势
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

  /**
   * 检测文本中的评级信息
   */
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

  /**
   * 5 大闲鱼噪音防误报分析引擎
   */
  function analyzeNoise(listing, card, medianPrice, noiseRules) {
    const flags = [];
    const text = `${listing.title || ""} ${listing.description || ""}`.toLowerCase();
    const price = Number(listing.priceCny) || 0;

    // 1. DIY / 复刻 / 假卡 / 周边
    const fakeHit = (noiseRules.fakeOrAccessoryKeywords || []).filter((kw) => text.includes(kw.toLowerCase()));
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
    const isBaitNum = (noiseRules.baitPrices || []).includes(price);
    const isAbsurdlyLow = medianPrice > 1000 && price > 0 && price < medianPrice * 0.15;
    if (baitKwHit.length || isBaitNum || isAbsurdlyLow) {
      const reasons = [];
      if (isBaitNum) reasons.push(`典型占位标价 ¥${price}`);
      if (baitKwHit.length) reasons.push(`文案含“${baitKwHit.slice(0, 2).join("/")}”`);
      if (isAbsurdlyLow) reasons.push(`标价不足历史均价 15%`);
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
        detail: `文案含：${bundleHit.slice(0, 3).join("、")}，注意确认单卡实际价格`
      });
    }

    // 4. 品相瑕疵
    const dmgHit = (noiseRules.damageKeywords || []).filter((kw) => text.includes(kw.toLowerCase()));
    if (dmgHit.length) {
      flags.push({
        code: "CONDITION_DAMAGE",
        level: "warning",
        label: "品相瑕疵提醒",
        detail: `文案提及：${dmgHit.slice(0, 3).join("、")}，低价可能因品相受损`
      });
    }

    // 5. 评级不匹配检查
    if (card && card.grade) {
      const detectedGrade = extractGradeFromText(text);
      if (detectedGrade && detectedGrade !== card.grade) {
        flags.push({
          code: "GRADE_MISMATCH",
          level: "warning",
          label: `评级不一致（识别为 ${detectedGrade}）`,
          detail: `监控目标为 ${card.grade}，但文案显示为 ${detectedGrade}，请核对真实评级`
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
   * 评估单条真实在售线索是否命中“捡漏提醒”
   */
  function evaluateListing(listing, cards, sales, settings, noiseRules) {
    const card = listing.cardId ? cards.find((c) => c.id === listing.cardId) || null : null;
    const priceCny = listing.currency === "USD"
      ? Math.round(Number(listing.originalPrice) * (Number(settings.fxRate) || 7.25) + (settings.includeLandedCost ? Number(settings.intlShippingCny || 0) : 0))
      : Math.round(Number(listing.priceCny) || 0);

    if (!card) {
      const noise = analyzeNoise({ ...listing, priceCny }, null, 0, noiseRules);
      return {
        listing: { ...listing, effectivePriceCny: priceCny },
        card: null,
        stats: null,
        noise,
        median: 0,
        thresholdPrice: 0,
        diffCny: 0,
        discountPct: 0,
        isDeal: false,
        dealTier: noise.isBlocked ? "blocked" : "unmatched"
      };
    }

    const stats = computeCardStats(card, sales, settings);
    const median = stats.trimmedMedian || card.targetPriceCny || 0;

    const noise = analyzeNoise({ ...listing, priceCny }, card, median, noiseRules);
    const diffCny = priceCny - median;
    const discountPct = median > 0 ? Number((((median - priceCny) / median) * 100).toFixed(1)) : 0;
    const effectiveRatio = Math.min(Number(settings.globalAlertRatio) || 1.0, Number(card.alertRatio) || 1.0);
    const thresholdPrice = Math.round(median * effectiveRatio);

    // 等于或小于历史成交价（乘以设定阈值）且未被噪音引擎拦截，即触发捡漏提醒
    const meetsPrice = median > 0 && priceCny <= thresholdPrice;
    const isDeal = meetsPrice && !noise.isBlocked;

    let dealTier = "overpriced";
    if (noise.isBlocked) {
      dealTier = "blocked";
    } else if (discountPct >= 15) {
      dealTier = "steal"; // 强烈捡漏（低于历史价 15% 及以上）
    } else if (discountPct >= 0) {
      dealTier = "good"; // 命中提醒（等于或低于历史成交价）
    } else if (discountPct >= -8) {
      dealTier = "fair"; // 接近行情价
    }

    return {
      listing: { ...listing, effectivePriceCny: priceCny },
      card,
      stats,
      noise,
      median,
      thresholdPrice,
      diffCny,
      discountPct,
      isDeal,
      dealTier
    };
  }

  /**
   * 闲鱼文案智能解析 & 自动匹配标准卡库
   */
  function parseListingText(title, description, priceCny, cards, players, noiseRules, sales, settings) {
    const rawText = `${title || ""} ${description || ""}`;
    const text = rawText.toLowerCase();
    const seed = global.CardRadarSeed;

    // 1. 识别球员
    let matchedPlayer = null;
    for (const p of players) {
      if (p.aliases.some((alias) => text.includes(alias.toLowerCase()))) {
        matchedPlayer = p;
        break;
      }
    }

    // 2. 识别年份
    let detectedYear = "";
    const fullYearMatch = text.match(/(19[89]\d|20[0-2]\d)(?:-\d{2})?/);
    if (fullYearMatch) {
      detectedYear = fullYearMatch[1];
    } else {
      const shortYearMatch = text.match(/\b(84|86|87|88|90|92|93|95|96|97|98|99|01|02|03|06|07|08|09|12|13|14|15|16|17|18|19|20|21)[-\s]?(85|87|88|89|91|93|94|96|97|98|99|00|02|03|04|07|08|09|10|13|14|15|16|17|18|19|20|21|22)?\b/);
      if (shortYearMatch) {
        const yy = Number(shortYearMatch[1]);
        detectedYear = yy >= 80 ? `19${shortYearMatch[1]}` : `20${shortYearMatch[1]}`;
      }
    }

    // 3. 识别系列
    let detectedSeries = "";
    for (const [seriesName, aliases] of Object.entries(seed.SERIES_ALIASES)) {
      if (aliases.some((a) => text.includes(a))) {
        detectedSeries = seriesName;
        break;
      }
    }

    // 4. 识别平行/折射版本
    let detectedParallel = "";
    for (const [parName, aliases] of Object.entries(seed.PARALLEL_ALIASES)) {
      if (aliases.some((a) => text.includes(a))) {
        detectedParallel = parName;
        break;
      }
    }

    // 5. 识别评级
    const detectedGrade = extractGradeFromText(rawText);

    // 6. 与标准卡库打分匹配（未标注 PSA/BGS 时自动倾向匹配 Raw 裸卡）
    const hasExplicitGrader = /\b(psa|bgs|sgc|cgc)\b/i.test(rawText);
    const scored = cards.map((c) => {
      let score = 0;
      if (matchedPlayer && c.playerId === matchedPlayer.id) score += 45;
      if (detectedYear && c.year.startsWith(detectedYear)) score += 20;
      if (detectedSeries && (`${c.brand} ${c.setName}`).toLowerCase().includes(detectedSeries)) score += 20;
      if (detectedParallel && c.parallel.toLowerCase() === detectedParallel.toLowerCase()) score += 15;
      if (detectedGrade && c.grade.toLowerCase() === detectedGrade.toLowerCase()) {
        score += 18;
      } else if (!detectedGrade && !hasExplicitGrader && c.isRaw) {
        score += 10;
      }
      // 卡号精准加分
      const numMatch = c.setName.match(/#(\d+)/);
      if (numMatch && text.includes(numMatch[1])) score += 14;
      if (c.isRookie && /\brc\b|新秀|rookie/.test(text)) score += 6;
      return { card: c, score };
    })
      .filter((x) => x.score >= 30)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    const bestCard = scored.length ? scored[0].card : null;
    const evalResult = bestCard
      ? evaluateListing(
          {
            id: "preview",
            platform: "xianyu",
            cardId: bestCard.id,
            title,
            description,
            priceCny: Number(priceCny) || 0,
            currency: "CNY"
          },
          cards,
          sales,
          settings,
          noiseRules
        )
      : {
          card: null,
          stats: null,
          noise: analyzeNoise({ title, description, priceCny: Number(priceCny) || 0 }, null, 0, noiseRules),
          median: 0,
          discountPct: 0,
          isDeal: false,
          dealTier: "unknown"
        };

    return {
      extracted: {
        player: matchedPlayer ? `${matchedPlayer.shortZh} (${matchedPlayer.nameEn})` : "未识别",
        year: detectedYear || "未识别",
        series: detectedSeries || "未识别",
        parallel: detectedParallel || "Base / 未指定",
        grade: detectedGrade || "未注明（注意核实）"
      },
      candidates: scored,
      bestMatch: evalResult
    };
  }

  /**
   * 面向真实闲鱼/eBay批量导入的高精度自动匹配（防跨评级/普通普卡误匹配成高价RC）
   */
  function matchRealListingStrictly(title, description, cards, players) {
    const rawText = `${title || ""} ${description || ""}`;
    const text = rawText.toLowerCase();
    const seed = global.CardRadarSeed;

    let matchedPlayer = null;
    for (const p of players) {
      if (p.aliases.some((alias) => text.includes(alias.toLowerCase()))) {
        matchedPlayer = p;
        break;
      }
    }
    if (!matchedPlayer) {
      return { playerId: "", cardId: "", score: 0, detectedGrade: extractGradeFromText(rawText) };
    }

    let detectedYear = "";
    const fullYearMatch = text.match(/(19[89]\d|20[0-2]\d)(?:-\d{2})?/);
    if (fullYearMatch) {
      detectedYear = fullYearMatch[1];
    } else {
      const shortYearMatch = text.match(/\b(84|86|87|88|90|92|93|95|96|97|98|99|01|02|03|06|07|08|09|12|13|14|15|16|17|18|19|20|21)[-\s]?(85|87|88|89|91|93|94|96|97|98|99|00|02|03|04|07|08|09|10|13|14|15|16|17|18|19|20|21|22)?\b/);
      if (shortYearMatch) {
        const yy = Number(shortYearMatch[1]);
        detectedYear = yy >= 80 ? `19${shortYearMatch[1]}` : `20${shortYearMatch[1]}`;
      }
    }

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

    const detectedGrade = extractGradeFromText(rawText);
    const hasExplicitGrader = /\b(psa|bgs|sgc|cgc)\b/i.test(rawText);

    // 仅在同球员 + 严格品相一致（未标评级公司时只匹配 Raw 裸卡）中打分
    const candidates = cards
      .filter((c) => {
        if (c.playerId !== matchedPlayer.id) return false;
        if (detectedGrade) return c.grade.toLowerCase() === detectedGrade.toLowerCase();
        if (!hasExplicitGrader) return Boolean(c.isRaw);
        return true;
      })
      .map((c) => {
        let score = 45; // 球员命中
        let featureHits = 0;
        if (detectedYear && c.year.startsWith(detectedYear)) {
          score += 22;
          featureHits += 1;
        }
        if (detectedSeries && (`${c.brand} ${c.setName}`).toLowerCase().includes(detectedSeries)) {
          score += 22;
          featureHits += 1;
        }
        const numMatch = c.setName.match(/#(\d+)/);
        if (numMatch && new RegExp(`(?:#|号|\\b)${numMatch[1]}\\b`).test(text)) {
          score += 18;
          featureHits += 1;
        }
        if (detectedParallel && c.parallel.toLowerCase() === detectedParallel.toLowerCase()) {
          score += 14;
          featureHits += 1;
        } else if (!detectedParallel && c.parallel === "Base") {
          score += 4;
        }
        if (c.isRookie && /\brc\b|新秀|rookie/.test(text)) {
          score += 8;
        }
        return { card: c, score, featureHits };
      })
      .filter((x) => x.featureHits >= 2 || x.score >= 82)
      .sort((a, b) => b.score - a.score);

    return {
      playerId: matchedPlayer.id,
      cardId: candidates.length ? candidates[0].card.id : "",
      score: candidates.length ? candidates[0].score : 45,
      detectedGrade: detectedGrade || (hasExplicitGrader ? "" : "Raw 裸卡")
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
    extractGradeFromText,
    getSaleCnyPrice,
    formatCny
  };
})(window);
