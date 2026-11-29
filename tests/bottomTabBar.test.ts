import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getActiveTabIndex,
  isHiddenTabBarRoute,
  shouldShowBottomTabBar
} from '../src/utils/bottomTabBar.ts';

test('BottomTabBar visibility stays hidden when logged out, loading, or on splash/auth screens', () => {
  assert.equal(
    shouldShowBottomTabBar({
      isAuthenticated: false,
      loadingAuth: false,
      splashActive: false,
      pathname: '/dashboard'
    }),
    false
  );
  assert.equal(
    shouldShowBottomTabBar({
      isAuthenticated: true,
      loadingAuth: true,
      splashActive: false,
      pathname: '/dashboard'
    }),
    false
  );
  assert.equal(
    shouldShowBottomTabBar({
      isAuthenticated: true,
      loadingAuth: false,
      splashActive: true,
      pathname: '/dashboard'
    }),
    false
  );
  for (const hiddenRoute of ['/login', '/signup', '/forgot-password', '/onboarding', '/admin', '/admin-portal']) {
    assert.equal(isHiddenTabBarRoute(hiddenRoute), true);
    assert.equal(
      shouldShowBottomTabBar({
        isAuthenticated: true,
        loadingAuth: false,
        splashActive: false,
        pathname: hiddenRoute
      }),
      false
    );
  }
  assert.equal(
    shouldShowBottomTabBar({
      isAuthenticated: true,
      loadingAuth: false,
      splashActive: false,
      pathname: '/dashboard'
    }),
    true
  );
});

test('getActiveTabIndex resolves active tab accurately on page load or refresh', () => {
  assert.equal(getActiveTabIndex('/dashboard'), 0);
  assert.equal(getActiveTabIndex('/scholarships'), 1);
  assert.equal(getActiveTabIndex('/scholarships/wb-svmcm-ug'), 1);
  assert.equal(getActiveTabIndex('/eligibility'), 1);
  assert.equal(getActiveTabIndex('/deadlines'), 2);
  assert.equal(getActiveTabIndex('/saved'), 3);
  assert.equal(getActiveTabIndex('/profile'), 4);
  assert.equal(getActiveTabIndex('/documents'), 4);
  assert.equal(getActiveTabIndex('/settings'), 4);
  assert.equal(getActiveTabIndex('/notifications'), -1);
});

test('CSS enforces 768px phone-only media query, flush bottom edge, exact palette without gradients, <=200ms motion, and safe-area padding', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
  const component = fs.readFileSync(path.resolve(process.cwd(), 'src/components/BottomTabBar.tsx'), 'utf8');
  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  const detailSource = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/ScholarshipDetailPage.tsx'), 'utf8');

  assert.match(css, /@media\s*\(min-width:\s*769px\)[\s\S]*?\.yogya-phone-tabbar\s*\{[\s\S]*?display:\s*none\s*!important/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*?\.yogya-phone-tabbar-content-pad/);
  assert.match(css, /@media\s*\(max-width:\s*768px\)[\s\S]*?\.yogya-phone-tabbar-main-pad/);
  assert.match(css, /background-color:\s*#185DF1/i);
  assert.match(css, /width:\s*38px/);
  assert.match(css, /height:\s*38px/);
  assert.match(css, /\.yogya-phone-tabbar-glide[\s\S]*?180ms/);
  assert.doesNotMatch(css, /\.yogya-phone-tabbar-ring/);
  assert.doesNotMatch(css, /\.yogya-phone-tabbar[\s\S]*?linear-gradient/);
  assert.match(css, /env\(safe-area-inset-bottom,\s*0px\)/);
  assert.match(component, /fill="#031130"/);
  assert.match(component, /pb-safe/);
  assert.match(component, /hidden\s*\|\|/);
  assert.match(component, /<svg[\s\S]*?<path/);
  assert.match(component, /-top-\[19px\]/);
  assert.match(component, /#F3F7FE/);
  assert.match(appSource, /hidden=\{mobileDrawerOpen\}/);
  assert.doesNotMatch(appSource, /design-system|DesignSystem/);
  assert.doesNotMatch(detailSource, /fixed\s+left-0\s+right-0|lg:sticky/);
});
