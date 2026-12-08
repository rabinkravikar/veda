import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Menu,
  X,
  ChevronDown,
  UserCircle2,
  LogOut,
  LayoutDashboard,
  Search,
} from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { useTranslation } from '../../i18n/index.js';
import { logout } from '../../features/auth/authSlice.js';
import { showToast } from '../../features/ui/uiSlice.js';
import { authService } from '../../services/authService.js';
import { usePublicNavigationStructure } from '../../hooks/usePublicNavigationStructure.js';
import { buildMobileNavigationLinks, orderNavigationItems } from '../../utils/navigationStructure.js';

export const getDashboardPathForRole = (role) => {
  if (role === 'admin' || role === 'super_admin') return '/dashboard/admin';
  if (['pandit', 'astrologer', 'numerologist', 'vedic_scholar', 'content_editor'].includes(role)) {
    return '/dashboard/practitioner';
  }
  return '/dashboard/user';
};

export default function Navbar() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useSelector((state) => state.auth);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const navigationStructure = usePublicNavigationStructure();

  const submitSearch = (event) => {
    event.preventDefault();
    const query = searchQuery.trim();
    if (query.length >= 2) {
      navigate(`/search?q=${encodeURIComponent(query)}`);
      setMobileOpen(false);
    }
  };

  const knowledgeLinks = [
    { id: 'vedic-knowledge', to: '/vedic-knowledge', label: t('nav.knowledge') },
    { id: 'jyotisha-knowledge', to: '/jyotisha-knowledge', label: t('nav.astrologyKnowledge') },
    { id: 'scriptures', to: '/scriptures', label: t('nav.scriptures') },
    { id: 'mantras', to: '/mantras', label: t('nav.mantras') },
    { id: 'bhajans', to: '/bhajans', label: t('nav.bhajans', 'Bhajans') },
    { id: 'shlokas', to: '/shlokas', label: t('nav.shlokas', 'Shloka Kosha') },
    { id: 'puja', to: '/puja-paddhati', label: t('nav.puja') },
    { id: 'tantra', to: '/tantra-agama', label: t('nav.tantra') },
    { id: 'yoga', to: '/yoga-meditation', label: t('nav.yoga') },
    { id: 'articles', to: '/articles', label: t('nav.articles') },
    { id: 'religion-news', to: '/religion-news', label: t('nav.religionNews') },
    { id: 'astrology-news', to: '/astrology-news', label: t('nav.astrologyNews') },
  ];

  const sacredServicesLinks = [
    { id: 'pandits', to: '/pandits', label: t('nav.pandits') },
    { id: 'consultations', to: '/consultations', label: t('nav.consultations') },
    { id: 'astrology', to: '/astrology', label: t('nav.astrology') },
    { id: 'numerology', to: '/numerology', label: t('nav.numerology') },
    { id: 'calendar', to: '/calendar', label: t('nav.calendar') },
    { id: 'membership', to: '/membership', label: t('nav.join') },
    { id: 'about', to: '/about', label: t('nav.about') },
    { id: 'contact', to: '/contact', label: t('nav.contact') },
  ];
  const orderedKnowledgeLinks = orderNavigationItems(knowledgeLinks, navigationStructure.knowledgeOrder);
  const orderedServiceLinks = orderNavigationItems(sacredServicesLinks, navigationStructure.servicesOrder);
  const primaryHeaderItems = {
    home: { id: 'home', to: '/', label: t('nav.home'), end: true },
    calendar: { id: 'calendar', to: '/calendar', label: t('nav.calendar') },
    pandits: { id: 'pandits', to: '/pandits', label: t('nav.pandits') },
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      dispatch(showToast({ type: 'error', message: t('nav.logoutServerFailure') }));
    }
    dispatch(logout());
    setMobileOpen(false);
    navigate('/');
  };

  const renderDropdown = (id, label, links) => (
    <div
      key={id}
      className="relative"
      onMouseEnter={() => setOpenDropdown(id)}
      onMouseLeave={() => setOpenDropdown(null)}
      onFocus={() => setOpenDropdown(id)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpenDropdown(null); }}
    >
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={openDropdown === id}
        aria-controls={`${id}-navigation-menu`}
        onClick={() => setOpenDropdown(id)}
        className="flex items-center gap-1 py-2 text-sm font-medium text-earth-800 hover:text-maroon-800 cursor-pointer"
      >
        {label} <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {openDropdown === id && (
        <div id={`${id}-navigation-menu`} className="absolute left-0 top-full w-60 rounded-2xl border border-gold-500/40 bg-ivory-50 p-2 shadow-xl">
          {links.map((item) => (
            <NavLink
              key={item.id}
              to={item.to}
              onClick={() => setOpenDropdown(null)}
              className={({ isActive }) => `block rounded-xl px-3.5 py-2 text-sm transition ${isActive ? 'bg-maroon-800 text-ivory-50' : 'text-earth-800 hover:bg-gold-200/40'}`}
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );

  const renderDesktopItem = (id) => {
    if (id === 'knowledge') return renderDropdown(id, t('nav.scriptures'), orderedKnowledgeLinks);
    if (id === 'services') return renderDropdown(id, <>{t('nav.astrology')} {t('nav.more')}</>, orderedServiceLinks);
    const item = primaryHeaderItems[id];
    if (!item) return null;
    return <NavLink key={item.id} to={item.to} end={item.end} className={({ isActive }) => `text-sm font-medium transition ${isActive ? 'text-saffron-600 font-semibold' : 'text-earth-800 hover:text-maroon-800'}`}>{item.label}</NavLink>;
  };

  const mobileNavigationLinks = buildMobileNavigationLinks({
    headerOrder: navigationStructure.headerOrder,
    primaryItems: primaryHeaderItems,
    knowledgeItems: orderedKnowledgeLinks,
    serviceItems: orderedServiceLinks,
  });

  return (
    <header onKeyDown={(event) => { if (event.key === 'Escape') setOpenDropdown(null); }} className="sticky top-0 z-40 border-b border-gold-500/35 bg-ivory-50/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-3.5 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link to="/" className="flex items-center gap-2 sm:gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full border border-gold-500 bg-maroon-800 font-devanagari text-lg font-bold text-gold-400 shadow-xs">
            ॐ
          </div>
          <div>
            <span className="block font-sacred text-lg font-bold tracking-wide text-maroon-900 sm:text-2xl leading-none">
              {t('brand.name')}
            </span>
            <span className="hidden text-[11px] text-earth-600 xl:block">
              {t('brand.tagline')}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-5 lg:flex">
          {navigationStructure.headerOrder.map(renderDesktopItem)}
        </nav>

        {/* Right Controls */}
        <div className="hidden items-center gap-3 lg:flex">
          <form onSubmit={submitSearch} className="flex items-center rounded-xl border border-gold-500/40 bg-white px-2">
            <Search className="h-4 w-4 text-saffron-600" />
            <input aria-label={t('nav.searchLabel')} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t('nav.searchPlaceholder')} className="w-24 bg-transparent px-2 py-2 text-xs outline-none xl:w-32" />
          </form>
          <LanguageSwitcher />
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2">
              <Link
                to={getDashboardPathForRole(user.role)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gold-500/50 bg-ivory-100 px-3 py-1.5 text-xs font-semibold text-maroon-900 hover:bg-gold-200/50"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-saffron-600" />
                {t('nav.dashboard')}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title={t('nav.signOut')}
                className="rounded-xl p-2 text-earth-600 hover:bg-maroon-800/10 hover:text-maroon-900 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3 py-1.5 text-xs font-semibold text-maroon-900 hover:text-saffron-600"
              >
                {t('nav.signIn')}
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-maroon-800 px-3.5 py-2 text-xs font-semibold text-ivory-50 shadow-xs transition hover:bg-saffron-600"
              >
                {t('nav.join')}
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex items-center gap-2 lg:hidden">
          <LanguageSwitcher compact />
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-xl border border-gold-500/40 p-2 text-maroon-900"
            aria-label={mobileOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation-drawer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div id="mobile-navigation-drawer" className="border-t border-gold-500/30 bg-ivory-50 px-4 py-4 lg:hidden">
          <form onSubmit={submitSearch} className="mb-4 flex items-center gap-2 rounded-xl border border-gold-500/40 bg-white px-3 py-2">
            <Search className="h-4 w-4 text-saffron-600" />
            <input aria-label={t('nav.searchLabel')} value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder={t('nav.mobileSearchPlaceholder')} className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
            <button type="submit" className="text-xs font-semibold text-maroon-800">{t('nav.search')}</button>
          </form>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {mobileNavigationLinks.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 font-medium ${
                    isActive ? 'bg-maroon-800 text-ivory-50' : 'bg-ivory-100 text-earth-800'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-gold-500/25 pt-4">
            {isAuthenticated && user ? (
              <>
                <Link
                  to={getDashboardPathForRole(user.role)}
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-maroon-800 px-4 py-2 text-xs font-semibold text-ivory-50"
                >
                  <UserCircle2 className="h-4 w-4" />
                  {user.fullName} ({t('nav.dashboard')})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-xs font-semibold text-maroon-800"
                >
                  {t('nav.signOut')}
                </button>
              </>
            ) : (
              <div className="flex w-full gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl border border-maroon-800 py-2 text-center text-xs font-semibold text-maroon-900"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-xl bg-maroon-800 py-2 text-center text-xs font-semibold text-ivory-50"
                >
                  {t('nav.join')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
