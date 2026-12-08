import React from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../../i18n/index.js';
import { setLanguage } from '../../features/ui/uiSlice.js';

export default function LanguageSwitcher({ compact = false }) {
  const dispatch = useDispatch();
  const activeLang = useSelector((state) => state.ui.language);

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-gold-500/40 bg-ivory-100/90 px-2 py-1 text-xs">
      <Globe className="h-3.5 w-3.5 text-saffron-600 shrink-0" />
      {LANGUAGE_OPTIONS.map((opt) => {
        const isActive = activeLang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => dispatch(setLanguage(opt.code))}
            title={opt.label}
            className={`rounded-full px-2 py-0.5 font-medium transition-colors cursor-pointer ${
              isActive
                ? 'bg-maroon-800 text-ivory-50 shadow-xs'
                : 'text-earth-800 hover:bg-gold-200/60'
            }`}
          >
            {compact ? opt.code.toUpperCase() : opt.native}
          </button>
        );
      })}
    </div>
  );
}
