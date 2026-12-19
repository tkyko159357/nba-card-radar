/**
 * CourtSide Radar - 手机端实时拍照 / 上传图片识卡比价模块
 * 支持：
 * 1. 手机摄像头直拍 / 相册选图 + 本地 Canvas 自动压缩
 * 2. AI 视觉模型自动识别卡面（支持 Gemini Vision API 及任意 OpenAI 兼容视觉接口/中转站）
 * 3. 无 API Key 时亦支持对照上传图片 3 秒点选/关键词确认，直接给出各平台最低价直达链接 + 历史成交价对比
 */
(function (global) {
  function compressImageFile(file, maxDim = 1024) {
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
          const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  const VISION_PROMPT = `你是一位专业的 NBA 球星卡鉴定与估价专家。请仔细识别图片中的 NBA 球星卡（包括评级壳上的标签文字、卡面球员、年份、品牌、系列、卡号、折射/平行版本、限编如 /99、是否新秀 RC、是否签字 Auto/RPA、评级公司与分数如 PSA 10 / BGS 9.5 或 Raw 裸卡、以及评级编号）。
请严格只输出一个 JSON 对象，不要包含任何多余解释或 Markdown 代码块：
{
  "playerEn": "英文全名，如 Victor Wembanyama",
  "playerZh": "中文名，如 文班亚马",
  "year": "赛季年份，如 2023-24",
  "brand": "品牌，如 Panini Prizm / Topps Chrome",
  "setName": "系列与卡号，如 Prizm #136 Rookie",
  "parallel": "折射或版本，如 Silver Prizm / Refractor / Base / Auto / RPA",
  "serial": "限编如 /99，无限编留空字符串",
  "grade": "PSA 10 / PSA 9 / PSA 8 / BGS 9.5 / Raw 裸卡",
  "certNumber": "评级编号（如无则留空）",
  "isRookie": true,
  "searchEn": "最适合在 eBay 搜索此卡的精炼英文关键词",
  "searchZh": "最适合在闲鱼搜索此卡的精炼中文关键词（2-4个词）",
  "notes": "一句简短品相或特征说明"
}`;

  function extractJsonObject(text) {
    const cleaned = String(text || "").replace(/```json/gi, "").replace(/```/g, "").trim();
    const first = cleaned.indexOf("{");
    const last = cleaned.lastIndexOf("}");
    if (first >= 0 && last > first) {
      return JSON.parse(cleaned.slice(first, last + 1));
    }
    return JSON.parse(cleaned);
  }

  async function recognizeWithGemini(base64DataUrl, apiKey) {
    const base64 = base64DataUrl.split(",")[1];
    const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
    let lastErr = null;

    for (const model of models) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: VISION_PROMPT },
                  { inline_data: { mime_type: "image/jpeg", data: base64 } }
                ]
              }
            ],
            generationConfig: { temperature: 0.1 }
          })
        });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 120)}`);
        }
        const json = await res.json();
        const outText =
          json &&
          json.candidates &&
          json.candidates[0] &&
          json.candidates[0].content &&
          json.candidates[0].content.parts &&
          json.candidates[0].content.parts.map((p) => p.text || "").join("");
        if (!outText) throw new Error("Gemini 未返回有效识别结果");
        return extractJsonObject(outText);
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr || new Error("Gemini 识别失败");
  }

  async function recognizeWithOpenAICompat(base64DataUrl, baseUrl, apiKey, modelName) {
    const endpoint = baseUrl.trim().replace(/\/+$/, "") + "/chat/completions";
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`
      },
      body: JSON.stringify({
        model: (modelName || "gpt-4o-mini").trim(),
        temperature: 0.1,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: VISION_PROMPT },
              { type: "image_url", image_url: { url: base64DataUrl } }
            ]
          }
        ]
      })
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`视觉 API HTTP ${res.status}: ${errText.slice(0, 140)}`);
    }
    const json = await res.json();
    const outText = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
    if (!outText) throw new Error("视觉接口未返回识别文本");
    return extractJsonObject(outText);
  }

  async function recognizeCardImage(base64DataUrl, visionSettings) {
    const v = visionSettings || {};
    if (v.provider === "openai" && v.openaiApiKey && v.openaiApiKey.trim()) {
      return await recognizeWithOpenAICompat(base64DataUrl, v.openaiBaseUrl || "https://api.openai.com/v1", v.openaiApiKey, v.openaiModel || "gpt-4o-mini");
    }
    if (v.geminiApiKey && v.geminiApiKey.trim()) {
      return await recognizeWithGemini(base64DataUrl, v.geminiApiKey);
    }
    if (v.openaiApiKey && v.openaiApiKey.trim()) {
      return await recognizeWithOpenAICompat(base64DataUrl, v.openaiBaseUrl || "https://api.openai.com/v1", v.openaiApiKey, v.openaiModel || "gpt-4o-mini");
    }
    throw new Error("NO_API_KEY");
  }

  /**
   * 为识别到的球星卡生成「全平台按最低价排序」直达链接与历史成交核验链接
   */
  function buildLowestPriceLinks(info) {
    const en = (info.searchEn || `${info.year || ""} ${info.playerEn || ""} ${info.brand || ""} ${info.parallel || ""} ${info.grade && !info.grade.includes("Raw") ? info.grade : ""}`).replace(/\s+/g, " ").trim();
    const zh = (info.searchZh || `${info.playerZh || ""} ${info.brand ? info.brand.split(" ")[0] : "球星卡"}`).replace(/\s+/g, " ").trim();
    const links = [
      {
        platform: "闲鱼（实时在售）",
        badge: "闲鱼",
        badgeClass: "tag-xianyu",
        desc: `按关键词「${zh}」搜国内在售最低价（请保持登录）`,
        url: `https://www.goofish.com/search?q=${encodeURIComponent(zh)}`
      },
      {
        platform: "eBay 实时最低一口价",
        badge: "eBay 最低价",
        badgeClass: "tag-ebay",
        desc: "一口价 Buy It Now 按「价格+运费从低到高」自动排序",
        url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(en)}&LH_BIN=1&_sop=15`
      },
      {
        platform: "卡淘 CardHobby",
        badge: "卡淘",
        badgeClass: "tag-cardhobby",
        desc: "查看国内专业球星卡拍卖与一口价平台行情",
        url: `https://www.cardhobby.com.cn/`
      },
      {
        platform: "eBay 真实历史已成交",
        badge: "Sold 核验",
        badgeClass: "tag-good",
        desc: "对比近期已完成交易的真实历史成交价",
        url: `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(en)}&LH_Sold=1&LH_Complete=1&_sop=13`
      },
      {
        platform: "130point 议价真实成交",
        badge: "130point",
        badgeClass: "tag-unmatched",
        desc: "查询 eBay Best Offer 隐藏的真实议价成交金额",
        url: `https://130point.com/sales/`
      }
    ];

    if (info.certNumber && /^\d{5,12}$/.test(String(info.certNumber).trim())) {
      links.push({
        platform: `PSA 官网编码验真 (#${info.certNumber})`,
        badge: "官方验真",
        badgeClass: "tag-psa10",
        desc: "核实评级壳防伪编码与官方登记卡名",
        url: `https://www.psacard.com/cert/${encodeURIComponent(String(info.certNumber).trim())}`
      });
    }

    return links;
  }

  global.CardRadarScanner = {
    compressImageFile,
    recognizeCardImage,
    buildLowestPriceLinks
  };
})(window);
