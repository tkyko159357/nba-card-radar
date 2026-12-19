#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
CourtSide Radar - 零第三方依赖云端/本地自动巡检脚本
支持：
1. 读取 data/watchlist-config.json 中 7 位球星的监控列表
2. 通过 eBay 官方 Browse API 拉取一口价在售商品（需配置环境变量 EBAY_CLIENT_ID / EBAY_CLIENT_SECRET）
3. 自动执行防误报噪音过滤（DIY/复刻/引流价/异常低价）
4. 当标价 <= 历史成交中位数 * 阈值 时，自动推送到 Bark / Server酱 / 企业微信 / 钉钉 / Telegram
"""

import base64
import json
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CONFIG_PATH = ROOT_DIR / "data" / "watchlist-config.json"


def http_json(url, method="GET", headers=None, data=None, timeout=20):
    req = urllib.request.Request(url, data=data, headers=headers or {}, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def get_ebay_access_token(client_id, client_secret):
    token_url = "https://api.ebay.com/identity/v1/oauth2/token"
    auth = base64.b64encode(f"{client_id}:{client_secret}".encode("utf-8")).decode("utf-8")
    body = urllib.parse.urlencode({
        "grant_type": "client_credentials",
        "scope": "https://api.ebay.com/oauth/api_scope"
    }).encode("utf-8")
    res = http_json(
        token_url,
        method="POST",
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data=body,
    )
    return res.get("access_token")


def search_ebay_listings(token, query, limit=8):
    params = urllib.parse.urlencode({
        "q": query,
        "limit": str(limit),
        "filter": "buyingOptions:{FIXED_PRICE}",
        "sort": "newlyListed",
    })
    url = f"https://api.ebay.com/buy/browse/v1/item_summary/search?{params}"
    res = http_json(
        url,
        headers={
            "Authorization": f"Bearer {token}",
            "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
        },
    )
    return res.get("itemSummaries", [])


def is_noise(title, price_cny, median_cny, noise_cfg):
    t = (title or "").lower()
    for kw in noise_cfg.get("blocked", []):
        if kw.lower() in t:
            return True, f"命中拦截词：{kw}"
    if median_cny > 1000 and price_cny < median_cny * 0.15:
        return True, "标价过低（不足历史均价 15%），疑似引流或假卡"
    return False, ""


def send_notifications(title, body, url=""):
    bark = os.environ.get("BARK_URL", "").strip().rstrip("/")
    wecom = os.environ.get("WECOM_WEBHOOK", "").strip()
    dingtalk = os.environ.get("DINGTALK_WEBHOOK", "").strip()
    serverchan = os.environ.get("SERVERCHAN_KEY", "").strip()
    tg_token = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
    tg_chat = os.environ.get("TELEGRAM_CHAT_ID", "").strip()

    if bark:
        target = f"{bark}/{urllib.parse.quote(title)}/{urllib.parse.quote(body)}"
        if url:
            target += f"?url={urllib.parse.quote(url)}"
        try:
            urllib.request.urlopen(target, timeout=15)
            print("[OK] Bark 推送成功")
        except Exception as e:
            print(f"[WARN] Bark 推送失败: {e}")

    if serverchan:
        sc_url = f"https://sctapi.ftqq.com/{serverchan}.send"
        payload = urllib.parse.urlencode({
            "title": title,
            "desp": f"{body}\n\n[点击查看商品]({url})" if url else body
        }).encode("utf-8")
        try:
            urllib.request.urlopen(urllib.request.Request(sc_url, data=payload, method="POST"), timeout=15)
            print("[OK] Server酱推送成功")
        except Exception as e:
            print(f"[WARN] Server酱推送失败: {e}")

    if wecom:
        payload = json.dumps({
            "msgtype": "text",
            "text": {"content": f"🏀 {title}\n{body}\n{url}"}
        }).encode("utf-8")
        try:
            urllib.request.urlopen(
                urllib.request.Request(wecom, data=payload, headers={"Content-Type": "application/json"}, method="POST"),
                timeout=15
            )
            print("[OK] 企业微信推送成功")
        except Exception as e:
            print(f"[WARN] 企业微信推送失败: {e}")

    if dingtalk:
        payload = json.dumps({
            "msgtype": "text",
            "text": {"content": f"🏀 [球星卡捡漏] {title}\n{body}\n{url}"}
        }).encode("utf-8")
        try:
            urllib.request.urlopen(
                urllib.request.Request(dingtalk, data=payload, headers={"Content-Type": "application/json"}, method="POST"),
                timeout=15
            )
            print("[OK] 钉钉推送成功")
        except Exception as e:
            print(f"[WARN] 钉钉推送失败: {e}")

    if tg_token and tg_chat:
        tg_url = f"https://api.telegram.org/bot{tg_token}/sendMessage"
        payload = json.dumps({
            "chat_id": tg_chat,
            "text": f"🏀 {title}\n\n{body}\n🔗 {url}"
        }).encode("utf-8")
        try:
            urllib.request.urlopen(
                urllib.request.Request(tg_url, data=payload, headers={"Content-Type": "application/json"}, method="POST"),
                timeout=15
            )
            print("[OK] Telegram 推送成功")
        except Exception as e:
            print(f"[WARN] Telegram 推送失败: {e}")


def main():
    if not CONFIG_PATH.exists():
        print(f"找不到配置文件：{CONFIG_PATH}")
        sys.exit(1)

    cfg = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    fx = float(cfg.get("fxRate", 7.25))
    noise_cfg = cfg.get("noiseKeywords", {})
    watchlist = cfg.get("watchlist", [])

    client_id = os.environ.get("EBAY_CLIENT_ID", "").strip()
    client_secret = os.environ.get("EBAY_CLIENT_SECRET", "").strip()

    if not client_id or not client_secret:
        print("提示：未检测到 EBAY_CLIENT_ID / EBAY_CLIENT_SECRET 环境变量，跳过在线拉取。")
        print(f"当前已加载 {len(watchlist)} 张重点监控球星卡配置，配置格式校验通过。")
        return

    token = get_ebay_access_token(client_id, client_secret)
    hits = 0
    collected_real_items = []
    from datetime import datetime, timezone

    for item in watchlist:
        median = float(item["medianCny"])
        ratio = float(item.get("alertRatio", cfg.get("defaultAlertRatio", 1.0)))
        threshold = median * ratio
        try:
            listings = search_ebay_listings(token, item["query"])
        except Exception as e:
            print(f"[WARN] 查询 {item['name']} 失败: {e}")
            continue

        for lst in listings:
            price_obj = lst.get("price", {})
            val = float(price_obj.get("value", 0))
            curr = price_obj.get("currency", "USD")
            price_cny = round(val * fx) if curr == "USD" else round(val)
            title = lst.get("title", "")
            url = lst.get("itemWebUrl", "")

            blocked, reason = is_noise(title, price_cny, median, noise_cfg)
            if blocked:
                print(f"  [拦截] {title} | ¥{price_cny} | {reason}")
                continue

            if url and price_cny > 0:
                collected_real_items.append({
                    "p": "ebay",
                    "cardId": item["id"],
                    "t": title,
                    "v": val,
                    "c": curr,
                    "u": url,
                    "m": (lst.get("image") or {}).get("imageUrl", ""),
                    "s": (lst.get("seller") or {}).get("username", "eBay Seller"),
                    "listedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
                })

            if 0 < price_cny <= threshold:
                discount = round((median - price_cny) / median * 100, 1)
                msg = f"标价 ¥{price_cny}（历史中位数 ¥{int(median)}，低于行情 {discount}%）\n标题：{title}"
                print(f"  [捡漏命中] {item['name']} -> {msg}")
                send_notifications(f"捡漏命中：{item['name']}", msg, url)
                hits += 1

    # 将本次拉取到的真实在售 eBay 商品写入 data/live-listings.json 供网页直接展示
    live_path = ROOT_DIR / "data" / "live-listings.json"
    live_payload = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "ebay-browse-api",
        "items": collected_real_items[:120]
    }
    live_path.write_text(json.dumps(live_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"本次巡检完成，共写入 {len(collected_real_items[:120])} 条真实在售 eBay 商品，命中 {hits} 条捡漏线索。")


if __name__ == "__main__":
    main()
