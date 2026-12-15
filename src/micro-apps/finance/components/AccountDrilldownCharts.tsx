import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { ChevronDown, ChevronUp, TrendingUp, BarChart3, ArrowLeftRight } from 'lucide-react';
import { formatINR, formatMonthLabel, getMonthKey, type ComputedAccount } from '../store';
import { getCategoryIcon } from '../icons';
import type { CustomIconConfig, Transaction } from '../types';

interface AccountDrilldownChartsProps {
  account: ComputedAccount;
  allTransactions: Transaction[];
  customCategoryIcons?: Record<string, CustomIconConfig>;
  onSelectCategory?: (category: string) => void;
}

export const AccountDrilldownCharts: React.FC<AccountDrilldownChartsProps> = ({
  account,
  allTransactions,
  customCategoryIcons,
  onSelectCategory,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [chartMode, setChartMode] = useState<'balance' | 'flow' | 'breakdown'>('balance');

  // Compute running balance curve + monthly inflows/outflows + category/transfer breakdown
  const analytics = useMemo(() => {
    const relevant = allTransactions
      .filter((t) => !t.deletedAt && (t.account === account.name || t.toAccount === account.name))
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    let running = account.openingBalance || 0;
    const balanceByDay = new Map<string, { date: string; balance: number }>();
    const monthlyMap = new Map<string, { month: string; label: string; inflow: number; outflow: number }>();
    const catSpend = new Map<string, number>();
    const partnerMap = new Map<string, { sent: number; received: number }>();

    for (const t of relevant) {
      let delta = 0;
      let inflow = 0;
      let outflow = 0;

      if (t.type === 'income' && t.account === account.name) {
        delta = t.amount;
        inflow = t.amount;
      } else if (t.type === 'expense' && t.account === account.name) {
        delta = -t.amount;
        outflow = t.amount;
        catSpend.set(t.category, (catSpend.get(t.category) || 0) + t.amount);
      } else if (t.type === 'transfer') {
        if (t.toAccount === account.name) {
          delta += t.amount;
          inflow += t.amount;
          const p = partnerMap.get(t.account) || { sent: 0, received: 0 };
          p.received += t.amount;
          partnerMap.set(t.account, p);
        }
        if (t.account === account.name) {
          delta -= t.amount;
          outflow += t.amount;
          if (t.toAccount) {
            const p = partnerMap.get(t.toAccount) || { sent: 0, received: 0 };
            p.sent += t.amount;
            partnerMap.set(t.toAccount, p);
          }
        }
      }

      running = Math.round((running + delta) * 100) / 100;
      const d = new Date(t.timestamp);
      const dayKey = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: '2-digit' });
      balanceByDay.set(dayKey, { date: dayKey, balance: running });

      const m = getMonthKey(t.timestamp);
      if (!monthlyMap.has(m)) {
        monthlyMap.set(m, { month: m, label: formatMonthLabel(m), inflow: 0, outflow: 0 });
      }
      const entry = monthlyMap.get(m)!;
      entry.inflow += inflow;
      entry.outflow += outflow;
    }

    return {
      balanceSeries: Array.from(balanceByDay.values()).slice(-60),
      monthlySeries: Array.from(monthlyMap.values()).sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
      topCategories: Array.from(catSpend.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
      transferPartners: Array.from(partnerMap.entries()).sort(
        (a, b) => b[1].sent + b[1].received - (a[1].sent + a[1].received)
      ),
    };
  }, [account, allTransactions]);

  return (
    <div className="rounded-2xl bg-[#12151E] border border-white/8 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-white/6">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-semibold text-white">Account Insights & Drill-Down</span>
        </div>

        <div className="flex items-center gap-2">
          {expanded && (
            <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#0B0D12] border border-white/6">
              <button
                type="button"
                onClick={() => setChartMode('balance')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                  chartMode === 'balance' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                Balance Trend
              </button>
              <button
                type="button"
                onClick={() => setChartMode('flow')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                  chartMode === 'flow' ? 'bg-indigo-500/20 text-indigo-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly Flow
              </button>
              <button
                type="button"
                onClick={() => setChartMode('breakdown')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition ${
                  chartMode === 'breakdown' ? 'bg-amber-500/20 text-amber-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                Categories & Transfers
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition"
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="p-4">
          {chartMode === 'balance' && (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics.balanceSeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="acctBalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0D12',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(v) => [formatINR(Number(v)), 'Running Balance']}
                  />
                  <Area type="monotone" dataKey="balance" stroke="#10B981" strokeWidth={2} fill="url(#acctBalGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}

          {chartMode === 'flow' && (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.monthlySeries} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#94A3B8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatINR(Number(v), true)} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B0D12',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#F8FAFC',
                    }}
                    formatter={(v) => formatINR(Number(v))}
                  />
                  <Bar dataKey="inflow" name="Total Inflow" fill="#10B981" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  <Bar dataKey="outflow" name="Total Outflow" fill="#F43F5E" radius={[5, 5, 0, 0]} maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {chartMode === 'breakdown' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  <BarChart3 className="w-3.5 h-3.5 text-rose-400" /> Top Spends from this Account
                </div>
                {analytics.topCategories.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No direct expenses on this account.</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.topCategories.map(([cat, amt]) => {
                      const iconStyle = getCategoryIcon(cat, 'expense', 'w-3.5 h-3.5', customCategoryIcons);
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => onSelectCategory?.(cat)}
                          className="w-full flex items-center justify-between text-xs py-1.5 px-2 rounded-lg bg-[#0B0D12]/80 hover:bg-white/5 transition text-left"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${iconStyle.bg} ${iconStyle.text}`}>
                              {iconStyle.icon}
                            </span>
                            <span className="text-slate-200 truncate">{cat}</span>
                          </div>
                          <span className="font-mono-num text-rose-400 font-medium shrink-0 ml-2">
                            {formatINR(amt)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-400" /> Transfer Partners
                </div>
                {analytics.transferPartners.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">No inter-account transfers.</p>
                ) : (
                  <div className="space-y-2">
                    {analytics.transferPartners.map(([partner, flow]) => (
                      <div
                        key={partner}
                        className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-[#0B0D12]/80"
                      >
                        <span className="text-slate-200 truncate">{partner}</span>
                        <div className="flex items-center gap-2.5 font-mono-num text-[11px] shrink-0">
                          {flow.received > 0 && <span className="text-emerald-400">+{formatINR(flow.received, true)}</span>}
                          {flow.sent > 0 && <span className="text-rose-400">-{formatINR(flow.sent, true)}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
