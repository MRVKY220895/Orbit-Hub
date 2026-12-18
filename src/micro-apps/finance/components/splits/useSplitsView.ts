import React, { useMemo, useState } from 'react';
import { orbitPrompt } from '../../../../shell/ConfirmDialog';
import type { ComputedAccount } from '../../store';
import type { SplitContact, SplitExpense, SplitGroup, SplitSettlement } from '../../types';
import { buildTextSnapshot, computeGroupBalances, TransferSuggestion } from './splitsMeta';

export interface SplitsViewProps {
  groups: SplitGroup[];
  contacts?: SplitContact[];
  accounts: ComputedAccount[];
  categories: string[];
  onSaveGroups: (next: SplitGroup[]) => void;
  onSaveContacts?: (next: SplitContact[]) => void;
  onSyncExpenseToFinance: (
    account: string,
    category: string,
    amount: number,
    notes: string
  ) => void;
  onSyncReimbursementToFinance: (
    account: string,
    amount: number,
    notes: string
  ) => void;
}

export function useSplitsView({ groups, contacts = [], accounts, categories, onSaveGroups, onSaveContacts, onSyncExpenseToFinance, onSyncReimbursementToFinance }: SplitsViewProps) {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(groups[0]?.id || null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedPayKey, setCopiedPayKey] = useState<string | null>(null);

  // Friends & UPI Directory panel state
  const [showFriendsDir, setShowFriendsDir] = useState(false);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cUpi, setCUpi] = useState('');
  const [cPhone, setCPhone] = useState('');

  // Create Group form
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [gName, setGName] = useState('');
  const [gTag, setGTag] = useState<SplitGroup['tag']>('Movies');
  const [gDate, setGDate] = useState(new Date().toISOString().slice(0, 10));
  const [gMyName, setGMyName] = useState('Me');
  const [gFriends, setGFriends] = useState('');
  const [gUpi, setGUpi] = useState('');

  // Add Member inline
  const [newMemberName, setNewMemberName] = useState('');

  // Add Spend form
  const [showAddSpend, setShowAddSpend] = useState(false);
  const [sTitle, setSTitle] = useState('');
  const [sAmount, setSAmount] = useState('');
  const [sPaidBy, setSPaidBy] = useState('Me');
  const [sSplitMode, setSSplitMode] = useState<'equal' | 'exact' | 'percent'>('equal');
  const [sIncluded, setSIncluded] = useState<Record<string, boolean>>({});
  const [sCustomValues, setSCustomValues] = useState<Record<string, string>>({});
  const [sSyncToFinance, setSSyncToFinance] = useState(false);
  const [sSyncMode, setSSyncMode] = useState<'full' | 'my-share'>('full');
  const [sSyncAccount, setSSyncAccount] = useState(accounts[0]?.name || '');
  const [sSyncCategory, setSSyncCategory] = useState(categories[0] || 'others');

  // Settle modal state
  const [settlingTransfer, setSettlingTransfer] = useState<TransferSuggestion | null>(null);
  const [settleSync, setSettleSync] = useState(true);
  const [settleAccount, setSettleAccount] = useState(accounts[0]?.name || '');

  const lookupUpiForMember = (memberName: string, group?: SplitGroup | null): string => {
    const low = memberName.trim().toLowerCase();
    if (group && low === group.myName.trim().toLowerCase() && group.upiId?.trim()) {
      return group.upiId.trim();
    }
    const found = contacts.find((c) => c.name.trim().toLowerCase() === low && c.upiId?.trim());
    if (found?.upiId) return found.upiId.trim();
    if (group && low === group.myName.trim().toLowerCase()) {
      const meContact = contacts.find((c) => c.name.trim().toLowerCase() === 'me' && c.upiId?.trim());
      if (meContact?.upiId) return meContact.upiId.trim();
    }
    return '';
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !onSaveContacts) return;
    if (editingContactId) {
      onSaveContacts(
        contacts.map((c) =>
          c.id === editingContactId
            ? { ...c, name: cName.trim(), upiId: cUpi.trim() || undefined, phone: cPhone.trim() || undefined }
            : c
        )
      );
    } else {
      const next: SplitContact = {
        id: `cnt_${Date.now().toString(36)}`,
        name: cName.trim(),
        upiId: cUpi.trim() || undefined,
        phone: cPhone.trim() || undefined,
      };
      onSaveContacts([...contacts, next]);
    }
    setEditingContactId(null);
    setCName('');
    setCUpi('');
    setCPhone('');
  };

  const handleCopyPayLink = async (key: string, upiLink: string) => {
    try {
      await navigator.clipboard.writeText(upiLink);
      setCopiedPayKey(key);
      setTimeout(() => setCopiedPayKey(null), 2000);
    } catch {
      /* ignore */
    }
  };

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) || groups[0] || null,
    [groups, selectedGroupId]
  );

  // Global totals across all groups
  const globalTotals = useMemo(() => {
    let owedToMe = 0;
    let iOwe = 0;
    for (const g of groups) {
      const b = computeGroupBalances(g);
      if (b.myNet > 0.5) owedToMe += b.myNet;
      else if (b.myNet < -0.5) iOwe += -b.myNet;
    }
    return {
      owedToMe: Math.round(owedToMe * 100) / 100,
      iOwe: Math.round(iOwe * 100) / 100,
    };
  }, [groups]);

  const activeBalances = useMemo(
    () => (activeGroup ? computeGroupBalances(activeGroup) : null),
    [activeGroup]
  );

  const updateActiveGroup = (updater: (g: SplitGroup) => SplitGroup) => {
    if (!activeGroup) return;
    const now = new Date().toISOString();
    onSaveGroups(
      groups.map((g) => (g.id === activeGroup.id ? { ...updater(g), updatedAt: now } : g))
    );
  };

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gName.trim()) return;
    const myLabel = gMyName.trim() || 'Me';
    const others = gFriends
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && s.toLowerCase() !== myLabel.toLowerCase());
    const members = Array.from(new Set([myLabel, ...others]));
    const now = new Date().toISOString();
    const next: SplitGroup = {
      id: `grp_${Date.now().toString(36)}`,
      name: gName.trim(),
      tag: gTag,
      date: gDate,
      members,
      myName: myLabel,
      upiId: gUpi.trim() || undefined,
      expenses: [],
      settlements: [],
      createdAt: now,
      updatedAt: now,
    };
    onSaveGroups([next, ...groups]);
    setSelectedGroupId(next.id);
    setGName('');
    setGFriends('');
    setShowNewGroup(false);
  };

  const openAddSpendForm = () => {
    if (!activeGroup) return;
    setSTitle('');
    setSAmount('');
    setSPaidBy(activeGroup.myName);
    setSSplitMode('equal');
    const inc: Record<string, boolean> = {};
    const vals: Record<string, string> = {};
    for (const m of activeGroup.members) {
      inc[m] = true;
      vals[m] = '';
    }
    setSIncluded(inc);
    setSCustomValues(vals);
    setSSyncToFinance(false);
    setSSyncAccount(accounts[0]?.name || '');
    setSSyncCategory(
      categories.find((c) => c.toLowerCase().includes(activeGroup.tag.toLowerCase().split(' ')[0])) ||
        categories[0] ||
        'others'
    );
    setShowAddSpend(true);
  };

  const handleAddSpend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup) return;
    const amt = parseFloat(sAmount);
    if (!sTitle.trim() || Number.isNaN(amt) || amt <= 0) return;

    const shares: Record<string, number> = {};
    if (sSplitMode === 'equal') {
      const participants = activeGroup.members.filter((m) => sIncluded[m] !== false);
      const count = participants.length || 1;
      const each = Math.round((amt / count) * 100) / 100;
      participants.forEach((m, idx) => {
        shares[m] =
          idx === participants.length - 1
            ? Math.round((amt - each * (count - 1)) * 100) / 100
            : each;
      });
    } else if (sSplitMode === 'exact') {
      for (const m of activeGroup.members) {
        const v = parseFloat(sCustomValues[m] || '0') || 0;
        if (v > 0) shares[m] = Math.round(v * 100) / 100;
      }
    } else {
      for (const m of activeGroup.members) {
        const pct = parseFloat(sCustomValues[m] || '0') || 0;
        if (pct > 0) shares[m] = Math.round(((amt * pct) / 100) * 100) / 100;
      }
    }

    const myShare = shares[activeGroup.myName] || 0;
    const shouldSync = sSyncToFinance && sSyncAccount;
    if (shouldSync) {
      const syncAmt = sSyncMode === 'full' ? amt : myShare;
      if (syncAmt > 0) {
        onSyncExpenseToFinance(
          sSyncAccount,
          sSyncCategory,
          syncAmt,
          `Split (${activeGroup.name}): ${sTitle.trim()}${sSyncMode === 'my-share' ? ' [My Share]' : ' [Paid Full]'}`
        );
      }
    }

    const exp: SplitExpense = {
      id: `exp_${Date.now().toString(36)}`,
      title: sTitle.trim(),
      amount: amt,
      paidBy: sPaidBy,
      date: new Date().toISOString().slice(0, 10),
      splitMode: sSplitMode,
      shares,
      syncedToFinance: Boolean(shouldSync),
      syncedAccount: shouldSync ? sSyncAccount : undefined,
      syncedCategory: shouldSync ? sSyncCategory : undefined,
      syncedMode: shouldSync ? sSyncMode : undefined,
    };

    updateActiveGroup((g) => ({ ...g, expenses: [exp, ...g.expenses] }));
    setShowAddSpend(false);
  };

  const handleConfirmSettlement = () => {
    if (!activeGroup || !settlingTransfer) return;
    const isIncomingToMe = settlingTransfer.to === activeGroup.myName;
    const isOutgoingFromMe = settlingTransfer.from === activeGroup.myName;
    const shouldSync = settleSync && settleAccount && (isIncomingToMe || isOutgoingFromMe);

    if (shouldSync) {
      if (isIncomingToMe) {
        onSyncReimbursementToFinance(
          settleAccount,
          settlingTransfer.amount,
          `Split Settlement (${activeGroup.name}): Received from ${settlingTransfer.from}`
        );
      } else if (isOutgoingFromMe) {
        onSyncExpenseToFinance(
          settleAccount,
          categories[0] || 'others',
          settlingTransfer.amount,
          `Split Settlement (${activeGroup.name}): Paid to ${settlingTransfer.to}`
        );
      }
    }

    const record: SplitSettlement = {
      id: `stl_${Date.now().toString(36)}`,
      from: settlingTransfer.from,
      to: settlingTransfer.to,
      amount: settlingTransfer.amount,
      date: new Date().toISOString().slice(0, 10),
      syncedToFinance: Boolean(shouldSync),
      syncedAccount: shouldSync ? settleAccount : undefined,
    };

    updateActiveGroup((g) => ({ ...g, settlements: [record, ...g.settlements] }));
    setSettlingTransfer(null);
  };

  const handleCopySnapshot = async (group: SplitGroup) => {
    const txt = buildTextSnapshot(group);
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedId(group.id);
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      await orbitPrompt({
        title: 'Copy Snapshot Text',
        message: 'Clipboard access was blocked. Select and copy the text below:',
        defaultValue: txt,
        confirmLabel: 'Done',
        cancelLabel: 'Close',
        readOnly: true,
      });
    }
  };
  return {
    accounts,
    activeBalances,
    activeGroup,
    cName,
    cPhone,
    cUpi,
    categories,
    contacts,
    copiedId,
    copiedPayKey,
    editingContactId,
    gDate,
    gFriends,
    gMyName,
    gName,
    gTag,
    gUpi,
    globalTotals,
    groups,
    handleAddSpend,
    handleConfirmSettlement,
    handleCopyPayLink,
    handleCopySnapshot,
    handleCreateGroup,
    handleSaveContact,
    lookupUpiForMember,
    newMemberName,
    onSaveContacts,
    onSaveGroups,
    onSyncExpenseToFinance,
    onSyncReimbursementToFinance,
    openAddSpendForm,
    sAmount,
    sCustomValues,
    sIncluded,
    sPaidBy,
    sSplitMode,
    sSyncAccount,
    sSyncCategory,
    sSyncMode,
    sSyncToFinance,
    sTitle,
    setCName,
    setCPhone,
    setCUpi,
    setEditingContactId,
    setGDate,
    setGFriends,
    setGMyName,
    setGName,
    setGTag,
    setGUpi,
    setNewMemberName,
    setSAmount,
    setSCustomValues,
    setSIncluded,
    setSPaidBy,
    setSSplitMode,
    setSSyncAccount,
    setSSyncCategory,
    setSSyncMode,
    setSSyncToFinance,
    setSTitle,
    setSelectedGroupId,
    setSettleAccount,
    setSettleSync,
    setSettlingTransfer,
    setShowAddSpend,
    setShowFriendsDir,
    setShowNewGroup,
    settleAccount,
    settleSync,
    settlingTransfer,
    showAddSpend,
    showFriendsDir,
    showNewGroup,
    updateActiveGroup,
  };
}

export type SplitsViewController = ReturnType<typeof useSplitsView>;
