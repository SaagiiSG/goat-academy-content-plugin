# Peek at the raw TikTok item_list items yt-dlp receives (to see fields it drops, e.g. pinned).
import sys, json, yt_dlp
from yt_dlp.extractor import tiktok
raw = []
orig = tiktok.TikTokBaseIE._parse_aweme_video_web
def spy(self, data, *a, **k):
    raw.append(data); return orig(self, data, *a, **k)
tiktok.TikTokBaseIE._parse_aweme_video_web = spy
with yt_dlp.YoutubeDL({"quiet": True, "extract_flat": True, "playlistend": 15}) as y:
    info = y.extract_info(f"https://www.tiktok.com/@{sys.argv[1]}", download=False)
items = [r for r in raw if isinstance(r, dict) and r.get('stats')]
print(len(items), "raw items; keys of first:", sorted(items[0].keys()))
for r in items[:15]:
    print(r.get('id'), 'pinned=', r.get('isPinnedItem'), 'stats=', r.get('stats', {}).get('playCount'), 'statsV2=', (r.get('statsV2') or {}).get('playCount'), 'author.followers?', (r.get('authorStats') or {}).get('followerCount'))
json.dump(items[:2], open('tt_raw_sample.json','w'), indent=1)
