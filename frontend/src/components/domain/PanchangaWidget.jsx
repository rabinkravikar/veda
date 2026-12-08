import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Sun, Moon, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/index.js';

export default function PanchangaWidget({ panchanga }) {
  const { l, t } = useTranslation();
  if (!panchanga) return null;

  const bs = panchanga.bikramSambat;
  const p = panchanga.panchanga;

  return (
    <div className="sacred-manuscript-card rounded-2xl p-6">
      <div className="flex items-center justify-between border-b border-gold-500/30 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-saffron-600">
            Bikram Sambat {bs?.year}
          </span>
          <h3 className="font-sacred text-2xl font-bold text-maroon-900">
            {l(bs?.monthName)} {bs?.day}, {bs?.year} BS
          </h3>
          <p className="text-xs text-earth-600">Gregorian: {panchanga.gregorianDate}</p>
        </div>
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-maroon-800 text-gold-400">
          <Calendar className="h-6 w-6" />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-ivory-200/50 p-3">
          <span className="text-xs text-earth-600">Tithi & Paksha</span>
          <p className="mt-0.5 font-semibold text-maroon-900">{l(p?.tithi)}</p>
        </div>
        <div className="rounded-xl bg-ivory-200/50 p-3">
          <span className="text-xs text-earth-600">Nakshatra</span>
          <p className="mt-0.5 font-semibold text-maroon-900">{l(p?.nakshatra)}</p>
        </div>
        <div className="rounded-xl bg-ivory-200/50 p-3">
          <span className="text-xs text-earth-600">Yoga / Karana</span>
          <p className="mt-0.5 font-semibold text-maroon-900">
            {l(p?.yoga)} • {l(p?.karana)}
          </p>
        </div>
        <div className="rounded-xl bg-ivory-200/50 p-3">
          <span className="flex items-center gap-1 text-xs text-earth-600">
            <Sun className="h-3.5 w-3.5 text-saffron-500" /> Sunrise / Sunset
          </span>
          <p className="mt-0.5 text-xs font-semibold text-maroon-900">
            {p?.sunrise} — {p?.sunset}
          </p>
        </div>
      </div>

      {panchanga.festivals?.length > 0 && (
        <div className="mt-4 rounded-xl border border-saffron-500/30 bg-saffron-500/10 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-saffron-600">
            <Sparkles className="h-3.5 w-3.5" />
            Sacred Observance Today
          </div>
          <p className="mt-1 font-semibold text-maroon-900">
            {l(panchanga.festivals[0].name)}
          </p>
          <p className="mt-0.5 text-xs text-earth-600">
            {l(panchanga.festivals[0].description)}
          </p>
        </div>
      )}

      <div className="mt-4 flex justify-end">
        <Link
          to="/calendar"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-800 hover:text-saffron-600"
        >
          <Moon className="h-3.5 w-3.5" />
          {t('nav.calendar')} &rarr;
        </Link>
      </div>
    </div>
  );
}
