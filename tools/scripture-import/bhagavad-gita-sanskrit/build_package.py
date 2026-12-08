#!/usr/bin/env python3
"""Build a draft-only Sanskrit Bhagavad Gita package from pinned Wikisource revisions.

This script reads revision text as data, never evaluates wikitext or page content, and
writes only the package JSON. It does not connect to or modify any application database.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
MANIFEST_PATH = HERE / "manifest.json"
DEFAULT_OUTPUT = HERE / "bhagavad-gita-sanskrit.draft.json"
API_URL = "https://sa.wikisource.org/w/api.php"
USER_AGENT = "VedaDharmaScriptureImport/1.0 (source-pinned local draft package)"

DEVANAGARI_DIGITS = "०१२३४५६७८९"
ASCII_DIGITS = "0123456789"
DIGIT_TRANSLATION = str.maketrans(DEVANAGARI_DIGITS, ASCII_DIGITS)
POEM_RE = re.compile(r"<poem\b[^>]*>(.*?)</poem\s*>", re.IGNORECASE | re.DOTALL)
NUMBER_MARKER_RE = re.compile(r"(॥\s*([०-९0-9]+)\s*-\s*([०-९0-9]+)\s*॥)")
DEVANAGARI_RE = re.compile(r"[\u0900-\u097f]")
WIKITEXT_MARKUP_RE = re.compile(r"'''|''|<[^>]+>|\[\[|\]\]|\{\{|\}\}")


def load_manifest() -> dict:
    return json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))


def fetch_revision(revision_id: int) -> tuple[str, str, str]:
    """Fetch one immutable revision using the official MediaWiki API."""
    params = {
        "action": "query",
        "prop": "revisions",
        "revids": str(revision_id),
        "rvprop": "ids|timestamp|content",
        "rvslots": "main",
        "format": "json",
        "formatversion": "2",
    }
    url = API_URL + "?" + urllib.parse.urlencode(params)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    last_error: Exception | None = None
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                payload = json.load(response)
            if "error" in payload:
                error = payload["error"]
                if error.get("code") in {"maxlag", "ratelimited"} and attempt < 5:
                    time.sleep(min(5 * (attempt + 1), 30))
                    continue
                raise RuntimeError(f"MediaWiki API error for revision {revision_id}: {error}")
            page = payload["query"]["pages"][0]
            revision = page["revisions"][0]
            if int(revision["revid"]) != revision_id:
                raise RuntimeError(f"Requested revision {revision_id}, received {revision.get('revid')}")
            source_text = revision["slots"]["main"]["content"]
            return page["title"], revision["timestamp"], source_text
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code not in {429, 500, 502, 503, 504} or attempt == 5:
                raise
            retry_after = exc.headers.get("Retry-After")
            delay = int(retry_after) if retry_after and retry_after.isdigit() else min(5 * (attempt + 1), 30)
            time.sleep(delay)
        except (urllib.error.URLError, TimeoutError) as exc:
            last_error = exc
            if attempt == 5:
                raise
            time.sleep(min(5 * (attempt + 1), 30))
    raise RuntimeError(f"Could not fetch revision {revision_id}: {last_error}")


def select_verse_lines(block_prefix: str, chapter_number: int, verse_number: int) -> str:
    """Select the contiguous Sanskrit verse lines immediately before a source marker.

    The wikitext poem wrapper, speaker labels, opening salutations, chapter prose,
    colophons, and commentary templates are excluded. Source line breaks do not always
    fall on danda boundaries, so contiguous plain Devanagari lines are retained through
    the marker. Verse codepoints and punctuation are copied without Unicode
    normalization, transliteration, or spelling changes.
    """
    lines = block_prefix.splitlines()
    last = len(lines) - 1
    while last >= 0 and not lines[last].strip():
        last -= 1
    if last < 0 or not DEVANAGARI_RE.search(lines[last]):
        raise ValueError(f"Chapter {chapter_number}, verse {verse_number}: no Sanskrit text before marker")

    selected = [lines[last]]
    cursor = last - 1
    while cursor >= 0:
        line = lines[cursor]
        if not line.strip() or not DEVANAGARI_RE.search(line):
            break
        # Do not absorb bold speaker labels or other wikitext into the verse record.
        # Some source stanzas wrap mid-pada, with no danda on those physical lines.
        if WIKITEXT_MARKUP_RE.search(line):
            break
        selected.append(line)
        cursor -= 1
    selected.reverse()
    text = "\n".join(selected)
    if WIKITEXT_MARKUP_RE.search(text):
        raise ValueError(f"Chapter {chapter_number}, verse {verse_number}: inline markup needs manual review")
    if not DEVANAGARI_RE.search(text):
        raise ValueError(f"Chapter {chapter_number}, verse {verse_number}: extracted text is empty")
    return text


def extract_verses(wikitext: str, chapter_number: int, source: dict, manifest: dict) -> list[dict]:
    verses: list[dict] = []
    source_reference = {
        "attribution": manifest["attribution"],
        "site": "Sanskrit Wikisource",
        "sourceTitle": source["sourceTitle"],
        "sourceRevisionId": source["revisionId"],
        "sourceRevisionTimestamp": source["revisionTimestamp"],
        "sourceUrl": f"https://sa.wikisource.org/w/index.php?oldid={source['revisionId']}",
        "indexTitle": manifest["index"]["title"],
        "indexRevisionId": manifest["index"]["revisionId"],
        "indexUrl": manifest["index"]["url"],
    }
    license_data = copy.deepcopy(manifest["license"])

    for block_match in POEM_RE.finditer(wikitext):
        block = block_match.group(1)
        markers = list(NUMBER_MARKER_RE.finditer(block))
        if not markers:
            continue
        if len(markers) != 1:
            raise ValueError(f"Chapter {chapter_number}: poem block contains {len(markers)} numbered markers")
        marker = markers[0]
        if block[marker.end():].strip():
            raise ValueError(f"Chapter {chapter_number}: numbered marker is not at the end of its poem block")
        marked_chapter = int(marker.group(2).translate(DIGIT_TRANSLATION))
        verse_number = int(marker.group(3).translate(DIGIT_TRANSLATION))
        if marked_chapter != chapter_number:
            raise ValueError(
                f"Chapter {chapter_number}: source marker names chapter {marked_chapter}, verse {verse_number}"
            )
        verse_text = select_verse_lines(block[:marker.start()], chapter_number, verse_number)
        verses.append({
            "sourceOrder": len(verses) + 1,
            "chapterNumber": chapter_number,
            "verseNumber": verse_number,
            "sourceNumbering": marker.group(1),
            "textDevanagari": verse_text,
            "attribution": manifest["attribution"],
            "sourceReference": copy.deepcopy(source_reference),
            "license": copy.deepcopy(license_data),
            "status": "draft",
            "published": False,
            "publiclyVisible": False,
            "reviewStatus": "requires_master_admin_review",
        })
    if not verses:
        raise ValueError(f"Chapter {chapter_number}: no numbered Sanskrit verses found")
    return verses


def build_package(manifest: dict, pause_seconds: float = 1.5) -> dict:
    index_timestamp = manifest["index"]["revisionTimestamp"]
    if len(manifest["chapters"]) != 18:
        raise ValueError("Manifest must contain the 18 chapters linked by the pinned index")

    chapters = []
    for index, source in enumerate(manifest["chapters"]):
        if index:
            time.sleep(pause_seconds)
        source_title, source_timestamp, wikitext = fetch_revision(source["revisionId"])
        if source_title != source["sourceTitle"]:
            raise ValueError(
                f"Revision {source['revisionId']} resolves to {source_title!r}, expected {source['sourceTitle']!r}"
            )
        if source_timestamp != source["revisionTimestamp"]:
            raise ValueError(f"Revision timestamp mismatch for {source_title}")
        if source_timestamp > index_timestamp:
            raise ValueError(f"Chapter source revision {source['revisionId']} is later than the pinned index")

        verses = extract_verses(wikitext, source["chapterNumber"], source, manifest)
        chapters.append({
            "chapterNumber": source["chapterNumber"],
            "titleDevanagari": source["titleDevanagari"],
            "verseCount": len(verses),
            "attribution": manifest["attribution"],
            "sourceReference": {
                "attribution": manifest["attribution"],
                "site": "Sanskrit Wikisource",
                "indexLinkedTitle": source["indexLinkedTitle"],
                "sourceTitle": source["sourceTitle"],
                "sourceRevisionId": source["revisionId"],
                "sourceRevisionTimestamp": source["revisionTimestamp"],
                "sourceUrl": f"https://sa.wikisource.org/w/index.php?oldid={source['revisionId']}",
                "indexTitle": manifest["index"]["title"],
                "indexRevisionId": manifest["index"]["revisionId"],
                "indexUrl": manifest["index"]["url"],
            },
            "license": copy.deepcopy(manifest["license"]),
            "status": "draft",
            "published": False,
            "publiclyVisible": False,
            "reviewStatus": "requires_master_admin_review",
            "verses": verses,
        })

    return {
        "schemaVersion": "veda-dharma.scripture-import.v1",
        "corpus": {
            "id": "bhagavad-gita-sanskrit-wikisource-407843",
            "titleDevanagari": "भगवद्गीता",
            "language": "Sanskrit",
            "script": "Devanagari",
            "contentScope": "Original Sanskrit verse text only",
            "chapterCount": len(chapters),
            "verseCount": sum(chapter["verseCount"] for chapter in chapters),
            "status": "draft",
            "published": False,
            "publiclyVisible": False,
            "reviewStatus": "requires_master_admin_review",
            "transliteration": {
                "included": False,
                "method": None,
                "reason": "No locally available deterministic IAST transliteration package was found and tested; no transliteration is included.",
            },
        },
        "attribution": manifest["attribution"],
        "license": copy.deepcopy(manifest["license"]),
        "sourceIndex": copy.deepcopy(manifest["index"]),
        "snapshotTimestamp": manifest["snapshotTimestamp"],
        "chapters": chapters,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="Output JSON path (defaults to this package folder)")
    parser.add_argument("--pause", type=float, default=1.5, help="Seconds between Wikisource API requests")
    args = parser.parse_args()
    if args.pause < 0:
        parser.error("--pause must be non-negative")

    manifest = load_manifest()
    package = build_package(manifest, pause_seconds=args.pause)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(package, ensure_ascii=False, indent=2) + "\n"
    args.output.write_text(serialized, encoding="utf-8")
    digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()
    print(
        f"Wrote draft package: {args.output} "
        f"({package['corpus']['chapterCount']} chapters, {package['corpus']['verseCount']} source-numbered verses; sha256 {digest})"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
