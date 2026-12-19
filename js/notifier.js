/**
 * CourtSide Radar - 实时提醒推送模块
 * 支持：浏览器桌面通知、Web Audio 提示音、iOS Bark、企业微信/钉钉 Webhook、Telegram Bot、Server酱
 */
(function (global) {
  function playAlertChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [880, 1174.66].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.3);
      });
    } catch (_) {
      // 忽略自动播放限制
    }
  }

  async function requestBrowserPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    try {
      return await Notification.requestPermission();
    } catch (_) {
      return "denied";
    }
  }

  function sendBrowserNotification(title, body, url) {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    try {
      const n = new Notification(title, { body });
      if (url) {
        n.onclick = () => {
          window.open(url, "_blank");
        };
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  async function dispatchExternalAlerts(title, body, url, settings) {
    const results = [];
    const ch = (settings && settings.channels) || {};

    // 1. iOS Bark 推送（支持跨域直接请求）
    if (ch.barkUrl && ch.barkUrl.trim()) {
      const base = ch.barkUrl.trim().replace(/\/+$/, "");
      const target = `${base}/${encodeURIComponent(title)}/${encodeURIComponent(body)}${url ? `?url=${encodeURIComponent(url)}` : ""}`;
      try {
        await fetch(target, { mode: "no-cors" });
        results.push({ channel: "Bark (iOS)", ok: true, msg: "已发送推送请求" });
      } catch (e) {
        results.push({ channel: "Bark (iOS)", ok: false, msg: e.message });
      }
    }

    // 2. Telegram Bot
    if (ch.telegramBotToken && ch.telegramChatId) {
      const tgUrl = `https://api.telegram.org/bot${ch.telegramBotToken.trim()}/sendMessage`;
      try {
        const res = await fetch(tgUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: ch.telegramChatId.trim(),
            text: `🏀 ${title}\n\n${body}${url ? `\n🔗 ${url}` : ""}`
          })
        });
        results.push({ channel: "Telegram", ok: res.ok, msg: res.ok ? "推送成功" : `HTTP ${res.status}` });
      } catch (e) {
        results.push({ channel: "Telegram", ok: false, msg: "网络受限或需代理（可由 GitHub Actions 云端代发）" });
      }
    }

    // 3. Server酱 (微信推送)
    if (ch.serverChanKey && ch.serverChanKey.trim()) {
      const scUrl = `https://sctapi.ftqq.com/${ch.serverChanKey.trim()}.send`;
      try {
        await fetch(scUrl, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `title=${encodeURIComponent(title)}&desp=${encodeURIComponent(body + (url ? `\n\n[直达链接](${url})` : ""))}`
        });
        results.push({ channel: "Server酱 (微信)", ok: true, msg: "已提交推送请求" });
      } catch (e) {
        results.push({ channel: "Server酱 (微信)", ok: false, msg: e.message });
      }
    }

    // 4. 企业微信 Webhook（浏览器可能受 CORS 限制，云端 Python 脚本无此限制）
    if (ch.wecomWebhook && ch.wecomWebhook.trim()) {
      try {
        await fetch(ch.wecomWebhook.trim(), {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            msgtype: "text",
            text: { content: `🏀 ${title}\n${body}${url ? `\n${url}` : ""}` }
          })
        });
        results.push({ channel: "企业微信", ok: true, msg: "已提交 Webhook（如遇浏览器拦截请使用后台脚本发送）" });
      } catch (e) {
        results.push({ channel: "企业微信", ok: false, msg: e.message });
      }
    }

    // 5. 钉钉 Webhook
    if (ch.dingtalkWebhook && ch.dingtalkWebhook.trim()) {
      try {
        await fetch(ch.dingtalkWebhook.trim(), {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            msgtype: "text",
            text: { content: `🏀 [球星卡捡漏] ${title}\n${body}${url ? `\n${url}` : ""}` }
          })
        });
        results.push({ channel: "钉钉", ok: true, msg: "已提交 Webhook" });
      } catch (e) {
        results.push({ channel: "钉钉", ok: false, msg: e.message });
      }
    }

    return results;
  }

  async function notifyDeal(evaluated, settings) {
    const cardLabel = evaluated.card
      ? `${evaluated.card.year} ${evaluated.card.setName} (${evaluated.card.grade})`
      : evaluated.autoComp
      ? `${evaluated.autoComp.player.shortZh} · ${evaluated.autoComp.label}`
      : evaluated.listing.title.slice(0, 40);
    const title = `捡漏命中！${cardLabel}`;
    const body = `标价 ¥${evaluated.listing.effectivePriceCny}（历史中位数 ¥${evaluated.median}，低于行情 ${evaluated.discountPct}%）· 平台：${evaluated.listing.platform === "xianyu" ? "闲鱼" : evaluated.listing.platform}`;

    if (settings.soundEnabled) playAlertChime();
    if (settings.browserNotifyEnabled) {
      sendBrowserNotification(title, body, evaluated.listing.url);
    }
    return await dispatchExternalAlerts(title, body, evaluated.listing.url, settings);
  }

  global.CardRadarNotifier = {
    playAlertChime,
    requestBrowserPermission,
    sendBrowserNotification,
    dispatchExternalAlerts,
    notifyDeal
  };
})(window);
