import React, { Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import { NotificationProvider } from './context/NotificationContext';
import { Navbar } from './components/Navbar';
import { BottomTabBar, shouldShowBottomTabBar } from './components/BottomTabBar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { AdminRouteGuard } from './components/AdminRouteGuard';
import { SplashScreen, isSplashInitialVisible } from './components/SplashScreen';
import { SiteFooter } from './components/SiteFooter';
import { isFirebaseConfigured } from './services/firebase';
import {
  clearOverlayStackWithoutBack,
  closeAllOverlays,
  hasActiveOverlayHistoryEntry
} from './utils/backNavigation';

const loadLoginPage = () => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage }));
const loadSignUpPage = () => import('./pages/SignUpPage').then((m) => ({ default: m.SignUpPage }));
const loadForgotPasswordPage = () =>
  import('./pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }));
const loadOnboardingPage = () =>
  import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage }));
const loadDashboardPage = () =>
  import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage }));
const loadScholarshipsPage = () =>
  import('./pages/ScholarshipsPage').then((m) => ({ default: m.ScholarshipsPage }));
const loadScholarshipDetailPage = () =>
  import('./pages/ScholarshipDetailPage').then((m) => ({ default: m.ScholarshipDetailPage }));
const loadEligibilityCheckerPage = () =>
  import('./pages/EligibilityCheckerPage').then((m) => ({ default: m.EligibilityCheckerPage }));
const loadDeadlinesPage = () =>
  import('./pages/DeadlinesPage').then((m) => ({ default: m.DeadlinesPage }));
const loadNotificationsPage = () =>
  import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage }));
const loadHelpSupportPage = () =>
  import('./pages/HelpSupportPage').then((m) => ({ default: m.HelpSupportPage }));
const loadNotFoundPage = () =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }));
const loadProfilePage = () =>
  import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage }));
const loadDocumentsPage = () =>
  import('./pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage }));
const loadSavedPage = () => import('./pages/SavedPage').then((m) => ({ default: m.SavedPage }));
const loadSettingsPage = () =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }));
const loadPrivacyPolicyPage = () =>
  import('./pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage }));
const loadTermsPage = () => import('./pages/TermsPage').then((m) => ({ default: m.TermsPage }));
const loadAdminPortalPage = () =>
  import('./pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage }));
const loadAdminDashboardPage = () =>
  import('./pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }));
const loadFirebaseSetupPage = () =>
  import('./pages/FirebaseSetupPage').then((m) => ({ default: m.FirebaseSetupPage }));

const LoginPage = React.lazy(loadLoginPage);
const SignUpPage = React.lazy(loadSignUpPage);
const ForgotPasswordPage = React.lazy(loadForgotPasswordPage);
const OnboardingPage = React.lazy(loadOnboardingPage);
const DashboardPage = React.lazy(loadDashboardPage);
const ScholarshipsPage = React.lazy(loadScholarshipsPage);
const ScholarshipDetailPage = React.lazy(loadScholarshipDetailPage);
const EligibilityCheckerPage = React.lazy(loadEligibilityCheckerPage);
const DeadlinesPage = React.lazy(loadDeadlinesPage);
const NotificationsPage = React.lazy(loadNotificationsPage);
const HelpSupportPage = React.lazy(loadHelpSupportPage);
const NotFoundPage = React.lazy(loadNotFoundPage);
const ProfilePage = React.lazy(loadProfilePage);
const DocumentsPage = React.lazy(loadDocumentsPage);
const SavedPage = React.lazy(loadSavedPage);
const SettingsPage = React.lazy(loadSettingsPage);
const PrivacyPolicyPage = React.lazy(loadPrivacyPolicyPage);
const TermsPage = React.lazy(loadTermsPage);
const AdminPortalPage = React.lazy(loadAdminPortalPage);
const AdminDashboardPage = React.lazy(loadAdminDashboardPage);
const FirebaseSetupPage = React.lazy(loadFirebaseSetupPage);

// Non-blocking lightweight route skeleton shown only on initial uncached chunk fetch
function RouteSkeletonFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5 animate-pulse" aria-busy="true">
      <div className="h-8 w-56 rounded-xl bg-surface-elevated" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-40 rounded-2xl bg-surface-elevated border border-border" />
        <div className="h-40 rounded-2xl bg-surface-elevated border border-border" />
        <div className="h-40 rounded-2xl bg-surface-elevated border border-border hidden md:block" />
      </div>
    </div>
  );
}

// Scroll to top on route navigation (only when no hash anchor is targeted)
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);

  return null;
}

// Ensures:
// 1. No duplicate history entries when clicking a link for the already-active section.
// 2. Navigating via a link inside an open menu/modal replaces the dummy overlay entry instead of stacking extras.
function AppHistoryGuard() {
  const navigate = useNavigate();

  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const targetEl = e.target as HTMLElement | null;
      const anchor = targetEl?.closest?.('a') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:') || rawHref.startsWith('javascript:')) {
        return;
      }

      let resolved: URL;
      try {
        resolved = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }
      if (resolved.origin !== window.location.origin) return;

      const nextTarget = `${resolved.pathname}${resolved.search}${resolved.hash}`;
      const currentTarget = `${window.location.pathname}${window.location.search}${window.location.hash}`;

      if (nextTarget === currentTarget) {
        e.preventDefault();
        closeAllOverlays();
        if (resolved.hash) {
          const el = document.getElementById(resolved.hash.slice(1));
          el?.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }

      if (hasActiveOverlayHistoryEntry()) {
        e.preventDefault();
        clearOverlayStackWithoutBack();
        navigate(nextTarget, { replace: true });
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    return () => document.removeEventListener('click', handleDocumentClick, true);
  }, [navigate]);

  return null;
}

function AppRoutes() {
  const { isAuthenticated, user } = useApp();

  // Warm the 5 primary authenticated route chunks on idle so tab switches stay <100ms
  useEffect(() => {
    if (!isAuthenticated) return;
    const prefetchCoreTabs = () => {
      void loadDashboardPage();
      void loadScholarshipsPage();
      void loadDeadlinesPage();
      void loadSavedPage();
      void loadProfilePage();
      void loadEligibilityCheckerPage();
    };
    const w = window as typeof window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      const id = w.requestIdleCallback(prefetchCoreTabs, { timeout: 1200 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetchCoreTabs, 250);
    return () => window.clearTimeout(timer);
  }, [isAuthenticated]);

  return (
    <Suspense fallback={<RouteSkeletonFallback />}>
      <Routes>
        {/* Public Home, Auth, Help & Legal Pages */}
        <Route path="/" element={<HomePage />} />
        <Route path="/help" element={<HelpSupportPage />} />
        <Route path="/help-support" element={<HelpSupportPage />} />
        <Route path="/track-grievance" element={<HelpSupportPage />} />
        <Route
          path="/login"
          element={
            isAuthenticated
              ? (user?.profileComplete ? <Navigate to="/dashboard" replace /> : <Navigate to="/onboarding" replace />)
              : <LoginPage />
          }
        />
        <Route
          path="/signup"
          element={
            isAuthenticated
              ? (user?.profileComplete ? <Navigate to="/dashboard" replace /> : <Navigate to="/onboarding" replace />)
              : <SignUpPage />
          }
        />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />

        {/* Mandatory Onboarding Route (Hard-Gated) */}
        <Route
          path="/onboarding"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              {user?.profileComplete ? <Navigate to="/dashboard" replace /> : <OnboardingPage />}
            </ProtectedRoute>
          }
        />

        {/* Protected Student Account & Discovery Routes */}
        <Route
          path="/scholarships"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <ScholarshipsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/scholarships/:id"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <ScholarshipDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/eligibility"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <EligibilityCheckerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/eligible"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <Navigate to="/eligibility" replace />
            </ProtectedRoute>
          }
        />
        <Route
          path="/deadlines"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <DeadlinesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/notifications"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/saved"
          element={
            <ProtectedRoute requireCompleteProfile={false}>
              <SavedPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requireCompleteProfile={true}>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute requireCompleteProfile={true}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/documents"
          element={
            <ProtectedRoute requireCompleteProfile={true}>
              <DocumentsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute requireCompleteProfile={true}>
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        {/* Hidden Staff Portal & Guarded Admin Dashboard (noindex) */}
        <Route path="/admin-portal" element={<AdminPortalPage />} />
        <Route
          path="/admin"
          element={
            <AdminRouteGuard>
              {(adminDoc) => <AdminDashboardPage adminDoc={adminDoc} />}
            </AdminRouteGuard>
          }
        />
        <Route
          path="/admin/*"
          element={
            <AdminRouteGuard>
              {(adminDoc) => <AdminDashboardPage adminDoc={adminDoc} />}
            </AdminRouteGuard>
          }
        />

        {/* Remix / Bring Your Own Firebase Configurator */}
        <Route path="/firebase-setup" element={<FirebaseSetupPage />} />

        {/* 404 Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

function AppShell() {
  const location = useLocation();
  const { isAuthenticated, loadingAuth } = useApp();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [splashActive, setSplashActive] = useState<boolean>(() =>
    isSplashInitialVisible(location.pathname)
  );
  const showPhoneTabBar = shouldShowBottomTabBar({
    isAuthenticated,
    loadingAuth,
    splashActive,
    pathname: location.pathname
  });

  useEffect(() => {
    setMobileDrawerOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <>
      <SplashScreen isReady={!loadingAuth} onActiveChange={setSplashActive} />
      {isAdminRoute ? (
        <AppRoutes />
      ) : (
        <div className="min-h-screen flex flex-col bg-background text-text transition-colors min-w-0 max-w-full">
          {/* Top Navbar */}
          <Navbar
            mobileMenuOpen={mobileDrawerOpen}
            onMobileMenuOpenChange={setMobileDrawerOpen}
          />

          {/* Main View Area */}
          <main
            className={`flex-1 min-w-0 w-full ${
              showPhoneTabBar ? 'yogya-phone-tabbar-main-pad' : ''
            }`}
          >
            <AppRoutes />
          </main>

          {/* Bottom Tab Bar for Mobile — hidden instantly when side drawer is open */}
          <BottomTabBar splashActive={splashActive} hidden={mobileDrawerOpen} />

          {/* Footer (desktop & mobile) */}
          <SiteFooter hasPhoneTabBar={showPhoneTabBar} />
        </div>
      )}
    </>
  );
}

export default function App() {
  if (!isFirebaseConfigured) {
    return (
      <LanguageProvider>
        <ToastProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <Suspense fallback={<RouteSkeletonFallback />}>
              <FirebaseSetupPage unconfiguredGate />
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </LanguageProvider>
    );
  }

  return (
    <LanguageProvider>
      <AppProvider>
        <NotificationProvider>
          <ToastProvider>
            <BrowserRouter basename={import.meta.env.BASE_URL}>
              <ScrollToTop />
              <AppHistoryGuard />
              <AppShell />
            </BrowserRouter>
          </ToastProvider>
        </NotificationProvider>
      </AppProvider>
    </LanguageProvider>
  );
}
