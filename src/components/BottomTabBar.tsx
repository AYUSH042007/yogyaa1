import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  CalendarClock,
  Bookmark,
  UserCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/LanguageContext';

import {
  getActiveTabIndex,
  isHiddenTabBarRoute,
  shouldShowBottomTabBar
} from '../utils/bottomTabBar';

export { getActiveTabIndex, isHiddenTabBarRoute, shouldShowBottomTabBar };

export const AUTH_TABS = [
  { to: '/dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/scholarships', labelKey: 'nav.browse', icon: Search },
  { to: '/deadlines', labelKey: 'nav.deadlines', icon: CalendarClock },
  { to: '/saved', labelKey: 'nav.saved', icon: Bookmark },
  { to: '/profile', labelKey: 'nav.profile_short', icon: UserCheck }
] as const;

interface BottomTabBarProps {
  splashActive?: boolean;
  hidden?: boolean;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = React.memo(
  ({ splashActive = false, hidden = false }) => {
    const { isAuthenticated, loadingAuth } = useApp();
    const { t } = useI18n();
    const location = useLocation();

    if (
      hidden ||
      !shouldShowBottomTabBar({
        isAuthenticated,
        loadingAuth,
        splashActive,
        pathname: location.pathname
      })
    ) {
      return null;
    }

    const activeIndex = getActiveTabIndex(location.pathname);
    const hasActiveTab = activeIndex >= 0;
    const bubbleIndex = hasActiveTab ? activeIndex : 0;
    const ActiveIcon = hasActiveTab ? AUTH_TABS[activeIndex].icon : null;

    return (
      <nav
        aria-label="Mobile Navigation"
        className="yogya-phone-tabbar fixed bottom-0 left-0 right-0 z-40 pointer-events-none"
      >
        <div className="yogya-phone-tabbar-shell pointer-events-auto relative w-full select-none flex flex-col">
          {/* Bar backdrop with real transparent U-shaped SVG cutout that glides smoothly */}
          <div
            aria-hidden="true"
            className="yogya-phone-tabbar-backdrop-wrap pointer-events-none absolute inset-0 z-0"
          >
            <div className="yogya-phone-tabbar-clip relative w-full h-full flex flex-col">
              <div className="relative h-[66px] w-full">
                {hasActiveTab ? (
                  <div className="relative max-w-[520px] mx-auto h-full">
                    <div
                      className="yogya-phone-tabbar-glide absolute top-0 left-0 h-full"
                      style={{
                        width: `${100 / AUTH_TABS.length}%`,
                        transform: `translateX(${bubbleIndex * 100}%)`
                      }}
                    >
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 h-full flex items-stretch">
                        <div
                          className="w-[900px] h-full shrink-0"
                          style={{ backgroundColor: '#031130' }}
                        />
                        <svg
                          width="82"
                          height="66"
                          viewBox="-1 0 82 66"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          className="shrink-0 -mx-[1px] block"
                        >
                          <path
                            d="M -1 0 L 10.096 0 A 6 6 0 0 1 15.979 4.820 A 24.5 24.5 0 0 0 64.021 4.820 A 6 6 0 0 1 69.904 0 L 81 0 L 81 66 L -1 66 Z"
                            fill="#031130"
                          />
                        </svg>
                        <div
                          className="w-[900px] h-full shrink-0"
                          style={{ backgroundColor: '#031130' }}
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="w-full h-full"
                    style={{ backgroundColor: '#031130' }}
                  />
                )}
              </div>

              {/* Safe-area bottom padding inside the bar (#031130 reaches screen bottom flush) */}
              <div
                className="w-full shrink-0 pb-safe"
                style={{ backgroundColor: '#031130' }}
              />
            </div>
          </div>

          {/* Centered interactive row + raised bubble inside max-w-[520px] */}
          <div className="relative h-[66px] w-full max-w-[520px] mx-auto px-1">
            {/* Gliding active circle centered on the bar's top edge (y = 0) */}
            <div
              aria-hidden="true"
              className="yogya-phone-tabbar-glide pointer-events-none absolute top-0 left-1 right-1 h-full z-10 flex justify-start"
              style={{
                opacity: hasActiveTab ? 1 : 0
              }}
            >
              <div
                className="yogya-phone-tabbar-glide h-full flex justify-center"
                style={{
                  width: `${100 / AUTH_TABS.length}%`,
                  transform: `translateX(${bubbleIndex * 100}%)`
                }}
              >
                <div className="yogya-phone-tabbar-bubble relative -top-[19px] flex items-center justify-center">
                  {ActiveIcon && <ActiveIcon className="w-[18px] h-[18px]" strokeWidth={2.2} />}
                </div>
              </div>
            </div>

            {/* Interactive tab items */}
            <div className="grid grid-cols-5 h-full relative z-20">
              {AUTH_TABS.map((tab, index) => {
                const Icon = tab.icon;
                const active = index === activeIndex;
                const label = t(tab.labelKey);

                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    aria-current={active ? 'page' : undefined}
                    aria-label={label}
                    className="flex flex-col items-center justify-end pb-[8px] pt-2 h-full min-h-[44px] min-w-0 relative focus-visible:outline-2 focus-visible:outline-[#F3F7FE] rounded-2xl"
                  >
                    <span
                      aria-hidden="true"
                      className={`flex items-center justify-center mb-1.5 transition-all duration-150 ${
                        active ? 'opacity-0 scale-75' : 'opacity-100 scale-100'
                      }`}
                      style={{ color: 'rgba(243, 247, 254, 0.66)' }}
                    >
                      <Icon className="w-5 h-5" strokeWidth={1.9} />
                    </span>
                    <span
                      className={`text-[11px] leading-tight truncate max-w-full px-1 transition-opacity duration-150 ${
                        active ? 'font-semibold' : 'font-medium'
                      }`}
                      style={{
                        color: active ? '#F3F7FE' : 'rgba(243, 247, 254, 0.66)'
                      }}
                    >
                      {label}
                    </span>
                  </NavLink>
                );
              })}
            </div>
          </div>

          {/* Matching spacer matching internal safe-area height so flex layout stays grounded */}
          <div aria-hidden="true" className="w-full shrink-0 pb-safe pointer-events-none" />
        </div>
      </nav>
    );
  }
);
BottomTabBar.displayName = 'BottomTabBar';
