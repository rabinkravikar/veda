import React, { useEffect, useState } from 'react';
import { Search, RotateCcw, Sparkles } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import { contentService } from '../services/contentService.js';
import { useTranslation } from '../i18n/index.js';

export default function MantraLibraryPage() {
  const { l } = useTranslation();
  const [mantras, setMantras] = useState([]);
  const [query, setQuery] = useState('');
  const [japaCount, setJapaCount] = useState(0);
  const [malaRounds, setMalaRounds] = useState(0);

  useEffect(() => {
    contentService
      .getMantras(query ? { q: query } : {})
      .then((res) => setMantras(res.data || []))
      .catch(() => {});
  }, [query]);

  const handleBeadClick = () => {
    if (japaCount + 1 >= 108) {
      setJapaCount(0);
      setMalaRounds((r) => r + 1);
    } else {
      setJapaCount((c) => c + 1);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Vedic Sukta • Stotra • Shanti Mantra"
        title="Mantra & Shloka Library"
        subtitle="Discover sacred Sanskrit mantras with Rishi, Chandas, Devata, transliteration, meanings, and an interactive 108-bead Japa Mala."
      />

      {/* Search + Interactive 108 Mala Strip */}
      <div className="mb-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="sacred-manuscript-card flex items-center gap-3 rounded-2xl px-5 py-4 lg:col-span-7">
          <Search className="h-5 w-5 text-maroon-800 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Mantra name, Deity (Savitr, Rudra, Ganapati), or Sanskrit..."
            className="w-full bg-transparent text-sm text-earth-900 placeholder:text-earth-400 focus:outline-none"
          />
        </div>

        <div className="sacred-manuscript-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4 lg:col-span-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-saffron-600">
              Interactive Rudraksha Mala
            </span>
            <p className="font-sacred text-xl font-bold text-maroon-900">
              Bead {japaCount} / 108 • Malas: {malaRounds}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBeadClick}
              className="rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-ivory-50 hover:bg-saffron-600 cursor-pointer"
            >
              +1 Japa
            </button>
            <button
              type="button"
              onClick={() => {
                setJapaCount(0);
                setMalaRounds(0);
              }}
              title="Reset Mala"
              className="rounded-xl border border-gold-500/40 p-2 text-earth-600 hover:text-maroon-900 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {mantras.map((m) => (
          <article
            key={m._id || m.slug}
            className="sacred-manuscript-card sacred-double-border flex flex-col justify-between rounded-2xl p-7"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/25 pb-3 text-xs">
                <span className="rounded-full bg-maroon-800 px-3 py-0.5 font-semibold text-gold-400">
                  {m.tradition}
                </span>
                <span className="font-medium text-earth-600">
                  Recommended Japa: {m.recommendedCount}x
                </span>
              </div>

              <h3 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">
                {l(m.title)}
              </h3>

              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-earth-600">
                <span>
                  <strong className="text-maroon-800">Devata:</strong> {m.deity}
                </span>
                {m.rishi && (
                  <span>
                    <strong className="text-maroon-800">Rishi:</strong> {m.rishi}
                  </span>
                )}
                {m.chandas && (
                  <span>
                    <strong className="text-maroon-800">Chandas:</strong> {m.chandas}
                  </span>
                )}
              </div>

              <blockquote
                lang="sa"
                className="my-6 rounded-xl bg-ivory-200/55 p-5 text-center font-devanagari text-xl font-semibold whitespace-pre-line text-maroon-900"
              >
                {m.sanskritText}
              </blockquote>

              {m.transliteration && (
                <p className="mb-4 whitespace-pre-line text-center text-xs italic text-earth-600">
                  {m.transliteration}
                </p>
              )}

              <div className="space-y-2 text-sm">
                <p className="leading-relaxed text-earth-800">
                  <strong className="text-maroon-900">Meaning: </strong>
                  {l(m.meaning)}
                </p>
                {m.benefits && l(m.benefits) && (
                  <p className="text-xs leading-relaxed text-earth-600">
                    <strong className="text-saffron-600">Phala-Shruti / Benefits: </strong>
                    {l(m.benefits)}
                  </p>
                )}
              </div>
            </div>

            {m.chantingRules && l(m.chantingRules) && (
              <div className="mt-5 flex items-start gap-2 rounded-xl border border-gold-500/30 bg-ivory-50 p-3.5 text-xs text-earth-600">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-saffron-600" />
                <span>
                  <strong className="text-maroon-900">Vidhi: </strong>
                  {l(m.chantingRules)}
                </span>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
