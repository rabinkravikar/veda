import React, { useEffect, useState } from 'react';
import { Calendar as CalendarIcon, Sparkles } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import PanchangaWidget from '../components/domain/PanchangaWidget.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';

export default function CalendarPage() {
  const { l } = useTranslation();
  const [selectedDate, setSelectedDate] = useState('2026-12-04');
  const [datePanchanga, setDatePanchanga] = useState(null);
  const [events, setEvents] = useState([]);
  const [observanceFilter, setObservanceFilter] = useState('All');

  useEffect(() => {
    contentService
      .getTodayPanchanga(selectedDate)
      .then((res) => setDatePanchanga(res.data))
      .catch(() => {});
  }, [selectedDate]);

  useEffect(() => {
    const params = observanceFilter === 'All' ? {} : { observance: observanceFilter };
    contentService
      .getCalendarEvents(params)
      .then((res) => setEvents(res.data || []))
      .catch(() => {});
  }, [observanceFilter]);

  const filters = ['All', 'Ekadashi', 'Purnima', 'Amavasya', 'Pradosh', 'Sankranti', 'Festival'];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Bikram Sambat 2083 • Vedic Kala-Ganana"
        title="Nepali Patro & Hindu Panchanga"
        subtitle="Inspect daily Tithi, Paksha, Nakshatra, Yoga, Karana, and filter sacred Ekadashi, Purnima, Amavasya, and Sankranti dates."
      />

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Date Inspector */}
        <div className="space-y-5 lg:col-span-5">
          <div className="sacred-manuscript-card rounded-2xl p-6">
            <label className="block text-xs font-bold uppercase tracking-wider text-maroon-800">
              Inspect Any Date (AD &rarr; Bikram Sambat & Panchanga)
            </label>
            <div className="mt-2 flex items-center gap-3">
              <CalendarIcon className="h-5 w-5 text-saffron-600" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-xl border border-gold-500/40 bg-ivory-50 px-3.5 py-2 text-sm text-earth-900 focus:border-maroon-800 focus:outline-none"
              />
            </div>
          </div>

          {datePanchanga && <PanchangaWidget panchanga={datePanchanga} />}
        </div>

        {/* Sacred Events & Vrata Timeline */}
        <div className="lg:col-span-7">
          <div className="mb-5 flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setObservanceFilter(f)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  observanceFilter === f
                    ? 'bg-maroon-800 text-ivory-50'
                    : 'border border-gold-500/40 bg-ivory-100 text-earth-800 hover:bg-gold-200/40'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {events.map((ev) => (
              <div
                key={ev._id || ev.gregorianDate}
                onClick={() => setSelectedDate(ev.gregorianDate)}
                className="sacred-manuscript-card cursor-pointer rounded-2xl p-6 transition hover:border-saffron-500"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-saffron-600">
                      {l(ev.bikramSambat?.monthName)} {ev.bikramSambat?.day},{' '}
                      {ev.bikramSambat?.year} BS
                    </span>
                    <span className="ml-2 text-xs text-earth-600">
                      ({ev.gregorianDate})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {ev.specialObservances?.map((obs) => (
                      <span
                        key={obs}
                        className="rounded-full bg-maroon-800 px-2.5 py-0.5 text-[11px] font-semibold text-gold-400"
                      >
                        {obs}
                      </span>
                    ))}
                  </div>
                </div>

                {ev.festivals?.map((fest, i) => (
                  <div key={i} className="mt-2">
                    <h3 className="font-sacred text-2xl font-bold text-maroon-900">
                      {l(fest.name)}
                    </h3>
                    <p className="mt-1 text-sm text-earth-600">{l(fest.description)}</p>
                  </div>
                ))}

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-gold-500/20 pt-3 text-xs text-earth-600">
                  <span>
                    <strong className="text-maroon-900">Tithi:</strong> {l(ev.panchanga?.tithi)}
                  </span>
                  <span>
                    <strong className="text-maroon-900">Nakshatra:</strong>{' '}
                    {l(ev.panchanga?.nakshatra)}
                  </span>
                  {ev.isAuspiciousMuhurta && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-800">
                      <Sparkles className="h-3.5 w-3.5" /> Shubha Muhurta Day
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
