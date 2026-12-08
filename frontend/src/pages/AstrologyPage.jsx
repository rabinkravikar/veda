import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Sparkles } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import MandalaDivider from '../components/common/MandalaDivider.jsx';

const RASHIS = [
  { name: '1. Mesha (मेष)', western: 'Aries', lord: 'Mangala (Mars)', tatva: 'Agni (Fire)' },
  { name: '2. Vrishabha (वृषभ)', western: 'Taurus', lord: 'Shukra (Venus)', tatva: 'Prithvi (Earth)' },
  { name: '3. Mithuna (मिथुन)', western: 'Gemini', lord: 'Budha (Mercury)', tatva: 'Vayu (Air)' },
  { name: '4. Karkata (कर्कट)', western: 'Cancer', lord: 'Chandra (Moon)', tatva: 'Jala (Water)' },
  { name: '5. Simha (सिंह)', western: 'Leo', lord: 'Surya (Sun)', tatva: 'Agni (Fire)' },
  { name: '6. Kanya (कन्या)', western: 'Virgo', lord: 'Budha (Mercury)', tatva: 'Prithvi (Earth)' },
  { name: '7. Tula (तुला)', western: 'Libra', lord: 'Shukra (Venus)', tatva: 'Vayu (Air)' },
  { name: '8. Vrishchika (वृश्चिक)', western: 'Scorpio', lord: 'Mangala (Mars)', tatva: 'Jala (Water)' },
  { name: '9. Dhanu (धनु)', western: 'Sagittarius', lord: 'Brihaspati (Jupiter)', tatva: 'Agni (Fire)' },
  { name: '10. Makara (मकर)', western: 'Capricorn', lord: 'Shani (Saturn)', tatva: 'Prithvi (Earth)' },
  { name: '11. Kumbha (कुम्भ)', western: 'Aquarius', lord: 'Shani (Saturn)', tatva: 'Vayu (Air)' },
  { name: '12. Meena (मीन)', western: 'Pisces', lord: 'Brihaspati (Jupiter)', tatva: 'Jala (Water)' },
];

export default function AstrologyPage() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedanga Jyotisha — The Eye of the Veda"
        title="Vedic Astrology (Jyotisha Shastra)"
        subtitle="Explore Sidereal (Nirayana) Rashis, 27 Nakshatras, Vimshottari Dasha principles, and request an ethical Janma Kundali consultation."
      />

      <div className="sacred-manuscript-card sacred-double-border mb-12 rounded-3xl p-8">
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
              <Compass className="h-4 w-4" /> VedangaChakshu
            </span>
            <h3 className="mt-2 font-sacred text-3xl font-bold text-maroon-900">
              Kundali, Dasha & Muhurta as Karmic Self-Knowledge
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-earth-800">
              Classical Parashari and Jaimini Jyotisha map <em>Prarabdha Karma</em> using the
              Sidereal zodiac (Chitra Paksha Ayanamsha), Janma Lagna, Chandra Nakshatra, and
              Sixteen Divisional Charts (Shodashavarga). Rather than fatalism, Jyotisha empowers
              wise effort, mantra sadhana, and dharmic timing.
            </p>
          </div>
          <div className="flex flex-col gap-3 lg:col-span-4">
            <Link
              to="/consultations"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-maroon-800 px-5 py-3.5 text-sm font-semibold text-ivory-50 hover:bg-saffron-600"
            >
              <Sparkles className="h-4 w-4" /> Request Personal Kundali Analysis
            </Link>
            <Link
              to="/numerology"
              className="rounded-xl border border-gold-500/50 bg-ivory-50 px-5 py-3 text-center text-xs font-semibold text-maroon-900 hover:bg-gold-200/40"
            >
              Try Free Vedic Numerology Calculator
            </Link>
          </div>
        </div>
      </div>

      <MandalaDivider />

      <h3 className="mb-6 text-center font-sacred text-3xl font-bold text-maroon-900">
        Dwadasha Rashi Chakra (Twelve SiderealRashis)
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {RASHIS.map((r) => (
          <div key={r.name} className="sacred-manuscript-card rounded-2xl p-5">
            <h4 className="font-sacred text-xl font-bold text-maroon-900">{r.name}</h4>
            <p className="text-xs text-saffron-600 font-semibold">{r.western}</p>
            <div className="mt-3 space-y-1 border-t border-gold-500/20 pt-2.5 text-xs text-earth-600">
              <p>
                <strong className="text-maroon-900">Rashi Lord:</strong> {r.lord}
              </p>
              <p>
                <strong className="text-maroon-900">Tattva:</strong> {r.tatva}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
