import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Waves } from 'lucide-react';
import { formatINR, inferCategoryKind } from '../../store';
import type { CategoryKind, Transaction } from '../../types';

interface CashflowWaterfallChartProps {
  transactions: Transaction[];
  categoryKinds?: Record<string, CategoryKind>;
}

interface WaterfallDatum {
  name: string;
  base: number;
  delta: number;
  displayValue: number;
  color: string;
  kind: 'income' | 'out' | 'net';
}

export const CashflowWaterfallChart: React.FC<CashflowWaterfallChartProps> = ({
  transactions,
  categoryKinds,
}) => {
  const { data, income, net } = useMemo(() => {
    let inc = 0;
    let need = 0;
    let want = 0;
    let savingsOut = 0;

    for (const t of transactions) {
      if (t.type === 'income') inc += t.amount;
      else if (t.type === 'expense') {
        const k = inferCategoryKind(t.category, categoryKinds);
        if (k === 'need') need += t.amount;
        else if (k === 'want') want += t.amount;
        else savingsOut += t.amount;
      }
    }

    const afterNeeds = inc - need;
    const afterWants = afterNeeds - want;
    const finalNet = afterWants - savingsOut;

    const rows: WaterfallDatum[] = [];
    if (inc > 0) {
      rows.push({ name: 'Income', base: 0, delta: inc, displayValue: inc, color: '#10B981', kind: 'income' });
    }
    if (need > 0) {
      rows.push({
        name: 'Needs',
        base: Math.max(0, afterNeeds),
        delta: need,
        displayValue: -need,
        color: '#0EA5E9',
        kind: 'out',
      });
    }
    if (want > 0) {
      rows.push({
        name: 'Wants',
        base: Math.max(0, afterWants),
        delta: want,
        displayValue: -want,
        color: '#F59E0B',
        kind: 'out',
      });
    }
    if (savingsOut > 0) {
      rows.push({
        name: 'Invest / Debt',
        base: Math.max(0, finalNet),
        delta: savingsOut,
        displayValue: -savingsOut,
        color: '#6366F1',
        kind: 'out',
      });
    }
    rows.push({
      name: finalNet >= 0 ? 'Net Left' : 'Shortfall',
      base: 0,
      delta: Math.abs(finalNet),
      displayValue: finalNet,
      color: finalNet >= 0 ? '#14B8A6' : '#F43F5E',
      kind: 'net',
    });

    return { data: rows, income: inc, net: finalNet };
  }, [transactions, categoryKinds]);

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Waves className="w-4 h-4 text-cyan-400 shrink-0" />
            Cashflow Waterfall Bridge
          </h3>
          <p className="text-[11px] text-slate-400">
            How every rupee of income flows into Needs, Wants, Investments &amp; Net Left
          </p>
        </div>
        <span
          className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded-lg ${
            net >= 0 ? 'bg-emerald-500/15 text-emerald-400' : 'bg-rose-500/15 text-rose-400'
          }`}
        >
          {net >= 0 ? '+' : ''}
          {formatINR(net, true)}
        </span>
      </div>

      {income <= 0 && data.length <= 1 ? (
        <p className="text-xs text-slate-500 py-10 text-center">
          No cashflow data recorded in this period.
        </p>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" vertical={false} />
              <XAxis
                dataKey="name"
                tick={{ fill: '#94A3B8', fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: '#94A3B8', fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => formatINR(Number(v), true)}
              />
              <ReferenceLine y={0} stroke="rgba(148,163,184,0.28)" />
              <Tooltip
                cursor={{ fill: 'rgba(148,163,184,0.06)' }}
                contentStyle={{
                  backgroundColor: '#0B0D12',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: '12px',
                  fontSize: '12px',
                  color: '#F8FAFC',
                }}
                formatter={(_v, name, item) => {
                  if (name === 'base') return [null, null];
                  const row = item?.payload as WaterfallDatum | undefined;
                  if (!row) return ['', ''];
                  const pct = income > 0 ? ` (${Math.round((Math.abs(row.displayValue) / income) * 100)}% of income)` : '';
                  const prefix = row.displayValue > 0 && row.kind !== 'income' ? '+' : '';
                  return [`${prefix}${formatINR(row.displayValue)}${pct}`, row.name];
                }}
              />
              <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="delta" stackId="wf" radius={[6, 6, 4, 4]} maxBarSize={54} animationDuration={240}>
                {data.map((row) => (
                  <Cell key={row.name} fill={row.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};
