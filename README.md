# 🏀 CourtSide Radar · NBA 球星卡比价与捡漏雷达

专为个人收藏打造的 NBA 球星卡跨平台历史成交价查询与闲鱼捡漏实时提醒工具。  
内置重点监控球星：**迈克尔·乔丹、科比·布莱恩特、勒布朗·詹姆斯、蒂姆·邓肯、马努·吉诺比利、托尼·帕克、科怀·莱昂纳德**（支持一键筛选“马刺系 GDP+小卡”，也支持随时新增任意球星和系列）。

---

## ✨ 核心特性

1. **零环境依赖，公司/家里电脑双击即用**：无需安装 Node.js 或任何构建工具，直接双击 `index.html` 即可在浏览器运行；推送到 GitHub 开启 Pages 后，手机也可添加到主屏幕当作 App 使用。
2. **全系列多平台历史成交价走势**：内置 eBay / 130point / 卡淘 CardHobby / PWCC / Goldin 成交记录与纯原生 SVG 走势图，自动计算**去极值中位数**、近 30 天涨跌幅、海淘运费落地价，以及 Raw / PSA 9 / PSA 10 评级价差对比。
3. **闲鱼捡漏雷达 & 5 大防误报拦截**：
   - 自动高亮等于或低于历史成交价（可自定义阈值，如 ≤100% / ≤85%）的上架线索；
   - 自动拦截 **1 元/1234 引流占位价**、**DIY/自制复刻/卡砖周边**、**品相瑕疵**、**多卡打包询价** 与 **评级不匹配**。
4. **闲鱼文案瞬时比价器**：复制粘贴任意闲鱼标题、正文和标价，自动通过中英文球星黑话词典（如 `斑马`、`石佛`、`妖刀`、`小卡`、`银折`、`国宝`）匹配标准卡并 1 秒判断值不值得买。
5. **实时手机推送提醒**：内置浏览器桌面通知 + 提示音、**iOS Bark**、**Server酱（微信）**、**企业微信**、**钉钉**、**Telegram Bot**，并附带 GitHub Actions 云端定时巡检脚本。

---

## 💻 公司电脑 & 家里笔记本双端协作方案（GitHub 中转站 + Google Drive）

为了防止在公司和家里同时修改文件造成冲突或损坏 Git 仓库，推荐采用 **「GitHub 管代码版本 + Google Drive 做文件镜像备份」** 的双保险架构：

### 1. 首次配置 GitHub（含中转站）
如果当前电脑未安装 Git，在 PowerShell 中运行：
```powershell
winget install --id Git.Git -e --source winget
```
安装完成后，把你的 GitHub 仓库地址（或中转站地址）填入下面命令并执行：
```powershell
.\scripts\push-github.ps1 -RemoteUrl "https://你的中转站域名/你的用户名/nba-card-radar.git" -Message "init: NBA 球星卡比价雷达" -AlsoSyncGoogleDrive
```

### 2. 在另一台电脑（公司或家里）拉取项目
```powershell
git clone https://你的中转站域名/你的用户名/nba-card-radar.git
```

### 3. 日常双端修改黄金三步
* **开始修改前**（同步另一台电脑的最新改动）：
  ```powershell
  git pull --rebase origin main
  ```
* **修改完成后**（一键推送到 GitHub 并同步镜像到 Google Drive）：
  ```powershell
  .\scripts\push-github.ps1 -Message "更新球星卡监控列表" -AlsoSyncGoogleDrive
  ```
* **单独同步到 Google Drive**（脚本会自动排除 `.git` 目录，安全不冲突）：
  ```powershell
  .\scripts\sync-to-gdrive.ps1
  ```

### 4. 开启 GitHub Pages（变身在线网页 & 手机 App）
推送到 GitHub 后，进入仓库的 **Settings → Pages → Source 选择 `main` 分支 `/ (root)` → Save**，几分钟后即可获得专属网址，手机 Safari/Chrome 打开后选择“添加到主屏幕”即可像 App 一样使用。

---

## ☁️ 开启 24 小时云端自动巡检提醒（GitHub Actions）

仓库已内置 `.github/workflows/card-monitor.yml`，只需在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 中按需填入以下环境变量：
* `BARK_URL`（例如 `https://api.day.app/你的BarkKey`，最推荐 iOS 用户）
* `SERVERCHAN_KEY`（微信推送） / `WECOM_WEBHOOK` / `DINGTALK_WEBHOOK` / `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID`
* `EBAY_CLIENT_ID` 与 `EBAY_CLIENT_SECRET`（eBay 开发者免费申请，用于定时拉取真实一口价上架）

---

## 📁 目录结构

```text
nba-card-radar/
├── index.html                        # 网页主入口（双击直接运行）
├── manifest.json                     # PWA 配置（手机桌面 App 支持）
├── styles/main.css                   # 深浅双色交易终端界面样式
├── data/
│   ├── seed-data.js                  # 7位球星标准卡库、历史成交与黑话词典
│   └── watchlist-config.json         # 云端巡检监控配置文件
├── js/
│   ├── storage.js                    # 本地存储与 JSON 导入导出
│   ├── engine.js                     # 去极值中位数算法、防误报过滤与文案解析
│   ├── charts.js                     # 离线原生 SVG 历史价格走势图
│   ├── notifier.js                   # 多通道实时通知推送
│   └── app.js                        # 主界面交互控制
├── scripts/
│   ├── monitor.py                    # 零依赖云端/本地监控脚本
│   ├── push-github.ps1               # 一键推送到 GitHub 中转站
│   └── sync-to-gdrive.ps1            # 一键安全同步到 Google Drive
└── .github/workflows/card-monitor.yml # GitHub Actions 定时巡检配置
```
