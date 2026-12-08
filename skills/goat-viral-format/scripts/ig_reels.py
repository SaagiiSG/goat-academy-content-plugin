"""Logged-out Instagram Reels reader. Free: no login, no cookies, no paid scraper.

Reads https://www.instagram.com/<user>/reels/ (page 1 is embedded JSON), then pages with the
same logged-out graphql POST the page itself uses. Instagram changes this often: patch here.
"""
import datetime, json, re, time

HTML_JSON = re.compile(r'<script type="application/json"[^>]*>(.*?)</script>', re.S)
QUERY = "PolarisLoggedOutDesktopWWWProfileReelsTabContentQuery"


class Blocked(Exception):
    """Instagram wants a login or says slow down. Stop the run."""


class NotFound(Exception):
    """No such account."""


def date_from_pk(pk):
    # Instagram ids carry their creation time (ms since an epoch offset) in the top bits.
    ms = (int(pk) >> 23) + 1314220021721
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime("%Y-%m-%d")


def reel_from_node(node):
    cap = node.get("caption")
    cap = cap.get("text") if isinstance(cap, dict) else cap
    return {
        "url": f"https://www.instagram.com/reel/{node['code']}/",
        "views": node.get("play_count") if node.get("play_count") is not None else node.get("view_count"),
        "likes": node.get("like_count"),
        "comments": node.get("comment_count"),
        "date": date_from_pk(node["pk"]),
        "pinned": bool(node.get("clips_tab_pinned_user_ids")),
        "caption": (cap or "")[:300],
        "thumb": node.get("display_uri"),
        "duration_s": node.get("video_duration"),  # not in the logged-out payload today: stays None
    }


def _walk(o):
    """Yield every dict in a JSON tree."""
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from _walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from _walk(v)


def _reels_in(tree):
    """First dict holding `edges` whose nodes have a `code`, plus its page_info."""
    for d in _walk(tree):
        edges = d.get("edges")
        if isinstance(edges, list) and edges and isinstance(edges[0], dict) \
                and "code" in (edges[0].get("node") or {}):
            info = d.get("page_info") or {}
            cursor = info.get("end_cursor") if info.get("has_next_page") else None
            return {"reels": [reel_from_node(e["node"]) for e in edges], "cursor": cursor}
    return {"reels": [], "cursor": None}


def parse_graphql_page(payload):
    return _reels_in(payload)


def parse_profile_page(html, username):
    trees = [json.loads(s) for s in HTML_JSON.findall(html) if "{" in s]
    out = {"followers": None, "reels": [], "cursor": None, "lsd": None, "doc_id": None}
    for t in trees:
        for d in _walk(t):
            if d.get("username") == username and d.get("follower_count") is not None:
                out["followers"] = d["follower_count"]
        if not out["reels"]:
            out.update(_reels_in(t))
    m = re.search(r'\["LSD",\[\],\{"token":"([^"]+)"', html)
    out["lsd"] = m and m.group(1)
    m = re.search(r'"queryID":"(\d+)","variables":\{"first":12,"username":"[^"]+"\},"queryName":"%s"' % QUERY, html)
    out["doc_id"] = m and m.group(1)
    return out


def check_page(status, final_url, html):
    if status == 404:
        raise NotFound(final_url)
    if status in (401, 429) or "/accounts/login" in final_url:
        raise Blocked(f"HTTP {status} {final_url}")
    if "polaris_clips_connection" not in html and "follower_count" not in html:
        raise Blocked("page has no reels data (login wall or changed layout)")


def fetch_reels(username, limit=30, session=None, pause=(3, 5)):
    """Return (followers, reels) for one public account. Raises Blocked/NotFound."""
    import random
    if session is None:
        from curl_cffi import requests  # only here, so the parse tests need no dependencies
        session = requests.Session(impersonate="chrome")
    s = session
    base = f"https://www.instagram.com/{username}/reels/"
    r = s.get(base, timeout=30)
    check_page(r.status_code, str(r.url), r.text)
    p = parse_profile_page(r.text, username)
    reels, cursor = p["reels"], p["cursor"]
    if cursor and len(reels) < limit and not (p["lsd"] and p["doc_id"]):
        raise Blocked("instagram layout changed: no lsd/doc_id")
    while cursor and len(reels) < limit and p["lsd"] and p["doc_id"]:
        time.sleep(random.uniform(*pause))
        r = s.post("https://www.instagram.com/api/graphql", timeout=30, data={
            "lsd": p["lsd"], "doc_id": p["doc_id"], "fb_api_req_friendly_name": QUERY,
            "variables": json.dumps({"first": 12, "after": cursor, "username": username}, separators=(",", ":")),
            "fb_api_caller_class": "RelayModern", "server_timestamps": "true"},
            headers={"X-FB-LSD": p["lsd"], "X-CSRFToken": s.cookies.get("csrftoken") or "",
                     "X-IG-App-ID": "936619743392459", "X-FB-Friendly-Name": QUERY,
                     "X-Requested-With": "XMLHttpRequest", "Referer": base, "Origin": "https://www.instagram.com"})
        check_page(r.status_code, str(r.url), r.text)
        more = parse_graphql_page(r.json())
        reels, cursor = reels + more["reels"], more["cursor"]
    return p["followers"], reels[:limit]
