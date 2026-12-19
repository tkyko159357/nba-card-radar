/**
 * CourtSide Radar - NBA 球星卡全系列基准卡库（完整版 v2：覆盖全部 7 位球星的评级卡 + 裸卡 Raw）
 * 目标球星：乔丹、科比、詹姆斯、邓肯、吉诺比利、帕克、莱昂纳德
 * 覆盖大类：新秀卡(rc) / 主流折射(parallel) / 经典特卡(insert) / 签字与RPA(auto) / 经典基卡与入门卡(base)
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

  const CARD_CATEGORIES = {
    all: { id: "all", label: "全部卡种" },
    rc: { id: "rc", label: "新秀卡 RC" },
    parallel: { id: "parallel", label: "折射/银折" },
    insert: { id: "insert", label: "经典特卡/Case Hit" },
    auto: { id: "auto", label: "签字/球衣/RPA" },
    base: { id: "base", label: "经典年份基卡" }
  };

  const SERIES_ALIASES = {
    "prizm": ["prizm", "普利兹姆", "棱镜", "p卡"],
    "topps chrome": ["topps chrome", "tc", "镀铬", "托普斯镀铬"],
    "topps": ["topps", "托普斯"],
    "bowman chrome": ["bowman chrome", "bc", "鲍曼镀铬"],
    "bowman": ["bowman", "bowman's best", "鲍曼", "鲍曼精选"],
    "finest": ["finest", "topps finest", "精选镀铬"],
    "fleer": ["fleer", "弗利尔", "86 fleer", "86f", "fleer ultra", "fleer tradition", "fleer metal"],
    "flair": ["flair", "flair showcase", "风采"],
    "select": ["select", "精选"],
    "optic": ["optic", "光学", "donruss optic"],
    "mosaic": ["mosaic", "马赛克"],
    "hoops": ["hoops", "箍", "nba hoops"],
    "prestige": ["prestige", "声望"],
    "crusade": ["crusade", "十字军"],
    "court kings": ["court kings", "球场国王", "水墨"],
    "crown royale": ["crown royale", "皇冠", "kaboom", "爆炸"],
    "one and one": ["one and one", "downtown", "市中心"],
    "national treasures": ["national treasures", "nt", "国宝"],
    "flawless": ["flawless", "无瑕", "无暇"],
    "immaculate": ["immaculate", "纯净", "immac"],
    "exquisite": ["exquisite", "绝世", "珍藏"],
    "noir": ["noir", "黑曜石", "黑金"],
    "spectra": ["spectra", "光谱"],
    "sp authentic": ["sp authentic", "spa"],
    "ultimate": ["ultimate", "ultimate collection", "终极"],
    "upper deck": ["upper deck", "ud", "上层甲板", "spx", "chronology"],
    "stadium club": ["stadium club", "beam team", "光束队"],
    "skybox": ["skybox", "e-x2000", "e-x2001", "ex2000", "ex2001", "jambalaya", "什锦饭"],
    "metal universe": ["metal universe", "pmg", "金属宇宙", "金属"]
  };

  const PARALLEL_ALIASES = {
    "Silver Prizm": ["silver", "银折", "银棱镜", "silver prizm", "holo", "全息"],
    "Refractor": ["refractor", "折射", "彩折", "ref"],
    "Base": ["base", "普卡", "基础卡"],
    "Insert": ["insert", "特卡", "kaboom", "downtown", "stained glass", "scoring kings", "beam team", "jambalaya"],
    "Auto": ["auto", "签字", "亲签", "autograph", "signature", "ink"],
    "Patch": ["patch", "切割", "球衣", "relic", "jersey"],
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

  /**
   * 7大球星全系列经典卡种蓝图（每款卡种均自动展开包含「Raw 裸卡」及各主要评级版本）
   * 字段：[baseId, playerId, year, brand, setName, parallel, serial, category, isRookie, kwZh, kwEn, variants]
   */
  const CARD_BLUEPRINTS = [
    // ==================== 1. 迈克尔·乔丹 Michael Jordan (18款全系列) ====================
    ["mj-84-star-101", "jordan", "1984-85", "Star", "Star #101 XRC (元年球馆版)", "Base", "", "rc", true, "乔丹 84 star 101 xrc", "1984 Star 101 Michael Jordan", [["Raw 裸卡", 42000], ["BGS 8.5", 135000]]],
    ["mj-86-fleer-57", "jordan", "1986-87", "Fleer", "Fleer #57 Rookie (RC)", "Base", "", "rc", true, "乔丹 86 fleer 57 rc", "1986 Fleer 57 Michael Jordan", [["Raw 裸卡", 15500], ["PSA 8", 39500], ["PSA 9", 128000]]],
    ["mj-86-fleer-stk-8", "jordan", "1986-87", "Fleer", "Fleer Sticker #8 Rookie (贴纸RC)", "Insert", "", "rc", true, "乔丹 86 fleer 贴纸 8", "1986 Fleer Sticker 8 Michael Jordan", [["Raw 裸卡", 4200], ["PSA 8", 11800], ["PSA 9", 29500]]],
    ["mj-87-fleer-59", "jordan", "1987-88", "Fleer", "Fleer #59 (二年级经典)", "Base", "", "base", false, "乔丹 87 fleer 59", "1987 Fleer 59 Michael Jordan", [["Raw 裸卡", 1650], ["PSA 8", 3400], ["PSA 9", 9800]]],
    ["mj-88-fleer-17", "jordan", "1988-89", "Fleer", "Fleer #17 (罚球线扣篮年)", "Base", "", "base", false, "乔丹 88 fleer 17", "1988 Fleer 17 Michael Jordan", [["Raw 裸卡", 680], ["PSA 9", 2650], ["PSA 10", 26000]]],
    ["mj-90-fleer-26", "jordan", "1990-91", "Fleer", "Fleer #26 (入门情怀经典)", "Base", "", "base", false, "乔丹 90 fleer 26", "1990 Fleer 26 Michael Jordan", [["Raw 裸卡", 95], ["PSA 9", 360], ["PSA 10", 2400]]],
    ["mj-90-hoops-65", "jordan", "1990-91", "NBA Hoops", "Hoops #65 (入门基础卡)", "Base", "", "base", false, "乔丹 90 hoops 65", "1990 Hoops 65 Michael Jordan", [["Raw 裸卡", 65], ["PSA 9", 240], ["PSA 10", 1450]]],
    ["mj-92-sc-beam", "jordan", "1992-93", "Stadium Club", "Stadium Club Beam Team #1 (光束队特卡)", "Insert", "", "insert", false, "乔丹 92 beam team 光束队", "1992 Stadium Club Beam Team Michael Jordan", [["Raw 裸卡", 2650], ["PSA 9", 7200], ["PSA 10", 34500]]],
    ["mj-93-ultra-sk", "jordan", "1993-94", "Fleer Ultra", "Ultra Scoring Kings #5 (得分王闪电)", "Insert", "", "insert", false, "乔丹 93 scoring kings 得分王", "1993 Ultra Scoring Kings Michael Jordan", [["Raw 裸卡", 2800], ["PSA 9", 7400], ["PSA 10", 38000]]],
    ["mj-93-finest-1-ref", "jordan", "1993-94", "Topps Finest", "Finest #1 Refractor (初代折射)", "Refractor", "", "parallel", false, "乔丹 93 finest 1 折射", "1993 Finest 1 Michael Jordan Refractor", [["Raw 裸卡", 21500], ["PSA 9", 46000]]],
    ["mj-95-metal-slick", "jordan", "1995-96", "Fleer Metal", "Metal Slick Silver #3 (金属特卡)", "Insert", "", "insert", false, "乔丹 95 metal slick silver", "1995 Metal Slick Silver Michael Jordan", [["Raw 裸卡", 1180], ["PSA 9", 2950], ["PSA 10", 13800]]],
    ["mj-96-tc-139", "jordan", "1996-97", "Topps Chrome", "Topps Chrome #139 (TC元年)", "Base", "", "base", false, "乔丹 96 topps chrome 139", "1996 Topps Chrome 139 Michael Jordan", [["Raw 裸卡", 1650], ["PSA 9", 3400], ["PSA 10", 10800]]],
    ["mj-96-ex2000-9", "jordan", "1996-97", "SkyBox E-X2000", "E-X2000 #9 (镂空经典)", "Base", "", "base", false, "乔丹 96 ex2000 9", "1996 SkyBox E-X2000 9 Michael Jordan", [["Raw 裸卡", 780], ["PSA 9", 2650], ["PSA 10", 18500]]],
    ["mj-97-metal-23", "jordan", "1997-98", "Metal Universe", "Metal Universe #23 (金属宇宙)", "Base", "", "base", false, "乔丹 97 metal universe 23", "1997 Metal Universe 23 Michael Jordan", [["Raw 裸卡", 460], ["PSA 9", 1750], ["PSA 10", 12600]]],
    ["mj-97-ex-jambalaya", "jordan", "1997-98", "SkyBox E-X2001", "E-X2001 Jambalaya #6 (什锦饭特卡)", "Insert", "", "insert", false, "乔丹 jambalaya 什锦饭", "1997 E-X2001 Jambalaya Michael Jordan", [["Raw 裸卡", 42000], ["PSA 9", 96000]]],
    ["mj-98-ud-spx", "jordan", "1998-99", "Upper Deck SPx", "SPx Finite #1 /10000 (最后一舞)", "Parallel", "/10000", "parallel", false, "乔丹 98 spx finite", "1998 SPx Finite 1 Michael Jordan", [["Raw 裸卡", 520], ["PSA 9", 1180], ["PSA 10", 3450]]],
    ["mj-99-ud-ink", "jordan", "1999-00", "Upper Deck Retro", "Retro Inkredible Auto (UD亲签)", "Auto", "", "auto", false, "乔丹 ud 亲签 inkredible", "1999 Upper Deck Retro Inkredible Michael Jordan Auto", [["Raw 裸卡", 26500], ["BGS 9.5", 48000]]],
    ["mj-03-exq-base", "jordan", "2003-04", "Upper Deck Exquisite", "Exquisite Collection Base /225 (绝世基卡)", "Base", "/225", "auto", false, "乔丹 03 绝世 exquisite 225", "2003 Exquisite Collection Michael Jordan /225", [["Raw 裸卡", 19800], ["BGS 9.5", 42000]]],

    // ==================== 2. 科比·布莱恩特 Kobe Bryant (18款全系列) ====================
    ["kb-96-tc-138", "kobe", "1996-97", "Topps Chrome", "Topps Chrome #138 Rookie (RC)", "Base", "", "rc", true, "科比 96 topps chrome 138 rc", "1996 Topps Chrome 138 Kobe Bryant", [["Raw 裸卡", 6500], ["PSA 9", 17800], ["PSA 10", 72000]]],
    ["kb-96-tc-138-ref", "kobe", "1996-97", "Topps Chrome", "Topps Chrome #138 Refractor RC (TC折射RC)", "Refractor", "", "rc", true, "科比 96 tc 138 折射 rc", "1996 Topps Chrome 138 Kobe Bryant Refractor", [["Raw 裸卡", 48000], ["PSA 9", 138000]]],
    ["kb-96-topps-138", "kobe", "1996-97", "Topps", "Topps #138 Rookie (RC)", "Base", "", "rc", true, "科比 96 topps 138 rc", "1996 Topps 138 Kobe Bryant", [["Raw 裸卡", 680], ["PSA 9", 1650], ["PSA 10", 7200]]],
    ["kb-96-bowman-r23", "kobe", "1996-97", "Bowman's Best", "Bowman's Best #R23 Rookie (RC)", "Base", "", "rc", true, "科比 96 bowman best r23 rc", "1996 Bowman's Best R23 Kobe Bryant", [["Raw 裸卡", 750], ["PSA 9", 1850], ["PSA 10", 6900]]],
    ["kb-96-flair-r2", "kobe", "1996-97", "Flair Showcase", "Flair Showcase Row 2 #31 RC (风采RC)", "Base", "", "rc", true, "科比 96 flair showcase row2 31", "1996 Flair Showcase Row 2 31 Kobe Bryant", [["Raw 裸卡", 620], ["PSA 9", 1950], ["PSA 10", 8800]]],
    ["kb-96-ex2000-30", "kobe", "1996-97", "SkyBox E-X2000", "E-X2000 #30 Rookie (镂空RC)", "Base", "", "rc", true, "科比 96 ex2000 30 rc", "1996 SkyBox E-X2000 30 Kobe Bryant", [["Raw 裸卡", 1450], ["PSA 9", 4600], ["PSA 10", 36000]]],
    ["kb-96-finest-74", "kobe", "1996-97", "Topps Finest", "Finest #74 Apprentice RC (镀铬RC)", "Base", "", "rc", true, "科比 96 finest 74 rc", "1996 Finest 74 Kobe Bryant", [["Raw 裸卡", 880], ["PSA 9", 2100], ["PSA 10", 7900]]],
    ["kb-96-metal-181", "kobe", "1996-97", "Fleer Metal", "Fleer Metal #181 Fresh Foundation RC", "Base", "", "rc", true, "科比 96 fleer metal 181 rc", "1996 Fleer Metal 181 Kobe Bryant", [["Raw 裸卡", 320], ["PSA 9", 1050], ["PSA 10", 6200]]],
    ["kb-96-ud-58", "kobe", "1996-97", "Upper Deck", "Upper Deck #58 Rookie (入门经典RC)", "Base", "", "rc", true, "科比 96 upper deck 58 rc", "1996 Upper Deck 58 Kobe Bryant", [["Raw 裸卡", 260], ["PSA 9", 820], ["PSA 10", 4200]]],
    ["kb-97-metal-81", "kobe", "1997-98", "Metal Universe", "Metal Universe #81 (金属宇宙二年级)", "Base", "", "base", false, "科比 97 metal universe 81", "1997 Metal Universe 81 Kobe Bryant", [["Raw 裸卡", 340], ["PSA 9", 1150], ["PSA 10", 7600]]],
    ["kb-03-exq-auto", "kobe", "2003-04", "Upper Deck Exquisite", "Exquisite Limited Logos Auto Patch /75", "Auto", "/75", "auto", false, "科比 绝世 exquisite 切割签", "2003 Exquisite Kobe Bryant Auto Patch", [["Raw 裸卡", 48000], ["BGS 9.5", 98000]]],
    ["kb-08-tc-24", "kobe", "2008-09", "Topps Chrome", "Topps Chrome #24 (经典单臂扣篮)", "Base", "", "base", false, "科比 08 topps chrome 24 扣篮", "2008 Topps Chrome 24 Kobe Bryant", [["Raw 裸卡", 650], ["PSA 9", 1500], ["PSA 10", 4650]]],
    ["kb-08-tc-24-ref", "kobe", "2008-09", "Topps Chrome", "Topps Chrome #24 Refractor (扣篮折射)", "Refractor", "", "parallel", false, "科比 08 tc 24 折射", "2008 Topps Chrome 24 Kobe Bryant Refractor", [["Raw 裸卡", 3200], ["PSA 9", 6800], ["PSA 10", 21500]]],
    ["kb-12-prizm-24", "kobe", "2012-13", "Panini Prizm", "Prizm #24 (元年普卡)", "Base", "", "base", false, "科比 2012 prizm 24", "2012 Prizm 24 Kobe Bryant", [["Raw 裸卡", 420], ["PSA 9", 1050], ["PSA 10", 3400]]],
    ["kb-12-prizm-24-silver", "kobe", "2012-13", "Panini Prizm", "Prizm #24 Silver Prizm (元年银折)", "Silver Prizm", "", "parallel", false, "科比 2012 prizm 24 银折", "2012 Prizm 24 Kobe Bryant Silver", [["Raw 裸卡", 4200], ["PSA 9", 7800], ["PSA 10", 17200]]],
    ["kb-13-nt-auto-25", "kobe", "2013-14", "Panini National Treasures", "National Treasures Signature /25 (国宝亲签)", "Auto", "/25", "auto", false, "科比 国宝 签字 25编", "2013 National Treasures Kobe Bryant Auto /25", [["Raw 裸卡", 16800], ["BGS 9.5", 26500]]],
    ["kb-15-flawless-auto", "kobe", "2015-16", "Panini Flawless", "Flawless Championship Auto /20 (无瑕亲签)", "Auto", "/20", "auto", false, "科比 无瑕 签字 20编", "2015 Flawless Kobe Bryant Auto /20", [["Raw 裸卡", 21500], ["BGS 9.5", 34000]]],
    ["kb-18-noir-spot", "kobe", "2018-19", "Panini Noir", "Noir Spotlight Signatures /49 (黑曜石聚光灯签)", "Auto", "/49", "auto", false, "科比 黑曜石 聚光灯 签字", "2018 Noir Spotlight Signatures Kobe Bryant", [["Raw 裸卡", 18500], ["PSA 9", 24800]]],

    // ==================== 3. 勒布朗·詹姆斯 LeBron James (18款全系列) ====================
    ["lbj-03-tc-111", "lebron", "2003-04", "Topps Chrome", "Topps Chrome #111 Rookie (RC)", "Base", "", "rc", true, "詹姆斯 03 topps chrome 111 rc", "2003 Topps Chrome 111 LeBron James", [["Raw 裸卡", 4800], ["PSA 9", 12200], ["PSA 10", 32500]]],
    ["lbj-03-tc-111-ref", "lebron", "2003-04", "Topps Chrome", "Topps Chrome #111 Refractor RC (TC折射RC)", "Refractor", "", "rc", true, "老詹 03 tc 111 折射 rc", "2003 Topps Chrome 111 LeBron James Refractor", [["Raw 裸卡", 29000], ["PSA 9", 68000]]],
    ["lbj-03-topps-221", "lebron", "2003-04", "Topps", "Topps #221 Rookie (选秀夜RC)", "Base", "", "rc", true, "老詹 03 topps 221 rc", "2003 Topps 221 LeBron James", [["Raw 裸卡", 1400], ["PSA 9", 2800], ["PSA 10", 8600]]],
    ["lbj-03-bc-123", "lebron", "2003-04", "Bowman Chrome", "Bowman Chrome #123 Rookie (BC RC)", "Base", "", "rc", true, "詹姆斯 03 bowman chrome 123 rc", "2003 Bowman Chrome 123 LeBron James", [["Raw 裸卡", 2800], ["PSA 9", 6200], ["PSA 10", 17800]]],
    ["lbj-03-ud-301", "lebron", "2003-04", "Upper Deck", "Upper Deck #301 Rookie (UD经典RC)", "Base", "", "rc", true, "詹姆斯 03 upper deck 301 rc", "2003 Upper Deck 301 LeBron James", [["Raw 裸卡", 920], ["PSA 9", 2350], ["PSA 10", 8400]]],
    ["lbj-03-spa-148", "lebron", "2003-04", "SP Authentic", "SP Authentic #148 Auto RC /500 (SPA签字RC)", "Auto", "/500", "auto", true, "詹姆斯 03 spa 148 签字 rc", "2003 SP Authentic 148 LeBron James Auto", [["Raw 裸卡", 32000], ["BGS 9.5", 68000]]],
    ["lbj-03-fleer-261", "lebron", "2003-04", "Fleer Tradition", "Fleer Tradition #261 Rookie (入门RC)", "Base", "", "rc", true, "老詹 03 fleer tradition 261 rc", "2003 Fleer Tradition 261 LeBron James", [["Raw 裸卡", 580], ["PSA 9", 1550], ["PSA 10", 6400]]],
    ["lbj-08-tc-23", "lebron", "2008-09", "Topps Chrome", "Topps Chrome #23 (经典抛镁粉)", "Base", "", "base", false, "詹姆斯 08 topps chrome 23 抛镁粉", "2008 Topps Chrome 23 LeBron James", [["Raw 裸卡", 850], ["PSA 9", 2100], ["PSA 10", 7200]]],
    ["lbj-09-exq-base", "lebron", "2009-10", "Upper Deck Exquisite", "Exquisite Collection Base /199 (绝世基卡)", "Base", "/199", "base", false, "詹姆斯 09 绝世 exquisite 199", "2009 Exquisite Collection LeBron James /199", [["Raw 裸卡", 5400], ["BGS 9.5", 11800]]],
    ["lbj-12-prizm-1", "lebron", "2012-13", "Panini Prizm", "Prizm #1 (元年普卡)", "Base", "", "base", false, "詹姆斯 2012 prizm 1", "2012 Prizm 1 LeBron James", [["Raw 裸卡", 480], ["PSA 9", 1180], ["PSA 10", 3950]]],
    ["lbj-12-prizm-1-silver", "lebron", "2012-13", "Panini Prizm", "Prizm #1 Silver Prizm (元年银折)", "Silver Prizm", "", "parallel", false, "詹姆斯 2012 prizm 1 银折", "2012 Prizm 1 LeBron James Silver", [["Raw 裸卡", 4800], ["PSA 9", 8900], ["PSA 10", 19200]]],
    ["lbj-16-optic-holo", "lebron", "2016-17", "Donruss Optic", "Optic #118 Holo (骑士夺冠年银折)", "Silver Prizm", "", "parallel", false, "老詹 16 optic holo 银折", "2016 Donruss Optic 118 LeBron James Holo", [["Raw 裸卡", 520], ["PSA 9", 1150], ["PSA 10", 3200]]],
    ["lbj-18-prizm-6-silver", "lebron", "2018-19", "Panini Prizm", "Prizm #6 Silver Prizm (湖人首年银折)", "Silver Prizm", "", "parallel", false, "老詹 18 prizm 6 湖人 银折", "2018 Prizm 6 LeBron James Silver", [["Raw 裸卡", 780], ["PSA 9", 1680], ["PSA 10", 4850]]],
    ["lbj-19-prizm-129-silver", "lebron", "2019-20", "Panini Prizm", "Prizm #129 Silver Prizm (湖人夺冠年银折)", "Silver Prizm", "", "parallel", false, "老詹 19 prizm 129 银折", "2019 Prizm 129 LeBron James Silver", [["Raw 裸卡", 380], ["PSA 9", 780], ["PSA 10", 2150]]],
    ["lbj-19-mosaic-sg", "lebron", "2019-20", "Panini Mosaic", "Mosaic #8 Stained Glass (彩绘玻璃Case Hit)", "Insert", "", "insert", false, "詹姆斯 马赛克 彩绘玻璃 stained glass", "2019 Mosaic Stained Glass LeBron James", [["Raw 裸卡", 2650], ["PSA 9", 3900], ["PSA 10", 7800]]],
    ["lbj-20-prizm-1-silver", "lebron", "2020-21", "Panini Prizm", "Prizm #1 Silver (致敬科比扣篮银折)", "Silver Prizm", "", "parallel", false, "老詹 20 prizm 1 致敬科比 银折", "2020 Prizm 1 LeBron James Silver", [["Raw 裸卡", 420], ["PSA 9", 860], ["PSA 10", 2380]]],
    ["lbj-20-kaboom", "lebron", "2020-21", "Crown Royale", "Crown Royale Kaboom! #1 (爆炸特卡)", "Insert", "", "insert", false, "詹姆斯 爆炸 kaboom", "2020 Crown Royale Kaboom LeBron James", [["Raw 裸卡", 11800], ["PSA 9", 16500], ["PSA 10", 29500]]],
    ["lbj-21-downtown", "lebron", "2021-22", "Panini One and One", "One and One Downtown (市中心Case Hit)", "Insert", "", "insert", false, "老詹 市中心 downtown", "2021 One and One Downtown LeBron James", [["Raw 裸卡", 9800], ["PSA 10", 19800]]],

    // ==================== 4. 蒂姆·邓肯 Tim Duncan (16款全系列) ====================
    ["td-97-tc-115", "duncan", "1997-98", "Topps Chrome", "Topps Chrome #115 Rookie (RC)", "Base", "", "rc", true, "邓肯 97 topps chrome 115 rc", "1997 Topps Chrome 115 Tim Duncan", [["Raw 裸卡", 550], ["PSA 9", 1550], ["PSA 10", 5900]]],
    ["td-97-tc-115-ref", "duncan", "1997-98", "Topps Chrome", "Topps Chrome #115 Refractor RC (TC折射RC)", "Refractor", "", "rc", true, "邓肯 97 tc 115 折射 rc", "1997 Topps Chrome 115 Tim Duncan Refractor", [["Raw 裸卡", 3900], ["PSA 9", 9600], ["PSA 10", 34000]]],
    ["td-97-topps-115", "duncan", "1997-98", "Topps", "Topps #115 Rookie (入门经典RC)", "Base", "", "rc", true, "邓肯 97 topps 115 rc", "1997 Topps 115 Tim Duncan", [["Raw 裸卡", 120], ["PSA 9", 360], ["PSA 10", 1650]]],
    ["td-97-ex2001-75", "duncan", "1997-98", "SkyBox E-X2001", "E-X2001 #75 Rookie (经典镂空RC)", "Base", "", "rc", true, "邓肯 97 ex2001 75 rc", "1997 SkyBox E-X2001 75 Tim Duncan", [["Raw 裸卡", 380], ["PSA 9", 1180], ["PSA 10", 5600]]],
    ["td-97-flair-r2", "duncan", "1997-98", "Flair Showcase", "Flair Showcase Row 2 #5 RC (风采RC)", "Base", "", "rc", true, "邓肯 97 flair showcase row2 5", "1997 Flair Showcase Row 2 5 Tim Duncan", [["Raw 裸卡", 260], ["PSA 9", 780], ["PSA 10", 3600]]],
    ["td-97-metal-66", "duncan", "1997-98", "Metal Universe", "Metal Universe #66 Rookie (金属宇宙RC)", "Base", "", "rc", true, "邓肯 97 metal universe 66 rc", "1997 Metal Universe 66 Tim Duncan", [["Raw 裸卡", 180], ["PSA 9", 620], ["PSA 10", 3200]]],
    ["td-97-finest-101", "duncan", "1997-98", "Topps Finest", "Finest #101 Rookie (镀铬RC)", "Base", "", "rc", true, "邓肯 97 finest 101 rc", "1997 Finest 101 Tim Duncan", [["Raw 裸卡", 240], ["PSA 9", 680], ["PSA 10", 2450]]],
    ["td-97-bowman-106", "duncan", "1997-98", "Bowman's Best", "Bowman's Best #106 Rookie (鲍曼精选RC)", "Base", "", "rc", true, "邓肯 97 bowman best 106 rc", "1997 Bowman's Best 106 Tim Duncan", [["Raw 裸卡", 210], ["PSA 9", 580], ["PSA 10", 2200]]],
    ["td-97-spa-128", "duncan", "1997-98", "SP Authentic", "SP Authentic #128 Rookie (SPA新秀)", "Base", "", "rc", true, "邓肯 97 sp authentic 128 rc", "1997 SP Authentic 128 Tim Duncan", [["Raw 裸卡", 340], ["PSA 9", 980], ["PSA 10", 4400]]],
    ["td-03-exq-base", "duncan", "2003-04", "Upper Deck Exquisite", "Exquisite Collection Base /225 (绝世基卡)", "Base", "/225", "base", false, "邓肯 03 绝世 exquisite 225", "2003 Exquisite Collection Tim Duncan /225", [["Raw 裸卡", 2400], ["BGS 9.5", 5200]]],
    ["td-07-tc-21-ref", "duncan", "2007-08", "Topps Chrome", "Topps Chrome #21 Refractor /999 (夺冠折射)", "Refractor", "/999", "parallel", false, "邓肯 07 tc 21 折射", "2007 Topps Chrome 21 Tim Duncan Refractor", [["Raw 裸卡", 480], ["PSA 9", 1050], ["PSA 10", 2950]]],
    ["td-12-prizm-69", "duncan", "2012-13", "Panini Prizm", "Prizm #69 (元年普卡)", "Base", "", "base", false, "邓肯 2012 prizm 69", "2012 Prizm 69 Tim Duncan", [["Raw 裸卡", 95], ["PSA 9", 320], ["PSA 10", 1180]]],
    ["td-12-prizm-69-silver", "duncan", "2012-13", "Panini Prizm", "Prizm #69 Silver Prizm (元年银折)", "Silver Prizm", "", "parallel", false, "邓肯 2012 prizm 69 银折", "2012 Prizm 69 Tim Duncan Silver", [["Raw 裸卡", 650], ["PSA 9", 1350], ["PSA 10", 3200]]],
    ["td-13-select-48-silver", "duncan", "2013-14", "Panini Select", "Select #48 Silver Prizm (五冠赛季银折)", "Silver Prizm", "", "parallel", false, "邓肯 13 select 48 银折", "2013 Select 48 Tim Duncan Silver", [["Raw 裸卡", 320], ["PSA 10", 1650]]],
    ["td-14-flawless-patch", "duncan", "2014-15", "Panini Flawless", "Flawless Championship Patch /25 (无瑕球衣切割)", "Patch", "/25", "auto", false, "邓肯 14 无瑕 球衣切割 25编", "2014 Flawless Tim Duncan Patch /25", [["Raw 裸卡", 1950], ["BGS 9.5", 3400]]],
    ["td-15-nt-auto-25", "duncan", "2015-16", "Panini National Treasures", "National Treasures Signature /25 (国宝签字)", "Auto", "/25", "auto", false, "邓肯 国宝 签字 25编", "2015 National Treasures Tim Duncan Auto /25", [["Raw 裸卡", 5800], ["BGS 9.5", 8400], ["PSA 10", 11500]]],

    // ==================== 5. 马努·吉诺比利 Manu Ginobili (15款全系列) ====================
    ["mg-02-tc-124", "ginobili", "2002-03", "Topps Chrome", "Topps Chrome #124 Rookie (RC)", "Base", "", "rc", true, "吉诺比利 02 topps chrome 124 rc", "2002 Topps Chrome 124 Manu Ginobili", [["Raw 裸卡", 280], ["PSA 9", 780], ["PSA 10", 2550]]],
    ["mg-02-tc-124-ref", "ginobili", "2002-03", "Topps Chrome", "Topps Chrome #124 Refractor RC (TC折射RC)", "Refractor", "", "rc", true, "妖刀 02 tc 124 折射 rc", "2002 Topps Chrome 124 Manu Ginobili Refractor", [["Raw 裸卡", 1250], ["PSA 9", 3450], ["PSA 10", 9800]]],
    ["mg-02-topps-185", "ginobili", "2002-03", "Topps", "Topps #185 Rookie (入门经典RC)", "Base", "", "rc", true, "吉诺比利 02 topps 185 rc", "2002 Topps 185 Manu Ginobili", [["Raw 裸卡", 85], ["PSA 9", 260], ["PSA 10", 1150]]],
    ["mg-02-spa-156-auto", "ginobili", "2002-03", "SP Authentic", "SP Authentic #156 Auto RC /1500 (SPA亲签RC)", "Auto", "/1500", "auto", true, "吉诺比利 02 spa 156 签字 rc", "2002 SP Authentic 156 Manu Ginobili Auto", [["Raw 裸卡", 2400], ["PSA 9", 3600], ["BGS 9.5", 5100]]],
    ["mg-02-finest-120-auto", "ginobili", "2002-03", "Topps Finest", "Finest #120 Auto RC /999 (镀铬亲签RC)", "Auto", "/999", "auto", true, "妖刀 02 finest 120 签字 rc", "2002 Finest 120 Manu Ginobili Auto /999", [["Raw 裸卡", 1650], ["PSA 9", 2650], ["PSA 10", 5800]]],
    ["mg-02-bowman-sig", "ginobili", "2002-03", "Bowman Signature", "Bowman Signature #SE-MG Auto RC /999", "Auto", "/999", "auto", true, "吉诺比利 02 bowman 签字 rc", "2002 Bowman Signature Manu Ginobili Auto", [["Raw 裸卡", 1180], ["BGS 9.5", 2650]]],
    ["mg-02-ud-209", "ginobili", "2002-03", "Upper Deck", "Upper Deck #209 Rookie (UD入门RC)", "Base", "", "rc", true, "吉诺比利 02 upper deck 209 rc", "2002 Upper Deck 209 Manu Ginobili", [["Raw 裸卡", 95], ["PSA 9", 290], ["PSA 10", 1280]]],
    ["mg-02-flair-rc", "ginobili", "2002-03", "Flair", "Flair #118 Row 1 RC /1750 (风采编数RC)", "Base", "/1750", "rc", true, "妖刀 02 flair 118 rc", "2002 Flair 118 Manu Ginobili /1750", [["Raw 裸卡", 180], ["PSA 9", 480]]],
    ["mg-12-prizm-70", "ginobili", "2012-13", "Panini Prizm", "Prizm #70 (元年普卡)", "Base", "", "base", false, "吉诺比利 2012 prizm 70", "2012 Prizm 70 Manu Ginobili", [["Raw 裸卡", 55], ["PSA 9", 210], ["PSA 10", 720]]],
    ["mg-12-prizm-70-silver", "ginobili", "2012-13", "Panini Prizm", "Prizm #70 Silver Prizm (元年银折)", "Silver Prizm", "", "parallel", false, "吉诺比利 2012 prizm 70 银折", "2012 Prizm 70 Manu Ginobili Silver", [["Raw 裸卡", 350], ["PSA 9", 780], ["PSA 10", 1880]]],
    ["mg-13-select-56-silver", "ginobili", "2013-14", "Panini Select", "Select #56 Silver Prizm (总冠军年银折)", "Silver Prizm", "", "parallel", false, "妖刀 13 select 56 银折", "2013 Select 56 Manu Ginobili Silver", [["Raw 裸卡", 180], ["PSA 10", 980]]],
    ["mg-16-optic-holo", "ginobili", "2016-17", "Donruss Optic", "Optic #94 Holo (光学银折)", "Silver Prizm", "", "parallel", false, "吉诺比利 16 optic holo", "2016 Donruss Optic 94 Manu Ginobili Holo", [["Raw 裸卡", 110], ["PSA 10", 620]]],
    ["mg-17-immac-auto-25", "ginobili", "2017-18", "Panini Immaculate", "Immaculate Championship Auto /25 (纯净亲签)", "Auto", "/25", "auto", false, "妖刀 纯净 签字 25编", "2017 Immaculate Manu Ginobili Auto /25", [["Raw 裸卡", 1680], ["BGS 9.5", 2650]]],
    ["mg-18-flawless-auto", "ginobili", "2018-19", "Panini Flawless", "Flawless Legendary Auto /25 (无瑕传奇亲签)", "Auto", "/25", "auto", false, "吉诺比利 无瑕 签字 25编", "2018 Flawless Manu Ginobili Auto /25", [["Raw 裸卡", 2350], ["BGS 9.5", 3650]]],
    ["mg-21-noir-auto", "ginobili", "2021-22", "Panini Noir", "Noir Sneaker Spotlight Auto /49 (黑曜石球鞋签)", "Auto", "/49", "auto", false, "妖刀 黑曜石 球鞋签字", "2021 Noir Sneaker Spotlight Manu Ginobili Auto", [["Raw 裸卡", 2680], ["PSA 9", 3600]]],

    // ==================== 6. 托尼·帕克 Tony Parker (15款全系列) ====================
    ["tp-01-tc-155", "parker", "2001-02", "Topps Chrome", "Topps Chrome #155 Rookie (RC)", "Base", "", "rc", true, "帕克 01 topps chrome 155 rc", "2001 Topps Chrome 155 Tony Parker", [["Raw 裸卡", 220], ["PSA 9", 620], ["PSA 10", 2180]]],
    ["tp-01-tc-155-ref", "parker", "2001-02", "Topps Chrome", "Topps Chrome #155 Refractor RC (TC折射RC)", "Refractor", "", "rc", true, "帕克 01 tc 155 折射 rc", "2001 Topps Chrome 155 Tony Parker Refractor", [["Raw 裸卡", 1150], ["PSA 9", 3100], ["PSA 10", 8500]]],
    ["tp-01-topps-248", "parker", "2001-02", "Topps", "Topps #248 Rookie (入门经典RC)", "Base", "", "rc", true, "帕克 01 topps 248 rc", "2001 Topps 248 Tony Parker", [["Raw 裸卡", 65], ["PSA 9", 210], ["PSA 10", 980]]],
    ["tp-01-spa-116", "parker", "2001-02", "SP Authentic", "SP Authentic #116 Rookie /1600 (SPA编数RC)", "Base", "/1600", "rc", true, "帕克 01 spa 116 rc", "2001 SP Authentic 116 Tony Parker /1600", [["Raw 裸卡", 260], ["PSA 9", 680], ["PSA 10", 2450]]],
    ["tp-01-ud-217", "parker", "2001-02", "Upper Deck", "Upper Deck #217 Rookie (UD新秀)", "Base", "", "rc", true, "帕克 01 upper deck 217 rc", "2001 Upper Deck 217 Tony Parker", [["Raw 裸卡", 75], ["PSA 9", 240], ["PSA 10", 1050]]],
    ["tp-01-ult-75", "parker", "2001-02", "Ultimate Collection", "Ultimate Collection #75 RC /750 (终极编数RC)", "Base", "/750", "rc", true, "帕克 01 ultimate 75 rc", "2001 Ultimate Collection 75 Tony Parker /750", [["Raw 裸卡", 680], ["BGS 9.5", 1980]]],
    ["tp-01-ultra-174", "parker", "2001-02", "Fleer Ultra", "Fleer Ultra #174 Rookie /2222", "Base", "/2222", "rc", true, "帕克 01 fleer ultra 174 rc", "2001 Fleer Ultra 174 Tony Parker", [["Raw 裸卡", 110], ["PSA 9", 360]]],
    ["tp-06-tc-9-ref", "parker", "2006-07", "Topps Chrome", "Topps Chrome #9 Refractor (FMVP赛季折射)", "Refractor", "", "parallel", false, "帕克 06 tc 9 折射 fmvp", "2006 Topps Chrome 9 Tony Parker Refractor", [["Raw 裸卡", 240], ["PSA 9", 620], ["PSA 10", 1950]]],
    ["tp-12-prizm-71", "parker", "2012-13", "Panini Prizm", "Prizm #71 (元年普卡)", "Base", "", "base", false, "帕克 2012 prizm 71", "2012 Prizm 71 Tony Parker", [["Raw 裸卡", 45], ["PSA 9", 180], ["PSA 10", 620]]],
    ["tp-12-prizm-71-silver", "parker", "2012-13", "Panini Prizm", "Prizm #71 Silver Prizm (元年银折)", "Silver Prizm", "", "parallel", false, "帕克 2012 prizm 71 银折", "2012 Prizm 71 Tony Parker Silver", [["Raw 裸卡", 260], ["PSA 9", 620], ["PSA 10", 1520]]],
    ["tp-13-nt-patch-25", "parker", "2013-14", "Panini National Treasures", "National Treasures Game Gear Patch /25 (国宝切割)", "Patch", "/25", "auto", false, "帕克 国宝 切割 25编", "2013 National Treasures Tony Parker Patch /25", [["Raw 裸卡", 680], ["BGS 9.5", 1380]]],
    ["tp-14-select-silver", "parker", "2014-15", "Panini Select", "Select Courtside Silver Prizm (场边银折)", "Silver Prizm", "", "parallel", false, "帕克 14 select 场边 银折", "2014 Select Courtside Tony Parker Silver", [["Raw 裸卡", 190], ["PSA 10", 920]]],
    ["tp-16-optic-holo", "parker", "2016-17", "Donruss Optic", "Optic #96 Holo (光学银折)", "Silver Prizm", "", "parallel", false, "帕克 16 optic holo", "2016 Donruss Optic 96 Tony Parker Holo", [["Raw 裸卡", 85], ["PSA 10", 520]]],
    ["tp-17-immac-auto-25", "parker", "2017-18", "Panini Immaculate", "Immaculate Marks of Greatness Auto /25 (纯净亲签)", "Auto", "/25", "auto", false, "帕克 纯净 签字 25编", "2017 Immaculate Tony Parker Auto /25", [["Raw 裸卡", 1180], ["BGS 9.5", 1950]]],
    ["tp-18-flawless-auto-25", "parker", "2018-19", "Panini Flawless", "Flawless Championship Auto /25 (无瑕亲签)", "Auto", "/25", "auto", false, "帕克 无瑕 签字 25编", "2018 Flawless Tony Parker Auto /25", [["Raw 裸卡", 1750], ["BGS 9.5", 2600], ["PSA 10", 3500]]],

    // ==================== 7. 科怀·莱昂纳德 Kawhi Leonard (16款全系列) ====================
    ["kl-12-prizm-209", "kawhi", "2012-13", "Panini Prizm", "Prizm #209 Rookie (元年RC普卡)", "Base", "", "rc", true, "莱昂纳德 2012 prizm 209 rc", "2012 Prizm 209 Kawhi Leonard", [["Raw 裸卡", 680], ["PSA 9", 1250], ["PSA 10", 3150]]],
    ["kl-12-prizm-209-silver", "kawhi", "2012-13", "Panini Prizm", "Prizm #209 Silver Prizm RC (元年银折RC)", "Silver Prizm", "", "rc", true, "小卡 2012 prizm 209 银折 rc", "2012 Prizm 209 Kawhi Leonard Silver", [["Raw 裸卡", 6500], ["PSA 9", 12800], ["PSA 10", 36500]]],
    ["kl-12-select-186", "kawhi", "2012-13", "Panini Select", "Select #186 Rookie (精选RC)", "Base", "", "rc", true, "莱昂纳德 2012 select 186 rc", "2012 Select 186 Kawhi Leonard", [["Raw 裸卡", 420], ["PSA 9", 880], ["PSA 10", 2100]]],
    ["kl-12-select-186-silver", "kawhi", "2012-13", "Panini Select", "Select #186 Silver Prizm RC (精选银折RC)", "Silver Prizm", "", "rc", true, "小卡 12 select 186 银折 rc", "2012 Select 186 Kawhi Leonard Silver", [["Raw 裸卡", 2850], ["PSA 9", 5400], ["PSA 10", 14500]]],
    ["kl-12-hoops-236", "kawhi", "2012-13", "NBA Hoops", "Hoops #236 Rookie (高性价比入门RC)", "Base", "", "rc", true, "莱昂纳德 12 hoops 236 rc", "2012 Hoops 236 Kawhi Leonard", [["Raw 裸卡", 140], ["PSA 9", 360], ["PSA 10", 1180]]],
    ["kl-12-prestige-165", "kawhi", "2012-13", "Panini Prestige", "Prestige #165 Rookie (声望入门RC)", "Base", "", "rc", true, "小卡 12 prestige 165 rc", "2012 Prestige 165 Kawhi Leonard", [["Raw 裸卡", 120], ["PSA 9", 320], ["PSA 10", 1080]]],
    ["kl-12-crusade-67", "kawhi", "2012-13", "Panini Crusade", "Crusade #67 Rookie (十字军RC)", "Base", "", "rc", true, "莱昂纳德 12 crusade 67 rc", "2012 Crusade 67 Kawhi Leonard", [["Raw 裸卡", 190], ["PSA 9", 460], ["PSA 10", 1450]]],
    ["kl-12-immac-116-rpa", "kawhi", "2012-13", "Panini Immaculate", "Immaculate #116 RPA /99 (纯净新秀切割签)", "RPA", "/99", "auto", true, "莱昂纳德 纯净 rpa 99", "2012 Immaculate 116 Kawhi Leonard RPA /99", [["Raw 裸卡", 14800], ["BGS 9.5", 24500]]],
    ["kl-12-nt-168-rpa", "kawhi", "2012-13", "Panini National Treasures", "National Treasures #168 RPA /199 (国宝RPA)", "RPA", "/199", "auto", true, "小卡 国宝 rpa 199", "2012 National Treasures 168 Kawhi Leonard RPA /199", [["Raw 裸卡", 22000], ["PSA 9", 28500], ["BGS 9.5", 37800]]],
    ["kl-12-innov-auto", "kawhi", "2012-13", "Panini Innovation", "Innovation Rookie Auto (新秀亲签)", "Auto", "", "auto", true, "莱昂纳德 12 新秀 签字", "2012 Innovation Kawhi Leonard Auto", [["Raw 裸卡", 2200], ["PSA 9", 3450], ["PSA 10", 6800]]],
    ["kl-14-prizm-42-silver", "kawhi", "2014-15", "Panini Prizm", "Prizm #42 Silver Prizm (FMVP次年马刺银折)", "Silver Prizm", "", "parallel", false, "小卡 14 prizm 42 银折", "2014 Prizm 42 Kawhi Leonard Silver", [["Raw 裸卡", 290], ["PSA 9", 680], ["PSA 10", 1950]]],
    ["kl-16-optic-79-holo", "kawhi", "2016-17", "Donruss Optic", "Optic #79 Holo (马刺光学银折)", "Silver Prizm", "", "parallel", false, "莱昂纳德 16 optic 79 holo", "2016 Donruss Optic 79 Kawhi Leonard Holo", [["Raw 裸卡", 160], ["PSA 9", 420], ["PSA 10", 1180]]],
    ["kl-18-prizm-180-silver", "kawhi", "2018-19", "Panini Prizm", "Prizm #180 Silver (猛龙夺冠年银折)", "Silver Prizm", "", "parallel", false, "小卡 18 prizm 180 猛龙 银折", "2018 Prizm 180 Kawhi Leonard Silver", [["Raw 裸卡", 240], ["PSA 9", 560], ["PSA 10", 1680]]],
    ["kl-18-kaboom", "kawhi", "2018-19", "Crown Royale", "Crown Royale Kaboom! (猛龙爆炸特卡)", "Insert", "", "insert", false, "莱昂纳德 爆炸 kaboom", "2018 Crown Royale Kaboom Kawhi Leonard", [["Raw 裸卡", 4600], ["PSA 9", 6800], ["PSA 10", 12500]]],
    ["kl-19-mosaic-sg", "kawhi", "2019-20", "Panini Mosaic", "Mosaic Stained Glass (彩绘玻璃Case Hit)", "Insert", "", "insert", false, "小卡 马赛克 彩绘玻璃", "2019 Mosaic Stained Glass Kawhi Leonard", [["Raw 裸卡", 780], ["PSA 10", 2250]]],
    ["kl-20-flawless-auto", "kawhi", "2020-21", "Panini Flawless", "Flawless Legendary Auto /25 (无瑕亲签)", "Auto", "/25", "auto", false, "莱昂纳德 无瑕 签字 25编", "2020 Flawless Kawhi Leonard Auto /25", [["Raw 裸卡", 3400], ["BGS 9.5", 5200]]]
  ];

  // 根据蓝图自动生成完整卡片 SKU（全部包含裸卡 Raw + 评级卡）与对应多平台历史成交记录
  function gradeSlug(grade) {
    return grade
      .toLowerCase()
      .replace(/裸卡/g, "")
      .replace(/[^a-z0-9]+/g, "")
      .trim();
  }

  function buildSalesForSku(cardId, baseCny, grade, seedIdx) {
    const isRaw = grade.includes("Raw");
    const defs = isRaw
      ? [
          { d: 145, p: "xianyu", mult: 0.94, note: "闲鱼个人回血成交" },
          { d: 128, p: "ebay", mult: 1.03, note: "eBay Auction 裸卡成交" },
          { d: 109, p: "cardhobby", mult: 0.98, note: "卡淘裸卡专场" },
          { d: 88, p: "point130", mult: 0.96, note: "Best Offer 真实议价" },
          { d: 68, p: "xianyu", mult: 0.95, note: "闲鱼直拍成交" },
          { d: 46, p: "cardhobby", mult: 1.04, note: "卡淘竞拍成交" },
          { d: 24, p: "ebay", mult: 1.01, note: "eBay Buy It Now" },
          { d: 8, p: "cardhobby", mult: 0.99, note: "卡淘一口价成交" }
        ]
      : [
          { d: 152, p: "ebay", mult: 0.96, note: "eBay Auction 竞拍" },
          { d: 130, p: "cardhobby", mult: 1.02, note: "卡淘周末专场" },
          { d: 106, p: "point130", mult: 0.95, note: "Best Offer 议价成交" },
          { d: 84, p: "pwcc", mult: 1.06, note: "Fanatics Weekly" },
          { d: 61, p: "cardhobby", mult: 0.98, note: "卡淘竞拍成交" },
          { d: 39, p: "ebay", mult: 1.03, note: "eBay Auction 竞拍" },
          { d: 19, p: "cardhobby", mult: 1.01, note: "卡淘一口价" },
          { d: 6, p: "ebay", mult: 1.0, note: "eBay Auction 竞拍" }
        ];

    const now = new Date("2026-12-19T10:00:00+08:00").getTime();
    const fx = 7.25;
    const spread = isRaw ? 0.07 : 0.045;
    const step = baseCny >= 1000 ? 10 : 5;

    return defs.map((item, idx) => {
      const dt = new Date(now - (item.d + (seedIdx % 5)) * 86400000);
      const dateStr = dt.toISOString().slice(0, 10);
      const jitter = 1 + (((idx + seedIdx) % 3) - 1) * spread;
      const cny = Math.max(10, Math.round((baseCny * item.mult * jitter) / step) * step);
      const isUsd = PLATFORMS[item.p].currency === "USD";
      const origPrice = isUsd ? Math.max(2, Math.round(cny / fx)) : cny;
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

  const CARDS = [];
  const INITIAL_SALES = [];

  CARD_BLUEPRINTS.forEach((bp, bpIdx) => {
    const [baseId, playerId, year, brand, setName, parallel, serial, category, isRookie, kwZh, kwEn, variants] = bp;
    const gradeRef = {};
    variants.forEach(([g, price]) => {
      gradeRef[g] = price;
    });

    variants.forEach(([grade, medianCny], vIdx) => {
      const id = `${baseId}-${gradeSlug(grade)}`;
      const isRaw = grade.includes("Raw");
      const targetPriceCny = Math.round((medianCny * 0.92) / (medianCny >= 1000 ? 10 : 5)) * (medianCny >= 1000 ? 10 : 5);
      CARDS.push({
        id,
        modelId: baseId,
        playerId,
        year,
        brand,
        setName,
        parallel,
        serial,
        category,
        grade,
        isRaw,
        isRookie,
        watchEnabled: true,
        alertRatio: 1.0,
        targetPriceCny,
        searchKeywords: [
          `${kwZh} ${isRaw ? "裸卡" : grade.replace(/\s+/g, "").toLowerCase()}`,
          `${kwEn} ${isRaw ? "raw" : grade}`
        ],
        gradeRef
      });
      INITIAL_SALES.push(...buildSalesForSku(id, medianCny, grade, bpIdx + vIdx));
    });
  });

  // 初始上架监控线索（同时涵盖：评级卡真漏 + 裸卡真漏 + 典型闲鱼噪音拦截）
  const INITIAL_LISTINGS = [
    {
      id: "lst-2001",
      platform: "xianyu",
      cardId: "kl-12-prizm-209-psa10",
      title: "回血急出 2012-13 Prizm 209 小卡 莱昂纳德 RC PSA10 马刺元年 保真顺丰包邮",
      description: "个人收藏回血，官网可查编码，外壳无划痕，直拍当天发顺丰保价。",
      priceCny: 2580,
      currency: "CNY",
      originalPrice: 2580,
      sellerName: "圣城老刺蜜",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 12:12",
      url: "https://www.goofish.com/search?q=2012%20prizm%20209%20%E8%8E%B1%E6%98%82%E7%BA%B3%E5%BE%B7%20psa10",
      status: "new"
    },
    {
      id: "lst-2002",
      platform: "xianyu",
      cardId: "td-97-tc-115-raw",
      title: "97-98 Topps Chrome 115 邓肯 石佛 RC 裸卡 无绿化 四角尖锐 品相好",
      description: "自己卡册里翻出来的老卡，无绿无折痕，可送评，430包邮直出。",
      priceCny: 430,
      currency: "CNY",
      originalPrice: 430,
      sellerName: "马刺老球迷99",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 12:06",
      url: "https://www.goofish.com/search?q=97%20topps%20chrome%20115%20%E9%82%93%E8%82%AF%20%E8%A3%B8%E5%8D%A1",
      status: "new"
    },
    {
      id: "lst-2003",
      platform: "xianyu",
      cardId: "mg-02-tc-124-raw",
      title: "出 2002-03 Topps Chrome 124 吉诺比利 妖刀 新秀卡 RC 裸卡",
      description: "表面干净居中不错，带磁吸卡砖一起发，急回血 210 元包邮。",
      priceCny: 210,
      currency: "CNY",
      originalPrice: 210,
      sellerName: "阿根廷20号收藏",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 11:55",
      url: "https://www.goofish.com/search?q=2002%20topps%20chrome%20124%20%E5%90%89%E8%AF%BA%E6%AF%94%E5%88%A9%20%E8%A3%B8%E5%8D%A1",
      status: "new"
    },
    {
      id: "lst-2004",
      platform: "xianyu",
      cardId: "kb-96-topps-138-raw",
      title: "1996-97 Topps 138 科比 黑曼巴 新秀 RC 裸卡 品相极佳",
      description: "保存完好无白边，个人自藏，540元痛快包邮，支持看细节视频。",
      priceCny: 540,
      currency: "CNY",
      originalPrice: 540,
      sellerName: "紫金曼巴馆",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 11:44",
      url: "https://www.goofish.com/search?q=1996%20topps%20138%20%E7%A7%91%E6%AF%94%20%E8%A3%B8%E5%8D%A1",
      status: "new"
    },
    {
      id: "lst-2005",
      platform: "xianyu",
      cardId: "lbj-03-topps-221-raw",
      title: "2003-04 Topps #221 勒布朗詹姆斯 老詹 选秀夜新秀 RC 裸卡",
      description: "无折痕，卡面清爽，1120出，可走验货宝。",
      priceCny: 1120,
      currency: "CNY",
      originalPrice: 1120,
      sellerName: "克城老詹粉",
      sellerCredit: "信用优秀",
      listedAt: "2026-12-19 11:32",
      url: "https://www.goofish.com/search?q=2003%20topps%20221%20%E8%A9%B9%E5%A7%86%E6%96%AF%20%E8%A3%B8%E5%8D%A1",
      status: "new"
    },
    {
      id: "lst-2006",
      platform: "xianyu",
      cardId: "mj-96-tc-139-raw",
      title: "1996-97 Topps Chrome #139 迈克尔乔丹 帮主 TC元年 裸卡",
      description: "卡面轻微氧化属正常老卡现象，四角完整，1320元出。",
      priceCny: 1320,
      currency: "CNY",
      originalPrice: 1320,
      sellerName: "芝加哥公牛23",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 11:20",
      url: "https://www.goofish.com/search?q=1996%20topps%20chrome%20139%20%E4%B9%94%E4%B8%B9%20%E8%A3%B8%E5%8D%A1",
      status: "new"
    },
    {
      id: "lst-2007",
      platform: "cardhobby",
      cardId: "tp-01-tc-155-raw",
      title: "2001-02 Topps Chrome #155 Tony Parker 帕克 RC 裸卡 一口价",
      description: "卡淘直寄保真，送评潜力裸卡。",
      priceCny: 175,
      currency: "CNY",
      originalPrice: 175,
      sellerName: "CardHobby 寄售店",
      sellerCredit: "官方托管",
      listedAt: "2026-12-19 11:08",
      url: "https://www.cardhobby.com.cn/",
      status: "new"
    },
    {
      id: "lst-2008",
      platform: "xianyu",
      cardId: "td-97-tc-115-psa10",
      title: "出 97-98 Topps Chrome 115 邓肯 石佛 新秀卡 RC PSA10 品相完好",
      description: "老标新评，无绿化，个人闲置出清，痛快包邮。",
      priceCny: 5150,
      currency: "CNY",
      originalPrice: 5150,
      sellerName: "GDP永远的神",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 10:55",
      url: "https://www.goofish.com/search?q=97%20topps%20chrome%20115%20%E9%82%93%E8%82%AF%20psa10",
      status: "new"
    },
    {
      id: "lst-2009",
      platform: "xianyu",
      cardId: "mg-02-tc-124-psa10",
      title: "2002-03 Topps Chrome 124 吉诺比利 妖刀 新秀 RC PSA10 急出",
      description: "马刺三驾马车收藏，PSA 官网可验真，低于卡淘成交价出。",
      priceCny: 2080,
      currency: "CNY",
      originalPrice: 2080,
      sellerName: "潘帕斯雄鹰20",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 10:42",
      url: "https://www.goofish.com/search?q=2002%20topps%20chrome%20124%20%E5%90%89%E8%AF%BA%E6%AF%94%E5%88%A9%20psa10",
      status: "new"
    },
    {
      id: "lst-2010",
      platform: "xianyu",
      cardId: "kl-12-hoops-236-raw",
      title: "2012-13 NBA Hoops 236 卡哇伊 莱昂纳德 RC 裸卡 马刺新秀",
      description: "入门收藏好价，顺丰或普通快递均可，105元出。",
      priceCny: 105,
      currency: "CNY",
      originalPrice: 105,
      sellerName: "圣城球星卡",
      sellerCredit: "信用极好",
      listedAt: "2026-12-19 10:25",
      url: "https://www.goofish.com/search?q=2012%20hoops%20236%20%E8%8E%B1%E6%98%82%E7%BA%B3%E5%BE%B7",
      status: "new"
    },
    {
      id: "lst-2011",
      platform: "ebay",
      cardId: "mj-96-tc-139-psa10",
      title: "1996-97 Topps Chrome #139 Michael Jordan PSA 10 GEM MINT Bulls",
      description: "Authenticity Guarantee eligible. Fast international shipping.",
      priceCny: 11250,
      currency: "USD",
      originalPrice: 1550,
      sellerName: "probstein123",
      sellerCredit: "99.8% Positive",
      listedAt: "2026-12-19 09:50",
      url: "https://www.ebay.com/sch/i.html?_nkw=1996+topps+chrome+139+michael+jordan+psa+10",
      status: "new"
    },
    // 典型噪音拦截案例
    {
      id: "lst-2012",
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
      id: "lst-2013",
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
      id: "lst-2014",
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

  // 模拟扫描池（包含裸卡 & 评级卡双线捡漏演示）
  const SIMULATED_INCOMING = [
    {
      platform: "xianyu",
      cardId: "kl-12-prizm-209-raw",
      title: "出 2012-13 Prizm 209 小卡 莱昂纳德 马刺 RC 裸卡 四角完整",
      description: "当年自己拆盒保留的裸卡，卡面干净居中好，520包邮急出！",
      priceCny: 520,
      sellerName: "圣城拆卡屋",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "mg-02-spa-156-auto-raw",
      title: "2002-03 SP Authentic 156 吉诺比利 妖刀 亲签 RC /1500 裸卡",
      description: "卡签清晰无淡签，裸卡品相不错，1950顺丰包邮。",
      priceCny: 1950,
      sellerName: "阿根廷蓝白20",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "tp-12-prizm-71-silver-raw",
      title: "2012-13 Panini Prizm #71 托尼帕克 法国跑车 元年银折 裸卡",
      description: "个人马刺PC重复卡出清，200包邮直出。",
      priceCny: 200,
      sellerName: "跑车收藏家",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "kb-08-tc-24-raw",
      title: "08-09 Topps Chrome 24 科比 经典扣篮 裸卡 品相佳",
      description: "卡面无明显划痕，自带硬卡套，510包邮出。",
      priceCny: 510,
      sellerName: "洛杉矶凌晨四点",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "lbj-20-prizm-1-silver-raw",
      title: "2020-21 Prizm #1 詹姆斯 致敬科比扣篮 银折 Silver 裸卡",
      description: "完美居中可冲PSA10，330急出！",
      priceCny: 330,
      sellerName: "阿克伦男孩",
      sellerCredit: "信用极好"
    },
    {
      platform: "xianyu",
      cardId: "mj-93-ultra-sk-raw",
      title: "1993-94 Ultra Scoring Kings #5 乔丹 得分王 闪电特卡 裸卡",
      description: "老卡自然品相无折痕，2250顺丰保价出。",
      priceCny: 2250,
      sellerName: "九十年代老卡馆",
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
    }
  ];

  global.CardRadarSeed = {
    CATALOG_VERSION: 2,
    PLAYERS,
    CARD_CATEGORIES,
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
