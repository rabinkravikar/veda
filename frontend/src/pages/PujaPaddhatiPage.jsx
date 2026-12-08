import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, CheckSquare, Square, AlertCircle } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';

export default function PujaPaddhatiPage() {
  const { l } = useTranslation();
  const [pujas, setPujas] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [checkedItems, setCheckedItems] = useState({});

  useEffect(() => {
    contentService.getPujas().then((res) => {
      const list = res.data || [];
      setPujas(list);
      if (list.length > 0) setSelectedSlug(list[0].slug);
    });
  }, []);

  const activePuja = pujas.find((p) => p.slug === selectedSlug) || pujas[0];

  const toggleSamagri = (idx) => {
    setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Nitya & Naimittika Karmakanda"
        title="Puja Paddhati & Traditional Rituals"
        subtitle="Step-by-step Vedic worship manuals with interactive Samagri preparation checklists, Sankalpa guidance, and Upachara mantras."
      />

      <div className="mb-8 flex flex-wrap justify-center gap-3">
        {pujas.map((p) => (
          <button
            key={p.slug}
            type="button"
            onClick={() => {
              setSelectedSlug(p.slug);
              setCheckedItems({});
            }}
            className={`rounded-xl px-5 py-2.5 text-sm font-semibold transition cursor-pointer ${
              activePuja?.slug === p.slug
                ? 'bg-maroon-800 text-ivory-50 shadow-sm'
                : 'border border-gold-500/40 bg-ivory-100 text-maroon-900 hover:bg-gold-200/40'
            }`}
          >
            {l(p.title)}
          </button>
        ))}
      </div>

      {activePuja && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Samagri Checklist */}
          <div className="lg:col-span-4">
            <div className="sacred-manuscript-card rounded-2xl p-6">
              <span className="rounded-full bg-saffron-500/15 px-3 py-0.5 text-xs font-semibold text-saffron-600">
                {activePuja.difficultyLevel}
              </span>
              <h3 className="mt-3 font-sacred text-2xl font-bold text-maroon-900">
                Puja Samagri Checklist
              </h3>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-earth-600">
                <Clock className="h-3.5 w-3.5 text-maroon-800" />
                Approx. Duration: {activePuja.durationMinutes} minutes • Deity: {activePuja.deity}
              </p>

              <div className="mt-5 space-y-3">
                {activePuja.samagriList?.map((sam, idx) => {
                  const checked = Boolean(checkedItems[idx]);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => toggleSamagri(idx)}
                      className="flex w-full items-start gap-2.5 rounded-xl bg-ivory-200/45 p-3 text-left text-sm transition hover:bg-ivory-200/80 cursor-pointer"
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-maroon-800" />
                      )}
                      <div className={checked ? 'line-through opacity-60' : ''}>
                        <p className="font-medium text-earth-900">{l(sam.item)}</p>
                        <span className="text-xs text-earth-600">Qty: {sam.quantity}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 border-t border-gold-500/25 pt-4">
                <p className="text-xs text-earth-600">
                  Prefer a verified Pandit to officiate this Puja live via video or at your home?
                </p>
                <Link
                  to="/pandits"
                  className="mt-3 block w-full rounded-xl bg-saffron-500 py-2.5 text-center text-xs font-semibold text-ivory-50 hover:bg-saffron-600"
                >
                  Book Verified Pandit for {l(activePuja.title)}
                </Link>
              </div>
            </div>
          </div>

          {/* Step-by-Step Vidhi */}
          <div className="space-y-5 lg:col-span-8">
            <div className="sacred-manuscript-card rounded-2xl p-6">
              <h2 className="font-sacred text-3xl font-bold text-maroon-900">
                {l(activePuja.title)}
              </h2>
              <p className="mt-1 text-xs font-semibold text-saffron-600">
                Occasion: {activePuja.occasion}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-earth-800">
                {l(activePuja.overview)}
              </p>
            </div>

            {activePuja.steps?.map((step) => (
              <div
                key={step.stepNumber}
                className="sacred-manuscript-card rounded-2xl p-6"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon-800 text-xs font-bold text-gold-400">
                    {step.stepNumber}
                  </span>
                  <h4 className="font-sacred text-xl font-bold text-maroon-900">
                    {l(step.title)}
                  </h4>
                </div>

                {step.sanskritMantra && (
                  <p
                    lang="sa"
                    className="mt-4 rounded-xl bg-ivory-200/60 p-4 font-devanagari text-base font-medium text-maroon-900"
                  >
                    {step.sanskritMantra}
                  </p>
                )}

                <p className="mt-3 text-sm leading-relaxed text-earth-800">
                  {l(step.instruction)}
                </p>
              </div>
            ))}

            {activePuja.vidhiNotes && l(activePuja.vidhiNotes) && (
              <div className="flex items-start gap-3 rounded-2xl border border-saffron-500/40 bg-saffron-500/10 p-5 text-sm text-maroon-900">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-saffron-600" />
                <p>{l(activePuja.vidhiNotes)}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
