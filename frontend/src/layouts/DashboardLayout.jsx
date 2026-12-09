import React, { useEffect } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from '../i18n/index.js';
import {
  User,
  CalendarCheck,
  ShieldCheck,
  ArrowLeft,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import Navbar from '../components/common/Navbar.jsx';
import Footer from '../components/common/Footer.jsx';
import ToastRegion from '../components/common/ToastRegion.jsx';
import { usePublicNavigationStructure } from '../hooks/usePublicNavigationStructure.js';
import { orderNavigationItems } from '../utils/navigationStructure.js';
import { getAssignedAdminWorkspaceIds, hasAssignedAdminWorkspace } from '../utils/dashboardAccess.js';
import { fetchCurrentAdminAccess } from '../features/auth/authSlice.js';

export default function DashboardLayout() {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { t, language } = useTranslation();
  const navigationStructure = usePublicNavigationStructure();
  const role = user?.role || 'user';
  const userId = user?._id || user?.id;
  useEffect(() => {
    if (!userId || !['admin', 'content_editor', 'vedic_scholar', 'astrologer'].includes(role)) return undefined;
    let requestInFlight = false;
    const refreshAssignment = () => {
      if (requestInFlight) return;
      requestInFlight = true;
      dispatch(fetchCurrentAdminAccess(userId)).finally(() => { requestInFlight = false; });
    };
    refreshAssignment();
    window.addEventListener('focus', refreshAssignment);
    return () => window.removeEventListener('focus', refreshAssignment);
  }, [dispatch, role, userId]);
  const roleLabel = t(`shell.roles.${role}`, role.replaceAll('_', ' '));
  const assignedWorkspaceIds = getAssignedAdminWorkspaceIds(user?.adminAccess);
  const canOpenAdminConsole = role === 'super_admin' || hasAssignedAdminWorkspace(user?.adminAccess);

  const navItems = [
    { id: 'user-dashboard', to: '/dashboard/user', label: t('shell.dashboard.seekerOverview'), icon: User, roles: ['*'] },
    {
      id: 'practitioner-desk',
      to: '/dashboard/practitioner',
      label: t('shell.dashboard.practitionerDesk'),
      icon: CalendarCheck,
      roles: ['pandit', 'astrologer', 'numerologist', 'vedic_scholar', 'content_editor', 'admin', 'super_admin'],
    },
    {
      id: 'astrologer-desk',
      to: '/dashboard/practitioner',
      label: t('shell.dashboard.astrologerDesk'),
      icon: Sparkles,
      roles: ['super_admin'],
    },
    {
      id: 'admin-console',
      to: '/dashboard/admin',
      label: t('shell.dashboard.adminConsole'),
      icon: ShieldCheck,
      roles: ['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin'],
    },
    { id: 'scriptures', to: '/scriptures', label: t('shell.dashboard.scriptureSvadhyaya'), icon: BookOpen, roles: ['*'] },
  ].filter((item) => {
    if (item.id === 'admin-console') return canOpenAdminConsole;
    return item.roles.includes('*') || item.roles.includes(role);
  });
  const sidebarOrder = [...navigationStructure.sidebarOrder];
  if (!sidebarOrder.includes('astrologer-desk')) {
    const practitionerDeskIndex = sidebarOrder.indexOf('practitioner-desk');
    sidebarOrder.splice(practitionerDeskIndex < 0 ? sidebarOrder.length : practitionerDeskIndex + 1, 0, 'astrologer-desk');
  }
  const orderedNavItems = orderNavigationItems(navItems, sidebarOrder);

  return (
    <div className="flex min-h-screen flex-col bg-ivory-50">
      <Navbar />
      <ToastRegion />
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
        <aside className="w-full shrink-0 lg:w-68">
          <div className="sacred-manuscript-card rounded-2xl p-5">
            <div className="border-b border-gold-500/30 pb-4">
              <span lang={language} className="inline-block rounded-full bg-saffron-500/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-saffron-600">
                {roleLabel}
              </span>
              <h2 className="mt-2 font-sacred text-2xl font-bold text-maroon-900">
                {user?.fullName}
              </h2>
              <p className="text-xs text-earth-600">{user?.email}</p>
              {user?.adminAccess?.assignmentTitle && <p className="mt-1 text-xs text-earth-700"><strong>{t('shell.dashboard.assignmentTitle', 'Assignment title')}:</strong> {user.adminAccess.assignmentTitle}</p>}
              {assignedWorkspaceIds.length > 0 && <div className="mt-3">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-earth-600">{t('shell.dashboard.assignedWorkspaces')}</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5" aria-label={t('shell.dashboard.assignedWorkspaces')}>
                  {assignedWorkspaceIds.map((workspaceId) => <span key={workspaceId} className="rounded-full border border-gold-500/35 bg-ivory-100 px-2 py-1 text-[10px] font-medium text-maroon-800">{t(`shell.workspaces.${workspaceId}`, workspaceId.replaceAll('-', ' '))}</span>)}
                </div>
              </div>}
            </div>

            <nav className="mt-4 space-y-1.5">
              {orderedNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.id}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                        isActive && !(role === 'super_admin' && item.id === 'practitioner-desk')
                          ? 'bg-maroon-800 text-ivory-50'
                          : 'text-earth-800 hover:bg-gold-200/40'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>

            <div className="mt-6 border-t border-gold-500/25 pt-4">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-800 hover:text-saffron-600"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> {t('shell.dashboard.returnHome')}
              </Link>
            </div>
          </div>
        </aside>

        <section className="flex-1">
          <Outlet />
        </section>
      </div>
      <Footer />
    </div>
  );
}
