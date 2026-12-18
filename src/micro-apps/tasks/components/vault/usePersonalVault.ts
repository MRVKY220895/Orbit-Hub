import React, { useMemo, useState } from 'react';
import { orbitConfirm, orbitAlert } from '../../../../shell/ConfirmDialog';
import { decryptVaultPayload, encryptVaultPayload } from '../../../../core/vaultCrypto';
import type { EncryptedVaultBlob } from '../../../../core/vaultCrypto';
import { compressImageFileToDataUrl } from '../../../../core/imageCompress';
import type { VaultAttachment, VaultCard, VaultCategory, VaultField, VaultPlaintextData } from '../../types';
import { VAULT_AUTOLOCK_KEY, readSavedAutoLockMins, vaultSessionCache, QUICK_TEMPLATES } from './vaultMeta';

export interface PersonalVaultPanelProps {
  encryptedVault?: EncryptedVaultBlob;
  onSaveEncryptedVault: (blob: EncryptedVaultBlob) => void;
}

export function usePersonalVault({ encryptedVault, onSaveEncryptedVault }: PersonalVaultPanelProps) {
  const isCacheValid =
    vaultSessionCache.unlocked &&
    (vaultSessionCache.expiresAtMs === null || Date.now() < vaultSessionCache.expiresAtMs);

  if (!isCacheValid && vaultSessionCache.unlocked) {
    vaultSessionCache.unlocked = false;
    vaultSessionCache.passphrase = '';
    vaultSessionCache.cards = [];
    vaultSessionCache.expiresAtMs = null;
  }

  const [unlocked, setUnlocked] = useState(isCacheValid);
  const [passphrase, setPassphrase] = useState(isCacheValid ? vaultSessionCache.passphrase : '');
  const [setupPass, setSetupPass] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [unlockInput, setUnlockInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [cards, setCards] = useState<VaultCard[]>(isCacheValid ? vaultSessionCache.cards : []);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | VaultCategory>('all');
  const [revealedFields, setRevealedFields] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add / Edit Card form
  const [showCardForm, setShowCardForm] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [cTitle, setCTitle] = useState('');
  const [cCategory, setCCategory] = useState<VaultCategory>('passwords');
  const [cNotes, setCNotes] = useState('');
  const [cFields, setCFields] = useState<VaultField[]>([
    { id: 'f1', label: '', value: '', sensitive: false },
  ]);
  const [cAttachments, setCAttachments] = useState<VaultAttachment[]>([]);
  const [previewAttachment, setPreviewAttachment] = useState<VaultAttachment | null>(null);
  const [autoLockMins, setAutoLockMins] = useState<number>(() => readSavedAutoLockMins());

  const updateAutoLockMins = (mins: number) => {
    setAutoLockMins(mins);
    try {
      localStorage.setItem(VAULT_AUTOLOCK_KEY, String(mins));
    } catch {
      // ignore
    }
    if (vaultSessionCache.unlocked) {
      vaultSessionCache.expiresAtMs = mins > 0 ? Date.now() + mins * 60 * 1000 : null;
    }
  };

  // Auto-lock timer when unlocked (skipped completely when autoLockMins === 0 => Keep unlocked until manually locked)
  React.useEffect(() => {
    if (!unlocked) return;
    vaultSessionCache.unlocked = true;
    vaultSessionCache.passphrase = passphrase;
    vaultSessionCache.cards = cards;
    vaultSessionCache.expiresAtMs = autoLockMins > 0 ? Date.now() + autoLockMins * 60 * 1000 : null;

    if (autoLockMins <= 0) return;
    const timer = window.setTimeout(() => {
      vaultSessionCache.unlocked = false;
      vaultSessionCache.passphrase = '';
      vaultSessionCache.cards = [];
      vaultSessionCache.expiresAtMs = null;
      setUnlocked(false);
      setPassphrase('');
      setCards([]);
      setRevealedFields({});
      setPreviewAttachment(null);
    }, autoLockMins * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [unlocked, autoLockMins, passphrase, cards, search, catFilter]);

  // Change passphrase form
  const [showChangePass, setShowChangePass] = useState(false);
  const [nextPass, setNextPass] = useState('');
  const [nextPassConfirm, setNextPassConfirm] = useState('');

  const persistEncrypted = async (nextCards: VaultCard[], activePass = passphrase) => {
    const payload: VaultPlaintextData = {
      version: 1,
      cards: nextCards,
      updatedAt: new Date().toISOString(),
    };
    const blob = await encryptVaultPayload(payload, activePass);
    onSaveEncryptedVault(blob);
    setCards(nextCards);
  };

  const handleSetupVault = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (setupPass.length < 4) {
      setAuthError('Passphrase must be at least 4 characters.');
      return;
    }
    if (setupPass !== setupConfirm) {
      setAuthError('Passphrases do not match.');
      return;
    }
    setBusy(true);
    try {
      await persistEncrypted([], setupPass);
      setPassphrase(setupPass);
      setUnlocked(true);
      setSetupPass('');
      setSetupConfirm('');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!encryptedVault || !unlockInput) return;
    setAuthError(null);
    setBusy(true);
    try {
      const decrypted = await decryptVaultPayload<VaultPlaintextData>(encryptedVault, unlockInput);
      setCards(Array.isArray(decrypted.cards) ? decrypted.cards : []);
      setPassphrase(unlockInput);
      setUnlockInput('');
      setUnlocked(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Incorrect passphrase.');
    } finally {
      setBusy(false);
    }
  };

  const handleLockVault = () => {
    vaultSessionCache.unlocked = false;
    vaultSessionCache.passphrase = '';
    vaultSessionCache.cards = [];
    vaultSessionCache.expiresAtMs = null;
    setUnlocked(false);
    setPassphrase('');
    setCards([]);
    setRevealedFields({});
    setShowCardForm(false);
    setShowChangePass(false);
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      /* ignore */
    }
  };

  const openNewCard = (template?: (typeof QUICK_TEMPLATES)[number]) => {
    setEditingCardId(null);
    setCTitle(template ? template.title : '');
    setCCategory(template ? template.category : 'passwords');
    setCNotes('');
    setCAttachments([]);
    setCFields(
      template
        ? template.fields.map((f, i) => ({
            id: `f_${Date.now()}_${i}`,
            label: f.label,
            value: '',
            sensitive: Boolean(f.sensitive),
          }))
        : [{ id: `f_${Date.now()}_0`, label: '', value: '', sensitive: false }]
    );
    setShowCardForm(true);
  };

  const openEditCard = (card: VaultCard) => {
    setEditingCardId(card.id);
    setCTitle(card.title);
    setCCategory(card.category);
    setCNotes(card.notes || '');
    setCAttachments(card.attachments ? card.attachments.map((a) => ({ ...a })) : []);
    setCFields(
      card.fields.length > 0
        ? card.fields.map((f) => ({ ...f }))
        : [{ id: `f_${Date.now()}`, label: '', value: '', sensitive: false }]
    );
    setShowCardForm(true);
  };

  const handleAttachProofFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      orbitAlert('Please choose a proof file under 4 MB so sync stays fast.', 'warn');
      return;
    }
    try {
      const processed = await compressImageFileToDataUrl(file, { maxDim: 1400, quality: 0.8 });
      if (processed.dataUrl) {
        const att: VaultAttachment = {
          id: `att_${Date.now().toString(36)}`,
          name: file.name,
          mimeType: processed.mimeType,
          dataUrl: processed.dataUrl,
          sizeBytes: processed.sizeBytes,
        };
        setCAttachments((prev) => [...prev, att]);
      }
    } catch {
      orbitAlert('Could not read the selected file.', 'warn');
    }
  };

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    const cleanFields = cFields
      .filter((f) => f.label.trim() || f.value.trim())
      .map((f) => ({
        ...f,
        label: f.label.trim() || 'Detail',
        value: f.value.trim(),
      }));
    const nowIso = new Date().toISOString();
    let nextCards: VaultCard[];
    if (editingCardId) {
      nextCards = cards.map((c) =>
        c.id === editingCardId
          ? {
              ...c,
              title: cTitle.trim(),
              category: cCategory,
              fields: cleanFields,
              attachments: cAttachments.length > 0 ? cAttachments : undefined,
              notes: cNotes.trim() || undefined,
              updatedAt: nowIso,
            }
          : c
      );
    } else {
      const created: VaultCard = {
        id: `vcard_${Date.now().toString(36)}`,
        title: cTitle.trim(),
        category: cCategory,
        fields: cleanFields,
        attachments: cAttachments.length > 0 ? cAttachments : undefined,
        notes: cNotes.trim() || undefined,
        pinned: false,
        updatedAt: nowIso,
      };
      nextCards = [created, ...cards];
    }
    await persistEncrypted(nextCards);
    setShowCardForm(false);
    setEditingCardId(null);
  };

  const handleDeleteCard = async (id: string, title: string) => {
    if (!(await orbitConfirm({ title: 'Delete Encrypted Card', message: `Delete encrypted card "${title}" permanently?` }))) return;
    await persistEncrypted(cards.filter((c) => c.id !== id));
  };

  const handleTogglePin = async (id: string) => {
    await persistEncrypted(cards.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
  };

  const handleChangePassphrase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nextPass.length < 4 || nextPass !== nextPassConfirm) return;
    setBusy(true);
    try {
      await persistEncrypted(cards, nextPass);
      setPassphrase(nextPass);
      setNextPass('');
      setNextPassConfirm('');
      setShowChangePass(false);
    } finally {
      setBusy(false);
    }
  };

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards
      .filter((c) => {
        if (catFilter !== 'all' && c.category !== catFilter) return false;
        if (!q) return true;
        const hay = `${c.title} ${c.notes || ''} ${c.fields.map((f) => `${f.label} ${f.value}`).join(' ')}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [cards, search, catFilter]);

  return {
    authError,
    autoLockMins,
    busy,
    cAttachments,
    cCategory,
    cFields,
    cNotes,
    cTitle,
    cards,
    catFilter,
    copiedKey,
    editingCardId,
    encryptedVault,
    filteredCards,
    handleAttachProofFile,
    handleChangePassphrase,
    handleCopy,
    handleDeleteCard,
    handleLockVault,
    handleSaveCard,
    handleSetupVault,
    handleTogglePin,
    handleUnlockVault,
    nextPass,
    nextPassConfirm,
    onSaveEncryptedVault,
    openEditCard,
    openNewCard,
    previewAttachment,
    revealedFields,
    search,
    setCAttachments,
    setCCategory,
    setCFields,
    setCNotes,
    setCTitle,
    setCatFilter,
    setNextPass,
    setNextPassConfirm,
    setPreviewAttachment,
    setRevealedFields,
    setSearch,
    setSetupConfirm,
    setSetupPass,
    setShowCardForm,
    setShowChangePass,
    setUnlockInput,
    setupConfirm,
    setupPass,
    showCardForm,
    showChangePass,
    unlockInput,
    unlocked,
    updateAutoLockMins,
  };
}

export type PersonalVaultController = ReturnType<typeof usePersonalVault>;
