import React, { useEffect, useMemo, useRef, useState } from 'react';

interface VirtualizedGridProps<T> {
  items: readonly T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  getKey: (item: T, index: number) => string;
  estimatedRowHeight?: number;
  overscanRows?: number;
  virtualizeThreshold?: number;
  columnsConfig?: {
    base?: number;
    md?: number;
    lg?: number;
  };
  className?: string;
}

function resolveColumns(
  width: number,
  config: { base?: number; md?: number; lg?: number }
): number {
  if (width >= 1024 && config.lg) return config.lg;
  if (width >= 768 && config.md) return config.md;
  return config.base || 1;
}

/**
 * Window-scroll virtualized responsive grid/list.
 * Renders directly when item count <= virtualizeThreshold and virtualizes rows
 * smoothly with passive scroll listeners + rAF for large lists.
 */
export function VirtualizedGrid<T>({
  items,
  renderItem,
  getKey,
  estimatedRowHeight = 360,
  overscanRows = 2,
  virtualizeThreshold = 15,
  columnsConfig = { base: 1, md: 2, lg: 3 },
  className = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
}: VirtualizedGridProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const gridContentRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState<number>(() =>
    typeof window !== 'undefined' ? resolveColumns(window.innerWidth, columnsConfig) : 1
  );
  const [rowHeight, setRowHeight] = useState<number>(estimatedRowHeight);
  const [visibleRange, setVisibleRange] = useState<{ startRow: number; endRow: number }>({
    startRow: 0,
    endRow: 6
  });

  const shouldVirtualize = items.length > virtualizeThreshold;
  const totalRows = Math.ceil(items.length / cols);

  useEffect(() => {
    if (!shouldVirtualize || typeof window === 'undefined') return;

    const updateCols = () => {
      const nextCols = resolveColumns(window.innerWidth, columnsConfig);
      setCols((prev) => (prev === nextCols ? prev : nextCols));
    };

    updateCols();
    window.addEventListener('resize', updateCols, { passive: true });
    return () => window.removeEventListener('resize', updateCols);
  }, [shouldVirtualize, columnsConfig.base, columnsConfig.md, columnsConfig.lg]);

  useEffect(() => {
    if (!shouldVirtualize || typeof window === 'undefined') return;

    let rafId = 0;

    const measureAndSlice = () => {
      rafId = 0;
      const el = containerRef.current;
      // Skip work while hidden in keep-alive container
      if (!el || el.offsetParent === null) return;

      const rect = el.getBoundingClientRect();
      const viewportH = window.innerHeight || 800;

      // Measure real rendered row height smoothly if cards are mounted
      const gridEl = gridContentRef.current;
      if (gridEl && gridEl.children.length > 0) {
        const renderedCount = gridEl.children.length;
        const renderedRows = Math.max(1, Math.ceil(renderedCount / cols));
        const measured = Math.round((gridEl.offsetHeight + 20) / renderedRows);
        if (measured > 120 && Math.abs(measured - rowHeight) > 24) {
          setRowHeight(measured);
        }
      }

      const scrollAboveContainer = Math.max(0, -rect.top);
      const visibleTopInContainer = Math.max(0, scrollAboveContainer);
      const visibleBottomInContainer = Math.max(0, -rect.top + viewportH);

      const startRow = Math.max(0, Math.floor(visibleTopInContainer / rowHeight) - overscanRows);
      const endRow = Math.min(
        totalRows,
        Math.ceil(visibleBottomInContainer / rowHeight) + overscanRows
      );

      setVisibleRange((prev) =>
        prev.startRow === startRow && prev.endRow === endRow ? prev : { startRow, endRow }
      );
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(measureAndSlice);
    };

    measureAndSlice();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      ro = new ResizeObserver(schedule);
      ro.observe(containerRef.current);
    }

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ro?.disconnect();
    };
  }, [shouldVirtualize, cols, rowHeight, totalRows, overscanRows, items.length]);

  const slicedItems = useMemo(() => {
    if (!shouldVirtualize) return items;
    const startIdx = visibleRange.startRow * cols;
    const endIdx = Math.min(items.length, visibleRange.endRow * cols);
    return items.slice(startIdx, endIdx);
  }, [shouldVirtualize, items, visibleRange.startRow, visibleRange.endRow, cols]);

  if (!shouldVirtualize) {
    return (
      <div className={className}>
        {items.map((item, idx) => (
          <React.Fragment key={getKey(item, idx)}>{renderItem(item, idx)}</React.Fragment>
        ))}
      </div>
    );
  }

  const startOffset = visibleRange.startRow * rowHeight;
  const remainingRows = Math.max(0, totalRows - visibleRange.endRow);
  const bottomSpacer = remainingRows * rowHeight;

  return (
    <div ref={containerRef} className="w-full">
      {startOffset > 0 && <div aria-hidden="true" style={{ height: startOffset }} />}
      <div ref={gridContentRef} className={className}>
        {slicedItems.map((item, localIdx) => {
          const globalIdx = visibleRange.startRow * cols + localIdx;
          return (
            <React.Fragment key={getKey(item, globalIdx)}>
              {renderItem(item, globalIdx)}
            </React.Fragment>
          );
        })}
      </div>
      {bottomSpacer > 0 && <div aria-hidden="true" style={{ height: bottomSpacer }} />}
    </div>
  );
}
