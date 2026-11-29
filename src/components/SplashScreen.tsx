import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { YOGYA_LOGO_SRC } from './BrandLogo';

export const SPLASH_DELAY_MS = 400;
export const SPLASH_MIN_VISIBLE_MS = 450;
export const SPLASH_MAX_WAIT_MS = 10000;
export const SPLASH_FADE_MS = 320;

// Preload brand logo immediately so it is ready if startup loading takes long
if (typeof window !== 'undefined') {
  const preload = new Image();
  preload.src = YOGYA_LOGO_SRC;
}

function getPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Splash stays hidden at t=0 and only appears if initial load takes longer than SPLASH_DELAY_MS
export function isSplashInitialVisible(_pathname: string): boolean {
  return false;
}

type SplashPhase = 'waiting' | 'entering' | 'visible' | 'exiting' | 'done';

export const SplashScreen: React.FC<{
  isReady: boolean;
  onActiveChange?: (active: boolean) => void;
}> = ({ isReady, onActiveChange }) => {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  const [reducedMotion, setReducedMotion] = useState<boolean>(() => getPrefersReducedMotion());
  const [phase, setPhase] = useState<SplashPhase>(() =>
    isAdminRoute || isReady ? 'done' : 'waiting'
  );
  const [minVisibleElapsed, setMinVisibleElapsed] = useState(false);
  const [maxReached, setMaxReached] = useState(false);
  const [imageError, setImageError] = useState(false);

  const isActive = !isAdminRoute && (phase === 'entering' || phase === 'visible' || phase === 'exiting');

  useEffect(() => {
    onActiveChange?.(isActive);
  }, [isActive, onActiveChange]);

  // Listen for OS/browser reduced motion preference changes
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Only reveal splash if initial app startup takes longer than SPLASH_DELAY_MS
  useEffect(() => {
    if (isAdminRoute || phase !== 'waiting') return;

    if (isReady) {
      setPhase('done');
      return;
    }

    const delayTimer = window.setTimeout(() => {
      setPhase((prev) => {
        if (prev !== 'waiting') return prev;
        return reducedMotion ? 'visible' : 'entering';
      });
    }, SPLASH_DELAY_MS);

    return () => window.clearTimeout(delayTimer);
  }, [isAdminRoute, isReady, phase, reducedMotion]);

  // Once shown, fade in cleanly and enforce minimum visible window + max safety timeout
  useEffect(() => {
    if (phase !== 'entering' && phase !== 'visible') return;

    let raf1 = 0;
    let raf2 = 0;

    if (phase === 'entering') {
      if (!reducedMotion) {
        raf1 = window.requestAnimationFrame(() => {
          raf2 = window.requestAnimationFrame(() => {
            setPhase((prev) => (prev === 'entering' ? 'visible' : prev));
          });
        });
      } else {
        setPhase('visible');
      }
    }

    return () => {
      if (raf1) window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [phase, reducedMotion]);

  useEffect(() => {
    if (phase !== 'entering' && phase !== 'visible') return;

    const minTimer = window.setTimeout(() => {
      setMinVisibleElapsed(true);
    }, SPLASH_MIN_VISIBLE_MS);

    const maxTimer = window.setTimeout(() => {
      setMaxReached(true);
    }, SPLASH_MAX_WAIT_MS);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [phase === 'entering' || phase === 'visible']);

  // Dismiss once ready (after minimum display window) or max safety wait reached
  useEffect(() => {
    if (phase !== 'entering' && phase !== 'visible') return;
    if (!minVisibleElapsed && !maxReached) return;
    if (!isReady && !maxReached) return;

    setPhase(reducedMotion ? 'done' : 'exiting');
  }, [phase, minVisibleElapsed, maxReached, isReady, reducedMotion]);

  // Complete fade-out and unmount permanently
  useEffect(() => {
    if (phase !== 'exiting') return;
    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, reducedMotion ? 0 : SPLASH_FADE_MS);
    return () => window.clearTimeout(doneTimer);
  }, [phase, reducedMotion]);

  if (isAdminRoute || phase === 'waiting' || phase === 'done') {
    return null;
  }

  const opacityClass = phase === 'visible' ? 'opacity-100' : 'opacity-0';
  const transitionClass = reducedMotion ? '' : 'transition-opacity duration-300 ease-out';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading Yogya"
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-background text-text px-6 select-none ${
        phase === 'exiting' ? 'pointer-events-none' : 'pointer-events-auto'
      } ${opacityClass} ${transitionClass}`}
    >
      <div className="flex flex-col items-center text-center">
        {!imageError ? (
          <img
            src={YOGYA_LOGO_SRC}
            alt="Yogya"
            width={64}
            height={64}
            decoding="async"
            fetchPriority="high"
            onError={() => setImageError(true)}
            className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-border-strong shadow-card dark:brightness-110"
          />
        ) : (
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-surface-elevated border border-border-strong flex items-center justify-center font-display font-bold text-2xl text-text">
            Y
          </div>
        )}

        <span className="mt-3.5 font-display font-bold text-xl sm:text-2xl tracking-tight text-text">
          Yogya
        </span>

        <div
          aria-hidden="true"
          className="mt-4 w-36 sm:w-44 h-[3px] rounded-full bg-border overflow-hidden"
        >
          <div className="h-full w-2/5 rounded-full bg-primary splash-loading-indicator" />
        </div>

        <span className="sr-only">Loading Yogya...</span>
      </div>
    </div>
  );
};
