import { useEffect, useRef } from 'react';

interface OverlayEntry {
  id: string;
  close: () => void;
}

const overlayStack: OverlayEntry[] = [];
let overlayCounter = 0;
let programmaticPops = 0;
let listenerInitialized = false;

function ensurePopStateListener() {
  if (listenerInitialized || typeof window === 'undefined') return;
  listenerInitialized = true;

  // Capture phase runs BEFORE React Router's popstate handler so closing an
  // open modal/menu consumes the Back action without leaving the current page.
  window.addEventListener(
    'popstate',
    (event: PopStateEvent) => {
      if (programmaticPops > 0) {
        programmaticPops -= 1;
        event.stopImmediatePropagation();
        return;
      }

      if (overlayStack.length > 0) {
        const top = overlayStack[overlayStack.length - 1];
        const stateOverlayId = (event.state as Record<string, unknown> | null)?.__yogyaOverlay;
        if (stateOverlayId !== top.id) {
          overlayStack.pop();
          event.stopImmediatePropagation();
          try {
            top.close();
          } catch {
            // ignore close callback errors
          }
        }
      }
    },
    true
  );
}

/**
 * Registers an open modal, drawer, or menu on the history stack so the system
 * Back button closes the overlay first instead of navigating away.
 */
export function useBackCloseOverlay(
  isOpen: boolean,
  onClose: () => void,
  debugName = 'overlay'
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const entryIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    ensurePopStateListener();

    if (!isOpen) {
      return;
    }

    overlayCounter += 1;
    const id = `${debugName}-${overlayCounter}`;
    entryIdRef.current = id;

    const entry: OverlayEntry = {
      id,
      close: () => onCloseRef.current()
    };
    overlayStack.push(entry);

    const currentState = (window.history.state && typeof window.history.state === 'object'
      ? window.history.state
      : {}) as Record<string, unknown>;

    if (currentState.__yogyaOverlay !== id) {
      window.history.pushState(
        { ...currentState, __yogyaOverlay: id },
        '',
        window.location.href
      );
    }

    return () => {
      const idx = overlayStack.findIndex((item) => item.id === id);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }

      const activeState = (window.history.state && typeof window.history.state === 'object'
        ? window.history.state
        : {}) as Record<string, unknown>;

      if (activeState.__yogyaOverlay === id) {
        programmaticPops += 1;
        window.history.back();
      }
      if (entryIdRef.current === id) {
        entryIdRef.current = null;
      }
    };
  }, [isOpen, debugName]);
}

/**
 * Checks whether an overlay dummy state currently sits on top of history.
 */
export function hasActiveOverlayHistoryEntry(): boolean {
  if (typeof window === 'undefined') return false;
  const currentState = window.history.state as Record<string, unknown> | null;
  return Boolean(currentState && typeof currentState.__yogyaOverlay === 'string');
}

/**
 * Clears all registered overlays before a deliberate route navigation from a
 * menu link so we do not leave orphan overlay history entries behind.
 */
export function clearOverlayStackWithoutBack(): void {
  overlayStack.length = 0;
}

/**
 * Closes all open overlays (e.g., when clicking a link for the already-active route).
 */
export function closeAllOverlays(): void {
  while (overlayStack.length > 0) {
    const top = overlayStack.pop();
    try {
      top?.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Pushes a section/tab state into browser history without creating duplicate
 * entries when the section is already active. Preserves React Router's `idx`.
 */
export function pushSectionHistoryState(
  paramName: string,
  value: string,
  defaultValue?: string
): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const currentParam = url.searchParams.get(paramName) ?? defaultValue ?? '';
  if (currentParam === value) return;

  if (defaultValue !== undefined && value === defaultValue) {
    url.searchParams.delete(paramName);
  } else {
    url.searchParams.set(paramName, value);
  }

  const nextPath = `${url.pathname}${url.search}${url.hash}`;
  const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextPath === currentPath) return;

  const prevState = (window.history.state && typeof window.history.state === 'object'
    ? window.history.state
    : {}) as Record<string, unknown>;
  const prevIdx = typeof prevState.idx === 'number' ? prevState.idx : 0;

  window.history.pushState(
    {
      ...prevState,
      idx: prevIdx + 1,
      __yogyaSectionParam: paramName,
      __yogyaSectionValue: value
    },
    '',
    nextPath
  );
}

/**
 * Reads the initial section param from URL so page refresh keeps the active section.
 */
export function readSectionHistoryParam<T extends string>(
  paramName: string,
  allowed: readonly T[],
  fallback: T
): T {
  if (typeof window === 'undefined') return fallback;
  const raw = new URLSearchParams(window.location.search).get(paramName);
  if (raw && (allowed as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}
