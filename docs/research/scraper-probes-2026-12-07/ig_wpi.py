# Logged-out probe of Instagram's public web_profile_info endpoint (no cookies, no login).
import sys, json
from curl_cffi import requests
u = sys.argv[1]
r = requests.get(f"https://i.instagram.com/api/v1/users/web_profile_info/?username={u}",
                 headers={"x-ig-app-id": "936619743392459", "Referer": f"https://www.instagram.com/{u}/"},
                 impersonate="chrome", timeout=30)
print("status", r.status_code, "len", len(r.text), r.headers.get("content-type"))
try:
    d = r.json()["data"]["user"]
except Exception:
    print(r.text[:400]); sys.exit()
print("followers", d["edge_followed_by"]["count"], "posts", d["edge_owner_to_timeline_media"]["count"])
edges = d["edge_owner_to_timeline_media"]["edges"]
print("posts returned:", len(edges), "| node keys:", sorted(edges[0]["node"].keys()))
for e in edges:
    n = e["node"]
    cap = (n["edge_media_to_caption"]["edges"] or [{"node": {"text": ""}}])[0]["node"]["text"]
    print(n["shortcode"], n["__typename"], "video" if n.get("is_video") else "img", "views", n.get("video_view_count"),
          "plays", n.get("video_play_count"), "pinned", n.get("pinned_for_users"), n.get("taken_at_timestamp"), cap[:30].replace("\n", " "))
