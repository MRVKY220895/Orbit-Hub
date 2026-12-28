import React, { useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, Treemap } from 'recharts';
import { ArrowLeft, ExternalLink, LayoutGrid, PieChart as PieChartIcon } from 'lucide-react';
import { formatINR } from '../../store';
import type { Transaction } from '../../types';

interface CategoryTreemapCardProps {
  transactions: Transaction[];
  onDrillDownCategory: (category: string) => void;
}

const TILE_COLORS = [
  '#10B981',
  '#06B6D4',
  '#6366F1',
  '#F59E0B',
  '#F43F5E',
  '#14B8A6',
  '#0EA5E9',
  '#FB923C',
  '#EC4899',
  '#84CC16',
];

interface TileNodeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  index?: number;
  name?: string;
  size?: number;
  total?: number;
  onSelect?: (name: string) => void;
}

const TreemapTile: React.FC<TileNodeProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  index = 0,
  name = '',
  size = 0,
  total = 1,
  onSelect,
}) => {
  if (width <= 2 || height <= 2 || !name) return null;
  const pct = total > 0 ? Math.round((size / total) * 100) : 0;
  const showLabel = width >= 54 && height >= 36;
  const showVal = width >= 66 && height >= 52;
  const fill = TILE_COLORS[index % TILE_COLORS.length];

  return (
    <g
      onClick={() => onSelect?.(name)}
      className="cursor-pointer"
      style={{ transition: 'opacity 160ms ease-out' }}
    >
      <rect
        x={x + 1.5}
        y={y + 1.5}
        width={Math.max(0, width - 3)}
        height={Math.max(0, height - 3)}
        rx={8}
        fill={fill}
        fillOpacity={0.86}
        stroke="var(--orbit-card)"
        strokeWidth={2}
      />
      {showLabel && (
        <text
          x={x + 10}
          y={y + 20}
          fill="#FFFFFF"
          fontSize={Math.min(13, Math.max(10, Math.floor(width / 9)))}
          fontWeight={700}
          className="pointer-events-none select-none"
        >
          {name.length > Math.floor(width / 7.5) ? `${name.slice(0, Math.max(3, Math.floor(width / 7.5) - 1))}…` : name}
        </text>
      )}
      {showVal && (
        <text
          x={x + 10}
          y={y + 36}
          fill="rgba(255,255,255,0.88)"
          fontSize={10.5}
          fontWeight={600}
          className="pointer-events-none select-none"
        >
          {formatINR(size, true)} · {pct}%
        </text>
      )}
    </g>
  );
};

export const CategoryTreemapCard: React.FC<CategoryTreemapCardProps> = ({
  transactions,
  onDrillDownCategory,
}) => {
  const [viewMode, setViewMode] = useState<'treemap' | 'donut'>('treemap');
  const [focusedCat, setFocusedCat] = useState<string | null>(null);

  const { nodes, total, hasSubCategories } = useMemo(() => {
    const map = new Map<string, number>();
    let subExists = false;

    for (const t of transactions) {
      if (t.type !== 'expense' || t.amount <= 0) continue;
      if (focusedCat) {
        if (t.category !== focusedCat) continue;
        const sub = t.subCategory?.trim() || 'General';
        if (t.subCategory?.trim()) subExists = true;
        map.set(sub, (map.get(sub) || 0) + t.amount);
      } else {
        if (t.subCategory?.trim()) subExists = true;
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
      }
    }

    const sorted = Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, size]) => ({ name, size, value: size }));
    const sum = sorted.reduce((s, d) => s + d.size, 0);
    return { nodes: sorted, total: sum, hasSubCategories: subExists };
  }, [transactions, focusedCat]);

  const handleSelectTile = (name: string) => {
    if (!focusedCat) {
      // Drill into sub-categories if any exist for that category, otherwise jump to ledger
      const hasSubs = transactions.some(
        (t) => t.type === 'expense' && t.category === name && Boolean(t.subCategory?.trim())
      );
      if (hasSubs) setFocusedCat(name);
      else onDrillDownCategory(name);
    } else {
      onDrillDownCategory(focusedCat);
    }
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {focusedCat && (
              <button
                type="button"
                onClick={() => setFocusedCat(null)}
                className="p-1 rounded-lg bg-orbit-bg border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Back to all categories"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
            )}
            <h3 className="text-sm font-bold text-white truncate">
              {focusedCat ? `${focusedCat} · Sub-Categories` : 'Expense Landscape'}
            </h3>
          </div>
          <p className="text-[11px] text-slate-400">
            {focusedCat
              ? `${formatINR(total)} across ${nodes.length} sub-categor${nodes.length === 1 ? 'y' : 'ies'}`
              : hasSubCategories
              ? 'Click any tile to zoom into sub-categories or open ledger'
              : 'Click any tile to open its ledger'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {focusedCat && (
            <button
              type="button"
              onClick={() => onDrillDownCategory(focusedCat)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[10.5px] font-semibold cursor-pointer"
            >
              Ledger <ExternalLink className="w-3 h-3" />
            </button>
          )}
          <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8">
            <button
              type="button"
              onClick={() => setViewMode('treemap')}
              aria-label="Treemap view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'treemap' ? 'bg-emerald-500/18 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('donut')}
              aria-label="Donut view"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                viewMode === 'donut' ? 'bg-emerald-500/18 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              <PieChartIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {nodes.length === 0 ? (
        <p className="text-xs text-slate-500 py-12 text-center">No expenses in this date range.</p>
      ) : viewMode === 'treemap' ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <Treemap
              data={nodes.slice(0, 14)}
              dataKey="size"
              nameKey="name"
              isAnimationActive={false}
              content={<TreemapTile total={total} onSelect={handleSelectTile} />}
            >
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0D12',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(v) => [
                  `${formatINR(Number(v))} (${total > 0 ? Math.round((Number(v) / total) * 100) : 0}%)`,
                  focusedCat || 'Category',
                ]}
              />
            </Treemap>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={nodes.slice(0, 8)}
                dataKey="size"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={96}
                paddingAngle={2}
                onClick={(entry) => {
                  if (entry?.name) handleSelectTile(String(entry.name));
                }}
              >
                {nodes.slice(0, 8).map((entry, idx) => (
                  <Cell key={entry.name} fill={TILE_COLORS[idx % TILE_COLORS.length]} className="cursor-pointer" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0B0D12',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(v) => formatINR(Number(v))}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
