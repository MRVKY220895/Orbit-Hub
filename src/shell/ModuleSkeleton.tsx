import React from 'react';

interface ModuleSkeletonProps {
  label?: string;
}

/** Layout-matched shimmer skeleton shown during initial boot & lazy micro-app transitions */
export const ModuleSkeleton: React.FC<ModuleSkeletonProps> = ({ label = 'Loading module' }) => (
  <div
    role="status"
    aria-label={label}
    className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 space-y-5 orbit-view-enter"
  >
    <div className="flex items-center justify-between gap-3">
      <div className="space-y-2">
        <div className="orbit-skeleton h-6 w-44" />
        <div className="orbit-skeleton h-3.5 w-64 max-w-[60vw]" />
      </div>
      <div className="orbit-skeleton h-9 w-28 rounded-xl shrink-0" />
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <div className="orbit-skeleton h-24 rounded-2xl" />
      <div className="orbit-skeleton h-24 rounded-2xl" />
      <div className="orbit-skeleton h-24 rounded-2xl" />
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 orbit-skeleton h-64 rounded-2xl" />
      <div className="lg:col-span-5 orbit-skeleton h-64 rounded-2xl" />
    </div>
    <span className="sr-only">{label}</span>
  </div>
);
