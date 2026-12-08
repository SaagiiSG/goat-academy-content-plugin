# Parse the 12 posts Instagram embeds in its logged-out profile HTML.
import re, json, sys
h = open(sys.argv[1]).read()
for s in re.findall(r'<script type="application/json"[^>]*>(.*?)</script>', h, re.S):
    if "polaris_ordered_timeline_connection" not in s: continue
    def find(o):
        if isinstance(o, dict):
            if "polaris_ordered_timeline_connection" in o: return o
            for v in o.values():
                r = find(v)
                if r: return r
        elif isinstance(o, list):
            for v in o:
                r = find(v)
                if r: return r
    u = find(json.loads(s))
    edges = u["polaris_ordered_timeline_connection"]["edges"]
    print("user keys:", sorted(u.keys()))
    print(len(edges), "posts; node keys:", sorted(edges[0]["node"].keys()))
    for e in edges:
        n = e["node"]
        print(n["code"], n["__typename"].replace("XIGPolaris",""), {k: n.get(k) for k in n if any(x in k.lower() for x in ("count","pin","taken","view","play","date","time"))})
    break
