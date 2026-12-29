import React from 'react';

/**
 * Shape-matched skeleton loader for Finance Overview & Bucket Usage
 * (honors prefers-reduced-motion and Light/Dark/JARVIS via .orbit-skeleton).
 */
export const FinanceOverviewSkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading Finances overview">
    {/* Sub-nav bar silhouette */}
    <div className="flex items-center gap-2 overflow-hidden">
      {[84, 78, 68, 64, 96, 76].map((w, i) => (
        <div key={i} className="orbit-skeleton h-8 shrink-0" style={{ width: w }} />
      ))}
    </div>

    {/* 4 KPI cards */}
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-2xl bg-orbit-card border border-white/8 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="orbit-skeleton h-3 w-24 rounded-md" />
            <div className="orbit-skeleton h-7 w-7 rounded-lg" />
          </div>
          <div className="orbit-skeleton h-7 w-32 rounded-md" />
          <div className="orbit-skeleton h-2.5 w-20 rounded-md" />
        </div>
      ))}
    </div>

    {/* Actual Account Balances strip */}
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between">
        <div className="orbit-skeleton h-3 w-40 rounded-md" />
        <div className="orbit-skeleton h-3 w-24 rounded-md" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="orbit-skeleton h-16 rounded-xl" />
        ))}
      </div>
    </div>

    {/* Zero-scroll Two-Panel Bucket Usage Ring Cards + Used Amount Details silhouette */}
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="space-y-1.5">
          <div className="orbit-skeleton h-4 w-52 rounded-md" />
          <div className="orbit-skeleton h-2.5 w-40 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <div className="orbit-skeleton h-8 w-36 rounded-xl" />
          <div className="orbit-skeleton h-8 w-16 rounded-lg" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
        <div className="xl:col-span-8 grid grid-cols-2 md:grid-cols-3 gap-2">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} className="rounded-xl bg-orbit-bg/70 border border-white/6 p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <div className="orbit-skeleton h-5 w-5 rounded-md shrink-0" />
                <div className="space-y-1.5 flex-1">
                  <div className="orbit-skeleton h-2.5 w-3/4 rounded" />
                  <div className="orbit-skeleton h-2 w-1/2 rounded" />
                </div>
              </div>
              <div className="orbit-skeleton h-9 w-9 rounded-full shrink-0" />
            </div>
          ))}
        </div>

        <div className="xl:col-span-4 rounded-2xl bg-orbit-bg/70 border border-white/6 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="orbit-skeleton h-4 w-36 rounded-md" />
            <div className="orbit-skeleton h-2.5 w-48 rounded-md" />
          </div>
          <div className="space-y-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="orbit-skeleton h-7 w-7 rounded-lg shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="flex justify-between">
                    <div className="orbit-skeleton h-2.5 w-20 rounded" />
                    <div className="orbit-skeleton h-2.5 w-12 rounded" />
                  </div>
                  <div className="orbit-skeleton h-1.5 w-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
          <div className="orbit-skeleton h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  </div>
);
