import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  X,
} from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import ShlokaCard from '../components/domain/ShlokaCard.jsx';
import { contentService } from '../services/contentService.js';
import { authService } from '../services/authService.js';
import { useTranslation } from '../i18n/index.js';

const getResponseData = (response) => response?.data ?? response ?? {};
const getPayload = (response) => {
  const envelope = getResponseData(response);
  return envelope?.data ?? envelope;
};
const getVerseKey = (verse) => `${verse?.scriptureSlug}:${verse?.chapterNumber}:${verse?.verseNumber}`;
const SCRIPTURE_CLASSIFICATIONS = ['Rigveda', 'Yajurveda', 'Samaveda', 'Atharvaveda', 'Upanishad', 'BhagavadGita', 'Ramayana', 'Mahabharata', 'Purana', 'DharmaShastra', 'Itihasa', 'Smriti', 'Agama', 'Darshana', 'Other'];

export default function ScriptureLibraryPage() {
  const { l } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [scriptures, setScriptures] = useState([]);
  const [activeDetail, setActiveDetail] = useState(null);
  const traditionFilter = searchParams.get('tradition') || 'All';
  const classificationFilter = searchParams.get('classification') || 'All';
  const selectedChapter = searchParams.get('chapter') || '';
  const query = searchParams.get('q') || '';
  const selectedVerseParam = searchParams.get('verse') || '';
  const [searchResults, setSearchResults] = useState([]);
  const [relatedVerses, setRelatedVerses] = useState([]);
  const [bookmarked, setBookmarked] = useState({});
  const [readingHistory, setReadingHistory] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [scripturesState, setScripturesState] = useState({ loading: true, error: '' });
  const [detailState, setDetailState] = useState({ loading: false, error: '' });
  const [searchState, setSearchState] = useState({ loading: false, error: '' });

  const selectedSlug = searchParams.get('selected') || '';
  const selectedVerseKey = selectedVerseParam && selectedSlug
    ? `${selectedSlug}:${selectedChapter || 1}:${selectedVerseParam}`
    : null;
  const updateParams = (updates, options = {}) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined || value === null || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    setSearchParams(next, options);
  };

  useEffect(() => {
    let cancelled = false;
    setScripturesState({ loading: true, error: '' });
    contentService
      .getScriptures()
      .then((res) => {
        if (!cancelled) setScriptures(getPayload(res) || []);
      })
      .catch(() => {
        if (!cancelled) setScripturesState({ loading: false, error: 'Unable to load the scripture library right now.' });
      })
      .finally(() => {
        if (!cancelled) setScripturesState((state) => ({ ...state, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedSlug && scriptures.length) updateParams({ selected: scriptures[0].slug }, { replace: true });
  }, [scriptures, selectedSlug]);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([authService.getBookmarks(), authService.getReadingHistory()]).then(([profileResult, historyResult]) => {
      if (cancelled) return;
      if (profileResult.status === 'fulfilled') {
        const payload = getPayload(profileResult.value);
        const keys = payload?.shlokas || [];
        setBookmarked(Object.fromEntries(keys.map((key) => [key, true])));
      }
      if (historyResult.status === 'fulfilled') {
        const payload = getPayload(historyResult.value);
        setReadingHistory(Array.isArray(payload) ? payload : []);
      }
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setActiveDetail(null);
    setDetailState({ loading: true, error: '' });
    if (!selectedSlug) { setDetailState({ loading: false, error: '' }); return undefined; }
    contentService
      .getScriptureBySlug(selectedSlug)
      .then((res) => {
        if (cancelled) return;
        const detail = getPayload(res);
        setActiveDetail(detail);
        const availableChapters = detail?.scripture?.chapters || [];
        const chapterFromUrl = searchParams.get('chapter');
        const chapterIsValid = availableChapters.some((chapter) => String(chapter.number) === String(chapterFromUrl));
        const firstChapter = chapterIsValid ? chapterFromUrl : availableChapters[0]?.number;
        if (firstChapter && !chapterIsValid) updateParams({ chapter: firstChapter, verse: null }, { replace: true });
      })
      .catch(() => {
        if (!cancelled) setDetailState({ loading: false, error: 'Unable to load this scripture right now.' });
      })
      .finally(() => {
        if (!cancelled) setDetailState((state) => ({ ...state, loading: false }));
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSlug]);

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (trimmedQuery.length < 2 || !contentService.searchContent) {
      setSearchResults([]);
      setSearchState({ loading: false, error: '' });
      return undefined;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      setSearchState({ loading: true, error: '' });
      contentService
        .searchContent({
          q: trimmedQuery,
          type: 'verse',
          scriptureSlug: selectedSlug,
          chapterNumber: selectedChapter || undefined,
        })
        .then((res) => {
          if (!cancelled) setSearchResults(getPayload(res).results || []);
        })
        .catch(() => {
          if (!cancelled) setSearchState({ loading: false, error: 'Verse search is temporarily unavailable.' });
        })
        .finally(() => {
          if (!cancelled) setSearchState((state) => ({ ...state, loading: false }));
        });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, selectedSlug, selectedChapter]);

  useEffect(() => {
    if (!selectedSlug || !selectedChapter) return;
    Promise.resolve(contentService.recordReading({ scriptureSlug: selectedSlug, chapterNumber: Number(selectedChapter), ...(selectedVerseParam ? { verseNumber: Number(selectedVerseParam) } : {}) }))
      .then((response) => {
        const payload = getPayload(response);
        const history = Array.isArray(payload) ? payload : [];
        if (history.length) setReadingHistory(history);
      })
      .catch(() => {});
  }, [selectedSlug, selectedChapter, selectedVerseParam]);

  useEffect(() => {
    if (!selectedVerseKey || !contentService.getRelatedShlokas) { setRelatedVerses([]); return; }
    let cancelled = false;
    contentService.getRelatedShlokas(selectedVerseKey)
      .then((response) => { if (!cancelled) { const payload = getPayload(response); setRelatedVerses(Array.isArray(payload) ? payload : []); } })
      .catch(() => { if (!cancelled) setRelatedVerses([]); });
    return () => { cancelled = true; };
  }, [selectedVerseKey]);

  const traditions = ['All', 'Shruti', 'Smriti', 'Itihasa', 'Purana', 'Agama', 'Darshana'];
  const filteredScriptures = useMemo(
    () => scriptures.filter((scripture) => (traditionFilter === 'All' || scripture.tradition === traditionFilter) && (classificationFilter === 'All' || scripture.classification === classificationFilter)),
    [scriptures, traditionFilter, classificationFilter],
  );
  const chapters = activeDetail?.scripture?.chapters || [];
  const currentChapterIndex = chapters.findIndex((chapter) => String(chapter.number) === String(selectedChapter));
  const displayedShlokas = useMemo(() => {
    const verses = activeDetail?.shlokas || [];
    return selectedChapter ? verses.filter((verse) => String(verse.chapterNumber) === String(selectedChapter)) : verses;
  }, [activeDetail, selectedChapter]);
  const selectedSearchResult = searchResults.find((result) => getVerseKey(result) === selectedVerseKey);

  useEffect(() => {
    if (!selectedVerseKey || !displayedShlokas.some((verse) => getVerseKey(verse) === selectedVerseKey)) return;
    requestAnimationFrame(() => document.getElementById(`verse-${selectedVerseKey}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  }, [selectedVerseKey, displayedShlokas]);

  const openLocation = (scriptureSlug, chapterNumber, verseNumber) => {
    updateParams({ selected: scriptureSlug, chapter: chapterNumber || null, verse: verseNumber || null });
  };

  const selectSearchResult = (result) => {
    const resultSlug = result.scriptureSlug || selectedSlug;
    const key = `${resultSlug}:${result.chapterNumber}:${result.verseNumber}`;
    updateParams({ selected: resultSlug, chapter: result.chapterNumber, verse: result.verseNumber });
    const matchingVerse = displayedShlokas.find((verse) => getVerseKey(verse) === key);
    if (matchingVerse) {
      document.getElementById(`verse-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const moveVerse = (direction) => {
    if (!displayedShlokas.length) return;
    const currentIndex = displayedShlokas.findIndex((verse) => getVerseKey(verse) === selectedVerseKey);
    const nextIndex = currentIndex < 0 ? (direction > 0 ? 0 : displayedShlokas.length - 1) : currentIndex + direction;
    if (nextIndex < 0 || nextIndex >= displayedShlokas.length) return;
    const nextVerse = displayedShlokas[nextIndex];
    const key = getVerseKey(nextVerse);
    updateParams({ chapter: nextVerse.chapterNumber, verse: nextVerse.verseNumber });
    document.getElementById(`verse-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const moveChapter = (direction) => {
    const next = chapters[currentChapterIndex + direction];
    if (next) updateParams({ chapter: next.number, verse: null });
  };

  const toggleBookmark = (verse) => {
    const key = getVerseKey(verse);
    setFeedback(null);
    Promise.resolve(authService.toggleBookmark({ type: 'shlokas', slug: key }))
      .then((res) => {
        const result = getPayload(res);
        const serverBookmarks = result?.shlokas;
        const isBookmarkedNow = Array.isArray(serverBookmarks) ? serverBookmarks.includes(key) : !bookmarked[key];
        setBookmarked((state) => ({ ...state, [key]: isBookmarkedNow }));
        setFeedback({ type: 'success', text: isBookmarkedNow ? 'Verse bookmarked.' : 'Bookmark removed.' });
      })
      .catch(() => setFeedback({ type: 'error', text: 'Sign in to save this verse, or try again.' }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Shruti • Upanishad • Gita • Purana"
        title="Shruti & Smriti Scripture Library"
        subtitle="Browse source-reviewed canonical texts with chapter navigation, original Sanskrit, multilingual meanings, Bhavartha, commentary, citations, bookmarks, and reading history."
      />

      <div className="mb-8 flex flex-wrap justify-center gap-2">
        {traditions.map((tr) => (
          <button
            key={tr}
            type="button"
            onClick={() => updateParams({ tradition: tr === 'All' ? null : tr })}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition cursor-pointer ${
              traditionFilter === tr
                ? 'bg-maroon-800 text-ivory-50'
                : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'
            }`}
          >
          {tr}
          </button>
        ))}
        <select aria-label="Filter by Scripture classification" value={classificationFilter} onChange={(event) => updateParams({ classification: event.target.value === 'All' ? null : event.target.value })} className="rounded-full border border-gold-500/40 bg-ivory-100 px-4 py-1.5 text-xs font-semibold text-earth-800">
          <option value="All">All classifications</option>{SCRIPTURE_CLASSIFICATIONS.map((classification) => <option key={classification} value={classification}>{classification}</option>)}
        </select>
      </div>

      {(Object.keys(bookmarked).length > 0 || readingHistory.length > 0) && <div className="mb-6 grid gap-4 md:grid-cols-2">
        {Object.keys(bookmarked).length > 0 && <section className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-4"><h3 className="text-sm font-bold text-maroon-900">Bookmarked verses</h3><div className="mt-2 flex flex-wrap gap-2">{Object.keys(bookmarked).filter((key) => bookmarked[key]).map((key) => { const [slug, chapter, verse] = key.split(':'); return <button key={key} type="button" onClick={() => openLocation(slug, chapter, verse)} className="rounded-lg border border-gold-500/30 bg-ivory-50 px-3 py-2 text-xs text-maroon-900">{slug.replaceAll('-', ' ')} · {chapter}.{verse}</button>; })}</div></section>}
        {readingHistory.length > 0 && <section className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-4"><h3 className="text-sm font-bold text-maroon-900">Recent reading</h3><div className="mt-2 flex flex-wrap gap-2">{readingHistory.slice(0, 5).map((entry, index) => <button key={`${entry.scriptureSlug}-${entry.chapterNumber}-${entry.verseNumber || ''}-${index}`} type="button" onClick={() => openLocation(entry.scriptureSlug, entry.chapterNumber, entry.verseNumber)} className="rounded-lg border border-gold-500/30 bg-ivory-50 px-3 py-2 text-xs text-maroon-900">{entry.scriptureSlug.replaceAll('-', ' ')} · Ch. {entry.chapterNumber}{entry.verseNumber ? ` · ${entry.verseNumber}` : ''}</button>)}</div></section>}
      </div>}

      <div className="mb-8 rounded-2xl border border-gold-500/30 bg-ivory-100 p-4 shadow-sm">
        <label htmlFor="verse-search" className="flex items-center gap-2 text-sm font-semibold text-maroon-900">
          <Search className="h-4 w-4" /> Search verses in this scripture
        </label>
        <div className="mt-2 flex gap-2">
          <input
            id="verse-search"
            value={query}
            onChange={(event) => updateParams({ q: event.target.value })}
            placeholder="Search by verse, title, or phrase"
            className="min-w-0 flex-1 rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm text-earth-800 outline-none focus:border-saffron-500"
          />
          {query && (
            <button type="button" aria-label="Clear verse search" onClick={() => updateParams({ q: null })} className="rounded-xl border border-gold-500/35 px-3 text-earth-700 hover:bg-gold-200/30">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {searchState.loading && <p className="mt-2 text-xs text-earth-600">Searching verses…</p>}
        {query.trim().length === 1 && <p className="mt-2 text-xs text-earth-600">Enter at least two characters to search.</p>}
        {searchState.error && <p className="mt-2 text-xs text-red-700">{searchState.error}</p>}
        {!searchState.loading && query.trim() && !searchState.error && searchResults.length === 0 && <p className="mt-2 text-xs text-earth-600">No matching verses were found.</p>}
        {searchResults.length > 0 && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {searchResults.map((result) => (
              <button
                key={result.id || getVerseKey(result)}
                type="button"
                onClick={() => selectSearchResult(result)}
                className={`rounded-xl border p-3 text-left transition ${selectedVerseKey === getVerseKey(result) ? 'border-maroon-800 bg-maroon-800/10' : 'border-gold-500/25 bg-ivory-50 hover:border-saffron-500'}`}
              >
                <span className="text-xs font-semibold text-saffron-600">{result.chapterNumber}.{result.verseNumber}</span>
                <span className="mt-1 block text-sm font-semibold text-maroon-900">{result.title ? l(result.title) : result.subtitle || 'Verse result'}</span>
                {result.excerpt && <span className="mt-1 block line-clamp-2 text-xs text-earth-600">{result.excerpt}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-4">
          {scripturesState.loading && <p className="rounded-2xl bg-ivory-100 p-5 text-sm text-earth-600">Loading scriptures…</p>}
          {scripturesState.error && <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">{scripturesState.error}</p>}
          {!scripturesState.loading && !scripturesState.error && filteredScriptures.length === 0 && <div className="rounded-2xl bg-ivory-100 p-5 text-sm leading-relaxed text-earth-700"><strong className="block text-maroon-900">The reviewed Scripture catalogue is empty.</strong><span className="mt-1 block">The library supports the Four Vedas, Upanishads, Bhagavad Gita, Ramayana, Mahabharata, Puranas, Dharma Shastras, and other recognized texts. Entries appear here after a Master Admin adds source-verified metadata and publishes them.</span></div>}
          {filteredScriptures.map((scr) => {
            const isSelected = scr.slug === selectedSlug;
            return (
              <button key={scr.slug} type="button" onClick={() => updateParams({ selected: scr.slug, chapter: null, verse: null })} className={`w-full rounded-2xl border p-5 text-left transition cursor-pointer ${isSelected ? 'border-maroon-800 bg-maroon-900 text-ivory-50 shadow-md' : 'border-gold-500/35 bg-ivory-100 text-earth-800 hover:border-saffron-500'}`}>
                <div className="flex items-center justify-between text-xs"><span className={isSelected ? 'font-semibold text-gold-400' : 'font-semibold text-saffron-600'}>{scr.tradition} • {scr.classification}</span><span className={isSelected ? 'text-ivory-200/80' : 'text-earth-600'}>{scr.totalChapters} Ch.</span></div>
                <h3 className={`mt-1.5 font-sacred text-2xl font-bold ${isSelected ? 'text-ivory-50' : 'text-maroon-900'}`}>{l(scr.title)}</h3>
                <p className={`mt-1 line-clamp-2 text-xs ${isSelected ? 'text-ivory-200/85' : 'text-earth-600'}`}>{l(scr.description)}</p>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-8">
          {detailState.loading && <p className="rounded-2xl bg-ivory-100 p-6 text-sm text-earth-600">Loading scripture details…</p>}
          {detailState.error && <p className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">{detailState.error}</p>}
          {!detailState.loading && !detailState.error && !selectedSlug && <div className="sacred-manuscript-card sacred-double-border rounded-2xl p-7"><h2 className="font-sacred text-2xl font-bold text-maroon-900">No Scripture entries have been reviewed yet</h2><p className="mt-3 text-sm leading-relaxed text-earth-700">The canonical reader is ready for source-verified Scripture records. Master Admin can add text metadata, chapters, verses, licensed translations, and commentary; nothing is preloaded from unverified or unlicensed sources.</p></div>}
          {activeDetail?.scripture && (
            <div className="space-y-8">
              <div className="sacred-manuscript-card sacred-double-border rounded-2xl p-7">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold uppercase text-saffron-600"><span className="inline-flex items-center gap-1.5"><BookOpen className="h-4 w-4" />{activeDetail.scripture.tradition} — {activeDetail.scripture.sageCompiler}</span><span>{activeDetail.scripture.totalVerses?.toLocaleString?.() || 0} Total Verses</span></div>
                <h2 className="mt-2 font-sacred text-3xl font-bold text-maroon-900">{l(activeDetail.scripture.title)}</h2>
                <p className="mt-3 text-sm leading-relaxed text-earth-800">{l(activeDetail.scripture.description)}</p>
                {activeDetail.scripture.contributor && <p className="mt-2 text-xs text-earth-600">Author / contributor: {activeDetail.scripture.contributor}</p>}
                <div className="mt-6 border-t border-gold-500/25 pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-maroon-800"><Layers className="h-4 w-4" /> Chapter navigation / Mandalas</h4><div className="flex gap-2"><button type="button" onClick={() => moveChapter(-1)} disabled={currentChapterIndex <= 0} className="rounded-full border border-gold-500/35 p-1.5 text-maroon-800 disabled:opacity-40" aria-label="Previous chapter"><ChevronLeft className="h-4 w-4" /></button><button type="button" onClick={() => moveChapter(1)} disabled={currentChapterIndex < 0 || currentChapterIndex >= chapters.length - 1} className="rounded-full border border-gold-500/35 p-1.5 text-maroon-800 disabled:opacity-40" aria-label="Next chapter"><ChevronRight className="h-4 w-4" /></button></div></div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {chapters.map((ch) => <button key={ch.number} type="button" onClick={() => updateParams({ chapter: ch.number, verse: null })} className={`rounded-xl px-3 py-2 text-left text-xs ${String(selectedChapter) === String(ch.number) ? 'bg-maroon-800 text-ivory-50' : 'bg-ivory-200/60 text-earth-800 hover:bg-gold-200/50'}`}><span className="font-semibold">{l(ch.title) || `Chapter ${ch.number}`}</span><span className="ml-2 opacity-75">{ch.versesCount} verses</span></button>)}
                  </div>
                  {selectedChapter && <><p className="mt-3 text-xs text-earth-600">Showing available reviewed verses for chapter {selectedChapter}; missing verses are not implied to have been digitized.</p>{chapters.find((chapter) => String(chapter.number) === String(selectedChapter))?.summary && <p className="mt-2 text-sm leading-relaxed text-earth-700">{l(chapters.find((chapter) => String(chapter.number) === String(selectedChapter)).summary)}</p>}</>}
                </div>
              </div>

              {feedback && <div role="status" className={`flex items-center justify-between rounded-xl border p-3 text-sm ${feedback.type === 'success' ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}><span className="flex items-center gap-2">{feedback.type === 'success' && <Check className="h-4 w-4" />}{feedback.text}</span><button type="button" aria-label="Dismiss message" onClick={() => setFeedback(null)}><X className="h-4 w-4" /></button></div>}

              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-sacred text-2xl font-bold text-maroon-900">Available reviewed verses</h3><div className="flex gap-2"><button type="button" onClick={() => moveVerse(-1)} disabled={!displayedShlokas.length} className="rounded-full border border-gold-500/35 p-2 text-maroon-800 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Previous verse"><ChevronLeft className="h-4 w-4" /></button><button type="button" onClick={() => moveVerse(1)} disabled={!displayedShlokas.length} className="rounded-full border border-gold-500/35 p-2 text-maroon-800 disabled:cursor-not-allowed disabled:opacity-40" aria-label="Next verse"><ChevronRight className="h-4 w-4" /></button></div></div>
                {selectedSearchResult && !displayedShlokas.some((verse) => getVerseKey(verse) === selectedVerseKey) && <p className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-5 text-sm text-earth-700">Search selected verse {selectedSearchResult.chapterNumber}.{selectedSearchResult.verseNumber}. Its search record is available, but the full canonical text is not included in the currently loaded verses.</p>}
                {displayedShlokas.length > 0 ? displayedShlokas.map((sh) => {
                  const key = getVerseKey(sh);
                  return <div key={sh._id || key} id={`verse-${key}`} className={`relative rounded-2xl transition ${selectedVerseKey === key ? 'ring-2 ring-saffron-500 ring-offset-2' : ''}`}><button type="button" onClick={() => toggleBookmark(sh)} className="absolute right-4 top-4 z-10 rounded-full bg-ivory-50/90 p-2 text-maroon-800 shadow-sm hover:bg-gold-200/70" aria-label={bookmarked[key] ? 'Remove bookmark' : 'Bookmark verse'}><Bookmark className={`h-4 w-4 ${bookmarked[key] ? 'fill-current' : ''}`} /></button><ShlokaCard shloka={sh} /></div>;
                }) : <p className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-6 text-sm text-earth-600">No reviewed verses are available for this chapter yet. Add only verified source text and licensed or public-domain supporting content through Master Admin.</p>}
                {relatedVerses.length > 0 && <section className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-5"><h4 className="font-sacred text-lg font-bold text-maroon-900">Related reviewed verses</h4><div className="mt-3 flex flex-wrap gap-2">{relatedVerses.map((verse) => <button key={getVerseKey(verse)} type="button" onClick={() => openLocation(verse.scriptureSlug, verse.chapterNumber, verse.verseNumber)} className="rounded-lg border border-gold-500/30 bg-ivory-50 px-3 py-2 text-xs font-semibold text-maroon-900">{verse.scriptureSlug.replaceAll('-', ' ')} · {verse.chapterNumber}.{verse.verseNumber}</button>)}</div></section>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
