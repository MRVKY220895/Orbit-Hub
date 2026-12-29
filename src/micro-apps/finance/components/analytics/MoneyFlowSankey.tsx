import React, { useMemo, useState } from 'react';
import { ArrowRight, GitBranch } from 'lucide-react';
import { formatINR } from '../../store';
import type { Transaction } from '../../types';

interface MoneyFlowSankeyProps {
  transactions: Transaction[];
  onDrillDownCategory: (category: string) => void;
  onDrillDownAccount: (accountName: string) => void;
}

type FlowMode = 'income_flow' | 'spend_breakdown';

interface SankeyNode {
  id: string;
  label: string;
  col: 0 | 1 | 2;
  value: number;
  x: number;
  y: number;
  h: number;
  color: string;
  kind: 'income' | 'account' | 'category' | 'sub' | 'surplus';
  rawName: string;
}

interface SankeyLink {
  id: string;
  from: SankeyNode;
  to: SankeyNode;
  value: number;
  y0: number;
  y1: number;
  thickness: number;
}

const NODE_W = 14;
const SVG_W = 760;
const SVG_H = 310;
const PAD_Y = 20;
const GAP = 16;
const COL_X = [148, 373, 598] as const;

const COL_PALETTE = {
  income: ['#10B981', '#14B8A6', '#22C55E', '#34D399', '#059669'],
  account: ['#06B6D4', '#38BDF8', '#0EA5E9', '#6366F1', '#818CF8', '#2DD4BF'],
  category: ['#F43F5E', '#F59E0B', '#FB7185', '#FBBF24', '#EC4899', '#FB923C', '#94A3B8'],
  surplus: '#10B981',
};

function layoutColumn(
  entries: Array<{ label: string; value: number; kind: SankeyNode['kind']; rawName: string }>,
  col: 0 | 1 | 2,
  maxTotal: number,
  colorPool: string[]
): SankeyNode[] {
  const usableH = SVG_H - PAD_Y * 2 - Math.max(0, entries.length - 1) * GAP;
  const colTotal = entries.reduce((s, e) => s + e.value, 0);
  const scale = maxTotal > 0 ? usableH / maxTotal : 0;
  const extraPad = Math.max(0, (maxTotal - colTotal) * scale) / 2;
  let y = PAD_Y + extraPad;

  return entries.map((e, i) => {
    const h = Math.max(8, e.value * scale);
    const node: SankeyNode = {
      id: `${col}_${e.label}`,
      label: e.label.length > 18 ? `${e.label.slice(0, 17)}…` : e.label,
      col,
      value: e.value,
      x: COL_X[col],
      y,
      h,
      color: e.kind === 'surplus' ? COL_PALETTE.surplus : colorPool[i % colorPool.length],
      kind: e.kind,
      rawName: e.rawName,
    };
    y += h + GAP;
    return node;
  });
}

function buildSankeyModel(
  transactions: Transaction[],
  mode: FlowMode
): { nodes: SankeyNode[]; links: SankeyLink[]; total: number; headline: string } {
  const edges01 = new Map<string, number>();
  const edges12 = new Map<string, number>();
  const c0Totals = new Map<string, number>();
  const c1Totals = new Map<string, number>();
  const c2Totals = new Map<string, number>();

  const bump = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) || 0) + v);

  if (mode === 'income_flow') {
    const incomes = transactions.filter((t) => t.type === 'income' && t.amount > 0);
    const expenses = transactions.filter((t) => t.type === 'expense' && t.amount > 0);
    const totalIn = incomes.reduce((s, t) => s + t.amount, 0);
    const totalOut = expenses.reduce((s, t) => s + t.amount, 0);

    // If no income logged in this period, show Opening/Account Balance -> Spend seamlessly
    if (totalIn > 0) {
      for (const t of incomes) {
        bump(c0Totals, t.category, t.amount);
        bump(c1Totals, t.account, t.amount);
        bump(edges01, `${t.category}|||${t.account}`, t.amount);
      }
    }
    for (const t of expenses) {
      if (totalIn === 0) {
        bump(c1Totals, t.account, t.amount);
        bump(c0Totals, 'Account Funds', t.amount);
        bump(edges01, `Account Funds|||${t.account}`, t.amount);
      } else if (!c1Totals.has(t.account)) {
        // Account spent directly from prior/opening balance without income logged into it this period
        bump(c1Totals, t.account, t.amount);
        bump(c0Totals, 'Opening Bal', t.amount);
        bump(edges01, `Opening Bal|||${t.account}`, t.amount);
      }
      bump(c2Totals, t.category, t.amount);
      bump(edges12, `${t.account}|||${t.category}`, t.amount);
    }

    // Add net saved node when income exceeds spend
    if (totalIn > totalOut) {
      const surplus = totalIn - totalOut;
      const topAcc = Array.from(c1Totals.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];
      if (topAcc) {
        bump(c2Totals, 'Net Retained', surplus);
        bump(edges12, `${topAcc}|||Net Retained`, surplus);
      }
    }

    const cap = (m: Map<string, number>, max: number, otherLabel: string) => {
      const sorted = Array.from(m.entries())
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1]);
      if (sorted.length <= max) return { kept: sorted, remap: new Map<string, string>() };
      const kept = sorted.slice(0, max - 1);
      const restSum = sorted.slice(max - 1).reduce((s, [, v]) => s + v, 0);
      const remap = new Map<string, string>();
      sorted.slice(max - 1).forEach(([k]) => remap.set(k, otherLabel));
      if (restSum > 0) kept.push([otherLabel, restSum]);
      return { kept, remap };
    };

    const col0Cap = cap(c0Totals, 5, 'Other Income');
    const col1Cap = cap(c1Totals, 5, 'Other Accounts');
    const col2Cap = cap(c2Totals, 6, 'Other Spend');

    const maxSum = Math.max(
      col0Cap.kept.reduce((s, [, v]) => s + v, 0),
      col1Cap.kept.reduce((s, [, v]) => s + v, 0),
      col2Cap.kept.reduce((s, [, v]) => s + v, 0),
      1
    );

    const n0 = layoutColumn(
      col0Cap.kept.map(([label, value]) => ({
        label,
        value,
        kind: label === 'Other Income' || label === 'Account Funds' ? 'account' : 'income',
        rawName: label,
      })),
      0,
      maxSum,
      COL_PALETTE.income
    );
    const n1 = layoutColumn(
      col1Cap.kept.map(([label, value]) => ({ label, value, kind: 'account', rawName: label })),
      1,
      maxSum,
      COL_PALETTE.account
    );
    const n2 = layoutColumn(
      col2Cap.kept.map(([label, value]) => ({
        label,
        value,
        kind: label === 'Net Retained' ? 'surplus' : 'category',
        rawName: label,
      })),
      2,
      maxSum,
      COL_PALETTE.category
    );

    const nodeMap = new Map<string, SankeyNode>();
    n0.forEach((n) => nodeMap.set(`0:${n.rawName}`, n));
    n1.forEach((n) => nodeMap.set(`1:${n.rawName}`, n));
    n2.forEach((n) => nodeMap.set(`2:${n.rawName}`, n));

    const outOffset = new Map<string, number>();
    const inOffset = new Map<string, number>();
    const links: SankeyLink[] = [];

    const addLinks = (
      edgeMap: Map<string, number>,
      srcCol: number,
      dstCol: number,
      srcRemap: Map<string, string>,
      dstRemap: Map<string, string>
    ) => {
      const grouped = new Map<string, number>();
      for (const [key, val] of edgeMap.entries()) {
        if (val <= 0) continue;
        const [a, b] = key.split('|||');
        const ra = srcRemap.get(a) || a;
        const rb = dstRemap.get(b) || b;
        bump(grouped, `${ra}|||${rb}`, val);
      }

      const sorted = Array.from(grouped.entries()).sort((x, y) => y[1] - x[1]);
      for (const [k, val] of sorted) {
        const [ra, rb] = k.split('|||');
        const from = nodeMap.get(`${srcCol}:${ra}`);
        const to = nodeMap.get(`${dstCol}:${rb}`);
        if (!from || !to) continue;
        const fScale = from.value > 0 ? from.h / from.value : 0;
        const tScale = to.value > 0 ? to.h / to.value : 0;
        const thickness = Math.max(2, Math.min(val * fScale, val * tScale));
        const curOut = outOffset.get(from.id) || 0;
        const curIn = inOffset.get(to.id) || 0;
        links.push({
          id: `${from.id}->${to.id}`,
          from,
          to,
          value: val,
          y0: from.y + Math.min(from.h - thickness / 2, curOut + thickness / 2),
          y1: to.y + Math.min(to.h - thickness / 2, curIn + thickness / 2),
          thickness,
        });
        outOffset.set(from.id, curOut + val * fScale);
        inOffset.set(to.id, curIn + val * tScale);
      }
    };

    addLinks(edges01, 0, 1, col0Cap.remap, col1Cap.remap);
    addLinks(edges12, 1, 2, col1Cap.remap, col2Cap.remap);

    return {
      nodes: [...n0, ...n1, ...n2],
      links,
      total: Math.max(totalIn, totalOut),
      headline: totalIn > 0 ? `Income ${formatINR(totalIn, true)} routed into spend & savings` : `Account outflow ${formatINR(totalOut, true)}`,
    };
  }

  // Mode 2: Accounts -> Categories -> Sub-Categories
  const expenses = transactions.filter((t) => t.type === 'expense' && t.amount > 0);
  const totalOut = expenses.reduce((s, t) => s + t.amount, 0);
  for (const t of expenses) {
    const subLabel = t.subCategory?.trim() ? `${t.subCategory.trim()}` : `${t.category} (General)`;
    bump(c0Totals, t.account, t.amount);
    bump(c1Totals, t.category, t.amount);
    bump(c2Totals, subLabel, t.amount);
    bump(edges01, `${t.account}|||${t.category}`, t.amount);
    bump(edges12, `${t.category}|||${subLabel}`, t.amount);
  }

  const cap = (m: Map<string, number>, max: number, otherLabel: string) => {
    const sorted = Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length <= max) return { kept: sorted, remap: new Map<string, string>() };
    const kept = sorted.slice(0, max - 1);
    const restSum = sorted.slice(max - 1).reduce((s, [, v]) => s + v, 0);
    const remap = new Map<string, string>();
    sorted.slice(max - 1).forEach(([k]) => remap.set(k, otherLabel));
    if (restSum > 0) kept.push([otherLabel, restSum]);
    return { kept, remap };
  };

  const col0Cap = cap(c0Totals, 5, 'Other Accounts');
  const col1Cap = cap(c1Totals, 6, 'Other Categories');
  const col2Cap = cap(c2Totals, 7, 'Other Sub-items');
  const maxSum = Math.max(totalOut, 1);

  const n0 = layoutColumn(
    col0Cap.kept.map(([label, value]) => ({ label, value, kind: 'account', rawName: label })),
    0,
    maxSum,
    COL_PALETTE.account
  );
  const n1 = layoutColumn(
    col1Cap.kept.map(([label, value]) => ({ label, value, kind: 'category', rawName: label })),
    1,
    maxSum,
    COL_PALETTE.category
  );
  const n2 = layoutColumn(
    col2Cap.kept.map(([label, value]) => ({ label, value, kind: 'sub', rawName: label })),
    2,
    maxSum,
    ['#F59E0B', '#06B6D4', '#10B981', '#F43F5E', '#818CF8', '#FB923C', '#94A3B8']
  );

  const nodeMap = new Map<string, SankeyNode>();
  n0.forEach((n) => nodeMap.set(`0:${n.rawName}`, n));
  n1.forEach((n) => nodeMap.set(`1:${n.rawName}`, n));
  n2.forEach((n) => nodeMap.set(`2:${n.rawName}`, n));

  const outOffset = new Map<string, number>();
  const inOffset = new Map<string, number>();
  const links: SankeyLink[] = [];

  const addLinks = (
    edgeMap: Map<string, number>,
    srcCol: number,
    dstCol: number,
    srcRemap: Map<string, string>,
    dstRemap: Map<string, string>
  ) => {
    const grouped = new Map<string, number>();
    for (const [key, val] of edgeMap.entries()) {
      const [a, b] = key.split('|||');
      bump(grouped, `${srcRemap.get(a) || a}|||${dstRemap.get(b) || b}`, val);
    }
    for (const [k, val] of Array.from(grouped.entries()).sort((x, y) => y[1] - x[1])) {
      const [ra, rb] = k.split('|||');
      const from = nodeMap.get(`${srcCol}:${ra}`);
      const to = nodeMap.get(`${dstCol}:${rb}`);
      if (!from || !to) continue;
      const fScale = from.value > 0 ? from.h / from.value : 0;
      const tScale = to.value > 0 ? to.h / to.value : 0;
      const thickness = Math.max(2, Math.min(val * fScale, val * tScale));
      const curOut = outOffset.get(from.id) || 0;
      const curIn = inOffset.get(to.id) || 0;
      links.push({
        id: `${from.id}->${to.id}`,
        from,
        to,
        value: val,
        y0: from.y + Math.min(from.h - thickness / 2, curOut + thickness / 2),
        y1: to.y + Math.min(to.h - thickness / 2, curIn + thickness / 2),
        thickness,
      });
      outOffset.set(from.id, curOut + val * fScale);
      inOffset.set(to.id, curIn + val * tScale);
    }
  };

  addLinks(edges01, 0, 1, col0Cap.remap, col1Cap.remap);
  addLinks(edges12, 1, 2, col1Cap.remap, col2Cap.remap);

  return {
    nodes: [...n0, ...n1, ...n2],
    links,
    total: totalOut,
    headline: `Where ${formatINR(totalOut, true)} flowed across accounts, categories & sub-categories`,
  };
}

export const MoneyFlowSankey: React.FC<MoneyFlowSankeyProps> = ({
  transactions,
  onDrillDownCategory,
  onDrillDownAccount,
}) => {
  const [mode, setMode] = useState<FlowMode>('income_flow');
  const [hoverNodeId, setHoverNodeId] = useState<string | null>(null);
  const [hoverLinkId, setHoverLinkId] = useState<string | null>(null);

  const model = useMemo(() => buildSankeyModel(transactions, mode), [transactions, mode]);

  const activeLink = hoverLinkId ? model.links.find((l) => l.id === hoverLinkId) : undefined;
  const activeNode = hoverNodeId ? model.nodes.find((n) => n.id === hoverNodeId) : undefined;

  const isLinkLit = (link: SankeyLink) => {
    if (hoverLinkId) return link.id === hoverLinkId;
    if (hoverNodeId) return link.from.id === hoverNodeId || link.to.id === hoverNodeId;
    return true;
  };

  const isNodeLit = (node: SankeyNode) => {
    if (hoverLinkId && activeLink) return node.id === activeLink.from.id || node.id === activeLink.to.id;
    if (hoverNodeId) {
      if (node.id === hoverNodeId) return true;
      return model.links.some(
        (l) =>
          (l.from.id === hoverNodeId && l.to.id === node.id) ||
          (l.to.id === hoverNodeId && l.from.id === node.id)
      );
    }
    return true;
  };

  const handleNodeClick = (n: SankeyNode) => {
    if (
      n.rawName.startsWith('Other ') ||
      n.rawName === 'Net Retained' ||
      n.rawName === 'Account Funds' ||
      n.rawName === 'Opening Bal'
    ) {
      return;
    }
    if (n.kind === 'account') onDrillDownAccount(n.rawName);
    else if (n.kind === 'category' || n.kind === 'income') onDrillDownCategory(n.rawName);
  };

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-emerald-400 shrink-0" />
            Money Flow Map
          </h3>
          <p className="text-[11px] text-slate-400 truncate">{model.headline}</p>
        </div>

        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-orbit-bg border border-white/8 shrink-0">
          <button
            type="button"
            onClick={() => setMode('income_flow')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'income_flow'
                ? 'bg-emerald-500/18 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Income Flow
          </button>
          <button
            type="button"
            onClick={() => setMode('spend_breakdown')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'spend_breakdown'
                ? 'bg-emerald-500/18 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Account → Sub
          </button>
        </div>
      </div>

      {model.nodes.length === 0 ? (
        <p className="text-xs text-slate-500 py-10 text-center">
          Add income or expenses in this date range to render the live flow map.
        </p>
      ) : (
        <div className="space-y-1">
          <p className="sm:hidden text-[10px] text-slate-500 text-right">Swipe diagram →</p>
          <div className="overflow-x-auto -mx-1 px-1">
            <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="w-full min-w-[580px] h-auto select-none"
            role="img"
            aria-label="Interactive money flow diagram"
            onMouseLeave={() => {
              setHoverNodeId(null);
              setHoverLinkId(null);
            }}
          >
            <defs>
              {model.links.map((l) => (
                <linearGradient
                  key={`grad_${l.id}`}
                  id={`sf_${l.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`}
                  gradientUnits="userSpaceOnUse"
                  x1={l.from.x + NODE_W}
                  y1={l.y0}
                  x2={l.to.x}
                  y2={l.y1}
                >
                  <stop offset="0%" stopColor={l.from.color} stopOpacity="0.72" />
                  <stop offset="100%" stopColor={l.to.color} stopOpacity="0.72" />
                </linearGradient>
              ))}
            </defs>

            {/* Curved Bezier Ribbons */}
            {model.links.map((l) => {
              const x0 = l.from.x + NODE_W;
              const x1 = l.to.x;
              const cx = (x0 + x1) / 2;
              const d = `M ${x0} ${l.y0} C ${cx} ${l.y0}, ${cx} ${l.y1}, ${x1} ${l.y1}`;
              const lit = isLinkLit(l);
              const gradId = `sf_${l.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
              return (
                <path
                  key={l.id}
                  d={d}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth={Math.max(2.5, l.thickness)}
                  strokeOpacity={lit ? (hoverLinkId === l.id || hoverNodeId ? 0.9 : 0.48) : 0.08}
                  className="transition-opacity duration-200 cursor-pointer"
                  onMouseEnter={() => {
                    setHoverNodeId(null);
                    setHoverLinkId(l.id);
                  }}
                />
              );
            })}

            {/* Column Nodes */}
            {model.nodes.map((n) => {
              const lit = isNodeLit(n);
              const clickable =
                !n.rawName.startsWith('Other ') &&
                n.rawName !== 'Net Retained' &&
                n.rawName !== 'Account Funds' &&
                n.rawName !== 'Opening Bal' &&
                n.kind !== 'sub';
              const textAnchor = n.col === 0 ? 'end' : n.col === 2 ? 'start' : 'middle';
              const tx = n.col === 0 ? n.x - 8 : n.col === 2 ? n.x + NODE_W + 8 : n.x + NODE_W / 2;
              const ty = n.col === 1 ? n.y - 5 : n.y + n.h / 2 - 2;

              return (
                <g
                  key={n.id}
                  opacity={lit ? 1 : 0.25}
                  className={`transition-opacity duration-200 ${clickable ? 'cursor-pointer' : ''}`}
                  onMouseEnter={() => {
                    setHoverLinkId(null);
                    setHoverNodeId(n.id);
                  }}
                  onClick={() => handleNodeClick(n)}
                >
                  <rect
                    x={n.x}
                    y={n.y}
                    width={NODE_W}
                    height={n.h}
                    rx={4}
                    fill={n.color}
                  />
                  <text
                    x={tx}
                    y={ty}
                    textAnchor={textAnchor}
                    dominantBaseline={n.col === 1 ? 'auto' : 'middle'}
                    className="fill-orbit-text text-[11px] font-semibold"
                  >
                    {n.label}
                  </text>
                  {n.col !== 1 && (
                    <text
                      x={tx}
                      y={ty + 12}
                      textAnchor={textAnchor}
                      dominantBaseline="middle"
                      className="fill-orbit-muted text-[10px] font-mono-num"
                    >
                      {formatINR(n.value, true)}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
          </div>
        </div>
      )}

      {/* Live Hover / Focus Detail Bar */}
      <div className="min-h-[28px] px-3 py-1.5 rounded-lg bg-orbit-bg border border-white/6 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {activeLink ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeLink.from.color }} />
              {activeLink.from.rawName}
              <ArrowRight className="w-3 h-3 text-slate-500" />
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeLink.to.color }} />
              {activeLink.to.rawName}
            </span>
            <span className="font-mono-num font-bold text-emerald-400">
              {formatINR(activeLink.value)} ({model.total > 0 ? Math.round((activeLink.value / model.total) * 100) : 0}%)
            </span>
          </>
        ) : activeNode ? (
          <>
            <span className="inline-flex items-center gap-1.5 text-slate-200 font-semibold">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeNode.color }} />
              {activeNode.rawName}
            </span>
            <span className="font-mono-num text-slate-300">
              <strong className="text-white">{formatINR(activeNode.value)}</strong>
              {' · '}
              {model.total > 0 ? Math.round((activeNode.value / model.total) * 100) : 0}% of flow
              {activeNode.kind !== 'sub' && !activeNode.rawName.startsWith('Other ') && activeNode.rawName !== 'Net Retained' && (
                <span className="text-emerald-400 ml-1.5">Click node for ledger</span>
              )}
            </span>
          </>
        ) : (
          <span className="text-slate-400">
            Hover any ribbon or node to trace its path · Click any account or category to drill down
          </span>
        )}
      </div>
    </div>
  );
};
