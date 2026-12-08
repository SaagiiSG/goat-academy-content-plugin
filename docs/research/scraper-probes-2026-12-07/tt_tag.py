# Try TikTok's unsigned web endpoints for hashtag discovery, reusing yt-dlp's session (device id, WAF solver).
import sys, json, yt_dlp
from yt_dlp.extractor.tiktok import TikTokUserIE
tag = sys.argv[1]
y = yt_dlp.YoutubeDL({"quiet": True})
ie = y.get_info_extractor("TikTokUser")
base = ie._build_web_query("x", "0"); base.pop("secUid"); base.pop("cursor"); base["from_page"] = "hashtag"
d = ie._download_json("https://www.tiktok.com/api/challenge/detail/", tag, query={**base, "challengeName": tag}, fatal=False)
print("detail:", json.dumps(d)[:300])
cid = (d or {}).get("challengeInfo", {}).get("challenge", {}).get("id")
if cid:
    for path in ("api/challenge/item_list/",):
        r = ie._download_json(f"https://www.tiktok.com/{path}", tag, query={**base, "challengeID": cid, "count": "30", "cursor": "0"}, fatal=False)
        items = (r or {}).get("itemList") or []
        print(path, "status", (r or {}).get("statusCode"), "items", len(items), json.dumps(r)[:200] if not items else "")
        for it in items[:8]:
            print(" ", it["author"]["uniqueId"], it.get("authorStats", {}).get("followerCount"), it["stats"]["playCount"])
s = ie._download_json("https://www.tiktok.com/api/search/user/full/", tag, query={**base, "keyword": tag, "cursor": "0", "from_page": "search"}, fatal=False)
print("search/user:", json.dumps(s)[:250])
