# Bhagavad Gita Sanskrit draft import package

This folder contains an isolated, data-driven draft package for the original Sanskrit Bhagavad Gita verse text only. It does not load, update, or delete any Veda Dharma database records and is not wired into runtime seeding or application startup.

## Source and attribution

The chapter hierarchy follows Sanskrit Wikisource's [Bhagavad Gita index at revision 407843](https://sa.wikisource.org/w/index.php?oldid=407843). Each chapter and verse carries its own source-page title, immutable source revision ID, timestamp, revision URL, and attribution to **Sanskrit Wikisource contributors**. Chapter-page revisions were pinned to the latest revisions available at or before the index revision's timestamp (2025-03-24 04:47:55 UTC). Chapter 16's index link is an older redirect; the package follows that Wikisource redirect to `भगवद्गीता/दैवासुरसम्पद्विभागयोगः` and records the resolved page revision.

The official Wikisource MediaWiki API's `rightsinfo` response identifies the site license as **Creative Commons Attribution-Share Alike 4.0** and links to the [CC BY-SA 4.0 deed](https://creativecommons.org/licenses/by-sa/4.0/). The item metadata records `CC-BY-SA-4.0`, this license URL, and a notice that other conditions may apply. This site-level license indicator is not item-specific rights clearance; Master Admin review is required before any publication.

The chapter source pages also contain commentaries and other material. The builder extracts only numbered text blocks inside source `<poem>` tags; it does not import or evaluate commentary templates, linked or external translations, meanings, or theological descriptions. The selected source-number label is stored separately and verbatim, preserving its printed digits and spacing. Verse order and verse numbers are taken from the pinned source, not from assumed standard counts.

## Transliteration

No locally available deterministic IAST transliteration package was found and tested, so IAST is omitted. The script does not hand-transliterate or normalize Sanskrit codepoints.

## Publication safeguards

Every chapter and verse is marked `draft`, `published: false`, `publiclyVisible: false`, and `reviewStatus: "requires_master_admin_review"`. This is a standalone JSON package only. The builder has no database connector, no auto-seed hook, and no publish operation. Do not publish until a Master Admin reviews the text and the applicable item-level rights.

## Rebuild and test

From the repository root, rebuild this package from the immutable source revisions using the official MediaWiki API:

```bash
python3 tools/scripture-import/bhagavad-gita-sanskrit/build_package.py
```

The command overwrites only `bhagavad-gita-sanskrit.draft.json` in this folder. It never contacts the application database. To run the offline package and attribution checks without network access:

```bash
python3 -m unittest discover -s tools/scripture-import/bhagavad-gita-sanskrit -p 'test_*.py' -v
```

The tests derive chapter and verse totals from the package; they do not assert conventional per-chapter counts.
