/**
 * CourtSide Radar - NBA 球星卡基准卡库与示例数据
 * 涵盖目标监控球星：乔丹、科比、詹姆斯、邓肯、吉诺比利、帕克、莱昂纳德
 * 说明：价格为结合近年市场行情生成的初始参考基线，支持在网页内直接录入/导入真实成交记录更新。
 */
(function (global) {
  const PLAYERS = [
    {
      id: "jordan",
      nameZh: "迈克尔·乔丹",
      shortZh: "乔丹",
      nameEn: "Michael Jordan",
      team: "CHI",
      jersey: "#23",
      group: "goat",
      color: "#ef4444",
      aliases: ["乔丹", "帮主", "飞人", "mj", "jordan", "michael jordan", "air jordan", "23号"]
    },
    {
      id: "kobe",
      nameZh: "科比·布莱恩特",
      shortZh: "科比",
      nameEn: "Kobe Bryant",
      team: "LAL",
      jersey: "#24 / #8",
      group: "goat",
      color: "#a855f7",
      aliases: ["科比", "老大", "黑曼巴", "曼巴", "蜗壳", "kobe", "bryant", "kobe bryant", "kb"]
    },
    {
      id: "lebron",
      nameZh: "勒布朗·詹姆斯",
      shortZh: "詹姆斯",
      nameEn: "LeBron James",
      team: "CLE / LAL",
      jersey: "#23 / #6",
      group: "goat",
      color: "#f59e0b",
      aliases: ["詹姆斯", "老詹", "勒布朗", "lbj", "国王", "lebron", "lebron james", "king james"]
    },
    {
      id: "duncan",
      nameZh: "蒂姆·邓肯",
      shortZh: "邓肯",
      nameEn: "Tim Duncan",
      team: "SAS",
      jersey: "#21",
      group: "spurs",
      color: "#94a3b8",
      aliases: ["邓肯", "石佛", "呆呆", "td", "td21", "duncan", "tim duncan"]
    },
    {
      id: "ginobili",
      nameZh: "马努·吉诺比利",
      shortZh: "吉诺比利",
      nameEn: "Manu Ginobili",
      team: "SAS",
      jersey: "#20",
      group: "spurs",
      color: "#38bdf8",
      aliases: ["吉诺比利", "妖刀", "马努", "秃子", "manu", "ginobili", "manu ginobili"]
    },
    {
      id: "parker",
      nameZh: "托尼·帕克",
      shortZh: "帕克",
      nameEn: "Tony Parker",
      team: "SAS",
      jersey: "#9",
      group: "spurs",
      color: "#22d3ee",
      aliases: ["帕克", "法国跑车", "跑车", "tp", "tp9", "parker", "tony parker"]
    },
    {
      id: "kawhi",
      nameZh: "科怀·莱昂纳德",
      shortZh: "莱昂纳德",
      nameEn: "Kawhi Leonard",
      team: "SAS / TOR / LAC",
      jersey: "#2",
      group: "spurs",
      color: "#10b981",
      aliases: ["莱昂纳德", "伦纳德", "卡哇伊", "小卡", "机器人", "面瘫", "kawhi", "leonard", "kawhi leonard", "klaw"]
    }
  ];

  const SERIES_ALIASES = {
    "prizm": ["prizm", "普利兹姆", "棱镜", "p卡"],
    "topps chrome": ["topps chrome", "tc", "镀铬", "托普斯镀铬"],
    "topps": ["topps", "托普斯"],
    "fleer": ["fleer", "弗利尔", "86 fleer", "86f"],
    "select": ["select", "精选"],
    "optic": ["optic", "光学", "donruss optic"],
    "national treasures": ["national treasures", "nt", "国宝"],
    "flawless": ["flawless", "无瑕"],
    "immaculate": ["immaculate", "无暇", "纯净", "immac"],
    "sp authentic": ["sp authentic", "spa"],
    "skybox": ["skybox", "e-x2001", "ex2001"],
    "metal universe": ["metal universe", "pmg", "金属宇宙"]
  };

  const PARALLEL_ALIASES = {
    "Silver Prizm": ["silver", "银折", "银棱镜", "silver prizm"],
    "Refractor": ["refractor", "折射", "彩折", "ref"],
    "Base": ["base", "普卡", "基础卡"],
    "Auto": ["auto", "签字", "亲签", "autograph"],
    "RPA": ["rpa", "新秀切割签", "新秀球衣签", "patch auto"],
    "Cracked Ice": ["cracked ice", "碎冰"],
    "Gold /10": ["gold", "金折", "/10"]
  };

  const DEFAULT_NOISE_RULES = {
    baitPrices: [0.01, 0.1, 1, 1.11, 2, 5, 6.66, 8.88, 9.9, 10, 12.34, 66, 88, 99, 123, 1234, 6666, 8888, 9999, 12345, 99999],
    baitKeywords: ["非此价", "不是此价", "带价", "自带价", "询价", "私聊报价", "拍前联系", "改价", "展示不卖", "仅展示", "收卡", "求购", "高价收"],
    fakeOrAccessoryKeywords: ["自制", "diy", "复刻", "高仿", "同人", "打印", "饭制", "卡砖", "卡膜", "卡册", "展示架", "展示盒", "空盒", "空包", "拼团", "随机队", "福袋", "盲盒", "卡托", "评级服务", "代评"],
    damageKeywords: ["折痕", "压痕", "大白边", "严重划痕", "受损", "折角", "脱皮", "起泡", "有伤", "战损", "品相一般", "瑕疵明显"],
    bundleKeywords: ["打包", "整图", "图上所有", "合集", "单出聊", "单出私聊", "多张", "一批", "退坑出"]
  };

  const PLATFORMS = {
    ebay: { id: "ebay", name: "eBay", color: "#3b82f6", currency: "USD" },
    point130: { id: "point130", name: "130point", color: "#8b5cf6", currency: "USD" },
    cardhobby: { id: "cardhobby", name: "卡淘 CardHobby", color: "#f97316", currency: "CNY" },
    pwcc: { id: "pwcc", name: "Fanatics / PWCC", color: "#ec4899", currency: "USD" },
    goldin: { id: "goldin", name: "Goldin", color: "#eab308", currency: "USD" },
    xianyu: { id: "xianyu", name: "闲鱼", color: "#facc15", currency: "CNY" },
    dewu: { id: "dewu", name: "得物", color: "#14b8a6", currency: "CNY" }
  };

  // 生成历史成交曲线辅助函数
  function buildSales(cardId, baseCny, spread, grade, startOffsetDays) {
    const defs = [
      { d: 158, p: "ebay", mult: 0.96, note: "Auction 竞拍成交" },
      { d: 141, p: "cardhobby", mult: 1.02, note: "卡淘周末专场" },
      { d: 126, p: "point130", mult: 0.94, note: "Best Offer 真实议价成交" },
      { d: 110, p: "ebay", mult: 1.05, note: "Buy It Now 一口价" },
      { d: 95, p: "cardhobby", mult: 0.99, note: "卡淘竞拍成交" },
      { d: 80, p: "pwcc", mult: 1.07, note: "Weekly Auction" },
      { d: 64, p: "ebay", mult: 0.98, note: "Auction 竞拍成交" },
      { d: 52, p: "cardhobby", mult: 0.95, note: "卡淘一口价" },
      { d: 39, p: "point130", mult: 1.03, note: "Best Offer 真实议价成交" },
      { d: 27, p: "ebay", mult: 1.01, note: "Auction 竞拍成交" },
      { d: 16, p: "cardhobby", mult: 1.04, note: "卡淘竞拍成交" },
      { d: 7, p: "ebay", mult: 1.00, note: "Auction 竞拍成交" }
    ];
    const now = new Date("2026-12-19T10:00:00+08:00").getTime();
    const fx = 7.25;
    return defs.map((item, idx) => {
      const dt = new Date(now - (item.d + (startOffsetDays || 0)) * 86400000);
      const dateStr = dt.toISOString().slice(0, 10);
      const jitter = 1 + ((idx % 3) - 1) * spread;
      const cny = Math.round((baseCny * item.mult * jitter) / 10) * 10;
      const isUsd = PLATFORMS[item.p].currency === "USD";
      const origPrice = isUsd ? Math.round(cny / fx) : cny;
      return {
        id: `${cardId}-s-${idx + 1}`,
        cardId,
        platform: item.p,
        date: dateStr,
        grade,
        currency: isUsd ? "USD" : "CNY",
        originalPrice: origPrice,
        cnyPrice: cny,
        note: item.note
      };
    });
  }

  const CARDS = [
    // ================= 乔丹 Michael Jordan =================
    {
      id: "mj-86-fleer-57-psa8",
      playerId: "jordan",
      year: "1986-87",
      brand: "Fleer",
      setName: "Fleer #57 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 8",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 36000,
      searchKeywords: ["乔丹 86 fleer 57 psa8", "jordan 1986 fleer 57 psa 8"],
      gradeRef: { "Raw 裸卡": 14500, "PSA 7": 26500, "PSA 8": 39500, "PSA 9": 128000 }
    },
    {
      id: "mj-96-tc-139-psa10",
      playerId: "jordan",
      year: "1996-97",
      brand: "Topps Chrome",
      setName: "Topps Chrome #139",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 9800,
      searchKeywords: ["乔丹 96 topps chrome 139 psa10", "jordan 1996 topps chrome 139"],
      gradeRef: { "Raw 裸卡": 1600, "PSA 9": 3400, "PSA 10": 10800 }
    },
    {
      id: "mj-93-ultra-sk-psa9",
      playerId: "jordan",
      year: "1993-94",
      brand: "Fleer",
      setName: "Fleer Ultra Scoring Kings #5",
      parallel: "Insert",
      serial: "",
      grade: "PSA 9",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 6800,
      searchKeywords: ["乔丹 得分王 scoring kings psa9", "jordan scoring kings 1993"],
      gradeRef: { "Raw 裸卡": 2600, "PSA 9": 7400, "PSA 10": 38000 }
    },

    // ================= 科比 Kobe Bryant =================
    {
      id: "kb-96-tc-138-psa9",
      playerId: "kobe",
      year: "1996-97",
      brand: "Topps Chrome",
      setName: "Topps Chrome #138 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 16500,
      searchKeywords: ["科比 96 topps chrome 138 psa9", "kobe 1996 topps chrome 138"],
      gradeRef: { "Raw 裸卡": 6500, "PSA 9": 17800, "PSA 10": 72000 }
    },
    {
      id: "kb-96-topps-138-psa10",
      playerId: "kobe",
      year: "1996-97",
      brand: "Topps",
      setName: "Topps #138 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 6600,
      searchKeywords: ["科比 96 topps 138 psa10", "kobe topps 138 rc psa 10"],
      gradeRef: { "Raw 裸卡": 680, "PSA 9": 1650, "PSA 10": 7200 }
    },
    {
      id: "kb-12-prizm-24-silver-psa10",
      playerId: "kobe",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #24 (元年)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 15800,
      searchKeywords: ["科比 2012 prizm 银折 psa10", "kobe 2012 prizm silver psa 10"],
      gradeRef: { "Raw 裸卡": 4200, "PSA 9": 7800, "PSA 10": 17200 }
    },
    {
      id: "kb-08-tc-24-psa10",
      playerId: "kobe",
      year: "2008-09",
      brand: "Topps Chrome",
      setName: "Topps Chrome #24 (经典扣篮)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 4200,
      searchKeywords: ["科比 08 topps chrome 24 psa10", "kobe 2008 topps chrome 24"],
      gradeRef: { "Raw 裸卡": 650, "PSA 9": 1500, "PSA 10": 4650 }
    },

    // ================= 詹姆斯 LeBron James =================
    {
      id: "lbj-03-tc-111-psa9",
      playerId: "lebron",
      year: "2003-04",
      brand: "Topps Chrome",
      setName: "Topps Chrome #111 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 11200,
      searchKeywords: ["詹姆斯 03 topps chrome 111 psa9", "lebron 2003 topps chrome 111"],
      gradeRef: { "Raw 裸卡": 4800, "PSA 9": 12200, "PSA 10": 32500 }
    },
    {
      id: "lbj-03-topps-221-psa10",
      playerId: "lebron",
      year: "2003-04",
      brand: "Topps",
      setName: "Topps #221 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 7900,
      searchKeywords: ["老詹 03 topps 221 psa10", "lebron topps 221 psa 10"],
      gradeRef: { "Raw 裸卡": 1400, "PSA 9": 2800, "PSA 10": 8600 }
    },
    {
      id: "lbj-12-prizm-1-silver-psa10",
      playerId: "lebron",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #1 (元年)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 17500,
      searchKeywords: ["詹姆斯 2012 prizm 银折 psa10", "lebron 2012 prizm silver"],
      gradeRef: { "Raw 裸卡": 4800, "PSA 9": 8900, "PSA 10": 19200 }
    },
    {
      id: "lbj-20-prizm-1-silver-psa10",
      playerId: "lebron",
      year: "2020-21",
      brand: "Panini Prizm",
      setName: "Prizm #1 (致敬科比扣篮)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 2150,
      searchKeywords: ["老詹 致敬科比 扣篮 银折 psa10", "lebron 2020 prizm 1 silver"],
      gradeRef: { "Raw 裸卡": 420, "PSA 9": 860, "PSA 10": 2380 }
    },

    // ================= 邓肯 Tim Duncan =================
    {
      id: "td-97-tc-115-psa10",
      playerId: "duncan",
      year: "1997-98",
      brand: "Topps Chrome",
      setName: "Topps Chrome #115 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 5400,
      searchKeywords: ["邓肯 97 topps chrome 115 psa10", "duncan 1997 topps chrome 115"],
      gradeRef: { "Raw 裸卡": 550, "PSA 9": 1550, "PSA 10": 5900 }
    },
    {
      id: "td-97-tc-115-ref-psa9",
      playerId: "duncan",
      year: "1997-98",
      brand: "Topps Chrome",
      setName: "Topps Chrome #115 Rookie (RC)",
      parallel: "Refractor",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 8800,
      searchKeywords: ["邓肯 97 topps chrome 折射 psa9", "duncan 1997 topps chrome refractor"],
      gradeRef: { "Raw 裸卡": 3900, "PSA 9": 9600, "PSA 10": 34000 }
    },
    {
      id: "td-12-prizm-69-silver-psa10",
      playerId: "duncan",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #69 (元年马刺)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 2900,
      searchKeywords: ["邓肯 2012 prizm 银折 psa10", "duncan 2012 prizm silver"],
      gradeRef: { "Raw 裸卡": 650, "PSA 9": 1350, "PSA 10": 3200 }
    },
    {
      id: "td-15-nt-auto-25-raw",
      playerId: "duncan",
      year: "2015-16",
      brand: "Panini National Treasures",
      setName: "National Treasures Signature",
      parallel: "Auto",
      serial: "/25",
      grade: "Raw 裸卡",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 5200,
      searchKeywords: ["邓肯 国宝 签字 25编", "duncan national treasures auto /25"],
      gradeRef: { "Raw 裸卡": 5800, "BGS 9.5": 8400, "PSA 10": 11500 }
    },

    // ================= 吉诺比利 Manu Ginobili =================
    {
      id: "mg-02-tc-124-psa10",
      playerId: "ginobili",
      year: "2002-03",
      brand: "Topps Chrome",
      setName: "Topps Chrome #124 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 2300,
      searchKeywords: ["吉诺比利 02 topps chrome 124 psa10", "妖刀 tc rc psa10", "ginobili 2002 topps chrome 124"],
      gradeRef: { "Raw 裸卡": 280, "PSA 9": 780, "PSA 10": 2550 }
    },
    {
      id: "mg-02-tc-124-ref-psa9",
      playerId: "ginobili",
      year: "2002-03",
      brand: "Topps Chrome",
      setName: "Topps Chrome #124 Rookie (RC)",
      parallel: "Refractor",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 3100,
      searchKeywords: ["吉诺比利 02 tc 折射 psa9", "ginobili 2002 topps chrome refractor"],
      gradeRef: { "Raw 裸卡": 1250, "PSA 9": 3450, "PSA 10": 9800 }
    },
    {
      id: "mg-02-spa-156-auto-bgs95",
      playerId: "ginobili",
      year: "2002-03",
      brand: "SP Authentic",
      setName: "SP Authentic #156 Auto RC",
      parallel: "Auto",
      serial: "/1500",
      grade: "BGS 9.5",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 4600,
      searchKeywords: ["吉诺比利 spa 签字 rc", "妖刀 02 sp authentic auto", "ginobili sp authentic 156"],
      gradeRef: { "Raw 裸卡": 2400, "PSA 9": 3600, "BGS 9.5": 5100 }
    },
    {
      id: "mg-12-prizm-70-silver-psa10",
      playerId: "ginobili",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #70 (元年马刺)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 1650,
      searchKeywords: ["吉诺比利 2012 prizm 银折 psa10", "妖刀 银折", "ginobili 2012 prizm silver"],
      gradeRef: { "Raw 裸卡": 350, "PSA 9": 780, "PSA 10": 1880 }
    },

    // ================= 托尼·帕克 Tony Parker =================
    {
      id: "tp-01-tc-155-psa10",
      playerId: "parker",
      year: "2001-02",
      brand: "Topps Chrome",
      setName: "Topps Chrome #155 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 1950,
      searchKeywords: ["帕克 01 topps chrome 155 psa10", "tony parker 2001 topps chrome 155"],
      gradeRef: { "Raw 裸卡": 220, "PSA 9": 620, "PSA 10": 2180 }
    },
    {
      id: "tp-01-tc-155-ref-psa9",
      playerId: "parker",
      year: "2001-02",
      brand: "Topps Chrome",
      setName: "Topps Chrome #155 Rookie (RC)",
      parallel: "Refractor",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 2800,
      searchKeywords: ["帕克 01 tc 折射 psa9", "tony parker 2001 topps chrome refractor"],
      gradeRef: { "Raw 裸卡": 1150, "PSA 9": 3100, "PSA 10": 8500 }
    },
    {
      id: "tp-12-prizm-71-silver-psa10",
      playerId: "parker",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #71 (元年马刺)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 10",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 1350,
      searchKeywords: ["帕克 2012 prizm 银折 psa10", "tony parker 2012 prizm silver"],
      gradeRef: { "Raw 裸卡": 260, "PSA 9": 620, "PSA 10": 1520 }
    },
    {
      id: "tp-18-flawless-auto-25-raw",
      playerId: "parker",
      year: "2018-19",
      brand: "Panini Flawless",
      setName: "Flawless Championship Auto",
      parallel: "Auto",
      serial: "/25",
      grade: "Raw 裸卡",
      isRookie: false,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 1550,
      searchKeywords: ["帕克 无瑕 签字 25编", "tony parker flawless auto /25"],
      gradeRef: { "Raw 裸卡": 1750, "BGS 9.5": 2600, "PSA 10": 3500 }
    },

    // ================= 科怀·莱昂纳德 Kawhi Leonard =================
    {
      id: "kl-12-prizm-209-psa10",
      playerId: "kawhi",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #209 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 2800,
      searchKeywords: ["莱昂纳德 2012 prizm 209 psa10", "小卡 元年 prizm rc psa10", "kawhi 2012 prizm 209"],
      gradeRef: { "Raw 裸卡": 680, "PSA 9": 1250, "PSA 10": 3150 }
    },
    {
      id: "kl-12-prizm-209-silver-psa9",
      playerId: "kawhi",
      year: "2012-13",
      brand: "Panini Prizm",
      setName: "Prizm #209 Rookie (RC)",
      parallel: "Silver Prizm",
      serial: "",
      grade: "PSA 9",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 11500,
      searchKeywords: ["卡哇伊 2012 prizm 银折 rc psa9", "小卡 银折 rc", "kawhi 2012 prizm silver 209"],
      gradeRef: { "Raw 裸卡": 6500, "PSA 9": 12800, "PSA 10": 36500 }
    },
    {
      id: "kl-12-select-186-psa10",
      playerId: "kawhi",
      year: "2012-13",
      brand: "Panini Select",
      setName: "Select #186 Rookie (RC)",
      parallel: "Base",
      serial: "",
      grade: "PSA 10",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 1.0,
      targetPriceCny: 1850,
      searchKeywords: ["莱昂纳德 2012 select 186 psa10", "小卡 select rc", "kawhi 2012 select 186"],
      gradeRef: { "Raw 裸卡": 420, "PSA 9": 880, "PSA 10": 2100 }
    },
    {
      id: "kl-12-nt-168-rpa-bgs95",
      playerId: "kawhi",
      year: "2012-13",
      brand: "Panini National Treasures",
      setName: "National Treasures #168 RPA",
      parallel: "RPA",
      serial: "/199",
      grade: "BGS 9.5",
      isRookie: true,
      watchEnabled: true,
      alertRatio: 0.95,
      targetPriceCny: 34000,
      searchKeywords: ["莱昂纳德 国宝 rpa 199", "小卡 nt rpa", "kawhi national treasures rpa 199"],
      gradeRef: { "Raw 裸卡": 22000, "PSA 9": 28500, "BGS 9.5": 37800 }
    }
  ];

  // 为每张卡生成初始历史成交记录
  const INITIAL_SALES = [
    ...buildSales("mj-86-fleer-57-psa8", 39500, 0.04, "PSA 8", 1),
    ...buildSales("mj-96-tc-139-psa10", 10800, 0.05, "PSA 10", 2),
    ...buildSales("mj-93-ultra-sk-psa9", 7400, 0.06, "PSA 9", 0),
    ...buildSales("kb-96-tc-138-psa9", 17800, 0.05, "PSA 9", 1),
    ...buildSales("kb-96-topps-138-psa10", 7200, 0.04, "PSA 10", 3),
    ...buildSales("kb-12-prizm-24-silver-psa10", 17200, 0.06, "PSA 10", 1),
    ...buildSales("kb-08-tc-24-psa10", 4650, 0.05, "PSA 10", 2),
    ...buildSales("lbj-03-tc-111-psa9", 12200, 0.05, "PSA 9", 0),
    ...buildSales("lbj-03-topps-221-psa10", 8600, 0.04, "PSA 10", 2),
    ...buildSales("lbj-12-prizm-1-silver-psa10", 19200, 0.05, "PSA 10", 1),
    ...buildSales("lbj-20-prizm-1-silver-psa10", 2380, 0.06, "PSA 10", 0),
    ...buildSales("td-97-tc-115-psa10", 5900, 0.05, "PSA 10", 2),
    ...buildSales("td-97-tc-115-ref-psa9", 9600, 0.06, "PSA 9", 1),
    ...buildSales("td-12-prizm-69-silver-psa10", 3200, 0.05, "PSA 10", 0),
    ...buildSales("td-15-nt-auto-25-raw", 5800, 0.07, "Raw 裸卡", 3),
    ...buildSales("mg-02-tc-124-psa10", 2550, 0.05, "PSA 10", 1),
    ...buildSales("mg-02-tc-124-ref-psa9", 3450, 0.06, "PSA 9", 2),
    ...buildSales("mg-02-spa-156-auto-bgs95", 5100, 0.05, "BGS 9.5", 0),
    ...buildSales("mg-12-prizm-70-silver-psa10", 1880, 0.05, "PSA 10", 1),
    ...buildSales("tp-01-tc-155-psa10", 2180, 0.05, "PSA 10", 2),
    ...buildSales("tp-01-tc-155-ref-psa9", 3100, 0.06, "PSA 9", 0),
    ...buildSales("tp-12-prizm-71-silver-psa10", 1520, 0.05, "PSA 10", 1),
    ...buildSales("tp-18-flawless-auto-25-raw", 1750, 0.06, "Raw 裸卡", 2),
    ...buildSales("kl-12-prizm-209-psa10", 3150, 0.06, "PSA 10", 0),
    ...buildSales("kl-12-prizm-209-silver-psa9", 12800, 0.06, "PSA 9", 1),
    ...buildSales("kl-12-select-186-psa10", 2100, 0.05, "PSA 10", 2),
    ...buildSales("kl-12-nt-168-rpa-bgs95", 37800, 0.07, "BGS 9.5", 1)
  ];

  // 示例上架监控线索（含真漏、合理价、以及典型闲鱼噪音案例，直观展示过滤引擎效果）
  const INITIAL_LISTINGS = [
    {
      id: "lst-1001",
      platform: "xianyu",
      cardId: "kl-12-prizm-209-psa10",
      title: "回血急出 2012-13 Prizm 209 小卡 莱昂纳德 RC PSA10 马刺元年 保真顺丰包邮",
      description: "个人收藏回血，官网可查编码，外壳无划痕，直拍当天发顺丰保价。",
      priceCny: 2580,
      currency: "CNY",
      originalPrice: 2580,
      sellerName: "圣城老刺蜜",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 11:18",
      url: "https://www.goofish.com/search?q=2012%20prizm%20209%20%E8%8E%B1%E6%98%82%E7%BA%B3%E5%BE%B7%20psa10",
      status: "new"
    },
    {
      id: "lst-1002",
      platform: "xianyu",
      cardId: "td-97-tc-115-psa10",
      title: "出 97-98 Topps Chrome 115 邓肯 石佛 新秀卡 RC PSA10 品相完好",
      description: "老标新评，无绿化，个人闲置出清，痛快包邮。",
      priceCny: 5150,
      currency: "CNY",
      originalPrice: 5150,
      sellerName: "GDP永远的神",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 11:05",
      url: "https://www.goofish.com/search?q=97%20topps%20chrome%20115%20%E9%82%93%E8%82%AF%20psa10",
      status: "new"
    },
    {
      id: "lst-1003",
      platform: "xianyu",
      cardId: "mg-02-tc-124-psa10",
      title: "2002-03 Topps Chrome 124 吉诺比利 妖刀 新秀 RC PSA10 急出",
      description: "马刺三驾马车收藏，PSA 官网可验真，低于卡淘成交价出。",
      priceCny: 2080,
      currency: "CNY",
      originalPrice: 2080,
      sellerName: "潘帕斯雄鹰20",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 10:52",
      url: "https://www.goofish.com/search?q=2002%20topps%20chrome%20124%20%E5%90%89%E8%AF%BA%E6%AF%94%E5%88%A9%20psa10",
      status: "new"
    },
    {
      id: "lst-1004",
      platform: "cardhobby",
      cardId: "tp-01-tc-155-psa10",
      title: "2001-02 Topps Chrome #155 Tony Parker 帕克 RC PSA 10 一口价",
      description: "卡淘寄售保真，支持平台验货。",
      priceCny: 1920,
      currency: "CNY",
      originalPrice: 1920,
      sellerName: "CardHobby 寄售店",
      sellerCredit: "官方托管",
      listedAt: "2026-12-19 10:34",
      url: "https://www.cardhobby.com.cn/",
      status: "new"
    },
    {
      id: "lst-1005",
      platform: "xianyu",
      cardId: "lbj-20-prizm-1-silver-psa10",
      title: "2020-21 Prizm #1 老詹 詹姆斯 致敬科比扣篮 银折 Silver PSA10",
      description: "经典画面，自带保护膜，顺丰到付。",
      priceCny: 1990,
      currency: "CNY",
      originalPrice: 1990,
      sellerName: "克利夫兰小馆",
      sellerCredit: "信用优秀",
      listedAt: "2026-12-19 10:19",
      url: "https://www.goofish.com/search?q=2020%20prizm%20%E8%A9%B9%E5%A7%86%E6%96%AF%20%E8%87%B4%E6%95%AC%E7%A7%91%E6%AF%94%20%E9%93%B6%E6%8A%98%20psa10",
      status: "new"
    },
    {
      id: "lst-1006",
      platform: "xianyu",
      cardId: "kb-96-topps-138-psa10",
      title: "1996-97 Topps 138 科比 黑曼巴 RC PSA10 保真不退不换",
      description: "珍藏多年，诚心要可小刀，顺丰保价发出。",
      priceCny: 6750,
      currency: "CNY",
      originalPrice: 6750,
      sellerName: "紫金24号",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 09:50",
      url: "https://www.goofish.com/search?q=1996%20topps%20138%20%E7%A7%91%E6%AF%94%20psa10",
      status: "new"
    },
    {
      id: "lst-1007",
      platform: "ebay",
      cardId: "mj-96-tc-139-psa10",
      title: "1996-97 Topps Chrome #139 Michael Jordan PSA 10 GEM MINT Bulls",
      description: "Authenticity Guarantee eligible. Fast international shipping.",
      priceCny: 11250,
      currency: "USD",
      originalPrice: 1550,
      sellerName: "probstein123",
      sellerCredit: "99.8% Positive",
      listedAt: "2026-12-19 09:20",
      url: "https://www.ebay.com/sch/i.html?_nkw=1996+topps+chrome+139+michael+jordan+psa+10",
      status: "new"
    },
    // 以下 3 条为典型闲鱼噪音，用于演示防误报引擎拦截效果
    {
      id: "lst-1008",
      platform: "xianyu",
      cardId: "mj-86-fleer-57-psa8",
      title: "乔丹 86 Fleer 57 新秀 RC 非此价 自带价询价",
      description: "标价1元仅为展示，诚心要私聊报价，鸽子勿扰。",
      priceCny: 1,
      currency: "CNY",
      originalPrice: 1,
      sellerName: "卡圈老炮儿",
      sellerCredit: "信用良好",
      listedAt: "2026-12-19 10:40",
      url: "https://www.goofish.com/search?q=%E4%B9%94%E4%B8%B9%2086%20fleer%2057",
      status: "new"
    },
    {
      id: "lst-1009",
      platform: "xianyu",
      cardId: "kb-12-prizm-24-silver-psa10",
      title: "科比 2012 Prizm 银折 精致DIY自制复刻卡 附赠磁吸卡砖",
      description: "工艺精湛，收藏摆件，非正版，拍前看清。",
      priceCny: 88,
      currency: "CNY",
      originalPrice: 88,
      sellerName: "球星卡工艺坊",
      sellerCredit: "信用一般",
      listedAt: "2026-12-19 10:12",
      url: "https://www.goofish.com/search?q=%E7%A7%91%E6%AF%94%202012%20prizm%20%E9%93%B6%E6%8A%98",
      status: "new"
    },
    {
      id: "lst-1010",
      platform: "xianyu",
      cardId: "td-15-nt-auto-25-raw",
      title: "退坑打包出 邓肯 吉诺比利 帕克 马刺三巨头球星卡 单出私聊",
      description: "图上所有打包价，裸卡部分边角有折痕压痕，介意慎拍。",
      priceCny: 2999,
      currency: "CNY",
      originalPrice: 2999,
      sellerName: "退坑清仓小店",
      sellerCredit: "信用良好",
      listedAt: "2026-12-19 09:35",
      url: "https://www.goofish.com/search?q=%E9%82%93%E8%82%AF%20%E5%9B%BD%E5%AE%9D%20%E7%AD%BE%E5%AD%97",
      status: "new"
    }
  ];

  // 模拟实时巡检候选池（用户点击“扫描新上架”时随机发现的新线索，便于测试提醒与拦截）
  const SIMULATED_INCOMING = [
    {
      platform: "xianyu",
      cardId: "mg-02-spa-156-auto-bgs95",
      title: "2002-03 SP Authentic 156 吉诺比利 妖刀 亲签 RC /1500 BGS9.5 急出",
      description: "马刺妖刀经典签字新秀，子项全9+，顺丰保价包邮，今天能拍4150直接出。",
      priceCny: 4150,
      sellerName: "阿根廷蓝白20",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "kl-12-prizm-209-silver-psa9",
      title: "12-13 Prizm 209 卡哇伊 莱昂纳德 银折 Silver RC PSA9 保真",
      description: "卡面干净无打印线，回血低价出，官网扫码可查。",
      priceCny: 10200,
      sellerName: "北境卡王",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "td-12-prizm-69-silver-psa10",
      title: "2012-13 Panini Prizm #69 邓肯 石佛 元年银折 PSA10",
      description: "个人收的重复卡，2580出了，顺丰包邮。",
      priceCny: 2580,
      sellerName: "圣安东尼奥河畔",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "tp-12-prizm-71-silver-psa10",
      title: "12-13 Prizm 71 托尼帕克 法国跑车 元年银折 PSA10 急用钱",
      description: "完美品相，马刺元年银折，1180直出。",
      priceCny: 1180,
      sellerName: "跑车收藏家",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "lbj-03-topps-221-psa10",
      title: "2003-04 Topps #221 勒布朗詹姆斯 老詹 RC PSA10",
      description: "经典选秀夜新秀卡，近期急需周转，7380出。",
      priceCny: 7380,
      sellerName: "阿克伦男孩",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "kb-08-tc-24-psa10",
      title: "08-09 Topps Chrome 24 科比 经典扣篮 PSA10 低价回血",
      description: "卡面极佳，3880顺丰到付。",
      priceCny: 3880,
      sellerName: "洛杉矶凌晨四点",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "mj-93-ultra-sk-psa9",
      title: "乔丹 93-94 Scoring Kings 得分王 非此价 1234 带价来聊",
      description: "极品老卡，带诚意报价私聊，标价不是实价。",
      priceCny: 1234,
      sellerName: "老卡工作室",
      sellerCredit: "信用良好"
    }
  ];

  global.CardRadarSeed = {
    PLAYERS,
    SERIES_ALIASES,
    PARALLEL_ALIASES,
    DEFAULT_NOISE_RULES,
    PLATFORMS,
    CARDS,
    INITIAL_SALES,
    INITIAL_LISTINGS,
    SIMULATED_INCOMING
  };
})(window);
