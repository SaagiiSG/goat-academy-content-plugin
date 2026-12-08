# Probe: what does a fresh, logged-out real Chrome receive on a profile page? (no cookies, temp profile)
import sys, json, time
from playwright.sync_api import sync_playwright
platform, user, headless = sys.argv[1], sys.argv[2], sys.argv[3] == "headless"
caught = []
def on_resp(r):
    u = r.url
    if ("/api/post/item_list" in u or "/api/creator/item_list" in u or "/graphql/query" in u or "/api/v1/" in u) and r.status == 200:
        try: caught.append((u.split("?")[0], r.json()))
        except Exception: pass
with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome", headless=headless)
    pg = b.new_page(locale="en-US")
    pg.on("response", on_resp)
    url = f"https://www.tiktok.com/@{user}" if platform == "tiktok" else f"https://www.instagram.com/{user}/"
    pg.goto(url, wait_until="domcontentloaded", timeout=60000)
    pg.wait_for_timeout(8000)
    pg.mouse.wheel(0, 3000); pg.wait_for_timeout(5000)
    if platform == "tiktok":
        ud = pg.evaluate("() => { const s = document.getElementById('__UNIVERSAL_DATA_FOR_REHYDRATION__'); return s ? JSON.parse(s.textContent) : null }")
        st = ud and ud["__DEFAULT_SCOPE__"].get("webapp.user-detail", {}).get("userInfo", {}).get("stats")
        print("title:", pg.title(), "| followers(embedded JSON):", st and st.get("followerCount"))
    else:
        print("title:", pg.title())
    pg.screenshot(path=f"shot_{platform}.png")
    b.close()
json.dump(caught, open(f"pw_{platform}_{user}.json", "w"))
print("caught", [(u, len(json.dumps(d))) for u, d in caught])
