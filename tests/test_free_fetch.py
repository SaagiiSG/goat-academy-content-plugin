import os, sys, types, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "skills", "goat-viral-format", "scripts"))
from free_fetch import _post, is_block_error, scan, scan_tiktok, tiktok_followers
from ig_reels import Blocked, NotFound

NOSLEEP = lambda s: None


class FreeFetch(unittest.TestCase):
    def test_tiktok_followers(self):
        self.assertEqual(tiktok_followers([{"authorStats": {"followerCount": 6953}}]), 6953)
        self.assertIsNone(tiktok_followers([]))

    def test_tiktok_post_thumb_from_raw_cover(self):
        raw = {"1": {"id": "1", "video": {"cover": "https://x/c.jpg"}}}  # id -> raw item, built in scan_tiktok
        self.assertEqual(_post({"id": "1", "url": "u"}, raw)["thumb"], "https://x/c.jpg")
        self.assertIsNone(_post({"id": "2", "url": "u"}, raw)["thumb"])

    def test_tiktok_pinned_from_raw_item(self):
        raw = {"1": {"id": "1", "isPinnedItem": True}, "2": {"id": "2", "isPinnedItem": False}, "3": {"id": "3"}}
        self.assertIs(_post({"id": "1"}, raw)["pinned"], True)
        self.assertIs(_post({"id": "2"}, raw)["pinned"], False)
        self.assertIs(_post({"id": "3"}, raw)["pinned"], False)
        self.assertIsNone(_post({"id": "9"}, raw)["pinned"])  # unmatched: unknown
        self.assertIsNone(_post({"id": "1"})["pinned"])

    def test_max_accounts_is_capped_whatever_is_passed(self):
        ok = lambda acc, limit: (10, [])
        accs = [f"a{i}" for i in range(30)]
        r = scan("instagram", accs, max_accounts=99, scanner=ok, sleep=NOSLEEP)
        self.assertEqual(len(r["accounts"]), 17)
        self.assertEqual(r["not_scanned"], accs[17:])
        self.assertEqual(len(scan("tiktok", accs, max_accounts=99, scanner=ok, sleep=NOSLEEP)["accounts"]), 25)
        self.assertEqual(len(scan("tiktok", accs, max_accounts=5, scanner=ok, sleep=NOSLEEP)["accounts"]), 5)

    def test_three_errors_in_a_row_count_as_a_block(self):
        def fake(acc, limit):
            if acc in ("b", "c", "d"):
                raise ValueError("Unable to extract")
            return 10, []
        r = scan("tiktok", ["a", "b", "c", "d", "e", "f"], scanner=fake, sleep=NOSLEEP)
        self.assertEqual(r["stopped"], "tiktok blocked at @d (3 errors in a row)")
        self.assertEqual(r["not_scanned"], ["e", "f"])
        self.assertEqual([e["account"] for e in r["errors"]], ["b", "c", "d"])
        self.assertEqual([a["account"] for a in r["accounts"]], ["a"])

    def test_errors_broken_by_a_read_or_not_found_do_not_block(self):
        def fake(acc, limit):
            if acc.startswith("x"):
                raise ValueError("boom")
            if acc == "nf":
                raise NotFound(acc)
            return 10, []
        r = scan("tiktok", ["x1", "x2", "ok", "x3", "x4", "nf", "x5", "x6", "big"], scanner=fake, sleep=NOSLEEP)
        self.assertIsNone(r["stopped"])
        self.assertEqual(len(r["errors"]), 7)

    def test_block_words(self):
        self.assertTrue(is_block_error("HTTP Error 429: Too Many Requests"))
        self.assertTrue(is_block_error("Captcha required"))
        self.assertFalse(is_block_error("Unable to extract secondary user ID"))

    def test_scan_stops_at_first_block_and_keeps_what_it_read(self):
        def fake(acc, limit):
            if acc == "c":
                raise Blocked("429")
            return 5000, [{"url": acc, "views": 1, "date": "2026-11-01", "pinned": False}]
        r = scan("instagram", ["a", "b", "c", "d"], scanner=fake, sleep=NOSLEEP)
        self.assertEqual([a["account"] for a in r["accounts"]], ["a", "b"])
        self.assertIn("@c", r["stopped"])
        self.assertIn("d", r["not_scanned"])

    def test_max_accounts_and_big_accounts(self):
        def fake(acc, limit):
            return (200000 if acc == "b" else 10, [])
        r = scan("tiktok", ["a", "b", "c"], max_accounts=2, scanner=fake, sleep=NOSLEEP)
        self.assertEqual(r["not_scanned"], ["c"])
        self.assertEqual([x["account"] for x in r["skipped_big"]], ["b"])
        self.assertEqual([a["account"] for a in r["accounts"]], ["a"])

    def test_not_found_and_other_errors_continue(self):
        def fake(acc, limit):
            if acc == "a":
                raise NotFound("a")
            if acc == "b":
                raise ValueError("boom")
            return None, []
        r = scan("instagram", ["a", "b", "c"], scanner=fake, sleep=NOSLEEP)
        self.assertEqual([e["account"] for e in r["errors"]], ["a", "b"])
        self.assertEqual([a["account"] for a in r["accounts"]], ["c"])
        self.assertIsNone(r["accounts"][0]["followers"])
        self.assertIsNone(r["stopped"])

    def test_tiktok_unreadable_account_is_not_found_not_a_block(self):
        class Y:  # stands in for yt_dlp.YoutubeDL
            def __init__(self, *a, **k): pass
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def extract_info(self, *a, **k): raise Exception("ERROR: [TikTok] x: Unable to extract secondary user ID")
        mods = {"yt_dlp": types.ModuleType("yt_dlp"), "yt_dlp.extractor": types.ModuleType("yt_dlp.extractor"),
                "yt_dlp.extractor.tiktok": types.ModuleType("yt_dlp.extractor.tiktok")}
        mods["yt_dlp"].YoutubeDL = Y
        mods["yt_dlp"].extractor = mods["yt_dlp.extractor"]
        mods["yt_dlp.extractor"].tiktok = mods["yt_dlp.extractor.tiktok"]
        mods["yt_dlp.extractor.tiktok"].TikTokBaseIE = type("B", (), {"_parse_aweme_video_web": lambda self, d: d})
        saved = {k: sys.modules.get(k) for k in mods}
        sys.modules.update(mods)
        try:
            r = scan("tiktok", ["a", "b", "c", "d"], scanner=scan_tiktok, sleep=NOSLEEP)
        finally:
            for k, v in saved.items():
                sys.modules.pop(k) if v is None else sys.modules.__setitem__(k, v)
        self.assertIsNone(r["stopped"])
        self.assertEqual([e["account"] for e in r["errors"]], ["a", "b", "c", "d"])


if __name__ == "__main__":
    unittest.main()
