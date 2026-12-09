import React from 'react';
import { BookOpen, Sparkles } from 'lucide-react';
import { useTranslation } from '../../i18n/index.js';

const localizedText = (value, l) => {
  if (typeof value === 'string') return value;
  return l(value);
};
const rightsAttribution = (rights) => {
  if (!rights || rights.basis === 'unknown') return '';
  const credit = rights.translator || rights.rightsHolder || rights.licenseName || rights.basis.replaceAll('_', ' ');
  return credit ? `Rights: ${credit}` : '';
};

export default function ShlokaCard({ shloka, showCommentary = true }) {
  const { t, l } = useTranslation();
  if (!shloka) return null;
  const translation = localizedText(shloka.translation, l);
  const bhavartha = localizedText(shloka.bhavartha, l);
  const commentary = localizedText(shloka.commentary, l);
  const wordMeanings = (shloka.wordByWordMeaning || []).filter((entry) => localizedText(entry.meaning, l));
  const traditionalCommentaries = (shloka.traditionalCommentaries || []).filter((entry) => localizedText(entry.text, l));

  return (
    <article className="sacred-manuscript-card sacred-double-border rounded-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gold-500/25 pb-4">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-saffron-600">
          <BookOpen className="h-4 w-4" />
          <span>{shloka.scriptureTitle?.en || shloka.scriptureSlug?.replace(/-/g, ' ')} • {shloka.chapterNumber}.{shloka.verseNumber}</span>
        </div>
        {shloka.chandas && <span className="rounded-full bg-maroon-800/10 px-3 py-0.5 text-xs font-medium text-maroon-800">Chandas: {shloka.chandas}</span>}
      </div>
      {shloka.contributor && <p className="mt-3 text-xs text-earth-600">Author / contributor: {shloka.contributor}</p>}

      {shloka.sanskritDevanagari && <blockquote lang="sa" className="my-6 whitespace-pre-line text-center font-devanagari text-xl font-semibold text-maroon-900 sm:text-2xl">{shloka.sanskritDevanagari}</blockquote>}
      {shloka.transliterationIAST && <p className="mb-5 whitespace-pre-line text-center text-sm italic text-earth-600">{shloka.transliterationIAST}</p>}
      {shloka.padachheda && <div className="mb-4 rounded-xl bg-ivory-200/55 px-4 py-3 text-xs leading-relaxed text-earth-800"><strong className="text-maroon-800">Padaccheda: </strong>{shloka.padachheda}</div>}

      {wordMeanings.length > 0 && <section className="mb-5 rounded-xl border border-gold-500/25 bg-ivory-50 p-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-maroon-800">Word-by-word meaning</h4>
        <dl className="mt-3 grid gap-2 sm:grid-cols-2">{wordMeanings.map((entry, index) => <div key={`${entry.word}-${index}`} className="rounded-lg bg-ivory-100 p-3 text-sm"><dt className="font-semibold text-maroon-900">{entry.word}{entry.transliterationIAST && <span className="ml-2 font-normal italic text-earth-600">{entry.transliterationIAST}</span>}</dt><dd className="mt-1 leading-relaxed text-earth-800">{localizedText(entry.meaning, l)}</dd></div>)}</dl>
      </section>}

      <div className="space-y-4 border-t border-gold-500/25 pt-4">
        {translation && <div><h4 className="text-xs font-bold uppercase tracking-wider text-maroon-800">{t('common.meaning')} / Translation</h4><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-earth-800 sm:text-base">{translation}</p>{rightsAttribution(shloka.translationRights) && <p className="mt-1 text-[11px] text-earth-500">{rightsAttribution(shloka.translationRights)}</p>}</div>}
        {bhavartha && <div className="rounded-xl bg-ivory-100 p-4"><h4 className="text-xs font-bold uppercase tracking-wider text-maroon-800">Bhavartha</h4><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-earth-800">{bhavartha}</p>{rightsAttribution(shloka.bhavarthaRights) && <p className="mt-1 text-[11px] text-earth-500">{rightsAttribution(shloka.bhavarthaRights)}</p>}</div>}
        {showCommentary && commentary && <div className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4"><h5 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-saffron-600"><Sparkles className="h-3.5 w-3.5" />Editorial commentary</h5><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-earth-600">{commentary}</p>{rightsAttribution(shloka.commentaryRights) && <p className="mt-1 text-[11px] text-earth-500">{rightsAttribution(shloka.commentaryRights)}</p>}</div>}
        {showCommentary && traditionalCommentaries.map((entry, index) => <div key={`${entry.commentator}-${entry.workTitle}-${index}`} className="rounded-xl border border-gold-500/25 bg-ivory-50 p-4"><h5 className="text-xs font-bold uppercase tracking-wider text-saffron-600">{[entry.tradition, entry.commentator, entry.workTitle].filter(Boolean).join(' · ') || 'Traditional commentary'}</h5><p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-earth-600">{localizedText(entry.text, l)}</p>{entry.sourceReference && <p className="mt-2 text-[11px] text-earth-500">Source: {entry.sourceReference}</p>}{rightsAttribution(entry.rights) && <p className="mt-1 text-[11px] text-earth-500">{rightsAttribution(entry.rights)}</p>}</div>)}
      </div>
      {(shloka.sourceReferences || []).length > 0 && <footer className="mt-5 border-t border-gold-500/25 pt-3"><h5 className="text-[11px] font-bold uppercase tracking-wider text-maroon-800">Source references</h5><ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-earth-600">{shloka.sourceReferences.map((reference, index) => <li key={`${reference}-${index}`}>{reference}</li>)}</ul></footer>}
    </article>
  );
}
