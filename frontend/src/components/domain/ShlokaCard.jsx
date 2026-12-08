import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/index.js';

export default function ShlokaCard({ shloka, showCommentary = true }) {
  const { t, l } = useTranslation();
  if (!shloka) return null;

  return (
    <article className="sacred-manuscript-card sacred-double-border rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/25 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-saffron-600">
          <BookOpen className="h-4 w-4" />
          <span>
            {shloka.scriptureSlug?.replace(/-/g, ' ')} • {shloka.chapterNumber}.
            {shloka.verseNumber}
          </span>
        </div>
        {shloka.chandas && (
          <span className="rounded-full bg-maroon-800/10 px-3 py-0.5 text-xs font-medium text-maroon-800">
            Chandas: {shloka.chandas}
          </span>
        )}
      </div>

      <blockquote
        lang="sa"
        className="my-6 whitespace-pre-line text-center font-devanagari text-xl font-semibold text-maroon-900 sm:text-2xl"
      >
        {shloka.sanskritDevanagari}
      </blockquote>

      {shloka.transliterationIAST && (
        <p className="mb-5 whitespace-pre-line text-center text-sm italic text-earth-600">
          {shloka.transliterationIAST}
        </p>
      )}

      {shloka.padachheda && (
        <div className="mb-4 rounded-xl bg-ivory-200/55 px-4 py-3 text-xs leading-relaxed text-earth-800">
          <strong className="text-maroon-800">Padachheda: </strong>
          {shloka.padachheda}
        </div>
      )}

      <div className="space-y-3 border-t border-gold-500/25 pt-4">
        <div>
          <h4 className="text-xs font-bold tracking-wider uppercase text-maroon-800">
            {t('common.meaning')}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-earth-800 sm:text-base">
            {l(shloka.translation)}
          </p>
        </div>

        {showCommentary && shloka.commentary && l(shloka.commentary) && (
          <div className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
            <h5 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600">
              <Sparkles className="h-3.5 w-3.5" />
              {t('common.commentary')}
            </h5>
            <p className="mt-1 text-sm leading-relaxed text-earth-600">
              {l(shloka.commentary)}
            </p>
          </div>
        )}
      </div>
    </article>
  );
}
