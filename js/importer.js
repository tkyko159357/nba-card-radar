/**
 * CourtSide Radar - 真实在售商品一键采入比价引擎（支持闲鱼 / eBay / 卡淘）
 * 所有通过此模块导入的线索均保留原始真实商品详情页直达 URL，零虚构数据。
 */
(function (global) {
  const HOSTED_APP_URL = "https://tkyko159357.github.io/nba-card-radar/";

  function getAppTargetUrl() {
    if (window.location.protocol === "https:" || window.location.protocol === "http:") {
      return window.location.origin + window.location.pathname;
    }
    return HOSTED_APP_URL;
  }

  /**
   * 生成可拖拽到浏览器书签栏的「🏀 闲鱼/eBay 一键比价」书签脚本
   * 当用户在已登录的闲鱼搜索页、eBay搜索页或卡淘页面点击该书签时，
   * 自动提取当前页真实在售的商品标题、实时价格与真实详情页链接，并一键跳转回本雷达完成比价。
   */
  function buildBookmarkletCode(appUrl) {
    const target = (appUrl || getAppTargetUrl()).replace(/#.*$/, "");
    // 注意：保持单行无 // 注释，兼容 Chrome/Edge/Safari 书签栏
    const fn = function (TARGET_URL) {
      try {
        var host = location.hostname.toLowerCase();
        var plat = host.indexOf("goofish") >= 0 || host.indexOf("taobao") >= 0 ? "xianyu" : host.indexOf("ebay") >= 0 ? "ebay" : host.indexOf("cardhobby") >= 0 ? "cardhobby" : "xianyu";
        var links = Array.prototype.slice.call(document.querySelectorAll("a[href]"));
        var seen = {};
        var items = [];

        for (var i = 0; i < links.length; i++) {
          var a = links[i];
          var rawHref = a.getAttribute("href") || "";
          var href = a.href || "";
          if (!href || href.indexOf("javascript:") === 0) continue;

          var isItem = false;
          if (plat === "xianyu") {
            isItem = /\/item\?id=\d+|item\.htm\?.*id=\d+/i.test(href);
          } else if (plat === "ebay") {
            isItem = /\/itm\/\d+/i.test(href);
          } else if (plat === "cardhobby") {
            isItem = /\/market\/item|\/item\/|\/auction\//i.test(href);
          }
          if (!isItem) continue;

          var cleanUrl = href.split("#")[0];
          if (plat === "xianyu") {
            var idm = cleanUrl.match(/[?&]id=(\d+)/);
            if (idm) cleanUrl = "https://www.goofish.com/item?id=" + idm[1];
          } else if (plat === "ebay") {
            var ebm = cleanUrl.match(/\/itm\/(\d+)/);
            if (ebm) cleanUrl = "https://www.ebay.com/itm/" + ebm[1];
          }
          if (seen[cleanUrl]) continue;

          var box = a;
          var txt = (box.innerText || "").trim();
          if (txt.length < 6 && box.parentElement) {
            box = box.parentElement;
            txt = (box.innerText || "").trim();
          }
          if (txt.length < 6 && box.parentElement) {
            box = box.parentElement;
            txt = (box.innerText || "").trim();
          }
          if (!txt) continue;

          var normalized = txt.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
          var price = 0;
          var currency = plat === "ebay" ? "USD" : "CNY";

          var cnyMatch = normalized.match(/[¥￥]\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
          var usdMatch = normalized.match(/(?:US\s*)?\$\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/);
          if (plat === "ebay" && usdMatch) {
            price = parseFloat(usdMatch[1].replace(/,/g, ""));
            currency = "USD";
          } else if (cnyMatch) {
            price = parseFloat(cnyMatch[1].replace(/,/g, ""));
            currency = "CNY";
          } else if (usdMatch) {
            price = parseFloat(usdMatch[1].replace(/,/g, ""));
            currency = "USD";
          }
          if (!price || isNaN(price) || price <= 0) continue;

          var lines = txt.split(/[\r\n]+/).map(function (s) { return s.trim(); }).filter(function (s) {
            if (!s) return false;
            if (/^[¥￥$]$/.test(s)) return false;
            if (/^\d+(?:\.\d{1,2})?$/.test(s)) return false;
            if (/^\d+\+?人想要$/.test(s)) return false;
            if (/^(包邮|验货宝|验号担保|新发|闲鱼严选|超赞鱼小铺|信用极好|信用优秀)$/.test(s)) return false;
            return s.length >= 4;
          });
          var title = (lines[0] || normalized).replace(/[¥￥]\s*\d+(?:\.\d+)?/g, "").trim().slice(0, 90);
          if (!title || title.length < 3) continue;

          seen[cleanUrl] = true;
          items.push({
            p: plat,
            t: title,
            v: price,
            c: currency,
            u: cleanUrl
          });
          if (items.length >= 28) break;
        }

        if (!items.length) {
          alert("当前页面未识别到真实商品卡片。\n提示：请确保已在闲鱼/eBay网页版【登录账号】并已加载出商品列表后再点击本按钮！");
          return;
        }

        var jsonStr = JSON.stringify({ src: plat, ts: Date.now(), items: items });
        var b64 = btoa(unescape(encodeURIComponent(jsonStr)));
        var dest = TARGET_URL + "#import=" + encodeURIComponent(b64);

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(jsonStr).catch(function () {});
        }
        var win = window.open(dest, "_blank");
        if (!win) {
          alert("已采集到 " + items.length + " 条真实在售商品并复制到剪贴板！\n（浏览器拦截了新标签页，请回到 CourtSide Radar 点击「批量粘贴导入」即可一键比价）");
        }
      } catch (err) {
        alert("一键比价采集出错：" + err.message);
      }
    };

    const body = fn.toString().replace(/\s+/g, " ");
    return `javascript:(${body})(${JSON.stringify(target)});`;
  }

  /**
   * 检测 URL Hash 中是否带有书签一键传回的真实在售商品包 (#import=...)
   */
  function consumeHashImport() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#import=")) return null;
    try {
      const encoded = decodeURIComponent(hash.slice("#import=".length));
      const jsonStr = decodeURIComponent(escape(atob(encoded)));
      const payload = JSON.parse(jsonStr);
      // 清理 URL hash 防止刷新重复导入
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      if (payload && Array.isArray(payload.items)) {
        return payload.items;
      }
      return null;
    } catch (err) {
      console.error("解析 #import 参数失败:", err);
      return null;
    }
  }

  /**
   * 支持粘贴书签 JSON 或多行真实商品文本（含真实链接与标价）
   */
  function parsePastedBatch(rawText) {
    const text = (rawText || "").trim();
    if (!text) return [];

    // 1. 尝试解析书签导出的 JSON
    if (text.startsWith("{") || text.startsWith("[")) {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : [];
      return arr
        .filter((x) => x && (x.u || x.url) && Number(x.v || x.priceCny || x.price) > 0)
        .map((x) => ({
          p: x.p || x.platform || "xianyu",
          t: String(x.t || x.title || "").trim(),
          v: Number(x.v || x.priceCny || x.price),
          c: x.c || x.currency || "CNY",
          u: String(x.u || x.url).trim(),
          s: x.s || x.sellerName || ""
        }));
    }

    // 2. 尝试解析多行格式（每行包含 URL + 价格 + 标题）
    const lines = text.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean);
    const items = [];
    for (const line of lines) {
      const urlMatch = line.match(/https?:\/\/[^\s]+/);
      if (!urlMatch) continue;
      const url = urlMatch[0];
      const rest = line.replace(url, "").trim();
      const priceMatch = rest.match(/(?:[¥￥$]\s*)?(\d+(?:\.\d{1,2})?)/);
      if (!priceMatch) continue;
      const price = Number(priceMatch[1]);
      const title = rest.replace(priceMatch[0], "").trim() || "手动粘贴商品";
      const plat = url.includes("ebay.") ? "ebay" : url.includes("cardhobby") ? "cardhobby" : "xianyu";
      items.push({
        p: plat,
        t: title,
        v: price,
        c: plat === "ebay" ? "USD" : "CNY",
        u: url
      });
    }
    return items;
  }

  /**
   * 拉取 GitHub Actions 通过 eBay 官方 API 同步下来的真实在售商品文件（./data/live-listings.json）
   */
  async function fetchCloudLiveListings() {
    if (window.location.protocol !== "https:" && window.location.protocol !== "http:") {
      return [];
    }
    try {
      const res = await fetch(`./data/live-listings.json?ts=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return [];
      const data = await res.json();
      if (!data || !Array.isArray(data.items)) return [];
      return data.items;
    } catch (_) {
      return [];
    }
  }

  /**
   * 将外部采集到的真实商品标准化为 Radar Listing，并执行高精度防误报卡种匹配
   */
  function normalizeRealItems(rawItems, cards, players, settings) {
    const Engine = global.CardRadarEngine;
    const fx = Number(settings && settings.fxRate) || 7.25;
    const nowStr = new Date().toISOString().slice(0, 16).replace("T", " ");

    return rawItems
      .filter((it) => it && it.u && /^https?:\/\//i.test(it.u) && Number(it.v) > 0)
      .map((it, idx) => {
        const plat = it.p || (it.u.includes("ebay.") ? "ebay" : it.u.includes("cardhobby") ? "cardhobby" : "xianyu");
        const curr = it.c || (plat === "ebay" ? "USD" : "CNY");
        const origPrice = Number(it.v);
        const priceCny = curr === "USD" ? Math.round(origPrice * fx) : Math.round(origPrice);
        const match = Engine.matchRealListingStrictly(it.t || "", it.d || "", cards, players);

        return {
          id: "lst-real-" + Date.now() + "-" + idx,
          platform: plat,
          cardId: it.cardId || match.cardId || "",
          detectedPlayerId: match.playerId || "",
          detectedGrade: match.detectedGrade || "",
          title: String(it.t || "").trim(),
          description: String(it.d || "").trim(),
          priceCny,
          currency: curr,
          originalPrice: origPrice,
          sellerName: it.s || (plat === "xianyu" ? "闲鱼真实卖家" : plat === "ebay" ? "eBay Seller" : "卡淘卖家"),
          sellerCredit: "真实在售",
          listedAt: it.listedAt || nowStr,
          url: String(it.u).trim(),
          isVerifiedReal: true,
          status: "new"
        };
      });
  }

  global.CardRadarImporter = {
    HOSTED_APP_URL,
    getAppTargetUrl,
    buildBookmarkletCode,
    consumeHashImport,
    parsePastedBatch,
    fetchCloudLiveListings,
    normalizeRealItems
  };
})(window);
