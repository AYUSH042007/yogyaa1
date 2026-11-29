const HIDDEN_PATH_PREFIXES = [
  '/login',
  '/signup',
  '/forgot-password',
  '/onboarding',
  '/admin-portal',
  '/admin'
];

export function isHiddenTabBarRoute(pathname: string): boolean {
  return HIDDEN_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function shouldShowBottomTabBar(params: {
  isAuthenticated: boolean;
  loadingAuth: boolean;
  splashActive: boolean;
  pathname: string;
}): boolean {
  const { isAuthenticated, loadingAuth, splashActive, pathname } = params;
  if (loadingAuth || !isAuthenticated || splashActive) return false;
  if (isHiddenTabBarRoute(pathname)) return false;
  return true;
}

export function getActiveTabIndex(pathname: string): number {
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/')) return 0;
  if (
    pathname === '/scholarships' ||
    pathname.startsWith('/scholarships/') ||
    pathname === '/eligibility' ||
    pathname.startsWith('/eligibility/')
  ) {
    return 1;
  }
  if (pathname === '/deadlines' || pathname.startsWith('/deadlines/')) return 2;
  if (pathname === '/saved' || pathname.startsWith('/saved/')) return 3;
  if (
    pathname === '/profile' ||
    pathname.startsWith('/profile/') ||
    pathname === '/documents' ||
    pathname.startsWith('/documents/') ||
    pathname === '/settings' ||
    pathname.startsWith('/settings/')
  ) {
    return 4;
  }
  return -1;
}
