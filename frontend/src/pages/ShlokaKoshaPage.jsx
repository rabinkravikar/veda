import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Search } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import ShlokaCard from '../components/domain/ShlokaCard.jsx';
import { contentService } from '../services/contentService.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';

const getResponseData = (response) => response?.data ?? response ?? {};
const words = (value) => typeof value === 'string' ? value : Object.values(value || {}).join(' ');
const searchText = (item) => [item.scriptureSlug, item.sanskritDevanagari, item.transliterationIAST, item.padachheda, words(item.translation), words(item.commentary), ...(item.tags || [])].join(' ').toLowerCase();

export default function ShlokaKoshaPage() {
  const [shlokas, setShlokas] = useState([]);
  const [query, setQuery] = useState('');
  const [scripture, setScripture] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    contentService.getShlokas()
      .then((response) => { if (!cancelled) setShlokas(Array.isArray(getResponseData(response)) ? getResponseData(response) : []); })
      .catch(() => { if (!cancelled) setError('The Shloka collection could not be loaded. Please try again.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const scriptures = useMemo(() => ['All', ...new Set(shlokas.map((item) => item.scriptureSlug).filter(Boolean))], [shlokas]);
  const filtered = useMemo(() => shlokas.filter((item) => (scripture === 'All' || item.scriptureSlug === scripture) && (!query.trim() || searchText(item).includes(query.trim().toLowerCase()))), [shlokas, scripture, query]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader eyebrow="Shloka · Subhashita · Scripture" title="Shloka Kosha" subtitle="Search published Sanskrit verses with IAST, meanings, and their recorded scriptural coordinates. Only reviewed entries are shown." />
      <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
        <label className="flex items-center gap-2 rounded-2xl border border-gold-500/30 bg-ivory-100 px-4 py-3"><Search className="h-4 w-4 shrink-0 text-saffron-600" /><span className="sr-only">Search shlokas</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Sanskrit, IAST, meaning, or reference" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></label>
        <label className="text-xs font-semibold text-earth-700">Scripture<select value={scripture} onChange={(event) => setScripture(event.target.value)} className="mt-1 w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3 py-3 text-sm">{scriptures.map((item) => <option key={item} value={item}>{item === 'All' ? 'All scriptures' : item.replaceAll('-', ' ')}</option>)}</select></label>
      </div>
      {loading && <p className="rounded-2xl bg-ivory-100 p-6 text-sm text-earth-600">Loading published Shloka records…</p>}
      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</p>}
      {!loading && !error && filtered.length === 0 && <div className="rounded-2xl border border-dashed border-gold-500/50 bg-ivory-100 px-6 py-12 text-center"><BookOpen className="mx-auto h-8 w-8 text-saffron-600" /><h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">No published Shlokas yet</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-earth-700">Unreviewed verse examples are not included. Master Admin can add a verse with its scripture, chapter, and verse reference, then publish it after checking the Sanskrit, IAST, and meaning.</p></div>}
      <div className="space-y-6">{!loading && !error && filtered.map((item) => <div key={item._id || `${item.scriptureSlug}:${item.chapterNumber}:${item.verseNumber}`}><ShlokaCard shloka={item} />{item.audioUrl && <div className="sacred-manuscript-card mt-3 rounded-xl p-4"><p className="mb-2 text-xs font-semibold text-maroon-900">Linked recitation audio</p><ProtectedMedia as="audio" src={item.audioUrl} className="w-full" controls preload="none">Audio playback is not supported by this browser.</ProtectedMedia></div>}</div>)}</div>
    </div>
  );
}
