import React, { useEffect } from 'react';
import { Outlet, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Sparkles, Calendar } from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Footer from '../components/common/Footer.jsx';
import { fetchHomeEssentials } from '../features/knowledge/knowledgeSlice.js';
import { clearToast } from '../features/ui/uiSlice.js';
import { useTranslation } from '../i18n/index.js';

export default function MainLayout() {
  const dispatch = useDispatch();
  const { l } = useTranslation();
  const { todayPanchanga } = useSelector((state) => state.knowledge);
  const { toast } = useSelector((state) => state.ui);

  useEffect(() => {
    if (!todayPanchanga) {
      dispatch(fetchHomeEssentials());
    }
  }, [dispatch, todayPanchanga]);

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => dispatch(clearToast()), 4500);
      return () => clearTimeout(timer);
    }
  }, [toast, dispatch]);

  return (
    <div className="flex min-h-screen flex-col bg-ivory-50 text-earth-800">
      {/* Top Sacred Panchanga Ribbon */}
      <div className="bg-maroon-900 px-4 py-1.5 text-xs text-ivory-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-3.5 w-3.5 text-gold-400" />
            {todayPanchanga ? (
              <span>
                <strong className="text-gold-400">
                  {l(todayPanchanga.bikramSambat?.monthName)}{' '}
                  {todayPanchanga.bikramSambat?.day}, {todayPanchanga.bikramSambat?.year} BS
                </strong>{' '}
                • Tithi: {l(todayPanchanga.panchanga?.tithi)} • Nakshatra:{' '}
                {l(todayPanchanga.panchanga?.nakshatra)}
              </span>
            ) : (
              <span>ॐ तत्सत् • Sanatana Vedic Knowledge & Panchanga</span>
            )}
          </div>
          <Link
            to="/ai-assistant"
            className="hidden items-center gap-1 text-gold-400 hover:underline sm:inline-flex"
          >
            <Sparkles className="h-3 w-3" />
            Ask Veda Mitra Spiritual Assistant &rarr;
          </Link>
        </div>
      </div>

      <Navbar />

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-2xl border border-gold-500/50 bg-maroon-900 px-5 py-3.5 text-sm text-ivory-50 shadow-xl">
          {toast.message}
        </div>
      )}

      <main className="flex-1">
        <Outlet />
      </main>

      <Footer />
    </div>
  );
}
