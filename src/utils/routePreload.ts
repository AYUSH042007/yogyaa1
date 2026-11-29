// Lazy route chunk loaders + idle/interaction preloading helpers

export const routeLoaders = {
  home: () => import('../pages/HomePage').then((m) => ({ default: m.HomePage })),
  login: () => import('../pages/LoginPage').then((m) => ({ default: m.LoginPage })),
  signup: () => import('../pages/SignUpPage').then((m) => ({ default: m.SignUpPage })),
  forgotPassword: () =>
    import('../pages/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
  onboarding: () => import('../pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
  dashboard: () => import('../pages/DashboardPage').then((m) => ({ default: m.DashboardPage })),
  scholarships: () =>
    import('../pages/ScholarshipsPage').then((m) => ({ default: m.ScholarshipsPage })),
  scholarshipDetail: () =>
    import('../pages/ScholarshipDetailPage').then((m) => ({ default: m.ScholarshipDetailPage })),
  eligibility: () =>
    import('../pages/EligibilityCheckerPage').then((m) => ({ default: m.EligibilityCheckerPage })),
  deadlines: () => import('../pages/DeadlinesPage').then((m) => ({ default: m.DeadlinesPage })),
  notifications: () =>
    import('../pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })),
  saved: () => import('../pages/SavedPage').then((m) => ({ default: m.SavedPage })),
  profile: () => import('../pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
  documents: () => import('../pages/DocumentsPage').then((m) => ({ default: m.DocumentsPage })),
  settings: () => import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
  help: () => import('../pages/HelpSupportPage').then((m) => ({ default: m.HelpSupportPage })),
  privacy: () => import('../pages/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })),
  terms: () => import('../pages/TermsPage').then((m) => ({ default: m.TermsPage })),
  adminPortal: () => import('../pages/AdminPortalPage').then((m) => ({ default: m.AdminPortalPage })),
  adminDashboard: () =>
    import('../pages/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
  notFound: () => import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
};

const preloaded = new Set<keyof typeof routeLoaders>();

export function preloadLoader(key: keyof typeof routeLoaders): void {
  if (preloaded.has(key)) return;
  preloaded.add(key);
  routeLoaders[key]().catch(() => {
    preloaded.delete(key);
  });
}

export function preloadRoute(rawPath: string): void {
  const path = rawPath.split('?')[0].split('#')[0];
  if (path === '/') preloadLoader('home');
  else if (path === '/dashboard') preloadLoader('dashboard');
  else if (path === '/scholarships') preloadLoader('scholarships');
  else if (path.startsWith('/scholarships/')) preloadLoader('scholarshipDetail');
  else if (path === '/eligibility' || path === '/eligible') preloadLoader('eligibility');
  else if (path === '/deadlines') preloadLoader('deadlines');
  else if (path === '/saved') preloadLoader('saved');
  else if (path === '/profile') preloadLoader('profile');
  else if (path === '/documents') preloadLoader('documents');
  else if (path === '/settings') preloadLoader('settings');
  else if (path === '/notifications') preloadLoader('notifications');
  else if (path === '/login') preloadLoader('login');
  else if (path === '/signup') preloadLoader('signup');
  else if (path === '/help' || path === '/help-support' || path === '/track-grievance') {
    preloadLoader('help');
  }
}

export function scheduleLikelyRoutePreloads(isAuthenticated: boolean): () => void {
  if (typeof window === 'undefined') return () => {};

  const keys: (keyof typeof routeLoaders)[] = isAuthenticated
    ? [
        'dashboard',
        'scholarships',
        'deadlines',
        'saved',
        'profile',
        'scholarshipDetail',
        'eligibility',
        'documents'
      ]
    : ['home', 'login', 'signup', 'help'];

  let cancelled = false;
  let idleId: number | undefined;
  let timerId: number | undefined;

  const runQueue = () => {
    if (cancelled) return;
    let index = 0;
    const step = () => {
      if (cancelled || index >= keys.length) return;
      preloadLoader(keys[index]);
      index += 1;
      if (index < keys.length) {
        timerId = window.setTimeout(step, 120);
      }
    };
    step();
  };

  if (typeof (window as any).requestIdleCallback === 'function') {
    idleId = (window as any).requestIdleCallback(runQueue, { timeout: 1200 });
  } else {
    timerId = window.setTimeout(runQueue, 300);
  }

  return () => {
    cancelled = true;
    if (idleId !== undefined && typeof (window as any).cancelIdleCallback === 'function') {
      (window as any).cancelIdleCallback(idleId);
    }
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
    }
  };
}
