import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock3, MapPin, Moon, Sun } from 'lucide-react';

const SUN_RASHIS = ['Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya', 'Tula', 'Vrischika', 'Dhanu', 'Makara', 'Kumbha', 'Meena'];

export default function PanchangaWidget({ panchanga, location }) {
  if (!panchanga) return null;
  if (panchanga.available === false) {
    return (
      <div className="sacred-manuscript-card rounded-2xl border border-amber-500/40 p-6">
        <p className="text-xs font-bold uppercase tracking-wide text-amber-800">Panchanga calculations unavailable</p>
        <p className="mt-2 text-sm text-earth-700">{panchanga.message}</p>
        {panchanga.requestedDate && <p className="mt-2 text-xs text-earth-600">Requested Gregorian date: {panchanga.requestedDate}</p>}
      </div>
    );
  }

  const details = panchanga.panchanga || {};
  const bs = panchanga.bikramSambat;
  return (
    <article className="sacred-manuscript-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gold-500/30 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-saffron-700">Calculated at local sunrise · {panchanga.gregorianDate}</span>
          <h2 className="mt-1 font-sacred text-2xl font-bold text-maroon-900">{bs ? `${bs.monthName} ${bs.day}, ${bs.year} BS` : 'Bikram Sambat conversion unavailable'}</h2>
          <p className="mt-1 text-xs text-earth-700">Gregorian: {panchanga.gregorianDate}{location?.city ? ` · ${location.city}, ${location.country}` : ''} · {panchanga.location?.timeZone}</p>
        </div>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-maroon-800 text-gold-400"><Calendar className="h-5 w-5" /></span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          ['Tithi & Paksha', details.tithi],
          ['Vara', details.vara],
          ['Nakshatra & Pada', details.nakshatra ? `${details.nakshatra} · Pada ${details.nakshatraPada}` : null],
          ['Yoga', details.yoga],
          ['Karana', details.karana],
          ['Sidereal Sun sign', SUN_RASHIS[(details.sunRashiIndex || 0) - 1]],
        ].map(([label, value]) => <div key={label} className="rounded-xl bg-ivory-200/50 p-3"><span className="text-xs text-earth-600">{label}</span><p className="mt-0.5 font-semibold text-maroon-900">{value ?? '—'}</p></div>)}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3"><span className="flex items-center gap-1 text-xs font-semibold text-earth-700"><Sun className="h-3.5 w-3.5 text-saffron-600" /> Sunrise / sunset</span><p className="mt-1 text-sm font-semibold text-maroon-900">{details.sunrise || 'Unavailable'} — {details.sunset || 'Unavailable'}</p></div>
        <div className="rounded-xl border border-gold-500/25 bg-ivory-50 p-3"><span className="flex items-center gap-1 text-xs font-semibold text-earth-700"><Clock3 className="h-3.5 w-3.5 text-saffron-600" /> Rahu Kaal</span><p className="mt-1 text-sm font-semibold text-maroon-900">{details.rahuKaal ? `${details.rahuKaal.start} – ${details.rahuKaal.end}` : 'Unavailable without sunrise and sunset'}</p></div>
      </div>
      {details.muhurta && <div className="mt-3 rounded-xl bg-ivory-200/50 p-3 text-xs text-earth-700"><strong className="text-maroon-900">Traditional muhurta windows:</strong> Brahma {details.muhurta.brahma.start}–{details.muhurta.brahma.end}; Abhijit {details.muhurta.abhijit.start}–{details.muhurta.abhijit.end}. These are conventional windows, not individualized auspiciousness advice.</div>}

      <div className="mt-4">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-maroon-900"><Moon className="h-3.5 w-3.5" /> Calculated observance markers</h3>
        {panchanga.observances?.length ? <div className="mt-2 flex flex-wrap gap-2">{panchanga.observances.map((item, index) => <span key={`${item.id}-${index}`} title={item.convention || 'Calculated from astronomical tithi/solar longitude'} className="rounded-full border border-saffron-500/40 bg-saffron-500/10 px-3 py-1 text-xs font-semibold text-maroon-900">{item.name}</span>)}</div> : <p className="mt-1 text-xs text-earth-600">No listed Ekadashi, Purnima, Amavasya, Chaturthi, Pradosh, Shivaratri, or Sankranti marker at this sunrise.</p>}
        {panchanga.observances?.map((item, index) => item.convention ? <p key={`note-${item.id}-${index}`} className="mt-1 text-[11px] text-earth-600">{item.name}: {item.convention}</p> : null)}
      </div>

      <p className="mt-4 flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Engine: {panchanga.calculation?.engine || 'local astronomical calculator'}. {panchanga.calculation?.ayanamsha} Tithi markers are calculations, not named festival announcements; regional vrata decisions can differ.</p>
      {panchanga.calculation?.limitations?.map((item) => <p key={item} className="mt-1 text-[11px] text-earth-600">Limit: {item}</p>)}

      <div className="mt-4 flex justify-end"><Link to="/calendar" className="text-xs font-semibold text-maroon-800 hover:text-saffron-700">Open calendar &rarr;</Link></div>
    </article>
  );
}
