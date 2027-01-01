import React, { useState } from 'react';
import { getCurrencySymbol } from '../../../core/currency';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  IndianRupee,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { formatINR } from '../store';
import { getInsuranceInstallmentAmount, getInsurancePeriodKey } from '../wealthSync';
import { compressImageFileToDataUrl } from '../../../core/imageCompress';
import type { InsuranceDocument, InsurancePolicy } from '../types';

interface InsuranceVaultSectionProps {
  insurances: InsurancePolicy[];
  accounts?: Array<{ name: string }>;
  totalCover: number;
  onChangeInsurances: (next: InsurancePolicy[]) => void;
  onSyncToCalendar?: () => void;
  onSyncFromLedger?: () => void;
  onPayPremium?: (policyId: string, account: string) => void;
}

type InsGroup = 'Personal Health' | 'Family Health' | 'Financial Protection' | 'Asset / Vehicle';

function inferGroup(pol: InsurancePolicy): InsGroup {
  if (pol.categoryGroup) return pol.categoryGroup;
  if (pol.kind === 'Personal Health') return 'Personal Health';
  if (pol.kind === 'Health' || pol.kind === 'Parents Health') return 'Family Health';
  if (pol.kind === 'Vehicle' || pol.kind === 'Home / Property') return 'Asset / Vehicle';
  return 'Financial Protection';
}

function daysUntilDate(dateStr?: string): number | null {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export const InsuranceVaultSection: React.FC<InsuranceVaultSectionProps> = ({
  insurances,
  accounts = [],
  totalCover,
  onChangeInsurances,
  onSyncToCalendar,
  onSyncFromLedger,
  onPayPremium,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filterGroup, setFilterGroup] = useState<'ALL' | InsGroup>('ALL');

  const [name, setName] = useState('');
  const [provider, setProvider] = useState('');
  const [policyNo, setPolicyNo] = useState('');
  const [nominee, setNominee] = useState('');
  const [kind, setKind] = useState<InsurancePolicy['kind']>('Personal Health');
  const [group, setGroup] = useState<InsGroup>('Personal Health');
  const [cover, setCover] = useState('1000000');
  const [freq, setFreq] = useState<NonNullable<InsurancePolicy['paymentFrequency']>>('Monthly');
  const [prem, setPrem] = useState('1500');
  const [payAccount, setPayAccount] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [nextPayDate, setNextPayDate] = useState('');
  const [payRemDays, setPayRemDays] = useState('7');
  const [expRemDays, setExpRemDays] = useState('30');
  const [autoSync, setAutoSync] = useState(true);
  const [docs, setDocs] = useState<InsuranceDocument[]>([]);
  const [person, setPerson] = useState('Self');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setProvider('');
    setPolicyNo('');
    setNominee('');
    setKind('Personal Health');
    setGroup('Personal Health');
    setCover('1000000');
    setFreq('Monthly');
    setPrem('1500');
    setPayAccount(accounts[0]?.name || '');
    setStartDate('');
    setExpiryDate('');
    setNextPayDate('');
    setPayRemDays('7');
    setExpRemDays('30');
    setAutoSync(true);
    setDocs([]);
    setPerson('Self');
  };

  const startEdit = (pol: InsurancePolicy) => {
    setEditingId(pol.id);
    setName(pol.name);
    setProvider(pol.provider || '');
    setPolicyNo(pol.policyNumber || '');
    setNominee(pol.nominee || '');
    setKind(pol.kind);
    setGroup(inferGroup(pol));
    setCover(String(pol.sumAssured));
    const f = pol.paymentFrequency || 'Annual';
    setFreq(f);
    const displayPrem =
      f === 'Monthly'
        ? pol.monthlyPremium || Math.round(pol.annualPremium / 12)
        : f === 'Quarterly'
          ? Math.round(pol.annualPremium / 4)
          : f === 'Half-Yearly'
            ? Math.round(pol.annualPremium / 2)
            : pol.annualPremium;
    setPrem(String(displayPrem));
    setPayAccount(pol.paymentAccount || accounts[0]?.name || '');
    setStartDate(pol.startDate || '');
    setExpiryDate(pol.expiryDate || '');
    setNextPayDate(pol.nextPaymentDate || '');
    setPayRemDays(String(pol.paymentReminderDays ?? 7));
    setExpRemDays(String(pol.expiryReminderDays ?? 30));
    setAutoSync(pol.autoSyncReminders !== false);
    setDocs(pol.documents || []);
    setPerson(pol.coveredPerson);
    setShowForm(true);
  };

  const handleDocUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || file.size > 4 * 1024 * 1024) return;
    try {
      const processed = await compressImageFileToDataUrl(file, { maxDim: 1400, quality: 0.8 });
      const doc: InsuranceDocument = {
        id: `doc_${Date.now().toString(36)}`,
        name: file.name,
        mimeType: processed.mimeType,
        dataUrl: processed.dataUrl,
        sizeBytes: processed.sizeBytes,
        uploadedAt: new Date().toISOString(),
      };
      setDocs((prev) => [...prev, doc]);
    } catch {
      // Ignore unreadable files
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const rawAmt = parseFloat(prem) || 0;
    const annualPremium =
      freq === 'Monthly'
        ? Math.round(rawAmt * 12)
        : freq === 'Quarterly'
          ? Math.round(rawAmt * 4)
          : freq === 'Half-Yearly'
            ? Math.round(rawAmt * 2)
            : Math.round(rawAmt);
    const monthlyPremium = Math.round(annualPremium / 12);
    const renewalLabel = expiryDate
      ? new Date(`${expiryDate}T00:00:00`).toLocaleDateString('en-IN', {
          month: 'short',
          year: 'numeric',
        })
      : 'Annual';

    const existingPol = editingId ? insurances.find((p) => p.id === editingId) : undefined;
    const nextPol: InsurancePolicy = {
      id: editingId || `ins_${Date.now().toString(36)}`,
      name: name.trim(),
      kind,
      categoryGroup: group,
      provider: provider.trim() || undefined,
      policyNumber: policyNo.trim() || undefined,
      nominee: nominee.trim() || undefined,
      sumAssured: parseFloat(cover) || 0,
      annualPremium,
      paymentFrequency: freq,
      monthlyPremium,
      renewalMonth: renewalLabel,
      startDate: startDate || undefined,
      expiryDate: expiryDate || undefined,
      nextPaymentDate: nextPayDate || undefined,
      paymentReminderDays: parseInt(payRemDays, 10) || 7,
      expiryReminderDays: parseInt(expRemDays, 10) || 30,
      autoSyncReminders: autoSync,
      documents: docs,
      coveredPerson: person.trim() || 'Self',
      paymentAccount: payAccount || undefined,
      lastPaidPeriods: existingPol?.lastPaidPeriods,
    };

    const nextList = editingId
      ? insurances.map((p) => (p.id === editingId ? nextPol : p))
      : [...insurances, nextPol];

    onChangeInsurances(nextList);
    resetForm();
    setShowForm(false);
    if (autoSync && onSyncToCalendar) {
      setTimeout(() => onSyncToCalendar(), 250);
    }
  };

  const totalMonthlyPay = insurances.reduce(
    (sum, i) => sum + (i.monthlyPremium || Math.round(i.annualPremium / 12)),
    0
  );
  const totalAnnual = insurances.reduce((sum, i) => sum + i.annualPremium, 0);
  const filtered =
    filterGroup === 'ALL' ? insurances : insurances.filter((p) => inferGroup(p) === filterGroup);

  return (
    <div className="rounded-2xl bg-orbit-card border border-white/8 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-400" /> Insurances — Health, Financial & Policy Records
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Cover: <strong className="font-mono-num text-sky-300">{formatINR(totalCover, true)}</strong> ·
            Monthly Pay:{' '}
            <strong className="font-mono-num text-emerald-400">{formatINR(totalMonthlyPay)}/mo</strong> ·
            Annual: <strong className="font-mono-num text-slate-200">{formatINR(totalAnnual)}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSyncFromLedger && (
            <button
              type="button"
              onClick={onSyncFromLedger}
              title="Scan Ledger entries and auto-mark matching policies as paid"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-xs font-semibold text-emerald-300 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Sync from Ledger
            </button>
          )}
          {onSyncToCalendar && (
            <button
              type="button"
              onClick={onSyncToCalendar}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-semibold text-amber-300 transition cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" /> Sync Reminders to Calendar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm((v) => !v);
            }}
            className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-xs font-semibold text-slate-950 transition"
          >
            <Plus className="w-3.5 h-3.5" /> Add Policy
          </button>
        </div>
      </div>

      {/* Category Group Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {(['ALL', 'Personal Health', 'Family Health', 'Financial Protection', 'Asset / Vehicle'] as const).map(
          (grp) => (
            <button
              key={grp}
              type="button"
              onClick={() => setFilterGroup(grp)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                filterGroup === grp
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                  : 'bg-orbit-bg text-slate-400 border-white/8 hover:text-white'
              }`}
            >
              {grp === 'ALL' ? `All (${insurances.length})` : grp}
            </button>
          )
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="p-4 rounded-xl bg-orbit-bg border border-sky-500/35 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-white">
              {editingId ? 'Edit Insurance Policy & Documents' : 'Add Insurance Policy'}
            </span>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="p-1 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <div className="sm:col-span-2">
              <label className="block text-[10px] text-slate-400 mb-1">Policy Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. HDFC Ergo Personal Health"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Insurer / Provider</label>
              <input
                type="text"
                placeholder="e.g. HDFC Ergo / LIC"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Policy Number</label>
              <input
                type="text"
                placeholder="POL-XXXX"
                value={policyNo}
                onChange={(e) => setPolicyNo(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Category Group</label>
              <select
                value={group}
                onChange={(e) => setGroup(e.target.value as InsGroup)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="Personal Health" className="bg-orbit-card">Personal Health</option>
                <option value="Family Health" className="bg-orbit-card">Family Health</option>
                <option value="Financial Protection" className="bg-orbit-card">Financial Protection</option>
                <option value="Asset / Vehicle" className="bg-orbit-card">Asset / Vehicle</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Policy Type</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as InsurancePolicy['kind'])}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="Personal Health" className="bg-orbit-card">Personal Health</option>
                <option value="Health" className="bg-orbit-card">Family Health</option>
                <option value="Parents Health" className="bg-orbit-card">Parents Health</option>
                <option value="Term Life" className="bg-orbit-card">Term Life</option>
                <option value="Financial / ULIP" className="bg-orbit-card">Financial / ULIP</option>
                <option value="Critical Illness" className="bg-orbit-card">Critical Illness</option>
                <option value="Vehicle" className="bg-orbit-card">Vehicle</option>
                <option value="Home / Property" className="bg-orbit-card">Home / Property</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Covered Person</label>
              <input
                type="text"
                placeholder="Self / Family"
                value={person}
                onChange={(e) => setPerson(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Nominee</label>
              <input
                type="text"
                placeholder="Nominee name"
                value={nominee}
                onChange={(e) => setNominee(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{`Sum Assured (${getCurrencySymbol()})`}</label>
              <input
                type="number"
                value={cover}
                onChange={(e) => setCover(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Payment Frequency</label>
              <select
                value={freq}
                onChange={(e) => setFreq(e.target.value as NonNullable<InsurancePolicy['paymentFrequency']>)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="Monthly" className="bg-orbit-card">Monthly Pay</option>
                <option value="Quarterly" className="bg-orbit-card">Quarterly</option>
                <option value="Half-Yearly" className="bg-orbit-card">Half-Yearly</option>
                <option value="Annual" className="bg-orbit-card">Annual</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">{freq} Premium ({getCurrencySymbol()})</label>
              <input
                type="number"
                value={prem}
                onChange={(e) => setPrem(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Next Payment Due</label>
              <input
                type="date"
                value={nextPayDate}
                onChange={(e) => setNextPayDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Start Date</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Policy Expiry Date</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Pay / Expiry Remind (days)</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={payRemDays}
                  onChange={(e) => setPayRemDays(e.target.value)}
                  title="Days before payment due"
                  className="w-1/2 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
                />
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={expRemDays}
                  onChange={(e) => setExpRemDays(e.target.value)}
                  title="Days before expiry"
                  className="w-1/2 px-2 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs font-mono-num text-white"
                />
              </div>
            </div>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="rounded accent-emerald-500"
                />
                Sync to Calendar
              </label>
            </div>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">Payment Account (Sync)</label>
              <select
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              >
                <option value="" className="bg-orbit-card">Any account</option>
                {accounts.map((a) => (
                  <option key={a.name} value={a.name} className="bg-orbit-card">{a.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Document Storage Attachment Bar */}
          <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-medium text-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-sky-400" /> Attach Policy PDF / Image (≤4MB)
                <input type="file" accept=".pdf,image/*" onChange={handleDocUpload} className="hidden" />
              </label>
              {docs.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-[11px] text-sky-200"
                >
                  <FileText className="w-3 h-3" />
                  <span className="max-w-[140px] truncate">{doc.name}</span>
                  <button
                    type="button"
                    onClick={() => setDocs((prev) => prev.filter((d) => d.id !== doc.id))}
                    className="text-sky-300 hover:text-rose-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
                className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-slate-400"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 font-semibold text-xs"
              >
                {editingId ? 'Update Policy' : 'Save Policy'}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((pol) => {
          const monthlyEq = pol.monthlyPremium || Math.round(pol.annualPremium / 12);
          const expDays = daysUntilDate(pol.expiryDate);
          const payDays = daysUntilDate(pol.nextPaymentDate);
          const curPeriodKey = getInsurancePeriodKey(new Date().toISOString(), pol.paymentFrequency);
          const isPaidThisPeriod = Boolean(pol.lastPaidPeriods?.[curPeriodKey]);
          const installmentAmt = getInsuranceInstallmentAmount(pol);
          const targetPayAcc = pol.paymentAccount || accounts[0]?.name || '';

          return (
            <div
              key={pol.id}
              className="p-3.5 rounded-xl bg-orbit-bg border border-white/8 space-y-2.5 flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">
                        {pol.kind}
                      </span>
                      <span className="text-[10px] text-slate-400">{pol.coveredPerson}</span>
                      {pol.paymentFrequency && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">
                          {pol.paymentFrequency}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold text-white mt-1 truncate">{pol.name}</div>
                    {(pol.provider || pol.policyNumber) && (
                      <div className="text-[10px] text-slate-500 font-mono-num truncate">
                        {[pol.provider, pol.policyNumber ? `#${pol.policyNumber}` : '']
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(pol)}
                      title="Edit policy"
                      className="p-1 text-slate-400 hover:text-sky-400"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeInsurances(insurances.filter((x) => x.id !== pol.id))}
                      title="Delete policy"
                      className="p-1 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {(isPaidThisPeriod || payDays !== null || expDays !== null) && (
                  <div className="flex flex-wrap gap-1.5 text-[10px]">
                    {isPaidThisPeriod && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-emerald-500/20 text-emerald-300">
                        <CheckCircle2 className="w-3 h-3" /> Paid · {curPeriodKey}
                      </span>
                    )}
                    {!isPaidThisPeriod && payDays !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium ${
                          payDays <= 7 ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        <Bell className="w-3 h-3" />
                        Pay{' '}
                        {payDays < 0
                          ? `${Math.abs(payDays)}d overdue`
                          : payDays === 0
                            ? 'today'
                            : `in ${payDays}d`}
                      </span>
                    )}
                    {expDays !== null && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-medium ${
                          expDays <= 30
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-indigo-500/15 text-indigo-300'
                        }`}
                      >
                        <CalendarClock className="w-3 h-3" />
                        Expires {expDays < 0 ? 'expired' : `in ${expDays}d`}
                      </span>
                    )}
                  </div>
                )}

                {pol.documents && pol.documents.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {pol.documents.map((doc) => (
                      <a
                        key={doc.id}
                        href={doc.dataUrl}
                        download={doc.name}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/6 hover:bg-white/12 text-[10px] text-sky-300 border border-white/8"
                        title={`Download ${doc.name}`}
                      >
                        <Download className="w-2.5 h-2.5" />
                        <span className="max-w-[110px] truncate">{doc.name}</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num pt-2 border-t border-white/6">
                <div>
                  <span className="text-sky-300 font-bold block">{formatINR(pol.sumAssured, true)} cover</span>
                  <span className="text-emerald-300 font-semibold text-[11px]">
                    {formatINR(monthlyEq)}/mo{' '}
                    <span className="text-[10px] text-slate-500 font-normal">
                      ({formatINR(pol.annualPremium, true)}/yr)
                    </span>
                  </span>
                </div>
                {isPaidThisPeriod ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextPaid = { ...(pol.lastPaidPeriods || {}) };
                      delete nextPaid[curPeriodKey];
                      onChangeInsurances(
                        insurances.map((p) => (p.id === pol.id ? { ...p, lastPaidPeriods: nextPaid } : p))
                      );
                    }}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-sans font-semibold text-slate-400 hover:text-white cursor-pointer"
                  >
                    Undo Paid
                  </button>
                ) : onPayPremium && targetPayAcc && installmentAmt > 0 ? (
                  <button
                    type="button"
                    onClick={() => onPayPremium(pol.id, targetPayAcc)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[10.5px] font-sans font-semibold text-emerald-300 cursor-pointer"
                  >
                    <IndianRupee className="w-3 h-3" /> Pay {formatINR(installmentAmt, true)}
                  </button>
                ) : null}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="text-xs text-slate-500 py-4 text-center col-span-full">
            No insurance policies in this category yet. Click &ldquo;Add Policy&rdquo; to add health, financial, or vehicle policies with documents and reminders.
          </p>
        )}
      </div>
    </div>
  );
};
