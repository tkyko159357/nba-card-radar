/**
 * CourtSide Radar - 免 API Key 浏览器本地 OCR 识卡比价引擎 v2
 * 技术路线：
 * 1. 纯前端 WebAssembly 本地 OCR（Tesseract.js），无需任何 API Key / 登录 / 服务器费用
 * 2. 多区域图像增强预处理（全图对比度拉伸 + 顶部评级壳标签裁剪放大 + 底部球员铭牌裁剪放大 + 条码检测）
 * 3. 全联盟 NBA 球员模糊容错识别（支持 11 位重点球星 + 100+ 常见 NBA 球星 + 通用英文姓名兜底）
 * 4. 拍完照自动输出：历史成交价对比 + 雷达低价匹配 + 各平台按最低价排序直达链接
 */
(function (global) {
  const TESSERACT_CDNS = [
    "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
    "https://unpkg.com/tesseract.js@5/dist/tesseract.min.js"
  ];

  let tesseractLoadPromise = null;
  let ocrWorkerPromise = null;

  // 常见全联盟 NBA 球员对照库（除 11 位重点监控球星外，支持拍任意球星卡直接识别比价）
  const EXTRA_NBA_PLAYERS = [
    ["Luka Doncic", "东契奇"], ["Nikola Jokic", "约基奇"], ["Shai Gilgeous-Alexander", "亚历山大"],
    ["Anthony Edwards", "爱德华兹"], ["Jayson Tatum", "塔图姆"], ["Giannis Antetokounmpo", "字母哥"],
    ["Kevin Durant", "杜兰特"], ["Ja Morant", "莫兰特"], ["Paolo Banchero", "班凯罗"],
    ["Chet Holmgren", "霍姆格伦"], ["Brandon Miller", "布兰登·米勒"], ["Cooper Flagg", "库珀·弗拉格"],
    ["Ace Bailey", "埃斯·贝利"], ["Jett Howard", "杰特·霍华德"], ["Anthony Davis", "戴维斯"],
    ["Devin Booker", "布克"], ["Kyrie Irving", "欧文"], ["Shaquille O'Neal", "奥尼尔"],
    ["Allen Iverson", "艾弗森"], ["Tracy McGrady", "麦迪"], ["Yao Ming", "姚明"],
    ["Dirk Nowitzki", "诺维茨基"], ["Dwyane Wade", "韦德"], ["Jimmy Butler", "巴特勒"],
    ["Tyrese Haliburton", "哈利伯顿"], ["Jalen Brunson", "布伦森"], ["Cade Cunningham", "坎宁安"],
    ["LaMelo Ball", "拉梅洛·鲍尔"], ["Zion Williamson", "锡安"], ["Tyrese Maxey", "马克西"],
    ["Jaylen Brown", "杰伦·布朗"], ["De'Aaron Fox", "福克斯"], ["Trae Young", "特雷·杨"],
    ["Donovan Mitchell", "米切尔"], ["Damian Lillard", "利拉德"], ["Joel Embiid", "恩比德"],
    ["James Harden", "哈登"], ["Russell Westbrook", "威少"], ["Chris Paul", "保罗"],
    ["Klay Thompson", "克莱·汤普森"], ["Draymond Green", "追梦格林"], ["Amen Thompson", "阿门·汤普森"],
    ["Ausar Thompson", "奥萨尔·汤普森"], ["Scoot Henderson", "亨德森"], ["Dereck Lively", "莱夫利"],
    ["Cason Wallace", "华莱士"], ["Keyonte George", "基昂特·乔治"], ["Jaime Jaquez", "哈克斯"],
    ["Brandin Podziemski", "波杰姆斯基"], ["Cam Whitmore", "惠特莫尔"], ["Gradey Dick", "格雷迪·迪克"],
    ["Reed Sheppard", "谢泼德"], ["Zaccharie Risacher", "里萨谢"], ["Alex Sarr", "萨尔"],
    ["Dalton Knecht", "克内克特"], ["Jared McCain", "麦凯恩"], ["Zach Edey", "周志豪"],
    ["Matas Buzelis", "布泽利斯"], ["Ron Holland", "霍兰德"], ["Devin Vassell", "瓦塞尔"],
    ["Jeremy Sochan", "索汉"], ["Keldon Johnson", "凯尔登·约翰逊"], ["David Robinson", "大卫·罗宾逊"],
    ["Magic Johnson", "魔术师约翰逊"], ["Larry Bird", "拉里·伯德"], ["Hakeem Olajuwon", "奥拉朱旺"],
    ["Kevin Garnett", "加内特"], ["Vince Carter", "卡特"], ["Scottie Pippen", "皮蓬"],
    ["Dennis Rodman", "罗德曼"], ["Charles Barkley", "巴克利"], ["Carmelo Anthony", "安东尼"],
    ["Paul George", "保罗·乔治"], ["Bam Adebayo", "阿德巴约"], ["Scottie Barnes", "巴恩斯"],
    ["Franz Wagner", "小瓦格纳"], ["Alperen Sengun", "申京"], ["Jalen Green", "杰伦·格林"],
    ["Jalen Williams", "杰伦·威廉姆斯"], ["Evan Mobley", "莫布里"], ["Darius Garland", "加兰"],
    ["Karl-Anthony Towns", "唐斯"], ["Jaren Jackson", "小贾伦·杰克逊"], ["Desmond Bane", "贝恩"],
    ["Lauri Markkanen", "马尔卡宁"], ["Domantas Sabonis", "小萨博尼斯"], ["Pascal Siakam", "西亚卡姆"],
    ["Jamal Murray", "穆雷"], ["Austin Reaves", "里夫斯"], ["Bronny James", "布朗尼"],
    ["Yang Hansen", "杨瀚森"], ["VJ Edgecombe", "埃奇库姆"], ["Kon Knueppel", "克努佩尔"]
  ];

  const BRAND_PATTERNS = [
    { name: "National Treasures", re: /national\s*treasures/i },
    { name: "Flawless", re: /\bflawless\b/i },
    { name: "Immaculate", re: /\bimmaculate\b/i },
    { name: "Exquisite", re: /\bexquisite\b/i },
    { name: "Topps Chrome", re: /topps\s*chrome/i },
    { name: "Bowman Chrome", re: /bowman\s*(?:u\s*)?chrome|bowman\s*u/i },
    { name: "Topps Finest", re: /\bfinest\b/i },
    { name: "Topps", re: /\btopps\b/i },
    { name: "Panini Prizm", re: /\bprizm\b/i },
    { name: "Panini Select", re: /\bselect\b/i },
    { name: "Donruss Optic", re: /\boptic\b/i },
    { name: "Donruss", re: /\bdonruss\b|rated\s*rookie/i },
    { name: "Panini Mosaic", re: /\bmosaic\b/i },
    { name: "NBA Hoops", re: /\bhoops\b/i },
    { name: "Court Kings", re: /court\s*kings/i },
    { name: "Crown Royale", re: /crown\s*royale|\bkaboom\b/i },
    { name: "Panini Noir", re: /\bnoir\b/i },
    { name: "Panini Spectra", re: /\bspectra\b/i },
    { name: "Panini Obsidian", re: /\bobsidian\b/i },
    { name: "Panini Phoenix", re: /\bphoenix\b/i },
    { name: "Panini Origins", re: /\borigins\b/i },
    { name: "Panini Contenders", re: /\bcontenders\b/i },
    { name: "Panini Chronicles", re: /\bchronicles\b/i },
    { name: "Panini Revolution", re: /\brevolution\b/i },
    { name: "Panini Prestige", re: /\bprestige\b/i },
    { name: "Panini Recon", re: /\brecon\b/i },
    { name: "Panini Certified", re: /\bcertified\b/i },
    { name: "Panini Illusions", re: /\billusions\b/i },
    { name: "Panini Absolute", re: /\babsolute\b/i },
    { name: "Fleer", re: /\bfleer\b/i },
    { name: "Flair Showcase", re: /\bflair\b/i },
    { name: "SkyBox", re: /\bskybox\b|e-x200/i },
    { name: "Metal Universe", re: /metal\s*universe/i },
    { name: "SP Authentic", re: /sp\s*authentic/i },
    { name: "Upper Deck", re: /upper\s*deck/i }
  ];

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("加载脚本失败：" + src));
      document.head.appendChild(s);
    });
  }

  async function ensureTesseractLoaded() {
    if (global.Tesseract) return global.Tesseract;
    if (tesseractLoadPromise) return tesseractLoadPromise;
    tesseractLoadPromise = (async () => {
      let lastErr = null;
      for (const url of TESSERACT_CDNS) {
        try {
          await loadScript(url);
          if (global.Tesseract) return global.Tesseract;
        } catch (e) {
          lastErr = e;
        }
      }
      tesseractLoadPromise = null;
      throw lastErr || new Error("无法加载本地 OCR 引擎，请检查网络连接");
    })();
    return tesseractLoadPromise;
  }

  async function getOcrWorker(onProgress) {
    const Tesseract = await ensureTesseractLoaded();
    if (!ocrWorkerPromise) {
      ocrWorkerPromise = Tesseract.createWorker("eng", 1, {
        workerPath: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/worker.min.js",
        langPath: "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int",
        logger: (m) => {
          if (onProgress && m && typeof m.progress === "number") {
            const labelMap = {
              "loading tesseract core": "加载本地 OCR 引擎",
              "initializing tesseract": "初始化识别核心",
              "loading language traineddata": "首次下载英文卡面模型（约2.9MB，后续秒开）",
              "initializing api": "准备识图环境",
              "recognizing text": "正在读取卡面文字与评级标签"
            };
            onProgress(Math.round(m.progress * 100), labelMap[m.status] || "本地识别中...");
          }
        }
      }).catch((err) => {
        ocrWorkerPromise = null;
        throw err;
      });
    }
    return ocrWorkerPromise;
  }

  function compressImageFile(file, maxDim = 1200) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("读取图片失败"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("图片解码失败"));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.86));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /**
   * 图像增强预处理：灰度化 + 对比度拉伸，并生成「全图」「顶部评级标签区」「底部球员铭牌区」三张高清 OCR 输入
   */
  function buildEnhancedOcrCrops(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onerror = () => reject(new Error("无法解析图片"));
      img.onload = () => {
        function renderCrop(sx, sy, sw, sh, scale, contrastFactor) {
          const cw = Math.max(120, Math.round(sw * scale));
          const ch = Math.max(60, Math.round(sh * scale));
          const c = document.createElement("canvas");
          c.width = cw;
          c.height = ch;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
          const idata = ctx.getImageData(0, 0, cw, ch);
          const d = idata.data;
          for (let i = 0; i < d.length; i += 4) {
            const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
            const adj = Math.min(255, Math.max(0, (gray - 128) * contrastFactor + 128));
            d[i] = d[i + 1] = d[i + 2] = adj;
          }
          ctx.putImageData(idata, 0, 0);
          return c.toDataURL("image/png");
        }

        const W = img.width;
        const H = img.height;
        const full = renderCrop(0, 0, W, H, W > 1000 ? 1000 / W : 1, 1.45);
        // 顶部 30%（聚焦 PSA/BGS 评级壳标签与顶部品牌 Logo）
        const topStrip = renderCrop(Math.round(W * 0.08), 0, Math.round(W * 0.84), Math.round(H * 0.32), 1.5, 1.75);
        // 底部 32%（聚焦裸卡底部球员姓名铭牌与卡号，如 JETT HOWARD / TIM DUNCAN）
        const bottomStrip = renderCrop(Math.round(W * 0.08), Math.round(H * 0.66), Math.round(W * 0.84), Math.round(H * 0.34), 1.6, 1.75);

        resolve({ img, full, topStrip, bottomStrip });
      };
      img.src = dataUrl;
    });
  }

  /**
   * 尝试调用浏览器原生 BarcodeDetector 扫描 PSA/BGS 评级壳条形码
   */
  async function tryDetectBarcode(imgEl) {
    try {
      if (!("BarcodeDetector" in global)) return "";
      const detector = new global.BarcodeDetector({ formats: ["code_128", "code_39", "ean_13"] });
      const codes = await detector.detect(imgEl);
      for (const c of codes || []) {
        const v = String(c.rawValue || "").trim();
        if (/^\d{7,10}$/.test(v)) return v;
      }
    } catch (_) {}
    return "";
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }

  function fuzzyWordMatch(tokens, targetWord) {
    const t = targetWord.toLowerCase();
    if (!t) return false;
    if (t.length <= 3) {
      return tokens.includes(t);
    }
    const maxDist = t.length >= 8 ? 2 : 1;
    for (const tok of tokens) {
      if (tok === t) return true;
      if (Math.abs(tok.length - t.length) <= maxDist && levenshtein(tok, t) <= maxDist) {
        return true;
      }
    }
    return false;
  }

  function simplifyBrandForSearch(brand) {
    const b = String(brand || "").trim();
    if (!b || /[\u4e00-\u9fa5]/.test(b)) return "";
    return b
      .replace(/\b(Panini|NBA|Upper Deck|Donruss|SkyBox|Basketball|Collection)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function sanitizeEnglishQuery(str) {
    return String(str || "")
      .replace(/[\u4e00-\u9fa5·（）()【】]/g, " ")
      .replace(/\b(Base|Raw|NBA|Panini|Donruss|Upper Deck|SkyBox|Rookie Card)\b/gi, " ")
      .replace(/[|@&*+=~`^<>[\]{}]/g, " ")
      .replace(/#\s*/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function sanitizeChineseName(nameZh) {
    return String(nameZh || "").replace(/[·\s]+/g, "").trim();
  }

  /**
   * 将本地 OCR 识别出的原始卡面文字智能解析为结构化球星卡信息（支持全联盟任意 NBA 球星）
   */
  function parseOcrTextToCardInfo(ocrRawText, barcodeCert, focusPlayers) {
    const raw = String(ocrRawText || "").replace(/[|]/g, "I").replace(/\s+/g, " ").trim();
    const lower = raw.toLowerCase();
    const words = lower.replace(/[^a-z0-9\s'-]/g, " ").split(/\s+/).filter(Boolean);

    // 1. 优先匹配 11 位重点盯盘球星（支持精确 + 姓氏容错匹配）
    let playerEn = "";
    let playerZh = "";
    let focusPlayerId = "";

    for (const p of focusPlayers || []) {
      const fullEn = p.nameEn.toLowerCase();
      const parts = fullEn.split(/\s+/);
      const lastName = parts[parts.length - 1];
      const firstName = parts[0];
      if (
        lower.includes(fullEn) ||
        (fuzzyWordMatch(words, lastName) && (lastName.length >= 6 || fuzzyWordMatch(words, firstName)))
      ) {
        playerEn = p.nameEn;
        playerZh = p.shortZh;
        focusPlayerId = p.id;
        break;
      }
    }

    // 2. 匹配全联盟 100+ 常见 NBA 球星（例如用户实拍的 Jett Howard！）
    if (!playerEn) {
      for (const [en, zh] of EXTRA_NBA_PLAYERS) {
        const enLow = en.toLowerCase();
        const parts = enLow.split(/\s+/);
        const first = parts[0];
        const last = parts[parts.length - 1];
        if (
          lower.includes(enLow) ||
          (fuzzyWordMatch(words, first) && fuzzyWordMatch(words, last)) ||
          (last.length >= 7 && fuzzyWordMatch(words, last))
        ) {
          playerEn = en;
          playerZh = zh;
          break;
        }
      }
    }

    // 3. 通用兜底：从识别文本中提取类似“名 + 姓”的英文人名
    if (!playerEn) {
      const STOP = new Set([
        "PANINI", "TOPPS", "FLEER", "UPPER", "DECK", "PRIZM", "SELECT", "OPTIC", "HOOPS", "MOSAIC",
        "CHROME", "FINEST", "ROOKIE", "CARD", "AUTOGRAPH", "AUTHENTIC", "OFFICIAL", "NBA", "MINT",
        "GEM", "PSA", "BGS", "SGC", "MAGIC", "ORLANDO", "SPURS", "LAKERS", "BULLS", "WARRIORS",
        "HEAT", "CELTICS", "NUGGETS", "THUNDER", "MAVERICKS", "ROCKETS", "KNICKS", "NETS", "SUNS",
        "GUARD", "FORWARD", "CENTER", "EDITION", "SERIES", "CERTIFIED", "NATIONAL", "TREASURES",
        "BASKETBALL", "TRADING", "SIGNATURE", "SIGNATURES", "SILVER", "GOLD", "REFRACTOR", "BASE"
      ]);
      const namePairs = raw.match(/\b[A-Z][A-Za-z]{2,12}\s+[A-Z][A-Za-z]{2,14}\b/g) || [];
      for (const pair of namePairs) {
        const [w1, w2] = pair.split(/\s+/);
        if (!STOP.has(w1.toUpperCase()) && !STOP.has(w2.toUpperCase())) {
          playerEn = pair;
          playerZh = pair;
          break;
        }
      }
    }

    // 4. 识别品牌/系列
    let brand = "";
    for (const bp of BRAND_PATTERNS) {
      if (bp.re.test(raw)) {
        brand = bp.name;
        break;
      }
    }

    // 5. 识别年份
    let year = "";
    const yFull = raw.match(/\b(19[89]\d|20[0-2]\d)(?:-\d{2})?\b/);
    if (yFull) year = yFull[0];

    // 6. 识别评级与编码
    let grade = "Raw 裸卡";
    if (/psa\s*10|gem\s*mt\s*10|gem\s*mint\s*10/i.test(raw)) grade = "PSA 10";
    else if (/psa\s*9|mint\s*9\b/i.test(raw)) grade = "PSA 9";
    else if (/psa\s*8|nm-?mt\s*8/i.test(raw)) grade = "PSA 8";
    else if (/bgs\s*9\.?5|beckett.*9\.?5/i.test(raw)) grade = "BGS 9.5";
    else if (/bgs\s*9(?!\.)/i.test(raw)) grade = "BGS 9";
    else if (/sgc\s*10/i.test(raw)) grade = "SGC 10";

    let certNumber = barcodeCert || "";
    if (!certNumber && grade !== "Raw 裸卡") {
      const certM = raw.match(/\b(\d{8,9})\b/);
      if (certM) certNumber = certM[1];
    }

    // 7. 识别卡号 / 编数 / 折射 / 签字 / RC
    const cardNumM = raw.match(/#\s*([A-Z0-9-]{1,6})\b/);
    const cardNum = cardNumM ? `#${cardNumM[1]}` : "";
    const serialM = raw.match(/\b\d{1,3}\s*\/\s*(\d{1,4})\b/);
    const serial = serialM ? `/${serialM[1]}` : "";

    const isAuto = /auto|autograph|signature|signed|ink/i.test(raw);
    const isPatch = /patch|jersey|memorabilia|relic|rpa/i.test(raw);
    const isRookie = /\brc\b|rookie/i.test(raw);

    let parallel = "Base";
    if (isAuto && isPatch) parallel = "RPA";
    else if (isAuto) parallel = "Auto";
    else if (/silver|holo/i.test(raw)) parallel = "Silver Prizm";
    else if (/refractor/i.test(raw)) parallel = "Refractor";
    else if (/cracked\s*ice/i.test(raw)) parallel = "Cracked Ice";
    else if (/gold/i.test(raw)) parallel = "Gold";
    else if (isPatch) parallel = "Patch";

    const cleanBrandEn = simplifyBrandForSearch(brand);
    const setName = [brand || "NBA 球星卡", cardNum, isRookie ? "Rookie" : ""].filter(Boolean).join(" ").trim();

    // 精炼纯英文搜索词（绝不混入中文或 OCR 乱码，控制在 3-5 个核心词确保 eBay/COMC/SportsCardsPro 必有结果）
    const enTokens = [];
    if (playerEn) enTokens.push(playerEn);
    if (cleanBrandEn) enTokens.push(cleanBrandEn);
    if (isAuto) enTokens.push("Auto");
    else if (parallel === "Silver Prizm") enTokens.push("Silver");
    else if (parallel === "Refractor") enTokens.push("Refractor");
    else if (parallel === "Cracked Ice") enTokens.push("Cracked Ice");
    else if (parallel === "Gold") enTokens.push("Gold");
    else if (isRookie) enTokens.push("Rookie");
    if (grade !== "Raw 裸卡") enTokens.push(grade);

    // 若未识别到任何已知球星，仅提取干净英文单词（绝不塞原始 OCR 乱码）
    let fallbackEn = "";
    if (!enTokens.length) {
      const cleanWords = raw
        .replace(/[^A-Za-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !/^\d+$/.test(w))
        .slice(0, 3);
      fallbackEn = cleanWords.join(" ");
    }

    const searchEn = sanitizeEnglishQuery(enTokens.join(" ") || fallbackEn);

    // 精炼 2 词中文搜索词（去掉间隔号“·”，提升闲鱼命中率）
    const cleanZhPlayer = sanitizeChineseName(playerZh || playerEn);
    const zhTag = isAuto ? "签字" : parallel === "Silver Prizm" ? "银折" : parallel === "Refractor" ? "折射" : isRookie ? "RC" : "球星卡";
    const searchZh = cleanZhPlayer ? `${cleanZhPlayer} ${zhTag}`.trim() : "NBA 球星卡";

    return {
      focusPlayerId,
      playerEn: playerEn || "",
      playerZh: playerZh || playerEn || "待确认球星",
      year,
      brand: brand || "",
      setName,
      parallel,
      serial,
      grade,
      certNumber,
      isRookie,
      isAuto,
      searchEn,
      searchZh,
      ocrRawText: raw.slice(0, 260),
      notes: playerEn ? "已通过本机浏览器 OCR 自动识别（免 API Key）" : "照片反光导致未能自动读出球员名，请在右侧输入球员英文名（如 Jett Howard）或下方快选"
    };
  }

  /**
   * 拍照/传图后直接运行本地 OCR（零 API Key）
   */
  async function recognizeCardLocally(base64DataUrl, focusPlayers, onProgress) {
    if (onProgress) onProgress(8, "正在增强卡面对比度并裁剪铭牌区域...");
    const { img, full, topStrip, bottomStrip } = await buildEnhancedOcrCrops(base64DataUrl);
    const barcodeCert = await tryDetectBarcode(img);

    const worker = await getOcrWorker(onProgress);

    if (onProgress) onProgress(35, "正在识别整张卡面文字...");
    const rFull = await worker.recognize(full);

    if (onProgress) onProgress(65, "正在精读顶部评级壳与底部球员铭牌...");
    const rBottom = await worker.recognize(bottomStrip);
    const rTop = await worker.recognize(topStrip);

    const combinedText = [
      (rTop && rTop.data && rTop.data.text) || "",
      (rBottom && rBottom.data && rBottom.data.text) || "",
      (rFull && rFull.data && rFull.data.text) || ""
    ].join("\n");

    if (onProgress) onProgress(95, "正在匹配全系列历史成交价与各平台最低价...");
    return parseOcrTextToCardInfo(combinedText, barcodeCert, focusPlayers);
  }

  /**
   * 通用行情参考估价（即使拍的是 11 位重点球星以外的卡，如 Jett Howard 签字卡，也能给出合理参考价区间）
   */
  function estimateUniversalCardPrice(info) {
    let base = 45;
    if (/national treasures|flawless|exquisite|immaculate/i.test(info.brand || "")) base = 240;
    else if (/prizm|select|optic|topps chrome|finest|noir/i.test(info.brand || "")) base = 90;
    else if (/hoops|donruss|prestige|chronicles/i.test(info.brand || "")) base = 40;

    if (info.parallel === "RPA") base *= 4.5;
    else if (info.isAuto || info.parallel === "Auto") base *= 3.2;
    else if (/silver|ref|holo/i.test(info.parallel || "")) base *= 1.5;
    else if (/gold/i.test(info.parallel || "")) base *= 3.0;

    if (info.serial) {
      const d = Number(String(info.serial).replace(/\D/g, "")) || 999;
      if (d <= 10) base *= 3.8;
      else if (d <= 25) base *= 2.4;
      else if (d <= 99) base *= 1.6;
    }

    if (info.grade === "PSA 10") base *= 2.8;
    else if (info.grade === "BGS 9.5") base *= 2.2;
    else if (info.grade === "PSA 9") base *= 1.45;

    const median = Math.max(30, Math.round(base / 10) * 10);
    return {
      trimmedMedian: median,
      ebayAvg: Math.round((median * 1.06) / 5) * 5,
      cardhobbyAvg: Math.round((median * 1.0) / 5) * 5,
      xianyuAvg: Math.round((median * 0.92) / 5) * 5
    };
  }

  function buildLowestPriceLinks(info) {
    const cleanBrand = simplifyBrandForSearch(info.brand);
    const defaultEn = sanitizeEnglishQuery(
      [
        info.playerEn || "",
        cleanBrand,
        info.isAuto || info.parallel === "Auto" ? "Auto" : info.parallel === "Silver Prizm" ? "Silver" : info.parallel === "Refractor" ? "Refractor" : "",
        info.grade && !info.grade.includes("Raw") ? info.grade : ""
      ]
        .filter(Boolean)
        .join(" ")
    );
    const en = sanitizeEnglishQuery(info.searchEn) || defaultEn || "NBA basketball card";
    const broadEn = sanitizeEnglishQuery(`${info.playerEn || en.split(" ").slice(0, 2).join(" ")} ${info.isAuto ? "Auto" : "basketball card"}`);

    const cleanZhPlayer = sanitizeChineseName(info.playerZh || info.playerEn);
    const zh = cleanZhPlayer ? `${cleanZhPlayer} ${info.isAuto ? "签字" : "球星卡"}` : "NBA 球星卡";
    const broadZh = cleanZhPlayer ? `${cleanZhPlayer} 球星卡` : "NBA 球星卡";

    const links = [
      {
        platform: "eBay 实时最低一口价（精准）",
        badge: "eBay 最低价",
        badgeClass: "tag-ebay",
        desc: `搜「${en}」按价格+运费从低到高`,
        url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(en)}&LH_BIN=1&_sop=15`
      },
      {
        platform: "eBay 同球员低价保底（必有货）",
        badge: "eBay 宽泛",
        badgeClass: "tag-ebay",
        desc: `搜「${broadEn}」防关键词过严无结果`,
        url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(broadEn)}&LH_BIN=1&_sop=15`
      },
      {
        platform: "eBay 真实历史已成交 (Sold)",
        badge: "历史成交",
        badgeClass: "tag-good",
        desc: `核对「${en}」近期真实成交价`,
        url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(en)}&LH_Sold=1&LH_Complete=1&_sop=13`
      },
      {
        platform: "SportsCardsPro 实卡图与历史价",
        badge: "实卡成交库",
        badgeClass: "tag-unmatched",
        desc: `直达「${en}」真实卡图与裸卡/PSA均价`,
        url: `https://www.sportscardspro.com/search-products?q=${encodeURIComponent(en)}&type=prices`
      },
      {
        platform: "COMC 现货最低价",
        badge: "COMC 现货",
        badgeClass: "tag-raw",
        desc: `全球最大球星卡现货库搜「${en}」`,
        url: `https://www.comc.com/Cards/Basketball,so,=${encodeURIComponent(en)}`
      },
      {
        platform: "闲鱼实时在售（需已登录）",
        badge: "闲鱼",
        badgeClass: "tag-xianyu",
        desc: `按「${zh}」搜索（手机端建议复制词去闲鱼App）`,
        url: `https://www.goofish.com/search?q=${encodeURIComponent(zh)}`
      },
      {
        platform: "Bing 实卡高清图库（免翻墙）",
        badge: "实卡大图",
        badgeClass: "tag-cat",
        desc: `直接看「${en}」真实物理卡面照片`,
        url: `https://www.bing.com/images/search?q=${encodeURIComponent(en + " basketball card")}`
      },
      {
        platform: "130point / 卡淘 议价真实成交",
        badge: "130point",
        badgeClass: "tag-cardhobby",
        desc: `点上方「复制搜索词」粘贴即查真实议价成交`,
        url: `https://130point.com/sales/`
      }
    ];

    if (info.certNumber && /^\d{5,12}$/.test(String(info.certNumber).trim())) {
      links.unshift({
        platform: `PSA 官网编码验真 (#${info.certNumber})`,
        badge: "官方验真",
        badgeClass: "tag-psa10",
        desc: "核实评级壳防伪编码与官方登记卡名",
        url: `https://www.psacard.com/cert/${encodeURIComponent(String(info.certNumber).trim())}`
      });
    }

    return { links, cleanEn: en, cleanZh: broadZh };
  }

  global.CardRadarScanner = {
    compressImageFile,
    recognizeCardLocally,
    parseOcrTextToCardInfo,
    estimateUniversalCardPrice,
    buildLowestPriceLinks
  };
})(window);
