# /// script
# requires-python = ">=3.10"
# dependencies = ["yt-dlp[default,curl-cffi]", "curl_cffi>=0.10,<0.18"]
# ///
"""GOAT Academy free scanner: reads recent posts of small accounts, no paid tools.

The free stack (nothing here costs money or needs a login):
    TikTok    -> yt-dlp (open source), logged out.
    Instagram -> ig_reels.py in this folder: the logged-out Reels page, read with curl_cffi.
No paid scrapers, no cookies or sessions from any browser.
At most 25 TikTok / 17 Instagram accounts per run (clamped here, whatever --max-accounts says),
4-8 seconds apart. The run stops at the FIRST block (429, captcha, login wall, or 3 errors in a
row) and keeps everything it already read.
A missing number is null, never a guess. score.js is the only scorer:

    uv run free_fetch.py scan tiktok acc1 acc2 --out raw.json
    node score.js raw.json --out scored.json
"""
import argparse, json, random, sys, time
from datetime import datetime, timezone

from ig_reels import Blocked, NotFound  # ig_reels has no top-level third-party imports

BLOCK_WORDS = ("429", "too many requests", "captcha", "rate limit", "blocked", "login required")
MAX_ACCOUNTS = {"tiktok": 25, "instagram": 17}  # per run, whatever is passed; Instagram blocked at 18 in the 2026-12-08 check
ERRORS_IN_A_ROW = 3  # a soft block: the platform answers, but nothing reads


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def is_block_error(msg):
    m = str(msg).lower()
    return any(w in m for w in BLOCK_WORDS)


def tiktok_followers(raw_items):
    for r in raw_items:
        n = (r.get("authorStats") or {}).get("followerCount")
        if n is not None:
            return n
    return None


def _post(e, raw_by_id=None):
    ts = e.get("timestamp")
    item = (raw_by_id or {}).get(str(e.get("id")))  # None when no raw item matches
    return {
        "url": e.get("webpage_url") or e.get("url"),
        "views": e.get("view_count"), "likes": e.get("like_count"), "comments": e.get("comment_count"),
        "date": datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%d") if ts else None,
        "pinned": None if item is None else bool(item.get("isPinnedItem")),  # score.js reads None as not pinned
        "caption": (e.get("description") or e.get("title") or "")[:300],
        "thumb": None if item is None else (item.get("video") or {}).get("cover"),
        "duration_s": e.get("duration"),
    }


def scan_tiktok(username, limit):
    import yt_dlp
    from yt_dlp.extractor import tiktok
    raw = []
    orig = tiktok.TikTokBaseIE._parse_aweme_video_web

    def spy(self, data, *a, **k):  # yt-dlp drops authorStats; keep the raw item to read followers
        raw.append(data)
        return orig(self, data, *a, **k)

    tiktok.TikTokBaseIE._parse_aweme_video_web = spy
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "extract_flat": True, "playlistend": limit}) as y:
            info = y.extract_info(f"https://www.tiktok.com/@{username.lstrip('@')}", download=False)
    except Exception as e:
        if is_block_error(e):
            raise Blocked(str(e)[:200])
        if "Unable to extract secondary user ID" in str(e):  # private, missing or embed-closed: not a block
            raise NotFound(username)
        raise
    finally:
        tiktok.TikTokBaseIE._parse_aweme_video_web = orig
    raw_by_id = {str(r.get("id")): r for r in raw if isinstance(r, dict)}
    posts = [_post(e, raw_by_id) for e in (info or {}).get("entries") or [] if e][:limit]
    return tiktok_followers([r for r in raw if isinstance(r, dict)]), posts


def scan_instagram(username, limit):
    from ig_reels import fetch_reels
    return fetch_reels(username.lstrip("@"), limit)


def scan(platform, accounts, limit=30, max_accounts=25, max_followers=100000, scanner=None, sleep=time.sleep):
    scanner = scanner or (scan_tiktok if platform == "tiktok" else scan_instagram)
    max_accounts = min(max_accounts, MAX_ACCOUNTS[platform])
    in_a_row = 0
    out = {"platform": platform, "fetched_at": datetime.now(timezone.utc).isoformat(), "stopped": None,
           "errors": [], "skipped_big": [], "not_scanned": list(accounts[max_accounts:]), "accounts": []}
    for i, acc in enumerate(accounts[:max_accounts]):
        if i:
            sleep(random.uniform(4, 8))
        acc = acc.lstrip("@")
        try:
            followers, posts = scanner(acc, limit)
        except Blocked:
            out["stopped"] = f"{platform} blocked at @{acc}"
            out["not_scanned"] = list(accounts[i + 1:])
            break
        except NotFound:
            in_a_row = 0
            out["errors"].append({"account": acc, "error": "not found"})
            continue
        except Exception as e:  # a changed page must never crash the run
            out["errors"].append({"account": acc, "error": f"{type(e).__name__}: {e}"[:300]})
            in_a_row += 1
            if in_a_row >= ERRORS_IN_A_ROW:
                out["stopped"] = f"{platform} blocked at @{acc} ({ERRORS_IN_A_ROW} errors in a row)"
                out["not_scanned"] = list(accounts[i + 1:])
                break
            continue
        in_a_row = 0
        if followers is not None and followers > max_followers:
            out["skipped_big"].append({"account": acc, "followers": followers})
            continue
        out["accounts"].append({"platform": platform, "account": acc, "followers": followers, "posts": posts})
        log(f"ok @{acc}: {len(posts)} posts, followers {followers}")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("scan", help="read recent posts of accounts")
    s.add_argument("platform", choices=["tiktok", "instagram"])
    s.add_argument("accounts", nargs="+")
    s.add_argument("--limit", type=int, default=30)
    s.add_argument("--max-accounts", type=int, default=25)
    s.add_argument("--max-followers", type=int, default=100_000)
    s.add_argument("--out", required=True)
    a = ap.parse_args()
    r = scan(a.platform, a.accounts, a.limit, a.max_accounts, a.max_followers)
    json.dump(r, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    print(f"{len(r['accounts'])} scanned, {len(r['skipped_big'])} too big, {len(r['errors'])} errors, "
          f"{len(r['not_scanned'])} not scanned" + (f", STOPPED: {r['stopped']}" if r["stopped"] else "") + f" -> {a.out}")


if __name__ == "__main__":
    main()
