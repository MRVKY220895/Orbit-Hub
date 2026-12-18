import React from 'react';
import { Plus, Trash2, Paperclip, Pencil, X } from 'lucide-react';
import type { InvoiceRecord } from '../../types';
import { formatMoney } from './subStaffMeta';
import type { SubStaffController } from './useSubStaff';

export const SubStaffInvoicesTab: React.FC<{ ctx: SubStaffController }> = ({ ctx }) => {
  const { currency, defaultAccount, editingInvId, handleInvoiceFile, handleSaveInvoice, invAmount, invCat, invDue, invFile, invFileRef, invNo, invStatus, invVendor, invoices, onLogExpenseToLedger, onSaveInvoices, resetInvForm, setInvAmount, setInvCat, setInvDue, setInvNo, setInvStatus, setInvVendor, startEditInvoice, subTab } = ctx;
  return (
    <>
      {subTab === 'invoices' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveInvoice}
            className="p-4 rounded-2xl bg-[#12151E] border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-2.5"
          >
            <input
              value={invVendor}
              onChange={(e) => setInvVendor(e.target.value)}
              placeholder="Vendor / Service (e.g. Urban Company, Apple)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <input
              value={invNo}
              onChange={(e) => setInvNo(e.target.value)}
              placeholder="Invoice # (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <input
              type="number"
              min="1"
              value={invAmount}
              onChange={(e) => setInvAmount(e.target.value)}
              placeholder="Amount"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
              required
            />
            <select
              value={invStatus}
              onChange={(e) => setInvStatus(e.target.value as InvoiceRecord['status'])}
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            >
              <option value="unpaid">Unpaid</option>
              <option value="paid">Paid</option>
              <option value="warranty">Warranty Receipt</option>
            </select>
            <input
              type="date"
              value={invDue}
              onChange={(e) => setInvDue(e.target.value)}
              title="Due Date (optional)"
              className="px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-slate-200"
            />
            <input
              value={invCat}
              onChange={(e) => setInvCat(e.target.value)}
              placeholder="Category (Bills, Repairs, Electronics)"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-[#0B0D12] border border-white/10 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => invFileRef.current?.click()}
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer truncate"
            >
              <Paperclip className="w-3.5 h-3.5 shrink-0" />
              {invFile ? `Attached: ${invFile.name}` : 'Attach Invoice PDF / Photo (max 2 MB)'}
            </button>
            <input
              ref={invFileRef}
              type="file"
              accept=".pdf,image/*"
              onChange={handleInvoiceFile}
              className="hidden"
            />
            <div className="sm:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> {editingInvId ? 'Update Invoice' : 'Add Invoice'}
              </button>
              {editingInvId && (
                <button
                  type="button"
                  onClick={resetInvForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-2">
            {invoices.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No invoices or receipts tracked yet. Attach PDF/image receipts and log payments straight to your Ledger!
              </div>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-3.5 rounded-2xl bg-[#12151E] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{inv.vendor}</span>
                      {inv.invoiceNo && (
                        <span className="text-[11px] font-mono text-slate-400">#{inv.invoiceNo}</span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inv.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : inv.status === 'warranty'
                            ? 'bg-indigo-500/15 text-indigo-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {inv.category} · Issued: {inv.issueDate}
                      {inv.dueDate ? ` · Due: ${inv.dueDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-white mr-1">
                      {formatMoney(inv.amount, currency)}
                    </span>
                    {inv.attachmentDataUrl && (
                      <a
                        href={inv.attachmentDataUrl}
                        download={inv.attachmentName || `${inv.vendor}-invoice`}
                        className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-indigo-300 flex items-center gap-1"
                      >
                        <Paperclip className="w-3 h-3" /> File
                      </a>
                    )}
                    {!inv.loggedToLedger && (
                      <button
                        type="button"
                        onClick={() => {
                          onSaveInvoices(
                            invoices.map((x) =>
                              x.id === inv.id ? { ...x, status: 'paid', loggedToLedger: true } : x
                            )
                          );
                          onLogExpenseToLedger({
                            amount: inv.amount,
                            category: inv.category || 'Bills',
                            account: defaultAccount,
                            notes: `Invoice ${inv.invoiceNo ? `#${inv.invoiceNo} ` : ''}— ${inv.vendor}`,
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                      >
                        Mark Paid &amp; Log
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEditInvoice(inv)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                      title="Edit Invoice"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSaveInvoices(invoices.filter((x) => x.id !== inv.id))}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
};
