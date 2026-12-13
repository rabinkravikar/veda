import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import MainLayout from '../layouts/MainLayout.jsx';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import AuthLayout from '../layouts/AuthLayout.jsx';
import ProtectedRoute from '../components/common/ProtectedRoute.jsx';
import HomePage from '../pages/HomePage.jsx';

const AboutPage = lazy(() => import('../pages/AboutPage.jsx'));
const VedicKnowledgePage = lazy(() => import('../pages/VedicKnowledgePage.jsx'));
const JyotishaKnowledgePage = lazy(() => import('../pages/JyotishaKnowledgePage.jsx'));
const ScriptureLibraryPage = lazy(() => import('../pages/ScriptureLibraryPage.jsx'));
const MantraLibraryPage = lazy(() => import('../pages/MantraLibraryPage.jsx'));
const BhajanLibraryPage = lazy(() => import('../pages/BhajanLibraryPage.jsx'));
const ShlokaKoshaPage = lazy(() => import('../pages/ShlokaKoshaPage.jsx'));
const PujaPaddhatiPage = lazy(() => import('../pages/PujaPaddhatiPage.jsx'));
const AstrologyPage = lazy(() => import('../pages/AstrologyPage.jsx'));
const NumerologyPage = lazy(() => import('../pages/NumerologyPage.jsx'));
const CalendarPage = lazy(() => import('../pages/CalendarPage.jsx'));
const PanditBookingPage = lazy(() => import('../pages/PanditBookingPage.jsx'));
const ConsultationPage = lazy(() => import('../pages/ConsultationPage.jsx'));
const ArticlesPage = lazy(() => import('../pages/ArticlesPage.jsx'));
const ArticleDetailPage = lazy(() => import('../pages/ArticleDetailPage.jsx'));
const TantraAgamaPage = lazy(() => import('../pages/TantraAgamaPage.jsx'));
const YogaMeditationPage = lazy(() => import('../pages/YogaMeditationPage.jsx'));
const ContactPage = lazy(() => import('../pages/ContactPage.jsx'));
const MembershipPage = lazy(() => import('../pages/MembershipPage.jsx'));
const GlobalSearchPage = lazy(() => import('../pages/GlobalSearchPage.jsx'));
const ChatPage = lazy(() => import('../pages/ChatPage.jsx'));
const LoginPage = lazy(() => import('../pages/LoginPage.jsx'));
const RegisterPage = lazy(() => import('../pages/RegisterPage.jsx'));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage.jsx'));

const UserDashboardPage = lazy(() => import('../pages/dashboards/UserDashboardPage.jsx'));
const PanditDashboardPage = lazy(() => import('../pages/dashboards/PanditDashboardPage.jsx'));
const AdminDashboardPage = lazy(() => import('../pages/dashboards/AdminDashboardPage.jsx'));

function SacredLoader() {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2 py-16 text-center">
      <span className="flex h-11 w-11 animate-pulse items-center justify-center rounded-full border border-gold-500 bg-maroon-800 font-devanagari text-lg text-gold-400">
        ॐ
      </span>
      <p className="text-xs font-medium text-earth-600">Loading sanctuary module...</p>
    </div>
  );
}

export default function AppRouter() {
  return (
    <Suspense fallback={<SacredLoader />}>
      <Routes>
        {/* Main Public & Sanctuary Modules */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/vedic-knowledge" element={<VedicKnowledgePage />} />
          <Route path="/jyotisha-knowledge" element={<JyotishaKnowledgePage />} />
          <Route path="/scriptures" element={<ScriptureLibraryPage />} />
          <Route path="/mantras" element={<MantraLibraryPage />} />
          <Route path="/bhajans" element={<BhajanLibraryPage />} />
          <Route path="/shlokas" element={<ShlokaKoshaPage />} />
          <Route path="/puja-paddhati" element={<PujaPaddhatiPage />} />
          <Route path="/astrology" element={<AstrologyPage />} />
          <Route path="/numerology" element={<NumerologyPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/pandits" element={<PanditBookingPage />} />
          <Route path="/consultations" element={<ConsultationPage />} />
          <Route path="/articles/:slug" element={<ArticleDetailPage />} />
          <Route path="/pages/:slug" element={<ArticleDetailPage websitePage />} />
          <Route path="/dharmik-news" element={<ArticlesPage newsLane="religious_news" />} />
          <Route path="/religion-news" element={<ArticlesPage newsLane="religious_news" />} />
          <Route path="/jivan-darshan" element={<ArticlesPage moduleType="jivan_darshan" />} />
          <Route path="/astrology-news" element={<ArticlesPage newsLane="astrology_news" />} />
          <Route path="/articles" element={<ArticlesPage />} />
          <Route path="/tantra-agama" element={<TantraAgamaPage />} />
          <Route path="/yoga-meditation" element={<YogaMeditationPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="/search" element={<GlobalSearchPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Auth Routes */}
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        {/* RBAC Protected Role Dashboards */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <DashboardLayout />
            </ProtectedRoute>
          }
        >
          <Route path="user" element={<UserDashboardPage />} />
          <Route path="chat/:id" element={<ChatPage />} />
          <Route
            path="practitioner"
            element={
              <ProtectedRoute
                allowedRoles={[
                  'pandit',
                  'astrologer',
                  'numerologist',
                  'vedic_scholar',
                  'content_editor',
                  'admin',
                  'super_admin',
                ]}
              >
                <PanditDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="admin"
            element={
              <ProtectedRoute allowedRoles={['admin', 'content_editor', 'vedic_scholar', 'astrologer', 'super_admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />
        </Route>
      </Routes>
    </Suspense>
  );
}
