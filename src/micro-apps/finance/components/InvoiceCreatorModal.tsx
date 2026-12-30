import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Trash2, Printer, Save, FileText, Building2, Users, ChevronDown, ChevronUp } from 'lucide-react';
import { loadSetting, saveSetting } from '../../../core/db';
import type { HomeStaffMember, InvoiceRecord } from '../types';
import { computeMonthlyStaffSalary } from './SubscriptionsStaffView';

interface LineItem {
  id: string;
  description: string;
  qty: number;
  rate: number;
}

interface IssuerProfile {
  name: string;
  address: string;
  contact: string;
  pan: string;
  gstin: string;
  bankDetails: string;
  upiId: string;
  serialPrefix: string;
  nextSerial: number;
}

interface SavedClient {
  id: string;
  name: string;
  contact: string;
  address: string;
  gstinPan: string;
}

const DEFAULT_ISSUER: IssuerProfile = {
  name: 'Orbit Household / Personal',
  address: '',
  contact: '',
  pan: '',
  gstin: '',
  bankDetails: '',
  upiId: '',
  serialPrefix: `INV-${new Date().getFullYear()}-`,
  nextSerial: 1,
};

function formatSerial(prefix: string, num: number): string {
  return `${prefix || `INV-${new Date().getFullYear()}-`}${String(Math.max(1, num)).padStart(4, '0')}`;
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

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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
  const [issuer, setIssuer] = useState<IssuerProfile>(DEFAULT_ISSUER);
  const [savedClients, setSavedClients] = useState<SavedClient[]>([]);
  const [showIssuerSettings, setShowIssuerSettings] = useState(false);

  const [invoiceNo, setInvoiceNo] = useState(formatSerial(DEFAULT_ISSUER.serialPrefix, 1));
  const [toName, setToName] = useState(initialStaff ? `${initialStaff.name} (${initialStaff.role})` : '');
  const [toContact, setToContact] = useState(
    initialStaff ? [initialStaff.phone, initialStaff.upiId].filter(Boolean).join(' · ') : ''
  );
  const [toAddress, setToAddress] = useState('');
  const [toGstinPan, setToGstinPan] = useState('');
  const [issueDate, setIssueDate] = useState(todayIso);
  const [dueDate, setDueDate] = useState(todayIso);
  const [taxPct, setTaxPct] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [notes, setNotes] = useState(
    initialStaff
      ? `Monthly Salary Receipt for ${initialMonth || todayIso.slice(0, 7)}`
      : 'Thank you for your business. Please pay via UPI / Bank transfer.'
  );
  const [items, setItems] = useState<LineItem[]>([
    { id: 'li_1', description: 'Consulting / Service Work', qty: 1, rate: 5000 },
  ]);

  const subtotal = useMemo(
    () => items.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0),
    [items]
  );
  const taxAmt = useMemo(() => (Math.max(0, subtotal) * (Number(taxPct) || 0)) / 100, [subtotal, taxPct]);
  const grandTotal = useMemo(
    () => Math.max(0, Math.round((subtotal + taxAmt - (Number(discount) || 0)) * 100) / 100),
    [subtotal, taxAmt, discount]
  );

  // Load saved Issuer Profile (PAN/GSTIN/Bank/Serial) & Saved Clients Directory from IndexedDB (syncs across Desktop & Web!)
  useEffect(() => {
    if (!isOpen) return;
    Promise.all([
      loadSetting<IssuerProfile>('orbit_invoice_issuer_v1', DEFAULT_ISSUER),
      loadSetting<SavedClient[]>('orbit_invoice_clients_v1', []),
    ]).then(([savedIssuer, clients]) => {
      const mergedIssuer = { ...DEFAULT_ISSUER, ...savedIssuer };
      setIssuer(mergedIssuer);
      setSavedClients(Array.isArray(clients) ? clients : []);
      setInvoiceNo(formatSerial(mergedIssuer.serialPrefix, mergedIssuer.nextSerial));
    });

    const monthKey = initialMonth || todayIso.slice(0, 7);
    setIssueDate(todayIso);
    setDueDate(todayIso);
    if (initialStaff) {
      const calc = computeMonthlyStaffSalary(initialStaff, monthKey);
      const ded = initialDeduction !== undefined ? initialDeduction : calc.deductionAmount;
      setKind('staff');
      setToName(`${initialStaff.name} (${initialStaff.role})`);
      setToContact([initialStaff.phone, initialStaff.upiId].filter(Boolean).join(' · '));
      setToAddress('');
      setToGstinPan('');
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
      setToAddress('');
      setToGstinPan('');
      setItems([{ id: `li_${Date.now()}`, description: 'Consulting / Service Work', qty: 1, rate: 5000 }]);
      setTaxPct('0');
      setDiscount('0');
      setNotes('Thank you for your business. Please pay via UPI / Bank transfer.');
    }
  }, [isOpen, initialStaff, initialDeduction, initialMonth, currency, todayIso]);

  if (!isOpen) return null;

  const updateIssuer = (patch: Partial<IssuerProfile>) => {
    const next = { ...issuer, ...patch };
    setIssuer(next);
    saveSetting('orbit_invoice_issuer_v1', next).catch(() => {});
    if (patch.serialPrefix !== undefined || patch.nextSerial !== undefined) {
      setInvoiceNo(formatSerial(next.serialPrefix, next.nextSerial));
    }
  };

  const handleSaveCurrentClient = () => {
    const cleanName = toName.trim();
    if (!cleanName) return;
    const existing = savedClients.find((c) => c.name.toLowerCase() === cleanName.toLowerCase());
    const nextClients: SavedClient[] = existing
      ? savedClients.map((c) =>
          c.id === existing.id
            ? { ...c, contact: toContact.trim(), address: toAddress.trim(), gstinPan: toGstinPan.trim() }
            : c
        )
      : [
          {
            id: `cli_${Date.now().toString(36)}`,
            name: cleanName,
            contact: toContact.trim(),
            address: toAddress.trim(),
            gstinPan: toGstinPan.trim(),
          },
          ...savedClients,
        ];
    setSavedClients(nextClients);
    saveSetting('orbit_invoice_clients_v1', nextClients).catch(() => {});
  };

  const handleSelectSavedClient = (clientId: string) => {
    const c = savedClients.find((x) => x.id === clientId);
    if (!c) return;
    setKind('external');
    setToName(c.name);
    setToContact(c.contact);
    setToAddress(c.address);
    setToGstinPan(c.gstinPan);
  };

  const applyStaffPreset = (staffId: string) => {
    const m = homeStaff.find((s) => s.id === staffId);
    if (!m) return;
    const monthKey = initialMonth || todayIso.slice(0, 7);
    const calc = computeMonthlyStaffSalary(m, monthKey);
    setKind('staff');
    setToName(`${m.name} (${m.role})`);
    setToContact([m.phone, m.upiId].filter(Boolean).join(' · '));
    setToAddress('');
    setToGstinPan('');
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
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.description)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${Number(it.qty) || 0}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;">${escapeHtml(fmt(it.rate, currency))}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${escapeHtml(fmt(it.qty * it.rate, currency))}</td>
      </tr>`
      )
      .join('');

    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(invoiceNo)} — ${escapeHtml(toName || 'Invoice')}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; padding: 36px; max-width: 820px; margin: 0 auto; }
    .hdr { display:flex; justify-content:space-between; align-items:flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; gap: 16px; }
    .badge { display:inline-block; padding:4px 10px; border-radius:999px; background:#ecfdf5; color:#047857; font-size:11px; font-weight:700; text-transform:uppercase; }
    .meta { font-size:12px; color:#475569; margin-top:4px; line-height:1.5; }
    table { width:100%; border-collapse:collapse; margin-top:20px; font-size:13px; }
    th { background:#f8fafc; text-align:left; padding:10px 12px; font-size:11px; text-transform:uppercase; color:#475569; border-bottom:1px solid #cbd5e1; }
    .totals { margin-top:20px; margin-left:auto; width:300px; font-size:13px; }
    .totals div { display:flex; justify-content:space-between; padding:5px 0; }
    .grand { font-size:18px; font-weight:800; border-top:2px solid #0f172a; padding-top:10px !important; margin-top:6px; color:#047857; }
    .box { margin-top:20px; padding:14px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; font-size:12px; color:#475569; line-height:1.55; }
  </style>
</head>
<body>
  <div class="hdr">
    <div>
      <span class="badge">${kind === 'staff' ? 'Home Staff Salary Receipt' : 'Tax Invoice / Receipt'}</span>
      <h1 style="margin:8px 0 2px;font-size:24px;">${escapeHtml(issuer.name || 'Orbit Hub')}</h1>
      <div class="meta">
        ${issuer.address ? `<div>${escapeHtml(issuer.address)}</div>` : ''}
        ${issuer.contact ? `<div>${escapeHtml(issuer.contact)}</div>` : ''}
        ${issuer.gstin ? `<div><strong>GSTIN:</strong> ${escapeHtml(issuer.gstin)}</div>` : ''}
        ${issuer.pan ? `<div><strong>PAN:</strong> ${escapeHtml(issuer.pan)}</div>` : ''}
      </div>
    </div>
    <div style="text-align:right;font-size:12px;color:#475569;">
      <div style="font-size:14px;color:#0f172a;"><strong>Invoice #:</strong> ${escapeHtml(invoiceNo)}</div>
      <div style="margin-top:4px;"><strong>Issue Date:</strong> ${escapeHtml(issueDate)}</div>
      <div><strong>Due Date:</strong> ${escapeHtml(dueDate || issueDate)}</div>
    </div>
  </div>
  <div style="margin-bottom:20px;font-size:13px;">
    <div style="font-size:11px;text-transform:uppercase;color:#64748b;font-weight:700;">${kind === 'staff' ? 'Paid To (Staff)' : 'Bill To (Client)'}</div>
    <div style="font-size:16px;font-weight:700;margin-top:2px;">${escapeHtml(toName || 'Client / Recipient')}</div>
    ${toAddress ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(toAddress)}</div>` : ''}
    ${toContact ? `<div style="color:#475569;margin-top:2px;">${escapeHtml(toContact)}</div>` : ''}
    ${toGstinPan ? `<div style="color:#334155;margin-top:2px;"><strong>Client GSTIN / PAN:</strong> ${escapeHtml(toGstinPan)}</div>` : ''}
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
    <div><span>Subtotal</span><span>${escapeHtml(fmt(subtotal, currency))}</span></div>
    ${Number(taxPct) > 0 ? `<div><span>Tax / GST (${escapeHtml(taxPct)}%)</span><span>${escapeHtml(fmt(taxAmt, currency))}</span></div>` : ''}
    ${Number(discount) > 0 ? `<div><span>Discount</span><span>-${escapeHtml(fmt(Number(discount), currency))}</span></div>` : ''}
    <div class="grand"><span>Total</span><span>${escapeHtml(fmt(grandTotal, currency))}</span></div>
  </div>
  ${
    issuer.bankDetails || issuer.upiId
      ? `<div class="box"><strong>Payment Details:</strong><br/>${
          issuer.bankDetails ? `Bank: ${escapeHtml(issuer.bankDetails)}<br/>` : ''
        }${issuer.upiId ? `UPI ID: <strong>${escapeHtml(issuer.upiId)}</strong>` : ''}</div>`
      : ''
  }
  ${notes ? `<div class="box"><strong>Notes:</strong> ${escapeHtml(notes)}</div>` : ''}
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
    // Auto-increment registered invoice serial number for next invoice
    updateIssuer({ nextSerial: (issuer.nextSerial || 1) + 1 });
    onSaveToTracker(rec);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto orbit-sheet-fade">
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl p-5 pb-safe space-y-4 sm:my-auto max-h-[92dvh] overflow-y-auto orbit-enter-soft">
        <div className="sm:hidden flex justify-center -mt-2 mb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between border-b border-white/8 pb-3">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <FileText className="w-4 h-4 text-amber-400" />
            Invoice &amp; Salary Receipt Creator
          </div>
          <button type="button" onClick={onClose} aria-label="Close invoice creator" className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Saved Business / Issuer Details (PAN, GSTIN, Registered Serial, Bank/UPI) */}
        <div className="rounded-2xl bg-orbit-bg border border-white/8 p-3 space-y-2.5">
          <button
            type="button"
            onClick={() => setShowIssuerSettings((v) => !v)}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Building2 className="w-3.5 h-3.5" />
              <span>Your Business / Issuer Details (Saved Once — PAN, GSTIN, Bank &amp; Serial #)</span>
            </div>
            {showIssuerSettings ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {!showIssuerSettings && (
            <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
              <span><strong>From:</strong> {issuer.name || 'Not set'}</span>
              {issuer.gstin && <span><strong>GSTIN:</strong> {issuer.gstin}</span>}
              {issuer.pan && <span><strong>PAN:</strong> {issuer.pan}</span>}
              {issuer.upiId && <span><strong>UPI:</strong> {issuer.upiId}</span>}
              <span className="text-emerald-400">Next Serial: {formatSerial(issuer.serialPrefix, issuer.nextSerial)}</span>
            </div>
          )}

          {showIssuerSettings && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Your Name / Registered Company</span>
                <input
                  value={issuer.name}
                  onChange={(e) => updateIssuer({ name: e.target.value })}
                  placeholder="e.g. Vignesh R Consulting"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Contact (Phone / Email)</span>
                <input
                  value={issuer.contact}
                  onChange={(e) => updateIssuer({ contact: e.target.value })}
                  placeholder="email / phone"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">GSTIN</span>
                <input
                  value={issuer.gstin}
                  onChange={(e) => updateIssuer({ gstin: e.target.value.toUpperCase() })}
                  placeholder="e.g. 33AAAAA0000A1Z5"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">PAN</span>
                <input
                  value={issuer.pan}
                  onChange={(e) => updateIssuer({ pan: e.target.value.toUpperCase() })}
                  placeholder="e.g. ABCDE1234F"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">UPI ID</span>
                <input
                  value={issuer.upiId}
                  onChange={(e) => updateIssuer({ upiId: e.target.value })}
                  placeholder="yourname@upi"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                />
              </label>
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Registered Address</span>
                <input
                  value={issuer.address}
                  onChange={(e) => updateIssuer({ address: e.target.value })}
                  placeholder="Street, City, State, PIN"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Bank / A/C / IFSC</span>
                <input
                  value={issuer.bankDetails}
                  onChange={(e) => updateIssuer({ bankDetails: e.target.value })}
                  placeholder="HDFC · A/C · IFSC"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Serial Prefix</span>
                <input
                  value={issuer.serialPrefix}
                  onChange={(e) => updateIssuer({ serialPrefix: e.target.value })}
                  placeholder="INV-2026-"
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white font-mono-num"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Next Serial #</span>
                <input
                  type="number"
                  min={1}
                  value={issuer.nextSerial}
                  onChange={(e) => updateIssuer({ nextSerial: Math.max(1, Number(e.target.value) || 1) })}
                  className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white font-mono-num"
                />
              </label>
            </div>
          )}
        </div>

        {/* Mode Switcher + Quick Fill from Saved Clients OR Home Staff */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-orbit-bg border border-white/8">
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

          <div className="flex flex-wrap items-center gap-1.5">
            {kind === 'external' && savedClients.length > 0 && (
              <select
                onChange={(e) => e.target.value && handleSelectSavedClient(e.target.value)}
                defaultValue=""
                className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-amber-300"
              >
                <option value="">Pick Saved Client ({savedClients.length})...</option>
                {savedClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.gstinPan ? ` · ${c.gstinPan}` : ''}
                  </option>
                ))}
              </select>
            )}
            {homeStaff.length > 0 && (
              <select
                onChange={(e) => e.target.value && applyStaffPreset(e.target.value)}
                defaultValue=""
                className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-indigo-300"
              >
                <option value="">Auto-fill Home Staff...</option>
                {homeStaff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.role}) — {fmt(s.monthlySalary, currency)}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Invoice Meta + Client Fields with Permanent Labels */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Registered Invoice #</span>
            <input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="INV-2026-0001"
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Issue Date</span>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Due Date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">
              {kind === 'staff' ? 'Staff Name & Role' : 'Bill To (Client / Company)'}
            </span>
            <input
              value={toName}
              onChange={(e) => setToName(e.target.value)}
              placeholder={kind === 'staff' ? 'Staff Name' : 'Client / Company Name'}
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Client Contact / UPI</span>
            <input
              value={toContact}
              onChange={(e) => setToContact(e.target.value)}
              placeholder="Phone / Email / UPI"
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-[10px] font-bold uppercase text-slate-400">Client GSTIN / PAN (Optional)</span>
            <input
              value={toGstinPan}
              onChange={(e) => setToGstinPan(e.target.value.toUpperCase())}
              placeholder="GSTIN or PAN"
              className="px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white font-mono-num"
            />
          </label>

          {kind === 'external' && (
            <div className="sm:col-span-3 flex flex-wrap items-end gap-2">
              <label className="flex-1 min-w-[200px] flex flex-col gap-1">
                <span className="text-[10px] font-bold uppercase text-slate-400">Client Address (Optional)</span>
                <input
                  value={toAddress}
                  onChange={(e) => setToAddress(e.target.value)}
                  placeholder="Client billing address"
                  className="px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                />
              </label>
              <button
                type="button"
                disabled={!toName.trim()}
                onClick={handleSaveCurrentClient}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 disabled:opacity-40 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer h-[32px]"
                title="Save client once to reuse on all future monthly invoices"
              >
                <Users className="w-3.5 h-3.5" /> Save Client Profile
              </button>
            </div>
          )}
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
                className="col-span-6 px-3 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
              <input
                type="number"
                value={it.qty}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === it.id ? { ...x, qty: Number(e.target.value) } : x)))
                }
                placeholder="Qty"
                className="col-span-2 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white text-right"
              />
              <input
                type="number"
                value={it.rate}
                onChange={(e) =>
                  setItems(items.map((x) => (x.id === it.id ? { ...x, rate: Number(e.target.value) } : x)))
                }
                placeholder="Rate"
                className="col-span-3 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white text-right"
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
              className="w-16 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-white text-right"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>Discount:</span>
            <input
              type="number"
              min="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="w-20 px-2 py-1 rounded-lg bg-orbit-bg border border-white/10 text-white text-right"
            />
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase text-slate-400">Grand Total</div>
            <div className="text-xl font-extrabold text-emerald-400">{fmt(grandTotal, currency)}</div>
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="text-[10px] font-bold uppercase text-slate-400">Notes / Payment Terms</span>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes / Payment terms / UPI ID"
            className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
          />
        </label>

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
