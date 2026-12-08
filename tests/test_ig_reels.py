import json, os, sys, unittest
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "skills", "goat-viral-format", "scripts"))
from ig_reels import Blocked, NotFound, check_page, date_from_pk, parse_graphql_page, parse_profile_page

HANDLE = "natgeo"
FIX1 = open(os.path.join(HERE, "fixtures", "ig_reels_page1.html"), encoding="utf-8").read()
FIX2 = json.load(open(os.path.join(HERE, "fixtures", "ig_reels_page2.json"), encoding="utf-8"))


class IgReels(unittest.TestCase):
    def test_page1(self):
        p = parse_profile_page(FIX1, HANDLE)
        self.assertIsInstance(p["followers"], int)
        self.assertEqual(len(p["reels"]), 3)
        self.assertTrue(p["cursor"] and p["lsd"] and p["doc_id"])
        self.assertEqual(sum(r["pinned"] for r in p["reels"]), 1)
        self.assertTrue(p["reels"][0]["url"].startswith("https://www.instagram.com/reel/"))

    def test_page1_other_handle_has_no_followers(self):
        self.assertIsNone(parse_profile_page(FIX1, "someoneelse")["followers"])

    def test_thumb_is_display_uri(self):
        p = parse_profile_page(FIX1, HANDLE)
        self.assertTrue(all("thumb" in r for r in p["reels"]))
        self.assertTrue(any(r["thumb"] for r in p["reels"]))

    def test_page2(self):
        p = parse_graphql_page(FIX2)
        self.assertEqual(len(p["reels"]), 3)
        self.assertTrue(p["cursor"])
        self.assertRegex(p["reels"][0]["date"], r"^\d{4}-\d{2}-\d{2}$")

    def test_date_from_pk(self):
        self.assertEqual(date_from_pk("4034551167039045632"), "2026-11-20")

    def test_blocked_page(self):
        with self.assertRaises(Blocked):
            check_page(200, "https://www.instagram.com/accounts/login/?next=x", "<html>")
        with self.assertRaises(Blocked):
            check_page(429, "https://www.instagram.com/x/reels/", "")
        with self.assertRaises(Blocked):
            check_page(200, "https://www.instagram.com/x/reels/", "<html>nothing here</html>")
        with self.assertRaises(NotFound):
            check_page(404, "https://www.instagram.com/x/reels/", "")

    def test_cursor_without_lsd_is_blocked(self):
        from ig_reels import fetch_reels
        html = FIX1.replace("\"LSD\"", "\"XSD\"")
        class R: status_code, url, text = 200, "https://www.instagram.com/natgeo/reels/", html
        class S:
            def get(self, *a, **k): return R
        with self.assertRaises(Blocked):
            fetch_reels(HANDLE, limit=30, session=S())


if __name__ == "__main__":
    unittest.main()
