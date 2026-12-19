/**
 * CourtSide Radar - 真实在售商品一键采入比价引擎 v3（支持闲鱼 / eBay / 卡淘）
 * 修复 v2 书签内单行注释导致压缩后无法执行的语法错误，并新增自动提取卖家实拍主图。
 */
(function (global) {
  const HOSTED_APP_URL = "https://tkyko159357.github.io/nba-card-radar/";

  function getAppTargetUrl() {
    if (window.location.protocol === "https:" || window.location.protocol === "http:") {
      return window.location.origin + window.location.pathname;
    }
    return HOSTED_APP_URL;
  }

  function buildBookmarkletCode(appUrl) {
    const target = (appUrl || getAppTargetUrl()).replace(/#.*$/, "");
    /* 严禁在下方 fn 函数体内使用 // 单行注释，避免压缩成单行书签时截断代码 */
    const fn = function (TARGET_URL) {
      try {
        var host = location.hostname.toLowerCase();
        var plat = host.indexOf("goofish") >= 0 || host.indexOf("taobao") >= 0 ? "xianyu" : host.indexOf("ebay") >= 0 ? "ebay" : host.indexOf("cardhobby") >= 0 ? "cardhobby" : "xianyu";

        var PLAYER_KEYS = [
          "乔丹", "帮主", "飞人", "jordan", "michael jordan",
          "科比", "黑曼巴", "曼巴", "蜗壳", "kobe", "bryant",
          "詹姆斯", "老詹", "勒布朗", "lbj", "lebron",
          "库里", "斯蒂芬库里", "小学生", "萌神", "厨师", "curry", "steph curry", "stephen curry",
          "邓肯", "石佛", "呆呆", "duncan", "tim duncan",
          "吉诺比利", "妖刀", "马努", "ginobili", "manu",
          "帕克", "法国跑车", "tony parker", "parker",
          "莱昂纳德", "伦纳德", "卡哇伊", "小卡", "kawhi", "leonard",
          "文班亚马", "文班", "斑马", "文版亚马", "wemby", "wembanyama",
          "卡斯尔", "斯蒂芬卡斯尔", "城堡", "castle", "stephon castle",
          "迪伦哈珀", "迪伦·哈珀", "哈珀", "dylan harper", "harper"
        ];
        var NON_CARD_KEYS = ["落场球衣", "落场球", "球迷版球衣", "球员版球衣", "球鞋", "篮球鞋", "战靴", "短袖", "卫衣", "夹克", "外套", "球裤", "手办", "公仔", "盲盒手办", "海报", "抱枕", "书包", "手机壳"];
        var CARD_SAVE_KEYS = ["球星卡", "切割", "patch", "rpa", "psa", "bgs", "sgc", "prizm", "select", "optic", "topps", "fleer", "finest", "flawless", "immaculate", "national treasures", "国宝", "折射", "银折", "金折", "球衣卡", "签字卡", "新秀卡", "编"];

        function hasTargetPlayer(t) {
          var s = t.toLowerCase();
          for (var k = 0; k < PLAYER_KEYS.length; k++) {
            if (s.indexOf(PLAYER_KEYS[k]) >= 0) return true;
          }
          if (/\b(mj|kb|td21|tp9)\b/i.test(s)) return true;
          return false;
        }

        function isNonCardMerch(t) {
          var s = t.toLowerCase();
          var hitMerch = false;
          for (var k = 0; k < NON_CARD_KEYS.length; k++) {
            if (s.indexOf(NON_CARD_KEYS[k]) >= 0) { hitMerch = true; break; }
          }
          if (!hitMerch && /球衣/.test(s) && !/球衣卡|球衣签|球衣切割/.test(s)) hitMerch = true;
          if (!hitMerch) return false;
          for (var c = 0; c < CARD_SAVE_KEYS.length; c++) {
            if (s.indexOf(CARD_SAVE_KEYS[c]) >= 0) return false;
          }
          return true;
        }

        function parsePriceStr(str, isEbay) {
          if (!str) return null;
          var clean = str.replace(/[\r\n\t\u00a0 ]+/g, "").replace(/,/g, "");
          if (/人想要|人看过|浏览/.test(clean)) {
            clean = clean.replace(/\d+\+?人想要.*/g, "").replace(/\d+\+?人看过.*/g, "");
          }
          var m = isEbay
            ? clean.match(/(?:US)?\$(\d+(?:\.\d{1,2})?)/)
            : clean.match(/[¥￥](\d+(?:\.\d{1,2})?)(万)?/);
          if (!m && !isEbay) {
            m = clean.match(/^(\d+(?:\.\d{1,2})?)(万)?$/);
          }
          if (!m) return null;
          var val = parseFloat(m[1]);
          if (isNaN(val) || val <= 0) return null;
          if (m[2] === "万") val = Math.round(val * 10000);
          return val;
        }

        function extractPriceFromCard(cardEl, isEbay) {
          var nodes = Array.prototype.slice.call(cardEl.querySelectorAll("*"));
          var best = null;
          var bestLen = 9999;

          for (var n = 0; n < nodes.length; n++) {
            var el = nodes[n];
            var cls = typeof el.className === "string" ? el.className.toLowerCase() : "";
            var tc = (el.textContent || "").trim();
            if (!tc || tc.length > 32) continue;
            if (/原价|参考价|降价|省|立减|运费|邮费/.test(tc)) continue;

            var hasSym = isEbay ? tc.indexOf("$") >= 0 : /[¥￥]/.test(tc);
            var isPriceCls = cls.indexOf("price") >= 0 || cls.indexOf("money") >= 0 || cls.indexOf("fee") >= 0;

            if ((hasSym || isPriceCls) && /\d/.test(tc)) {
              var parsed = parsePriceStr(tc, isEbay);
              if (parsed && parsed > 0) {
                var scoreLen = tc.length - (isPriceCls && hasSym ? 15 : 0);
                if (scoreLen < bestLen) {
                  bestLen = scoreLen;
                  best = parsed;
                }
              }
            }
          }
          if (best) return best;
          return parsePriceStr(cardEl.textContent || "", isEbay);
        }

        function extractTitleFromCard(cardEl) {
          var sels = ['[class*="row1"]', '[class*="main-title"]', '[class*="title"]', '[class*="Title"]', '[class*="desc"]', "h3", "h2"];
          for (var s = 0; s < sels.length; s++) {
            var el = cardEl.querySelector(sels[s]);
            if (el) {
              var t = (el.textContent || "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
              if (t.length >= 6 && !/^[¥￥$]/.test(t) && !/^\d+\+?人想要$/.test(t)) {
                return t.slice(0, 110);
              }
            }
          }
          var children = Array.prototype.slice.call(cardEl.querySelectorAll("div, p, span"));
          var bestTitle = "";
          for (var c = 0; c < children.length; c++) {
            var txt = (children[c].textContent || "").replace(/[\r\n\t]+/g, " ").replace(/\s+/g, " ").trim();
            if (txt.length < 8 || txt.length > 140) continue;
            if (/[¥￥]\s*\d/.test(txt) || /人想要/.test(txt)) continue;
            if (txt.length > bestTitle.length) bestTitle = txt;
          }
          if (bestTitle) return bestTitle.slice(0, 110);
          return (cardEl.textContent || "").replace(/[¥￥]\s*\d+(?:,\d{3})*(?:\.\d+)?万?/g, "").replace(/\d+\+?人想要/g, "").replace(/\s+/g, " ").trim().slice(0, 100);
        }

        function extractImageFromCard(cardEl) {
          var imgs = Array.prototype.slice.call(cardEl.querySelectorAll("img"));
          for (var k = 0; k < imgs.length; k++) {
            var im = imgs[k];
            var src = im.currentSrc || im.getAttribute("src") || im.getAttribute("data-src") || "";
            if (!src || src.indexOf("data:") === 0) continue;
            if (src.indexOf("//") === 0) src = "https:" + src;
            if (src.indexOf("http") !== 0) continue;
            if (im.width && im.width < 48) continue;
            if (/avatar|icon|logo|badge/i.test(src)) continue;
            return src.slice(0, 260);
          }
          return "";
        }

        var links = Array.prototype.slice.call(document.querySelectorAll("a[href]"));
        var seen = {};
        var items = [];
        var skippedUnrelated = 0;

        for (var i = 0; i < links.length; i++) {
          var a = links[i];
          var href = a.href || "";
          if (!href || href.indexOf("javascript:") === 0) continue;

          var isItem = false;
          if (plat === "xianyu") isItem = /\/item\?id=\d+|item\.htm\?.*id=\d+/i.test(href);
          else if (plat === "ebay") isItem = /\/itm\/\d+/i.test(href);
          else if (plat === "cardhobby") isItem = /\/market\/item|\/item\/|\/auction\//i.test(href);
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
          if ((box.textContent || "").trim().length < 8 && box.parentElement) box = box.parentElement;
          if ((box.textContent || "").trim().length < 8 && box.parentElement) box = box.parentElement;

          var title = extractTitleFromCard(box);
          var price = extractPriceFromCard(box, plat === "ebay");
          if (!title || title.length < 4 || !price || price <= 0) continue;

          seen[cleanUrl] = true;

          if (!hasTargetPlayer(title) || isNonCardMerch(title)) {
            skippedUnrelated += 1;
            continue;
          }

          items.push({
            p: plat,
            t: title,
            v: price,
            c: plat === "ebay" ? "USD" : "CNY",
            u: cleanUrl,
            m: extractImageFromCard(box)
          });
          if (items.length >= 26) break;
        }

        if (!items.length) {
          alert("当前页面未找到目标 11 位球星的在售球星卡（已自动跳过 " + skippedUnrelated + " 条非目标球星或球衣周边）。\n提示：请确认已在闲鱼/eBay网页版登录账号并加载出球星卡列表！");
          return;
        }

        var jsonStr = JSON.stringify({ src: plat, ts: Date.now(), skipped: skippedUnrelated, items: items });
        var b64 = btoa(unescape(encodeURIComponent(jsonStr)));
        var dest = TARGET_URL + "#import=" + encodeURIComponent(b64);

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(jsonStr).catch(function () {});
        }
        var win = window.open(dest, "_blank");
        if (!win) {
          alert("已精准提取 " + items.length + " 条目标球星卡（跳过 " + skippedUnrelated + " 条无关商品）并复制到剪贴板！\n请回到 CourtSide Radar 点击「批量粘贴导入」即可自动比价。");
        }
      } catch (err) {
        alert("一键比价采集出错：" + err.message);
      }
    };

    const body = fn.toString().replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
    return `javascript:(${body})(${JSON.stringify(target)});`;
  }

  function consumeHashImport() {
    const hash = window.location.hash || "";
    if (!hash.startsWith("#import=")) return null;
    try {
      const encoded = decodeURIComponent(hash.slice("#import=".length));
      const jsonStr = decodeURIComponent(escape(atob(encoded)));
      const payload = JSON.parse(jsonStr);
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
      }
      if (payload && Array.isArray(payload.items)) {
        return {
          items: payload.items,
          skipped: Number(payload.skipped) || 0,
          src: payload.src || "xianyu"
        };
      }
      return null;
    } catch (err) {
      console.error("解析 #import 参数失败:", err);
      return null;
    }
  }

  function parsePastedBatch(rawText) {
    const text = (rawText || "").trim();
    if (!text) return [];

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
          s: x.s || x.sellerName || "",
          m: x.m || x.imageUrl || ""
        }));
    }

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
          detectedYear: match.detectedYear || "",
          detectedSeries: match.detectedSeries || "",
          detectedParallel: match.detectedParallel || "",
          detectedSerial: match.detectedSerial || "",
          title: String(it.t || "").trim(),
          description: String(it.d || "").trim(),
          priceCny,
          currency: curr,
          originalPrice: origPrice,
          sellerName: it.s || (plat === "xianyu" ? "闲鱼真实卖家" : plat === "ebay" ? "eBay Seller" : "卡淘卖家"),
          sellerCredit: "真实在售",
          listedAt: it.listedAt || nowStr,
          url: String(it.u).trim(),
          imageUrl: it.m || it.imageUrl || "",
          isVerifiedReal: true,
          status: "new"
        };
      })
      .filter((item) => Boolean(item.cardId || item.detectedPlayerId));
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
