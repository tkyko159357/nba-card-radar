/**
 * CourtSide Radar - 本地持久化与数据导入导出模块
 * 支持 LocalStorage 自动保存 + 一键导出/导入 JSON（用于公司与家里双端无缝同步）
 */
(function (global) {
  const STORAGE_KEY = "courtside_radar_state_v1";

  const DEFAULT_SETTINGS = {
    fxRate: 7.25,
    intlShippingCny: 95,
    includeLandedCost: false,
    globalAlertRatio: 1.0, // 默认 <= 100% 历史成交中位数即触发提醒
    hideBlockedNoise: false,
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
    sync: {
      githubRepoUrl: "",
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
      version: "1.0.0",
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

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      const base = createInitialState();
      return {
        ...base,
        ...parsed,
        settings: {
          ...base.settings,
          ...(parsed.settings || {}),
          channels: {
            ...base.settings.channels,
            ...((parsed.settings && parsed.settings.channels) || {})
          },
          sync: {
            ...base.settings.sync,
            ...((parsed.settings && parsed.settings.sync) || {})
          }
        },
        noiseRules: {
          ...base.noiseRules,
          ...(parsed.noiseRules || {})
        }
      };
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
    return {
      ...base,
      ...data,
      settings: {
        ...base.settings,
        ...(data.settings || {}),
        channels: { ...base.settings.channels, ...((data.settings && data.settings.channels) || {}) },
        sync: { ...base.settings.sync, ...((data.settings && data.settings.sync) || {}) }
      }
    };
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
