# Logged-out probe: replay the same GraphQL query Instagram's own logged-out profile page runs.
import sys, re, json, time
from curl_cffi import requests
u = sys.argv[1]
s = requests.Session(impersonate="chrome")
h = s.get(f"https://www.instagram.com/{u}/", timeout=30).text
lsd = re.search(r'\["LSD",\[\],\{"token":"([^"]+)"', h).group(1)
qid = re.search(r'"queryID":"(\d+)","variables":\{"first":12,"username"', h).group(1)
fol = re.search(r'"follower_count":(\d+)', h)
print("followers(html)", fol and fol.group(1), "queryID", qid)
time.sleep(3)
r = s.post("https://www.instagram.com/graphql/query",
           data={"lsd": lsd, "doc_id": qid, "fb_api_req_friendly_name": "PolarisLoggedOutDesktopWWWProfilePostsTabContentQuery",
                 "variables": json.dumps({"first": 12, "username": u, "__relay_internal__pv__PolarisSEOIsCrawlerrelayprovider": False})},
           headers={"X-FB-LSD": lsd, "X-CSRFToken": s.cookies.get("csrftoken") or "", "X-IG-App-ID": "936619743392459",
                    "Referer": f"https://www.instagram.com/{u}/", "Origin": "https://www.instagram.com"}, timeout=30)
print("status", r.status_code, len(r.text))
open(f"ig_gql_{u}.json", "w").write(r.text)
try:
    d = r.json()
except Exception:
    print(r.text[:300]); sys.exit()
def walk(o, path=""):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "edges" and isinstance(v, list): yield path + "/" + k, v
            else: yield from walk(v, path + "/" + k)
for p, edges in walk(d):
    print(p, len(edges))
    if edges and isinstance(edges[0], dict) and "node" in edges[0]:
        n = edges[0]["node"]; print(" node keys:", sorted(n.keys())[:80])
        for e in edges:
            n = e["node"]
            cap = (n.get("caption") or {}).get("text", "") if isinstance(n.get("caption"), dict) else ""
            print(" ", n.get("code"), "type", n.get("media_type"), n.get("product_type"), "play", n.get("play_count"), "view", n.get("view_count"),
                  "ig_play", n.get("ig_play_count"), "pinned", n.get("timeline_pinned_user_ids"), n.get("taken_at"), cap[:25].replace("\n", " "))
    break
print(str(d)[:300] if "errors" in d or "error" in str(d)[:200] else "")
