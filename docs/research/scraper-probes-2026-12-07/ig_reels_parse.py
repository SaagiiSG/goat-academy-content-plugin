# Parse the reels Instagram embeds in its logged-out /<user>/reels/ HTML (views, likes, pinned).
import re, json, sys, datetime
h = open(sys.argv[1]).read()
def find(o, key):
    if isinstance(o, dict):
        if key in o: return o
        for v in o.values():
            r = find(v, key)
            if r is not None: return r
    elif isinstance(o, list):
        for v in o:
            r = find(v, key)
            if r is not None: return r
for s in re.findall(r'<script type="application/json"[^>]*>(.*?)</script>', h, re.S):
    if "polaris_clips_connection" not in s: continue
    u = find(json.loads(s), "polaris_clips_connection")
    c = u["polaris_clips_connection"]
    print("connection keys:", sorted(c.keys()), "page_info:", c.get("page_info"))
    print("node keys:", sorted(c["edges"][0]["node"].keys()))
    for e in c["edges"]:
        n = e["node"]
        t = datetime.datetime.fromtimestamp(((int(n["pk"]) >> 23) + 1314220021721) / 1000, datetime.UTC)  # IG ids embed creation ms
        print(n["code"], "plays", n.get("play_count"), "views", n.get("view_count"), "likes", n.get("like_count"),
              "pinned", bool(n.get("clips_tab_pinned_user_ids")), "date~", t.date(), "caption" in n)
