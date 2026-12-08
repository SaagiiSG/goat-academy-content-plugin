# One logged-out attempt to fetch reels page 2 the way the logged-out page's own query is shaped.
import re, json, sys, time
from curl_cffi import requests
u = sys.argv[1]
s = requests.Session(impersonate="chrome")
h = s.get(f"https://www.instagram.com/{u}/reels/", timeout=30).text
lsd = re.search(r'\["LSD",\[\],\{"token":"([^"]+)"', h).group(1)
qid = re.search(r'"queryID":"(\d+)","variables":\{"first":12,"username":"[^"]+"\},"queryName":"PolarisLoggedOutDesktopWWWProfileReelsTabContentQuery"', h).group(1)
cur = re.search(r'"polaris_clips_connection".*?"end_cursor":"([^"]+)"', h, re.S).group(1)
time.sleep(4)
for endpoint, extra in [("https://www.instagram.com/api/graphql", {"fb_api_caller_class": "RelayModern", "server_timestamps": "true"})]:
    r = s.post(endpoint, data={"lsd": lsd, "doc_id": qid, "fb_api_req_friendly_name": "PolarisLoggedOutDesktopWWWProfileReelsTabContentQuery",
                               "variables": json.dumps({"first": 12, "after": cur, "username": u}, separators=(",", ":")), **extra},
               headers={"X-FB-LSD": lsd, "X-CSRFToken": s.cookies.get("csrftoken") or "", "X-IG-App-ID": "936619743392459",
                        "X-FB-Friendly-Name": "PolarisLoggedOutDesktopWWWProfileReelsTabContentQuery", "X-Requested-With": "XMLHttpRequest",
                        "Referer": f"https://www.instagram.com/{u}/reels/", "Origin": "https://www.instagram.com"}, timeout=30)
    print(endpoint, r.status_code, len(r.text))
    t = r.text
    codes = re.findall(r'"code":"([^"]+)"', t)
    print("codes:", codes[:14], "play_count n:", t.count('"play_count"'))
    print(t[:300] if not codes else "")
