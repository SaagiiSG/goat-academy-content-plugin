# Probe: does a fresh, logged-out, headed real Chrome get TikTok hashtag / search results? (off-screen window, temp profile)
import sys, json
from playwright.sync_api import sync_playwright
url = sys.argv[1]
caught = []
def on_resp(r):
    if any(x in r.url for x in ("/api/challenge/item_list", "/api/search/", "/api/post/item_list")):
        try: caught.append((r.url.split("?")[0], r.status, r.json()))
        except Exception: caught.append((r.url.split("?")[0], r.status, None))
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=False, args=["--window-position=-3000,-3000", "--window-size=1280,900"])
    pg = b.new_page(locale="en-US"); pg.on("response", on_resp)
    pg.goto(url, wait_until="domcontentloaded", timeout=60000); pg.wait_for_timeout(9000)
    pg.mouse.wheel(0, 2500); pg.wait_for_timeout(5000)
    print("title:", pg.title()); pg.screenshot(path="shot_tag.png"); b.close()
for u, st, d in caught:
    items = (d or {}).get("itemList") or (d or {}).get("data") or (d or {}).get("user_list") or []
    print(u, st, "items:", len(items))
    for it in items[:6]:
        it = it.get("item", it) if isinstance(it, dict) else it
        a = it.get("author") or it.get("user_info") or {}
        print("  ", a.get("uniqueId") or a.get("unique_id"), (it.get("authorStats") or {}).get("followerCount"), (it.get("stats") or {}).get("playCount"), "pinned", it.get("isPinnedItem"))
