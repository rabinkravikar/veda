import React, { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Calendar } from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Footer from '../components/common/Footer.jsx';
import ToastRegion from '../components/common/ToastRegion.jsx';
import { fetchHomeEssentials } from '../features/knowledge/knowledgeSlice.js';
import { useTranslation } from '../i18n/index.js';
import useRouteSeo from '../hooks/useRouteSeo.js';

export default function MainLayout() {
  const dispatch = useDispatch();
  const { l, t, language } = useTranslation();
  useRouteSeo();
  const { todayPanchanga } = useSelector((state) => state.knowledge);

  useEffect(() => {
    if (!todayPanchanga) {
      dispatch(fetchHomeEssentials());
    }
  }, [dispatch, todayPanchanga]);

  return (
    <div className="flex min-h-screen flex-col bg-ivory-50 text-earth-800">
      {/* Top Sacred Panchanga Ribbon */}
      <div className="bg-maroon-900 px-4 py-1.5 text-xs text-ivory-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-gold-400" />
            {todayPanchanga ? (
              <span lang={language}>
                <strong className="text-gold-400">
                  {l(todayPanchanga.bikramSambat?.monthName)}{' '}
                  {todayPanchanga.bikramSambat?.day}, {todayPanchanga.bikramSambat?.year} {t('shell.vikramSamvat')}
                </strong>{' '}
                • {t('shell.tithi')}: {l(todayPanchanga.panchanga?.tithi)} • {t('shell.nakshatra')}:{' '}
                {l(todayPanchanga.panchanga?.nakshatra)}
              </span>
            ) : (
              <span lang={language}>ॐ तत्सत् • {t('brand.tagline')}</span>
            )}
          </div>
        </div>
      </div>

      <Navbar />
      <ToastRegion />

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
