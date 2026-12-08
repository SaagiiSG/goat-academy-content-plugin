# Spy on the raw logged-out post payload yt-dlp gets, to list every count-like field.
import sys, json, yt_dlp
from yt_dlp.extractor.common import InfoExtractor
got = []
orig = InfoExtractor._download_json
def spy(self, url, *a, **k):
    r = orig(self, url, *a, **k)
    if "graphql" in str(url): got.append(r)
    return r
InfoExtractor._download_json = spy
with yt_dlp.YoutubeDL({"quiet": True, "skip_download": True}) as y:
    y.extract_info(sys.argv[1], download=False)
def keys(o, path=""):
    if isinstance(o, dict):
        for k, v in o.items():
            p = path + "." + k
            if any(x in k.lower() for x in ("count", "view", "play", "pin", "taken")) and not isinstance(v, (dict, list)): print(p, "=", v)
            keys(v, p)
    elif isinstance(o, list) and o: keys(o[0], path + "[0]")
for g in got: keys(g)
