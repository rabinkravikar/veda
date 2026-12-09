import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Check, CircleHelp, RotateCcw, Search, Undo2 } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';

const CATEGORIES = [
  'All', 'Vedic Mantras', 'Shaiva Mantras', 'Shakta Mantras', 'Vaishnava Mantras',
  'Ganapatya Mantras', 'Surya Mantras', 'Navagraha Mantras', 'Stotras', 'Kavachas', 'Suktas', 'Beej Mantras',
];
const LOCAL_STORAGE_KEY = 'veda-dharma-japa-counter-v1';
const getResponseData = (response) => response?.data ?? response ?? {};
const listFromResponse = (response) => {
  const data = getResponseData(response);
  return Array.isArray(data) ? data : [];
};
const localizedOr = (value, language, fallback = '') => {
  if (typeof value === 'string') return value || fallback;
  return value?.[language] || value?.en || fallback;
};

function JapaCounter() {
  const [beadCount, setBeadCount] = useState(0);
  const [completedMalas, setCompletedMalas] = useState(0);
  const [focus, setFocus] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LOCAL_STORAGE_KEY) || '{}');
      if (Number.isInteger(saved.beadCount) && saved.beadCount >= 0 && saved.beadCount < 108) setBeadCount(saved.beadCount);
      if (Number.isInteger(saved.completedMalas) && saved.completedMalas >= 0) setCompletedMalas(saved.completedMalas);
      if (typeof saved.focus === 'string') setFocus(saved.focus);
    } catch {
      // A malformed or unavailable browser storage value does not block the counter.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({ beadCount, completedMalas, focus }));
    } catch {
      // The counter remains usable for this browser session if storage is disabled.
    }
  }, [beadCount, completedMalas, focus]);

  const countJapa = () => {
    if (beadCount === 107) {
      setBeadCount(0);
      setCompletedMalas((count) => count + 1);
    } else setBeadCount((count) => count + 1);
  };

  const undo = () => {
    if (beadCount > 0) setBeadCount((count) => count - 1);
    else if (completedMalas > 0) {
      setCompletedMalas((count) => count - 1);
      setBeadCount(107);
    }
  };

  const reset = () => {
    setBeadCount(0);
    setCompletedMalas(0);
  };

  return (
    <section className="sacred-manuscript-card mb-9 rounded-2xl p-5 sm:p-7" aria-labelledby="japa-counter-title">
      <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-saffron-600">Personal practice tool · saved in this browser</p>
          <h2 id="japa-counter-title" className="mt-1 font-sacred text-2xl font-bold text-maroon-900">108-bead Japa Counter</h2>
          <label className="mt-3 block text-xs font-semibold text-earth-700">Optional practice focus
            <input value={focus} onChange={(event) => setFocus(event.target.value)} maxLength={120} placeholder="Enter a mantra name or personal note" className="mt-1 w-full max-w-lg rounded-lg border border-gold-500/40 bg-ivory-50 px-3 py-2 text-sm font-normal" />
          </label>
          <div className="mt-4 grid max-w-lg grid-cols-12 gap-1.5" role="progressbar" aria-label="Current mala progress" aria-valuemin={0} aria-valuemax={108} aria-valuenow={beadCount}>
            {Array.from({ length: 108 }, (_, index) => <span key={index} aria-hidden="true" className={`h-3.5 w-3.5 rounded-full border ${index < beadCount ? 'border-saffron-600 bg-saffron-500' : 'border-gold-500/50 bg-ivory-200'}`} />)}
          </div>
          <p className="mt-2 text-xs text-earth-600">{beadCount} / 108 beads in this mala · {completedMalas} completed {completedMalas === 1 ? 'mala' : 'malas'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          <button type="button" onClick={countJapa} className="rounded-xl bg-maroon-800 px-5 py-3 text-sm font-semibold text-ivory-50 hover:bg-maroon-900 focus:outline-none focus:ring-2 focus:ring-saffron-500">Count 1 Japa</button>
          <button type="button" onClick={undo} disabled={beadCount === 0 && completedMalas === 0} aria-label="Undo last Japa" className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/40 px-3 py-3 text-sm font-semibold text-maroon-900 disabled:opacity-40"><Undo2 className="h-4 w-4" /> Undo</button>
          <button type="button" onClick={reset} disabled={beadCount === 0 && completedMalas === 0} aria-label="Reset Japa counter" className="rounded-xl border border-gold-500/40 p-3 text-earth-700 disabled:opacity-40"><RotateCcw className="h-4 w-4" /></button>
        </div>
      </div>
    </section>
  );
}

function InitiationNotice({ status, note, l }) {
  const statusText = {
    required: 'Guru initiation required',
    not_required: 'Reviewed: no Guru initiation requirement recorded',
    tradition_dependent: 'Initiation requirement depends on the tradition',
    not_reviewed: 'Initiation status not yet reviewed',
  }[status || 'not_reviewed'];
  const needsCaution = status === 'required' || status === 'tradition_dependent' || !status || status === 'not_reviewed';
  return (
    <div className={`rounded-xl border p-3 text-sm ${needsCaution ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-gold-500/30 bg-ivory-50 text-earth-700'}`}>
      <p className="flex items-center gap-2 font-semibold">{needsCaution ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Check className="h-4 w-4 shrink-0" />}{statusText}</p>
      {note && localizedOr(note, 'en') && <p className="mt-1 text-xs leading-relaxed">{l(note)}</p>}
      {(status === 'required' || status === 'tradition_dependent' || !status || status === 'not_reviewed') && <p className="mt-1 text-xs leading-relaxed">Follow the guidance of a qualified Guru or Acharya in the relevant lineage before undertaking restricted practice.</p>}
    </div>
  );
}

function Metadata({ label, value }) {
  return <p className="text-xs text-earth-700"><strong className="text-maroon-900">{label}: </strong>{value || 'Not recorded in this reviewed entry'}</p>;
}

export default function MantraLibraryPage() {
  const { l, language } = useTranslation();
  const [mantras, setMantras] = useState([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    contentService.getMantras({ ...(category !== 'All' ? { category } : {}), ...(query.trim() ? { q: query.trim() } : {}) })
      .then((response) => { if (!cancelled) setMantras(listFromResponse(response)); })
      .catch(() => { if (!cancelled) setError('The mantra library could not be loaded. Please try again.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [category, query]);

  const entries = useMemo(() => mantras, [mantras]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Mantra · Stotra · Kavacha · Sukta · Beej"
        title="Mantra & Shloka Kosha"
        subtitle="A reviewed, searchable collection. Sacred text and practice guidance appear only after a Master Admin publishes a complete record."
      />

      <JapaCounter />

      <div className="mb-6 rounded-2xl border border-gold-500/30 bg-ivory-100 p-4">
        <label htmlFor="mantra-search" className="flex items-center gap-2 text-sm font-semibold text-maroon-900"><Search className="h-4 w-4" /> Search published entries</label>
        <input id="mantra-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title, deity, Sanskrit, IAST, or meaning" className="mt-2 w-full rounded-xl border border-gold-500/35 bg-ivory-50 px-4 py-2.5 text-sm outline-none focus:border-saffron-500" />
      </div>

      <div className="mb-8 flex gap-2 overflow-x-auto pb-2" aria-label="Mantra categories">
        {CATEGORIES.map((item) => <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${category === item ? 'bg-maroon-800 text-ivory-50' : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'}`}>{item}</button>)}
      </div>

      {loading && <p className="rounded-2xl bg-ivory-100 p-6 text-sm text-earth-600">Loading published mantra records…</p>}
      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</p>}
      {!loading && !error && entries.length === 0 && (
        <div className="rounded-2xl border border-dashed border-gold-500/50 bg-ivory-100 px-6 py-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-saffron-600" />
          <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">No published entries yet</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-earth-700">This collection is intentionally not pre-filled with unreviewed sacred text or practice claims. Master Admin can add, verify, classify, and publish entries when source material is ready.</p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {!loading && !error && entries.map((item) => {
          const title = localizedOr(item.title, language, item.slug);
          const meaning = localizedOr(item.meaning, language, 'Meaning not recorded in this reviewed entry.');
          const initiationStatus = item.initiationStatus || 'not_reviewed';
          return (
            <article key={item._id || item.slug} className="sacred-manuscript-card sacred-double-border space-y-5 rounded-2xl p-6 sm:p-7">
              <header className="border-b border-gold-500/25 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-full bg-maroon-800 px-3 py-1 text-xs font-semibold text-gold-300">{item.category}</span>
                  <span className="text-xs text-earth-600">Suggested count: {item.recommendedCount || 108}</span>
                </div>
                <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">{title}</h2>
                <div className="mt-2 grid gap-1 sm:grid-cols-2">
                  <Metadata label="Devata" value={item.deity} />
                  <Metadata label="Rishi" value={item.rishi} />
                  <Metadata label="Contributor" value={item.contributor} />
                  <Metadata label="Chandas" value={item.chandas} />
                  <Metadata label="Tradition" value={item.tradition} />
                </div>
              </header>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-saffron-600">Sanskrit · Devanagari</h3>
                <blockquote lang="sa" className="mt-2 whitespace-pre-line rounded-xl bg-ivory-200/60 p-5 text-center font-devanagari text-xl font-semibold text-maroon-900">{item.sanskritText || 'Sanskrit text not supplied in this reviewed entry.'}</blockquote>
              </div>
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wide text-saffron-600">IAST</h3>
                <p className="mt-2 whitespace-pre-line rounded-xl bg-ivory-50 p-4 text-center text-sm italic leading-relaxed text-earth-800">{item.transliterationIAST || item.transliteration || 'IAST not supplied in this reviewed entry.'}</p>
              </div>
              <p className="text-sm leading-relaxed text-earth-800"><strong className="text-maroon-900">Meaning: </strong>{meaning}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-ivory-50 p-3"><h3 className="text-xs font-bold text-maroon-900">Viniyoga</h3><p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-earth-700">{localizedOr(item.viniyoga, language, 'Not recorded')}</p></div>
                <div className="rounded-xl bg-ivory-50 p-3"><h3 className="text-xs font-bold text-maroon-900">Nyasa</h3><p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-earth-700">{localizedOr(item.nyasa, language, 'Not recorded / not specified')}</p></div>
              </div>
              <div className="rounded-xl border border-gold-500/25 p-4">
                <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-maroon-900"><CircleHelp className="h-4 w-4 text-saffron-600" /> Japa instructions</h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-earth-700">{localizedOr(item.japaInstructions, language, 'No Japa instruction has been supplied in this reviewed entry.')}</p>
              </div>
              <InitiationNotice status={initiationStatus} note={item.initiationNote} l={l} />

              <div className="grid gap-3 sm:grid-cols-2">
                {[['Pronunciation audio', item.audioPronunciationUrl], ['Recitation audio', item.audioRecitationUrl]].map(([label, url]) => (
                  <div key={label} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3">
                    <h3 className="text-xs font-bold text-maroon-900">{label}</h3>
                    {url ? <audio className="mt-2 w-full" controls preload="none" src={url}>{`Audio playback for ${title} is not supported by this browser.`}</audio> : <p className="mt-1 text-xs text-earth-600">No audio asset linked. Upload/hosting is not configured.</p>}
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div><h3 className="text-xs font-bold text-maroon-900">Traditional references</h3>{item.traditionalReferences?.length ? <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-earth-700">{item.traditionalReferences.map((reference, index) => <li key={`${reference}-${index}`}>{reference}</li>)}</ul> : <p className="mt-1 text-xs text-earth-600">No traditional reference supplied.</p>}</div>
                <div><h3 className="text-xs font-bold text-maroon-900">Related practices</h3>{item.relatedPractices?.length ? <ul className="mt-1 list-inside list-disc space-y-1 text-xs text-earth-700">{item.relatedPractices.map((practice, index) => <li key={`${practice}-${index}`}>{practice}</li>)}</ul> : <p className="mt-1 text-xs text-earth-600">None recorded.</p>}</div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
