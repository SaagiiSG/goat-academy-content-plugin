import os, sys, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "skills", "goat-viral-format", "scripts"))
from free_fetch import _post, is_block_error, scan, tiktok_followers
from ig_reels import Blocked, NotFound

NOSLEEP = lambda s: None


class FreeFetch(unittest.TestCase):
    def test_tiktok_followers(self):
        self.assertEqual(tiktok_followers([{"authorStats": {"followerCount": 6953}}]), 6953)
        self.assertIsNone(tiktok_followers([]))

    def test_tiktok_post_thumb_from_raw_cover(self):
        raw = {"1": "https://x/c.jpg"}  # id -> video.cover, built in scan_tiktok
        self.assertEqual(_post({"id": "1", "url": "u"}, raw)["thumb"], "https://x/c.jpg")
        self.assertIsNone(_post({"id": "2", "url": "u"}, raw)["thumb"])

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


if __name__ == "__main__":
    unittest.main()
