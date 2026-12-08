import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, useTranslation } from '../../i18n/index.js';
import { setLanguage, showToast } from '../../features/ui/uiSlice.js';
import { setUserState } from '../../features/auth/authSlice.js';
import { authService } from '../../services/authService.js';

export default function LanguageSwitcher({ compact = false }) {
  const dispatch = useDispatch();
  const activeLang = useSelector((state) => state.ui.language);
  const { user, isAuthenticated } = useSelector((state) => state.auth);
  const { t } = useTranslation();
  const [savingLanguage, setSavingLanguage] = useState(false);

  const changeLanguage = async (code) => {
    if (savingLanguage || (activeLang === code && (!isAuthenticated || user?.preferredLanguage === code))) return;
    dispatch(setLanguage(code));
    if (!isAuthenticated || !user?._id || user.preferredLanguage === code) return;

    setSavingLanguage(true);
    try {
      const response = await authService.updateProfile({ preferredLanguage: code });
      dispatch(setUserState(response.data));
    } catch {
      dispatch(setLanguage(user.preferredLanguage || 'en'));
      dispatch(showToast({ type: 'error', message: t('dashboard.languageSaveFailed') }));
    } finally {
      setSavingLanguage(false);
    }
  };

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-gold-500/40 bg-ivory-100/90 px-1.5 py-1 sm:px-2 text-xs">
      <Globe className="h-3.5 w-3.5 text-saffron-600 shrink-0" />
      {LANGUAGE_OPTIONS.map((opt) => {
        const isActive = activeLang === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => changeLanguage(opt.code)}
            disabled={savingLanguage}
            title={opt.label}
            className={`rounded-full ${compact ? 'px-1 sm:px-2' : 'px-2'} py-0.5 font-medium transition-colors cursor-pointer ${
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
