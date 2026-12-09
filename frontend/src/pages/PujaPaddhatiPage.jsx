import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, Clock, Download, FileText } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';
import ProtectedMedia from '../components/common/ProtectedMedia.jsx';

const CATEGORIES = ['All', 'Panchopachara', 'Shodashopachara', 'Vedic Puja', 'Daily Puja', 'Devata Puja', 'Festival Puja', 'Griha Puja', 'Sanskara', 'Vrata', 'Special rituals'];
const getResponseData = (response) => response?.data ?? response ?? {};
const listFromResponse = (response) => {
  const data = getResponseData(response);
  return Array.isArray(data) ? data : [];
};
const valueFor = (value, language, fallback = '') => {
  if (typeof value === 'string') return value || fallback;
  return value?.[language] || value?.en || fallback;
};

function InitiationStatus({ status, note, l }) {
  const caution = status === 'required' || status === 'tradition_dependent' || !status || status === 'not_reviewed';
  const label = status === 'required' ? 'Guru initiation required'
    : status === 'not_required' ? 'Reviewed: no Guru initiation requirement recorded'
      : status === 'tradition_dependent' ? 'Initiation requirement depends on the tradition'
        : 'Initiation status not yet reviewed';
  return <div className={`rounded-xl border p-4 ${caution ? 'border-amber-300 bg-amber-50 text-amber-950' : 'border-gold-500/30 bg-ivory-50 text-earth-700'}`}><p className="flex items-center gap-2 text-sm font-semibold">{caution ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Check className="h-4 w-4 shrink-0" />}{label}</p>{note && valueFor(note, 'en') && <p className="mt-1 text-xs leading-relaxed">{l(note)}</p>}{caution && <p className="mt-1 text-xs leading-relaxed">Follow a qualified Guru or Acharya's guidance for lineage-specific or restricted practice.</p>}</div>;
}

function TextBlock({ title, children }) {
  return <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6"><h3 className="font-sacred text-xl font-bold text-maroon-900">{title}</h3><div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-earth-800">{children}</div></section>;
}

export default function PujaPaddhatiPage() {
  const { l, language } = useTranslation();
  const [pujas, setPujas] = useState([]);
  const [category, setCategory] = useState('All');
  const [selectedSlug, setSelectedSlug] = useState('');
  const [checkedItems, setCheckedItems] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    contentService.getPujas(category === 'All' ? {} : { category })
      .then((response) => {
        if (cancelled) return;
        const list = listFromResponse(response);
        setPujas(list);
        setSelectedSlug((current) => list.some((item) => item.slug === current) ? current : (list[0]?.slug || ''));
        setCheckedItems({});
      })
      .catch(() => { if (!cancelled) setError('Puja procedures could not be loaded. Please try again.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [category]);

  const activePuja = useMemo(() => pujas.find((item) => item.slug === selectedSlug) || pujas[0] || null, [pujas, selectedSlug]);
  const toggleSamagri = (key) => setCheckedItems((current) => ({ ...current, [key]: !current[key] }));
  const checkedCount = activePuja?.samagriList?.filter((item, index) => checkedItems[`${activePuja.slug}:${index}`]).length || 0;

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <SectionHeader eyebrow="Puja · Vidhi · Vrata · Samskara" title="Puja Paddhati" subtitle="Browse reviewed ritual procedures. Checklists and guidance appear only from content explicitly reviewed and published by the Master Admin." />

      <div className="mb-6 flex gap-2 overflow-x-auto pb-2" aria-label="Puja categories">
        {CATEGORIES.map((item) => <button key={item} type="button" onClick={() => { setCategory(item); setSelectedSlug(''); }} aria-pressed={category === item} className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${category === item ? 'bg-maroon-800 text-ivory-50' : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'}`}>{item}</button>)}
      </div>

      {loading && <p className="rounded-2xl bg-ivory-100 p-6 text-sm text-earth-600">Loading published procedures…</p>}
      {error && <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{error}</p>}
      {!loading && !error && pujas.length === 0 && <div className="rounded-2xl border border-dashed border-gold-500/50 bg-ivory-100 px-6 py-12 text-center"><FileText className="mx-auto h-8 w-8 text-saffron-600" /><h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">No published procedures yet</h2><p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-earth-700">No ritual steps or scriptural references have been seeded. The Master Admin can add and review a procedure when its source material is ready.</p></div>}

      {!loading && !error && pujas.length > 0 && <>
        <div className="mb-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{pujas.map((item) => <button key={item.slug} type="button" onClick={() => { setSelectedSlug(item.slug); setCheckedItems({}); }} aria-pressed={activePuja?.slug === item.slug} className={`rounded-2xl border p-4 text-left transition ${activePuja?.slug === item.slug ? 'border-maroon-800 bg-maroon-800 text-white' : 'border-gold-500/30 bg-ivory-100 text-earth-800 hover:border-saffron-500'}`}><span className={`text-[11px] font-bold uppercase tracking-wide ${activePuja?.slug === item.slug ? 'text-gold-300' : 'text-saffron-600'}`}>{item.category}</span><span className="mt-1 block font-sacred text-lg font-bold">{valueFor(item.title, language, item.slug)}</span><span className={`mt-1 block text-xs ${activePuja?.slug === item.slug ? 'text-ivory-200' : 'text-earth-600'}`}>{item.deity}{item.durationMinutes ? ` · about ${item.durationMinutes} min` : ''}</span></button>)}</div>

        {activePuja && <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
          <aside className="space-y-5">
            <section className="sacred-manuscript-card rounded-2xl p-5">
              <div className="flex flex-wrap gap-2"><span className="rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-semibold text-saffron-700">{activePuja.category}</span><span className="rounded-full bg-ivory-200 px-3 py-1 text-xs text-earth-700">{activePuja.difficultyLevel || 'Level not specified'}</span></div>
              <h2 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">Samagri checklist</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-earth-600"><Clock className="h-3.5 w-3.5 text-maroon-800" />{activePuja.durationMinutes ? `Approx. ${activePuja.durationMinutes} minutes` : 'Duration not specified'} · {activePuja.deity}</p>
              <p className="mt-2 text-xs text-earth-600">{checkedCount} of {activePuja.samagriList?.length || 0} items checked</p>
              <div className="mt-4 space-y-2">{activePuja.samagriList?.length ? activePuja.samagriList.map((samagri, index) => {
                const key = `${activePuja.slug}:${index}`;
                const checked = Boolean(checkedItems[key]);
                return <label key={key} className="flex cursor-pointer items-start gap-3 rounded-xl bg-ivory-200/45 p-3 text-sm hover:bg-ivory-200/80"><input type="checkbox" checked={checked} onChange={() => toggleSamagri(key)} className="mt-1 accent-maroon-800" /><span className={checked ? 'text-earth-600 line-through opacity-70' : 'text-earth-900'}><span className="block font-medium">{valueFor(samagri.item, language, 'Item not named')}</span><span className="mt-0.5 block text-xs text-earth-600">{samagri.quantity || 'Quantity not specified'}{samagri.isOptional ? ' · optional' : ''}</span></span></label>;
              }) : <p className="text-sm text-earth-600">No checklist items are recorded in this procedure.</p>}</div>
            </section>
            <InitiationStatus status={activePuja.initiationStatus} note={activePuja.initiationNote} l={l} />
            <section className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-5">
              <h3 className="font-semibold text-maroon-900">PDF copy</h3>
              {activePuja.pdfUrl ? <ProtectedMedia as="a" src={activePuja.pdfUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2.5 text-sm font-semibold text-white"><Download className="h-4 w-4" />Open linked PDF</ProtectedMedia> : <p className="mt-2 text-xs leading-relaxed text-earth-700">No PDF is linked. PDF generation and document storage are not configured; no download is being simulated.</p>}
            </section>
          </aside>

          <div className="space-y-5">
            <section className="sacred-manuscript-card sacred-double-border rounded-2xl p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className="font-bold uppercase tracking-wide text-saffron-600">{activePuja.category}</span><span className="text-earth-600">{activePuja.occasion || 'Occasion not recorded'}</span></div>
              <h2 className="mt-2 font-sacred text-3xl font-bold text-maroon-900">{valueFor(activePuja.title, language, activePuja.slug)}</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-earth-800">{valueFor(activePuja.overview, language, 'Introduction not provided in this reviewed procedure.')}</p>
              {activePuja.contributor && <p className="mt-2 text-xs text-earth-600">Author / contributor: {activePuja.contributor}</p>}
            </section>

            <div className="grid gap-5 md:grid-cols-2">
              <TextBlock title="Preparation">{valueFor(activePuja.preparation, language, 'Preparation notes not recorded.')}</TextBlock>
              <TextBlock title="Sankalpa">{valueFor(activePuja.sankalpa, language, 'Sankalpa text/guidance not recorded.')}</TextBlock>
            </div>

            <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6"><h3 className="font-sacred text-xl font-bold text-maroon-900">Mantras</h3>{activePuja.mantras?.length ? <div className="mt-3 space-y-3">{activePuja.mantras.map((mantra, index) => <div key={`${mantra.reference || 'mantra'}-${index}`} className="rounded-xl bg-ivory-50 p-4"><h4 className="text-sm font-semibold text-maroon-900">{mantra.title || `Mantra ${index + 1}`}</h4>{mantra.sanskritText && <p lang="sa" className="mt-2 whitespace-pre-line font-devanagari text-lg text-maroon-900">{mantra.sanskritText}</p>}{mantra.transliterationIAST && <p className="mt-2 whitespace-pre-line text-xs italic text-earth-700">{mantra.transliterationIAST}</p>}{mantra.reference && <p className="mt-2 text-xs text-earth-600">Reference: {mantra.reference}</p>}</div>)}</div> : <p className="mt-2 text-sm text-earth-600">No mantra text supplied.</p>}</section>

            <section><h3 className="mb-3 font-sacred text-2xl font-bold text-maroon-900">Step-by-step Vidhi</h3>{activePuja.steps?.length ? <div className="space-y-3">{activePuja.steps.map((step, index) => <article key={`${step.stepNumber || index}-${index}`} className="sacred-manuscript-card rounded-2xl p-5"><div className="flex items-center gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-maroon-800 text-xs font-bold text-gold-300">{step.stepNumber || index + 1}</span><h4 className="font-sacred text-lg font-bold text-maroon-900">{valueFor(step.title, language, `Step ${index + 1}`)}</h4></div>{step.sanskritMantra && <p lang="sa" className="mt-3 whitespace-pre-line rounded-xl bg-ivory-200/60 p-4 font-devanagari text-base text-maroon-900">{step.sanskritMantra}</p>}<p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-earth-800">{valueFor(step.instruction, language, 'No instruction recorded for this step.')}</p></article>)}</div> : <p className="rounded-xl bg-ivory-100 p-4 text-sm text-earth-600">No Vidhi steps recorded.</p>}</section>

            <section className="sacred-manuscript-card rounded-2xl p-5 sm:p-6"><h3 className="font-sacred text-xl font-bold text-maroon-900">Relevant shlokas</h3>{activePuja.relevantShlokas?.length ? <div className="mt-3 space-y-3">{activePuja.relevantShlokas.map((shloka, index) => <blockquote key={`${shloka.reference || 'shloka'}-${index}`} className="rounded-xl bg-ivory-50 p-4"><p lang="sa" className="whitespace-pre-line font-devanagari text-lg text-maroon-900">{shloka.sanskritDevanagari || 'Sanskrit text not supplied.'}</p>{shloka.transliterationIAST && <p className="mt-2 whitespace-pre-line text-xs italic text-earth-700">{shloka.transliterationIAST}</p>}{shloka.meaning && valueFor(shloka.meaning, language) && <p className="mt-2 text-sm text-earth-800">{l(shloka.meaning)}</p>}{shloka.reference && <p className="mt-2 text-xs text-earth-600">{shloka.reference}</p>}</blockquote>)}</div> : <p className="mt-2 text-sm text-earth-600">No related shloka recorded.</p>}</section>

            <TextBlock title="Closing procedures">{valueFor(activePuja.closingProcedures, language, 'Closing procedures not recorded.')}</TextBlock>
            {activePuja.vidhiNotes && valueFor(activePuja.vidhiNotes, language) && <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">{l(activePuja.vidhiNotes)}</div>}
            <section className="rounded-2xl border border-gold-500/30 bg-ivory-100 p-5"><h3 className="font-semibold text-maroon-900">Scriptural references</h3>{activePuja.scripturalReferences?.length ? <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-earth-700">{activePuja.scripturalReferences.map((reference, index) => <li key={`${reference}-${index}`}>{reference}</li>)}</ul> : <p className="mt-2 text-sm text-earth-600">No references recorded.</p>}<p className="mt-4 border-t border-gold-500/25 pt-3 text-xs leading-relaxed text-earth-600">Ritual practice can differ by lineage and region. This page presents only the reviewed record above and does not generate or infer missing ritual instructions.</p></section>
          </div>
        </div>}
      </>}
    </div>
  );
}
