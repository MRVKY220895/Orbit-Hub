import React from 'react';
import { KeyRound, CreditCard, IdCard, MapPin, Briefcase, FolderLock } from 'lucide-react';
import type { VaultCard, VaultCategory } from '../../types';

export function generateStrongPassword(length = 16): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
  const arr = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export const VAULT_CATEGORIES: Array<{
  id: VaultCategory;
  label: string;
  icon: React.ReactNode;
  color: string;
}> = [
  { id: 'passwords', label: 'Passwords', icon: <KeyRound className="w-3.5 h-3.5" />, color: '#EC4899' },
  { id: 'banking', label: 'Account Infos', icon: <CreditCard className="w-3.5 h-3.5" />, color: '#6366F1' },
  { id: 'identity', label: 'ID Proofs', icon: <IdCard className="w-3.5 h-3.5" />, color: '#10B981' },
  { id: 'address', label: 'Addresses', icon: <MapPin className="w-3.5 h-3.5" />, color: '#F59E0B' },
  { id: 'work', label: 'Work & Tax', icon: <Briefcase className="w-3.5 h-3.5" />, color: '#06B6D4' },
  { id: 'other', label: 'Quick Access', icon: <FolderLock className="w-3.5 h-3.5" />, color: '#94A3B8' },
];

export const QUICK_TEMPLATES: Array<{
  label: string;
  title: string;
  category: VaultCategory;
  fields: Array<{ label: string; sensitive?: boolean }>;
}> = [
  {
    label: 'Login / Password',
    title: 'Website / App Login',
    category: 'passwords',
    fields: [
      { label: 'Website / App' },
      { label: 'Username / Email' },
      { label: 'Password', sensitive: true },
      { label: 'Recovery / PIN', sensitive: true },
    ],
  },
  {
    label: 'ID Proofs (PAN / Aadhaar)',
    title: 'Government ID Proofs',
    category: 'identity',
    fields: [
      { label: 'PAN Number', sensitive: true },
      { label: 'Aadhaar Number', sensitive: true },
      { label: 'Passport Number', sensitive: true },
      { label: 'Driving License' },
    ],
  },
  {
    label: 'Bank Account Info',
    title: 'Bank Account Info',
    category: 'banking',
    fields: [
      { label: 'Account Holder' },
      { label: 'Account Number', sensitive: true },
      { label: 'IFSC Code' },
      { label: 'Customer ID', sensitive: true },
      { label: 'UPI ID' },
    ],
  },
  {
    label: 'Home / Delivery Address',
    title: 'Home Address',
    category: 'address',
    fields: [
      { label: 'Full Address' },
      { label: 'Landmark' },
      { label: 'PIN Code' },
      { label: 'Emergency Contact' },
    ],
  },
  {
    label: 'Work & PF / UAN',
    title: 'Work & Tax Details',
    category: 'work',
    fields: [
      { label: 'Employee ID' },
      { label: 'UAN / EPF Number', sensitive: true },
      { label: 'Work Email' },
      { label: 'Company TAN / GST' },
    ],
  },
];

export const VAULT_AUTOLOCK_KEY = 'orbitVaultAutoLockMins';

// In-memory session cache (never written plaintext to disk) so Vault stays unlocked across tab switches until manually locked or auto-lock expires
export const vaultSessionCache: {
  unlocked: boolean;
  passphrase: string;
  cards: VaultCard[];
  expiresAtMs: number | null;
} = {
  unlocked: false,
  passphrase: '',
  cards: [],
  expiresAtMs: null,
};

export function readSavedAutoLockMins(): number {
  try {
    const raw = localStorage.getItem(VAULT_AUTOLOCK_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (!Number.isNaN(n) && n >= 0) return n;
    }
  } catch {
    // ignore
  }
  return 0; // Default: keep unlocked until manually locked
}
