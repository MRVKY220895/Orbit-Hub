import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Search, ShoppingBasket } from 'lucide-react';
import { formatINR } from '../../store';
import type { Transaction } from '../../types';

interface ItemizedSpendCardProps {
  filteredTransactions: Transaction[];
  allTransactions: Transaction[];
}

interface ItemStat {
  key: string;
  name: string;
  totalSpent: number;
  count: number;
  latestPrice: number;
  prevPrice: number | null;
  deltaPct: number | null;
  latestQty: string;
  category: string;
}

export const ItemizedSpendCard: React.FC<ItemizedSpendCardProps> = ({
  filteredTransactions,
  allTransactions,
}) => {
  const [query, setQuery] = useState('');

  const { rows, usingAllFallback } = useMemo(() => {
    const pickSource = (list: Transaction[]) => list.some((t) => t.items && t.items.length > 0);
    const hasFiltered = pickSource(filteredTransactions);
    const source = hasFiltered ? filteredTransactions : allTransactions;

    const map = new Map<
      string,
      {
        name: string;
        totalSpent: number;
        count: number;
        events: Array<{ ts: number; price: number; qty: string }>;
        category: string;
      }
    >();

    for (const t of source) {
      if (t.deletedAt || !t.items?.length) continue;
      const ts = new Date(t.timestamp).getTime();
      for (const it of t.items) {
        const name = it.name.trim();
        if (!name || it.price <= 0) continue;
        const key = name.toLowerCase();
        const cur = map.get(key) || {
          name,
          totalSpent: 0,
          count: 0,
          events: [],
          category: it.groceryCategory || t.category,
        };
        cur.totalSpent += it.price;
        cur.count += 1;
        cur.events.push({ ts, price: it.price, qty: it.qty || '' });
        map.set(key, cur);
      }
    }

    const q = query.trim().toLowerCase();
    const list: ItemStat[] = Array.from(map.entries())
      .map(([key, v]) => {
        const sorted = [...v.events].sort((a, b) => a.ts - b.ts);
        const latest = sorted[sorted.length - 1];
        const prev = sorted.length >= 2 ? sorted[sorted.length - 2] : null;
        const deltaPct =
          prev && prev.price > 0
            ? Math.round(((latest.price - prev.price) / prev.price) * 100)
            : null;
        return {
          key,
          name: v.name,
          totalSpent: Math.round(v.totalSpent * 100) / 100,
          count: v.count,
          latestPrice: latest.price,
          prevPrice: prev?.price ?? null,
          deltaPct,
          latestQty: latest.qty,
          category: v.category,
        };
      })
      .filter((r) => !q || `${r.name} ${r.category}`.toLowerCase().includes(q))
      .sort((a, b) => b.totalSpent - a.totalSpent);

    return { rows: list, usingAllFallback: !hasFiltered && list.length > 0 };
  }, [filteredTransactions, allTransactions, query]);

  const maxTotal = Math.max(...rows.map((r) => r.totalSpent), 1);

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShoppingBasket className="w-4 h-4 text-amber-400 shrink-0" />
            Itemized Bill Intelligence
          </h3>
          <p className="text-[11px] text-slate-400">
            {usingAllFallback
              ? 'All-time purchased items & price trends from your itemized bills'
              : 'Top bought items & price changes from your scanned/typed bill rows'}
          </p>
        </div>
        {rows.length > 3 && (
          <div className="relative w-full sm:w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search item..."
              className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-orbit-bg border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="py-8 text-center rounded-xl bg-orbit-bg/60 border border-white/6 px-4">
          <p className="text-xs text-slate-400">
            No itemized bill rows yet. Add rows using the small icons beside <strong>Notes</strong> inside any transaction to track per-item prices here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {rows.slice(0, 9).map((r) => {
            const pct = Math.min(100, (r.totalSpent / maxTotal) * 100);
            return (
              <div
                key={r.key}
                className="p-3 rounded-xl bg-orbit-bg border border-white/6 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{r.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {r.count}× bought{r.latestQty ? ` · last ${r.latestQty}` : ''}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-mono-num font-bold text-white">
                      {formatINR(r.totalSpent, true)}
                    </div>
                    {r.deltaPct !== null && r.deltaPct !== 0 && (
                      <span
                        className={`inline-flex items-center text-[10px] font-mono-num font-semibold ${
                          r.deltaPct > 0 ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {r.deltaPct > 0 ? (
                          <ArrowUpRight className="w-3 h-3" />
                        ) : (
                          <ArrowDownRight className="w-3 h-3" />
                        )}
                        {Math.abs(r.deltaPct)}%
                      </span>
                    )}
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-slate-500/18 overflow-hidden">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
