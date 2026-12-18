import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Printer, Save, FileText } from 'lucide-react';
import type { HomeStaffMember, InvoiceRecord } from '../types';
import { computeMonthlyStaffSalary } from './SubscriptionsStaffView';

interface LineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

interface InvoiceCreatorModalProps {
  isOpen: boolean;
  currency: string;
  homeStaff: HomeStaffMember[];
  initialStaff?: HomeStaffMember | null;
  initialNetSalary?: number;
  initialDeduction?: number;
  initialMonth?: string;
  onClose: () => void;
  onSaveToTracker: (record: InvoiceRecord) => void;
}

const fmt = (n: number, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(n || 0);

export const InvoiceCreatorModal: React.FC<InvoiceCreatorModalProps> = ({
  isOpen,
  currency,
  homeStaff,
  initialStaff,
  initialNetSalary,
  initialDeduction,
  initialMonth,
  onClose,
  onSaveToTracker,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [kind, setKind] = useState<'external' | 'staff'>(initialStaff ? 'staff' : 'external');
  const [invoiceNo, setInvoiceNo] = useState(`INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
  const [fromName, setFromName] = useState('Orbit Household / Personal');
  const [toName, setToName] = useState(initialStaff ? `${initialStaff.name} (${initialStaff.role})` : '');
  const [toContact, setToContact] = useState(
    initialStaff ? [initialStaff.phone, initialStaff.upiId].filter(Boolean).join(' · ') : ''
  );
  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(todayIso);
  const [taxPct, setTaxPct] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState(
    initialStaff
      ? `Monthly Salary Receipt for ${initialMonth || todayIso.slice(0, 7)}`
      : 'Thank you for your business. Please pay via UPI / Bank transfer.'
  );
  const [items, setItems] = useState<LineItem[]>(() => {
    if (initialStaff) {
      const list: LineItem[] = [
        {
          id: 'li_1',
          description: `${initialStaff.role} Monthly Salary (${initialMonth || todayIso.slice(0, 7)})`,
          qty: 1,
          rate: initialStaff.monthlySalary,
        },
      ];
      if (initialDeduction && initialDeduction > 0) {
        list.push({
          id: 'li_2',
          description: 'Unpaid Leave Deduction',
          qty: 1,
          rate: -initialDeduction,
        });
      }
      return list;
    }
    return [{ id: 'li_1', description: 'Consulting / Service Work', qty: 1, rate: 5000 }];
  });

  const subtotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0),
    [items]
  );
  const taxAmt = useMemo(() => (Math.max(0, subtotal) * (Number(taxPct) || 0)) / 100, [subtotal, taxPct]);
  const grandTotal = useMemo(
    () => Math.max(0, Math.round((subtotal + taxAmt - (Number(discount) || 0)) * 100) / 100),
    [subtotal, taxAmt, discount]
  );

  // Sync modal state every time it opens or initialStaff/month changes!
  useEffect(() => {
    if (!isOpen) return;
    const monthKey = initialMonth || todayIso.slice(0, 7);
    setInvoiceNo(`INV-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
    setIssueDate(todayIso);
    setDueDate(todayIso);
    if (initialStaff) {
      const calc = computeMonthlyStaffSalary(initialStaff, monthKey);
      const ded = initialDeduction !== undefined ? initialDeduction : calc.deductionAmount;
      setKind('staff');
      setToName(`${initialStaff.name} (${initialStaff.role})`);
      setToContact([initialStaff.phone, initialStaff.upiId].filter(Boolean).join(' · '));
      const rows: LineItem[] = [
        {
          id: `li_base_${Date.now()}`,
          description: `${initialStaff.role} Base Monthly Salary (${monthKey} · ${calc.presentDays}/${calc.workingDays} days present)`,
          qty: 1,
          rate: initialStaff.monthlySalary,
        },
      ];
      if (ded > 0) {
        rows.push({
          id: `li_ded_${Date.now()}`,
          description: `Unpaid Leave Deduction (${calc.totalBillableDeductionDays}d @ ${fmt(calc.perDayRate, currency)}/day)`,
          qty: 1,
          rate: -ded,
        });
      }
      setItems(rows);
      setTaxPct('0');
      setDiscount('0');
      setNotes(
        `Monthly Salary Receipt for ${initialStaff.name} (${monthKey}) — Net Payable: ${fmt(calc.netPayable, currency)}`
      );
    } else {
      setKind('external');
      setToName('');
      setToContact('');
      setItems([{ id: `li_${Date.now()}`, description: 'Consulting / Service Work', qty: 1, rate: 5000 }]);
      setTaxPct('0');
      setDiscount('0');
      setNotes('Thank you for your business. Please pay via UPI / Bank transfer.');
    }
  }, [isOpen, initialStaff, initialDeduction, initialMonth, currency, todayIso]);

  if (!isOpen) return null;

  const applyStaffPreset = (staffId: string) => {
    const m = homeStaff.find((s) => s.id === staffId);
    if (!m) return;
    const monthKey = initialMonth || todayIso.slice(0, 7);
    const calc = computeMonthlyStaffSalary(m, monthKey);
    setKind('staff');
    setToName(`${m.name} (${m.role})`);
    setToContact([m.phone, m.upiId].filter(Boolean).join(' · '));
    const rows: LineItem[] = [
      {
        id: `li_base_${Date.now()}`,
        description: `${m.role} Base Monthly Salary (${monthKey} · ${calc.presentDays}/${calc.workingDays} days present)`,
        qty: 1,
        rate: m.monthlySalary,
      },
    ];
    if (calc.deductionAmount > 0) {
      rows.push({
        id: `li_ded_${Date.now()}`,
        description: `Unpaid Leave Deduction (${calc.totalBillableDeductionDays}d @ ${fmt(calc.perDayRate, currency)}/day)`,
        qty: 1,
        rate: -calc.deductionAmount,
      });
    }
    setItems(rows);
    setTaxPct('0');
    setDiscount('0');
    setNotes(`Monthly Salary Receipt for ${m.name} (${monthKey}) — Net Payable: ${fmt(calc.netPayable, currency)}`);
  };

  const buildPrintableHtml = () => {
    const rowsHtml = items
      .map(
        (it) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${it.description}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${it.qty}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${fmt(it.rate, currency)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${fmt(it.qty * it.rate, currency)}</td>
      </tr>`
      )
      .join('');

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${invoiceNo} — ${toName || 'Invoice'}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; padding: 36px; max-width: 820px; margin: 0 auto; }
    .hdr { display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; background:#ecfdf5; color:#047857; font-size:11px; font-weight:700; text-transform:uppercase; }
    table { width:100%; border-collapse:collapse; margin-top:20px; font-size:13px; }
    th { background:#f8fafc; text-align:left; padding:10px 12px; font-size:11px; text-transform:uppercase; color:#475569; border-bottom:1px solid #cbd5e1; }
    .totals { margin-top:20px; margin-left:auto; width:280px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:5px 0; }
    .grand { font-size:18px; font-weight:800; border-top:2px solid #0f172a; padding-top:10px !important; margin-top:6px; color:#047857; }
    .notes { margin-top:32px; padding:14px; background:#f8fafc; border-radius:10px; font-size:12px; color:#475569; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <span class="badge">${kind === 'staff' ? 'Home Staff Salary Receipt' : 'Invoice'}</span>
      <h1 style="margin:8px 0 2px;font-size:24px;">${fromName || 'Orbit Hub'}</h1>
      <div style="font-size:12px;color:#64748b;">Invoice #: <strong>${invoiceNo}</strong></div>
    </div>
    <div style="text-align:right;font-size:12px;color:#475569;">
      <div><strong>Issue Date:</strong> ${issueDate}</div>
      <div><strong>Due Date:</strong> ${dueDate || issueDate}</div>
    </div>
  </div>
  <div style="margin-bottom:20px;font-size:13px;">
    <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">${kind === 'staff' ? 'Paid To (Staff)' : 'Bill To'}</div>
    <div style="font-size:16px;font-weight:700;margin-top:2px;">${toName || 'Client / Recipient'}</div>
    ${toContact ? `<div style="color:#475569;margin-top:2px;">${toContact}</div>` : ''}
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th style="text-align:right;">Qty</th>
        <th style="text-align:right;">Rate</th>
        <th style="text-align:right;">Amount</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${fmt(subtotal, currency)}</span></div>
    ${Number(taxPct) > 0 ? `<div><span>Tax / GST (${taxPct}%)</span><span>${fmt(taxAmt, currency)}</span></div>` : ''}
    ${Number(discount) > 0 ? `<div><span>Discount</span><span>-${fmt(Number(discount), currency)}</span></div>` : ''}
    <div class="grand"><span>Total</span><span>${fmt(grandTotal, currency)}</span></div>
  </div>
  ${notes ? `<div class="notes"><strong>Notes:</strong> ${notes}</div>` : ''}
</body>
</html>`;
  };

  const handleExportPdf = async () => {
    const html = buildPrintableHtml();
    if (window.orbitDesktop?.exportHtmlToPdf) {
      await window.orbitDesktop.exportHtmlToPdf(html, `${invoiceNo}.pdf`);
    } else {
      const w = window.open('', '_blank', 'width=860,height=900');
      if (w) {
        w.document.write(html);
        w.document.close();
        w.focus();
        setTimeout(() => w.print(), 300);
      }
    }
  };

  const handleSaveTracker = () => {
    const rec: InvoiceRecord = {
      id: `inv_${Date.now().toString(36)}`,
      invoiceNo: invoiceNo.trim() || undefined,
      vendor: toName.trim() || (kind === 'staff' ? 'Home Staff' : 'External Client'),
      category: kind === 'staff' ? 'Home Staff' : 'External Work',
      amount: initialNetSalary && kind === 'staff' && grandTotal === 0 ? initialNetSalary : grandTotal,
      issueDate,
      dueDate: dueDate || undefined,
      status: kind === 'staff' ? 'paid' : 'unpaid',
      notes: notes.trim() || undefined,
      loggedToLedger: false,
      updatedAt: new Date().toISOString(),
    };
    onSaveToTracker(rec);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-[#12151E] border border-white/10 shadow-2xl p-5 space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-white/8 pb-3">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <FileText className="w-4 h-4 text-amber-400" />
            Invoice &amp; Salary Receipt Creator
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher + Quick Fill from Home Staff */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0B0D12] border border-white/8">
            <button
              type="button"
              onClick={() => setKind('external')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                kind === 'external' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400'
              }`}
            >
              External Work / Client
            </button>
            <button
              type="button"
              onClick={() => setKind('staff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                kind === 'staff' ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400'
              }`}
            >
              Home Staff Salary Slip
            </button>
          </div>
          {homeStaff.length > 0 && (
            <select
              onChange={(e) => e.target.value && applyStaffPreset(e.target.value)}
              defaultValue=""
              className="px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-indigo-300"
            >
              <option value="">Auto-fill from Home Staff...</option>
              {homeStaff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role}) — {fmt(s.monthlySalary, currency)}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            value={invoiceNo}
            onChange={(e) => setInvoiceNo(e.target.value)}
            placeholder="Invoice #"
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white font-mono"
          />
          <input
            type="date"
            value={issueDate}
            onChange={(e) => setIssueDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
          />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
          />
          <input
            value={fromName}
            onChange={(e) => setFromName(e.target.value)}
            placeholder="From (Your Name / Company)"
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          />
          <input
            value={toName}
            onChange={(e) => setToName(e.target.value)}
            placeholder={kind === 'staff' ? 'Staff Name & Role' : 'Bill To (Client / Company)'}
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          />
          <input
            value={toContact}
            onChange={(e) => setToContact(e.target.value)}
            placeholder="Phone / Email / UPI"
            className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
          />
        </div>

        {/* Line Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-400">
            <span>Line Items</span>
            <button
              type="button"
              onClick={() =>
                setItems([...items, { id: `li_${Date.now()}`, description: '', qty: 1, rate: 0 }])
              }
              className="text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Row
            </button>
          </div>
          {items.map((it) => (
            <div key={it.id} className="grid grid-cols-12 gap-2 items-center">
              <input
                value={it.description}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === it.id ? { ...x, description: e.target.value } : x)))
                }
                placeholder="Description"
                className="col-span-6 px-3 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                value={it.qty}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === it.id ? { ...x, qty: Number(e.target.value) } : x)))
                }
                placeholder="Qty"
                className="col-span-2 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white text-right"
              />
              <input
                type="number"
                value={it.rate}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === it.id ? { ...x, rate: Number(e.target.value) } : x)))
                }
                placeholder="Rate"
                className="col-span-3 px-2.5 py-1.5 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white text-right"
              />
              <button
                type="button"
                onClick={() => items.length > 1 && setItems(items.filter((x) => x.id !== it.id))}
                className="col-span-1 flex justify-center text-slate-500 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center pt-2 border-t border-white/8">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Tax/GST %:</span>
            <input
              type="number"
              min="0"
              value={taxPct}
              onChange={(e) => setTaxPct(e.target.value)}
              className="w-16 px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-white text-right"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Discount:</span>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-20 px-2 py-1 rounded-lg bg-[#0B0D12] border border-white/10 text-white text-right"
            />
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase text-slate-400">Grand Total</div>
            <div className="text-xl font-extrabold text-emerald-400">{fmt(grandTotal, currency)}</div>
          </div>
        </div>

        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes / Payment terms / UPI ID"
          className="w-full px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
        />

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={handleExportPdf}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Export PDF / Print
          </button>
          <button
            type="button"
            onClick={handleSaveTracker}
            className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save to Invoices Tracker
          </button>
        </div>
      </div>
    </div>
  );
};
