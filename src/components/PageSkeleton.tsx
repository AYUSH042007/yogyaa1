import React from 'react';
import { UISkeletonCard } from './UIKit';

export const PageSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Loading page"
    className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-pulse"
  >
    <div className="rounded-2xl bg-surface border border-border p-6 space-y-3">
      <div className="h-6 w-56 rounded-lg bg-surface-elevated" />
      <div className="h-4 w-80 max-w-full rounded-md bg-surface-elevated" />
    </div>

    <div className="grid grid-cols-3 gap-3 sm:gap-5">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="h-24 rounded-2xl bg-surface border border-border p-4 space-y-2.5"
        >
          <div className="h-3.5 w-20 rounded bg-surface-elevated" />
          <div className="h-7 w-14 rounded-md bg-surface-elevated" />
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <UISkeletonCard key={i} />
      ))}
    </div>

    <span className="sr-only">Loading content...</span>
  </div>
);
