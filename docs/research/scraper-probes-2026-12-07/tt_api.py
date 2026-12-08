# TikTokApi probe: profile (pinned flag?), hashtag and user search, logged-out, fresh headless Chrome.
import asyncio, sys
from TikTokApi import TikTokApi
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
async def main(user, tag):
    async with TikTokApi() as api:
        await api.create_sessions(num_sessions=1, sleep_after=4, headless=False, override_browser_args=["--window-position=-3000,-3000","--window-size=1200,900"], executable_path=CHROME, ms_tokens=[None])
        try:
            u = api.user(user); info = await u.info()
            print("followers:", info["userInfo"]["stats"].get("followerCount"))
            n = 0
            async for v in u.videos(count=12):
                d = v.as_dict; n += 1
                print(" ", d["id"], "pinned", d.get("isPinnedItem"), "plays", d["stats"].get("playCount"), d.get("createTime"))
            print("videos:", n)
        except Exception as e: print("user ERR", type(e).__name__, str(e)[:200])
        await asyncio.sleep(3)
        try:
            n = 0
            async for v in api.hashtag(name=tag).videos(count=10):
                d = v.as_dict; n += 1
                print("  tag:", d["author"]["uniqueId"], d.get("authorStats", {}).get("followerCount"), d["stats"].get("playCount"))
            print("hashtag videos:", n)
        except Exception as e: print("hashtag ERR", type(e).__name__, str(e)[:200])
        await asyncio.sleep(3)
        try:
            n = 0
            async for usr in api.search.users(tag, count=5):
                n += 1; print("  search:", usr.username)
            print("search users:", n)
        except Exception as e: print("search ERR", type(e).__name__, str(e)[:200])
asyncio.run(main(sys.argv[1], sys.argv[2]))
