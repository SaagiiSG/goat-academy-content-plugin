import json, re, sys
from curl_cffi import requests
r = requests.get(f"https://www.tiktok.com/@{sys.argv[1]}", impersonate="chrome", timeout=30)
print(r.status_code, len(r.text))
m = re.search(r'<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)</script>', r.text, re.S)
d = json.loads(m.group(1))
scope = d["__DEFAULT_SCOPE__"]
print(list(scope))
ud = scope.get("webapp.user-detail", {})
ui = ud.get("userInfo", {})
print("stats", ui.get("stats"), "statsV2", ui.get("statsV2"))
print("itemList present:", "itemList" in json.dumps(ud)[:100000], [k for k in ud])
