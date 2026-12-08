import json
import re
import sys
import unittest
from pathlib import Path


HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from build_package import select_verse_lines

PACKAGE_PATH = HERE / "bhagavad-gita-sanskrit.draft.json"
DIGIT_MAP = str.maketrans("०१२३४५६७८९", "0123456789")
MARKER_RE = re.compile(r"^॥\s*([०-९0-9]+)\s*-\s*([०-९0-9]+)\s*॥$")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097f]")


class BhagavadGitaDraftPackageTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not PACKAGE_PATH.exists():
            raise RuntimeError(f"Draft package not found: {PACKAGE_PATH}; run build_package.py first")
        cls.package = json.loads(PACKAGE_PATH.read_text(encoding="utf-8"))

    def test_multiline_verse_keeps_source_lines_without_danda_endings(self):
        source_prefix = (
            "\nप्रयाणकाले मनसाचलेन\n"
            "भक्त्या युक्तो योगबलेन चैव ।\n"
            "भ्रुवोर्मध्ये प्राणमावेश्य सम्यक्\n"
            "स तं परं पुरुषमुपैति दिव्यम् "
        )
        expected = (
            "प्रयाणकाले मनसाचलेन\n"
            "भक्त्या युक्तो योगबलेन चैव ।\n"
            "भ्रुवोर्मध्ये प्राणमावेश्य सम्यक्\n"
            "स तं परं पुरुषमुपैति दिव्यम् "
        )
        self.assertEqual(select_verse_lines(source_prefix, 8, 10), expected)

    def test_exactly_eighteen_indexed_chapters_in_source_order(self):
        chapters = self.package["chapters"]
        self.assertEqual(len(chapters), 18)
        self.assertEqual([item["chapterNumber"] for item in chapters], list(range(1, 19)))
        self.assertEqual(self.package["corpus"]["chapterCount"], 18)
        self.assertEqual(self.package["sourceIndex"]["revisionId"], 407843)

    def test_verse_totals_are_derived_and_source_numbered(self):
        chapters = self.package["chapters"]
        derived_total = 0
        for chapter in chapters:
            verses = chapter["verses"]
            self.assertTrue(verses, f"Chapter {chapter['chapterNumber']} has no source-numbered verses")
            self.assertEqual(chapter["verseCount"], len(verses))
            derived_total += len(verses)
            source_order = []
            for ordinal, verse in enumerate(verses, start=1):
                self.assertEqual(verse["sourceOrder"], ordinal)
                self.assertEqual(verse["chapterNumber"], chapter["chapterNumber"])
                match = MARKER_RE.fullmatch(verse["sourceNumbering"])
                self.assertIsNotNone(match, verse["sourceNumbering"])
                marked_chapter = int(match.group(1).translate(DIGIT_MAP))
                marked_verse = int(match.group(2).translate(DIGIT_MAP))
                self.assertEqual(marked_chapter, verse["chapterNumber"])
                self.assertEqual(marked_verse, verse["verseNumber"])
                source_order.append(marked_verse)
                self.assertTrue(verse["textDevanagari"].strip())
                self.assertRegex(verse["textDevanagari"], DEVANAGARI_RE)
                self.assertNotRegex(verse["textDevanagari"], r"[A-Za-z]")
            self.assertEqual([v["verseNumber"] for v in verses], source_order)
        self.assertEqual(self.package["corpus"]["verseCount"], derived_total)

    def test_every_chapter_and_verse_is_unpublished_and_requires_review(self):
        items = []
        for chapter in self.package["chapters"]:
            items.append(chapter)
            items.extend(chapter["verses"])
        for item in items:
            self.assertEqual(item["status"], "draft")
            self.assertIs(item["published"], False)
            self.assertIs(item["publiclyVisible"], False)
            self.assertEqual(item["reviewStatus"], "requires_master_admin_review")

    def test_attribution_license_and_source_revision_exist_on_each_item(self):
        expected_spdx = "CC-BY-SA-4.0"
        expected_license_url = "https://creativecommons.org/licenses/by-sa/4.0/"
        self.assertEqual(self.package["license"]["spdxId"], expected_spdx)
        self.assertEqual(self.package["license"]["url"], expected_license_url)
        self.assertIn("other conditions may apply", self.package["license"]["additionalConditionsNotice"])
        for chapter in self.package["chapters"]:
            items = [chapter, *chapter["verses"]]
            for item in items:
                self.assertEqual(item["attribution"], "Sanskrit Wikisource contributors")
                self.assertEqual(item["license"]["spdxId"], expected_spdx)
                self.assertEqual(item["license"]["url"], expected_license_url)
                source = item["sourceReference"]
                self.assertEqual(source["site"], "Sanskrit Wikisource")
                self.assertEqual(source["sourceRevisionId"], chapter["sourceReference"]["sourceRevisionId"])
                self.assertIn(f"oldid={source['sourceRevisionId']}", source["sourceUrl"])
                self.assertEqual(source["indexRevisionId"], 407843)

    def test_no_translation_commentary_meaning_or_unverified_iast_fields(self):
        self.assertIs(self.package["corpus"]["transliteration"]["included"], False)
        forbidden = {"translation", "commentary", "meaning", "bhavartha", "padachheda", "transliterationIAST"}

        def walk(value, trail="root"):
            if isinstance(value, dict):
                for key, child in value.items():
                    self.assertNotIn(key, forbidden, f"Forbidden content field {trail}.{key}")
                    walk(child, f"{trail}.{key}")
            elif isinstance(value, list):
                for index, child in enumerate(value):
                    walk(child, f"{trail}[{index}]")

        walk(self.package)


if __name__ == "__main__":
    unittest.main()
