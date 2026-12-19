/**
 * CourtSide Radar - 本地持久化与数据导入导出模块（支持 v1 -> v2 全卡库无缝升级迁移）
 */
(function (global) {
  const STORAGE_KEY = "courtside_radar_state_v1";

  const DEFAULT_SETTINGS = {
    fxRate: 7.25,
    intlShippingCny: 95,
    includeLandedCost: false,
    globalAlertRatio: 1.0,
    hideBlockedNoise: true,
    soundEnabled: true,
    browserNotifyEnabled: true,
    theme: "dark",
    channels: {
      barkUrl: "",
      wecomWebhook: "",
      dingtalkWebhook: "",
      telegramBotToken: "",
      telegramChatId: "",
      serverChanKey: ""
    },
    vision: {
      provider: "gemini", // gemini | openai
      geminiApiKey: "",
      openaiBaseUrl: "https://api.openai.com/v1",
      openaiApiKey: "",
      openaiModel: "gpt-4o-mini"
    },
    sync: {
      githubRepoUrl: "https://github.com/tkyko159357/nba-card-radar.git",
      githubProxyUrl: "",
      googleDrivePath: "G:\\我的云端硬盘\\nba-card-radar"
    }
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    const seed = global.CardRadarSeed;
    return {
      version: "2.0.0",
      catalogVersion: seed.CATALOG_VERSION || 2,
      updatedAt: new Date().toISOString(),
      players: deepClone(seed.PLAYERS),
      cards: deepClone(seed.CARDS),
      sales: deepClone(seed.INITIAL_SALES),
      listings: deepClone(seed.INITIAL_LISTINGS),
      noiseRules: deepClone(seed.DEFAULT_NOISE_RULES),
      settings: deepClone(DEFAULT_SETTINGS),
      alertHistory: []
    };
  }

  /**
   * 当基准卡库升级（例如从初版升级到全系列+裸卡完整版）时，自动合并新卡种并保留用户自定义设置与手动数据
   */
  function migrateIfNeeded(parsed, base) {
    const currentVer = Number(parsed.catalogVersion || 1);
    const targetVer = Number(base.catalogVersion || 2);
    if (currentVer >= targetVer) {
      return {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          channels: { ...base.settings.channels, ...((parsed.settings && parsed.settings.channels) || {}) },
          vision: { ...base.settings.vision, ...((parsed.settings && parsed.settings.vision) || {}) },
          sync: { ...base.settings.sync, ...((parsed.settings && parsed.settings.sync) || {}) }
        },
        noiseRules: {
          ...base.noiseRules,
          ...(parsed.noiseRules || {})
        }
      };
    }

    // 保留用户手动新增的自定义卡与自定义成交记录；升级到 v4 时清理旧版书签采入的断字/错价/非目标球星记录
    const customCards = (parsed.cards || []).filter((c) => String(c.id || "").startsWith("custom-"));
    const customSales = (parsed.sales || []).filter((s) => String(s.id || "").startsWith("sale-"));
    const realListings =
      currentVer < 4
        ? []
        : (parsed.listings || []).filter((l) => {
            const id = String(l.id || "");
            if (id.startsWith("lst-10") || id.startsWith("lst-20") || id.startsWith("lst-sim-")) return false;
            return true;
          });

    // 保留用户对旧卡调整过的 watchEnabled / targetPriceCny / alertRatio
    const prevCardMap = {};
    (parsed.cards || []).forEach((c) => {
      prevCardMap[c.id] = c;
    });

    const mergedCards = [
      ...customCards,
      ...base.cards.map((c) => {
        const old = prevCardMap[c.id];
        if (!old) return c;
        return {
          ...c,
          watchEnabled: old.watchEnabled,
          targetPriceCny: old.targetPriceCny,
          alertRatio: old.alertRatio
        };
      })
    ];

    const merged = {
      ...base,
      version: "5.0.0",
      catalogVersion: targetVer,
      players: base.players,
      cards: mergedCards,
      sales: [...base.sales, ...customSales],
      listings: [...realListings, ...base.listings],
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
        hideBlockedNoise: true,
        channels: { ...base.settings.channels, ...((parsed.settings && parsed.settings.channels) || {}) },
        vision: { ...base.settings.vision, ...((parsed.settings && parsed.settings.vision) || {}) },
        sync: { ...base.settings.sync, ...((parsed.settings && parsed.settings.sync) || {}) }
      },
      noiseRules: {
        ...base.noiseRules,
        ...(parsed.noiseRules || {})
      }
    };

    saveState(merged);
    return merged;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const base = createInitialState();
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      return migrateIfNeeded(parsed, base);
    } catch (err) {
      console.warn("读取本地数据失败，回退至默认数据:", err);
      return createInitialState();
    }
  }

  function saveState(state) {
    try {
      state.updatedAt = new Date().toISOString();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error("保存数据失败:", err);
      return false;
    }
  }

  function resetState() {
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }

  function exportBackupFile(state) {
    const payload = {
      app: "CourtSide Radar",
      exportedAt: new Date().toISOString(),
      data: state
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `nba-card-radar-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function parseImportedBackup(text) {
    const json = JSON.parse(text);
    const data = json.data ? json.data : json;
    if (!Array.isArray(data.cards) || !Array.isArray(data.sales)) {
      throw new Error("无效的备份文件格式：缺少 cards 或 sales 字段");
    }
    const base = createInitialState();
    return migrateIfNeeded(data, base);
  }

  global.CardRadarStorage = {
    DEFAULT_SETTINGS,
    loadState,
    saveState,
    resetState,
    exportBackupFile,
    parseImportedBackup
  };
})(window);
