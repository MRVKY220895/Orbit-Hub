import React from 'react';
import { Plus, Trash2, CheckCircle2, ArrowUpRight, Phone, Pencil, X, CalendarCheck2, Calculator, FilePlus2 } from 'lucide-react';
import type { HomeStaffMember, StaffLeaveType } from '../../types';
import { computeMonthlyStaffSalary, formatMoney, getCalendarDaysInMonth } from './subStaffMeta';
import type { SubStaffController } from './useSubStaff';

export const SubStaffPayrollTab: React.FC<{ ctx: SubStaffController }> = ({ ctx }) => {
  const { LEAVE_LABELS, accounts, currency, defaultAccount, editingStaffId, expandedAttendanceId, handleAddLeaveRecord, handleClearMonthLeaves, handlePayStaffForMonth, handleRemoveLeaveRecord, handleSaveStaff, handleToggleDayInMonthGrid, handleToggleLeaveImpact, homeStaff, leaveDate, leaveEndDate, leaveImpact, leaveNote, leaveType, onSaveHomeStaff, resetStaffForm, selectedMonth, setCreatorOpen, setCreatorStaff, setExpandedAttendanceId, setLeaveDate, setLeaveEndDate, setLeaveImpact, setLeaveNote, setLeaveType, setStaffAccount, setStaffAllowedLeaves, setStaffName, setStaffPayDay, setStaffPhone, setStaffRole, setStaffSalary, setStaffUpi, staffAccount, staffAllowedLeaves, staffName, staffPayDay, staffPhone, staffRole, staffSalary, staffUpi, startEditStaff, subTab } = ctx;
  return (
    <>
      {subTab === 'staff' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveStaff}
            className="p-4 rounded-2xl bg-orbit-card border border-white/8 grid grid-cols-1 sm:grid-cols-6 gap-3"
          >
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Staff Name</span>
              <input
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                placeholder="e.g. Lakshmi"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Role</span>
              <select
                value={staffRole}
                onChange={(e) => setStaffRole(e.target.value as HomeStaffMember['role'])}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                <option>Maid / Housekeeping</option>
                <option>Cook</option>
                <option>Driver</option>
                <option>Gardener</option>
                <option>Watchman / Security</option>
                <option>Car Wash</option>
                <option>Tutor / Care</option>
                <option>Other</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Monthly Salary</span>
              <input
                type="number"
                min="1"
                value={staffSalary}
                onChange={(e) => setStaffSalary(e.target.value)}
                placeholder="e.g. 5000"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pay Day (1–31)</span>
              <input
                type="number"
                min="1"
                max="31"
                value={staffPayDay}
                onChange={(e) => setStaffPayDay(e.target.value)}
                placeholder="1"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Free Paid Leaves / Mo</span>
              <input
                type="number"
                min="0"
                max="15"
                value={staffAllowedLeaves}
                onChange={(e) => setStaffAllowedLeaves(e.target.value)}
                placeholder="2"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Phone (Optional)</span>
              <input
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">UPI ID (Optional)</span>
              <input
                value={staffUpi}
                onChange={(e) => setStaffUpi(e.target.value)}
                placeholder="name@upi"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Pay From Account</span>
              <select
                value={staffAccount}
                onChange={(e) => setStaffAccount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
              >
                {(accounts.length > 0 ? accounts : [defaultAccount]).map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>
            </label>
            <div className="sm:col-span-2 flex items-end gap-2">
              <button
                type="submit"
                className="flex-1 px-3 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer h-[34px]"
              >
                <Plus className="w-3.5 h-3.5" /> {editingStaffId ? 'Update Staff' : 'Add Staff'}
              </button>
              {editingStaffId && (
                <button
                  type="button"
                  onClick={resetStaffForm}
                  className="px-3 py-2 rounded-xl bg-white/8 text-slate-300 text-xs cursor-pointer h-[34px]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>

          <div className="space-y-3">
            {homeStaff.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                No home staff added yet. Track attendance, Sick/Planned leaves (Paid vs Deducted), automatic net salary calculation &amp; 1-click ledger payouts!
              </div>
            ) : (
              homeStaff.map((m) => {
                const paidThisMonth = m.payments.some((p) => p.monthKey === selectedMonth);
                const calc = computeMonthlyStaffSalary(m, selectedMonth);
                const isExpanded = expandedAttendanceId === m.id;
                return (
                  <div key={m.id} className="p-4 rounded-2xl bg-orbit-card border border-white/10 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white">{m.name}</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-300">
                            {m.role}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-white/8 text-slate-300">
                            {calc.presentDays}/{calc.workingDays} days present
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-2.5">
                          <span>Pay Day: {m.payDay}th</span>
                          <span>Free Paid Leaves: {calc.allowedPaid}/mo</span>
                          {m.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {m.phone}
                            </span>
                          )}
                          {m.upiId && <span className="font-mono text-emerald-300">{m.upiId}</span>}
                        </div>
                      </div>

                      {/* Auto Salary Breakdown Pill */}
                      <div className="text-right bg-orbit-bg px-3.5 py-2 rounded-xl border border-white/8">
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                          <Calculator className="w-3 h-3 text-emerald-400" />
                          Net Payable ({selectedMonth})
                        </div>
                        <div className="text-lg font-extrabold text-emerald-400">
                          {formatMoney(calc.netPayable, currency)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          Base {formatMoney(m.monthlySalary, currency)}
                          {calc.deductionAmount > 0 ? (
                            <span className="text-rose-400">
                              {' '}− {formatMoney(calc.deductionAmount, currency)} ({calc.totalBillableDeductionDays}d cut)
                            </span>
                          ) : (
                            <span className="text-emerald-300"> · No deductions</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Action Bar */}
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/6">
                      {paidThisMonth ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Paid for {selectedMonth}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePayStaffForMonth(m)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Pay Net {formatMoney(calc.netPayable, currency)} &amp; Log Expense
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedAttendanceId(isExpanded ? null : m.id)}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border cursor-pointer ${
                          isExpanded
                            ? 'bg-indigo-500/20 border-indigo-500/40 text-indigo-300'
                            : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        Attendance &amp; Leaves ({calc.monthLeaves.length} in {selectedMonth})
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCreatorStaff({
                            member: m,
                            netSalary: calc.netPayable,
                            deduction: calc.deductionAmount,
                          });
                          setCreatorOpen(true);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <FilePlus2 className="w-3.5 h-3.5" /> Salary Slip
                      </button>

                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditStaff(m)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer"
                          title="Edit Staff"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveHomeStaff(homeStaff.filter((x) => x.id !== m.id))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Delete Staff"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Attendance & Bulk / Planned Leave Marking Panel */}
                    {isExpanded && (
                      <div className="p-3.5 rounded-xl bg-orbit-bg border border-indigo-500/25 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-xs font-bold text-indigo-300">
                            Bulk Attendance &amp; Planned Leave ({m.name} · {formatMoney(calc.perDayRate, currency)}/day)
                          </div>
                          {calc.monthLeaves.length > 0 && (
                            <button
                              type="button"
                              onClick={() => handleClearMonthLeaves(m.id)}
                              className="text-[10px] font-semibold text-rose-400 hover:underline cursor-pointer"
                            >
                              Clear All in {selectedMonth}
                            </button>
                          )}
                        </div>

                        {/* Bulk Date Range + Leave Type + Salary Impact */}
                        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">From Date</span>
                            <input
                              type="date"
                              value={leaveDate}
                              onChange={(e) => setLeaveDate(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">To Date (Bulk Range)</span>
                            <input
                              type="date"
                              value={leaveEndDate}
                              min={leaveDate}
                              onChange={(e) => setLeaveEndDate(e.target.value)}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Leave Type</span>
                            <select
                              value={leaveType}
                              onChange={(e) => {
                                const nextType = e.target.value as StaffLeaveType;
                                setLeaveType(nextType);
                                setLeaveImpact(nextType === 'sick' ? 'included' : 'deducted');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-slate-200"
                            >
                              <option value="planned">Planned Leave</option>
                              <option value="sick">Sick Leave</option>
                              <option value="unplanned">Unplanned Absent</option>
                              <option value="half_day">Half Day (0.5d)</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Salary Impact</span>
                            <select
                              value={leaveImpact}
                              onChange={(e) => setLeaveImpact(e.target.value as 'included' | 'deducted')}
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-slate-200"
                            >
                              <option value="included">Paid / Included</option>
                              <option value="deducted">Deducted</option>
                            </select>
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[9px] font-bold uppercase text-slate-400">Reason / Note</span>
                            <input
                              value={leaveNote}
                              onChange={(e) => setLeaveNote(e.target.value)}
                              placeholder="Optional note"
                              className="px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                            />
                          </label>
                          <div className="flex items-end">
                            <button
                              type="button"
                              onClick={() => handleAddLeaveRecord(m.id)}
                              className="w-full px-3 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs cursor-pointer h-[32px]"
                            >
                              {leaveEndDate && leaveEndDate > leaveDate ? '+ Mark Range' : '+ Mark Leave'}
                            </button>
                          </div>
                        </div>

                        {/* Interactive Bulk Month Attendance Grid (Click any day to toggle leave) */}
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                            <span>
                              Quick Bulk Tap Grid ({selectedMonth}) — tap any day to toggle{' '}
                              <strong className="text-indigo-300">{LEAVE_LABELS[leaveType]}</strong>
                            </span>
                            <span className="flex items-center gap-2 text-[9px]">
                              <span className="text-emerald-400">● Present</span>
                              <span className="text-indigo-300">● Planned</span>
                              <span className="text-amber-300">● Sick</span>
                              <span className="text-rose-400">● Absent/Half</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-7 sm:grid-cols-11 gap-1">
                            {Array.from({ length: getCalendarDaysInMonth(selectedMonth) }, (_, idx) => {
                              const dayNum = idx + 1;
                              const iso = `${selectedMonth}-${String(dayNum).padStart(2, '0')}`;
                              const lv = (m.leaveRecords || []).find((x) => x.date === iso);
                              const tileCls = !lv
                                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20'
                                : lv.type === 'planned'
                                ? 'bg-indigo-500/25 border-indigo-400/50 text-indigo-200'
                                : lv.type === 'sick'
                                ? 'bg-amber-500/25 border-amber-400/50 text-amber-200'
                                : 'bg-rose-500/25 border-rose-400/50 text-rose-200';
                              return (
                                <button
                                  key={iso}
                                  type="button"
                                  onClick={() => handleToggleDayInMonthGrid(m.id, iso)}
                                  title={
                                    lv
                                      ? `${iso}: ${LEAVE_LABELS[lv.type]} (${lv.salaryImpact}) — click to mark Present`
                                      : `${iso}: Present — click to mark ${LEAVE_LABELS[leaveType]}`
                                  }
                                  className={`py-1 rounded-lg border text-[10px] font-mono-num font-bold transition cursor-pointer ${tileCls}`}
                                >
                                  {dayNum}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {calc.monthLeaves.length === 0 ? (
                          <div className="text-[11px] text-slate-500">
                            Full attendance in {selectedMonth} — no leaves marked.
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {calc.monthLeaves.map((lv) => (
                              <div
                                key={lv.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-orbit-card border border-white/6 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-num text-white font-semibold">{lv.date}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/8 text-slate-200">
                                    {LEAVE_LABELS[lv.type]}
                                  </span>
                                  {lv.note && <span className="text-slate-400 text-[11px]">· {lv.note}</span>}
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleLeaveImpact(m.id, lv.id)}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                                      lv.salaryImpact === 'included'
                                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                                        : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                                    }`}
                                    title="Click to toggle Paid vs Deducted"
                                  >
                                    {lv.salaryImpact === 'included' ? '✓ Paid (Included)' : '− Deducted'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveLeaveRecord(m.id, lv.id)}
                                    className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </>
  );
};
