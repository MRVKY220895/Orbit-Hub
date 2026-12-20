import { describe, expect, it } from 'vitest';
import {
  getProfileEffectiveRole,
  isConfiguredAdminProfile,
  isPrimaryCloudAdmin,
  PERMANENT_ADMIN_EMAIL,
} from '../rbac';
import type { UserProfile } from '../types';

const ADMIN_CLOUD_USER = {
  uid: 'u1',
  email: PERMANENT_ADMIN_EMAIL,
  emailVerified: true,
  displayName: 'Vignesh R',
};

const TEST_PROFILE: UserProfile = {
  id: 'p_test',
  name: 'test',
  avatarColor: '#10B981',
  currency: 'INR',
  role: 'member',
  createdAt: '2026-12-20T00:00:00Z',
};

const ADMIN_PROFILE: UserProfile = {
  id: 'p_admin',
  name: 'Vignesh R',
  email: PERMANENT_ADMIN_EMAIL,
  avatarColor: '#10B981',
  currency: 'INR',
  role: 'admin',
  createdAt: '2026-12-01T00:00:00Z',
};

describe('RBAC double-gate protection', () => {
  it('blocks role editing when switched into a non-admin "test" profile even if signed in as primary cloud admin', () => {
    expect(isPrimaryCloudAdmin(ADMIN_CLOUD_USER)).toBe(true);
    expect(isConfiguredAdminProfile(TEST_PROFILE)).toBe(false);
    expect(isPrimaryCloudAdmin(ADMIN_CLOUD_USER) && isConfiguredAdminProfile(TEST_PROFILE)).toBe(false);
    expect(getProfileEffectiveRole(TEST_PROFILE, ADMIN_CLOUD_USER)).toBe('member');
  });

  it('allows role editing strictly when primary cloud admin AND active admin profile', () => {
    expect(isPrimaryCloudAdmin(ADMIN_CLOUD_USER) && isConfiguredAdminProfile(ADMIN_PROFILE)).toBe(true);
    expect(getProfileEffectiveRole(ADMIN_PROFILE, ADMIN_CLOUD_USER)).toBe('admin');
  });

  it('never elevates signed-out local profiles or unverified emails', () => {
    expect(getProfileEffectiveRole(TEST_PROFILE, null)).toBe('local');
    expect(getProfileEffectiveRole(ADMIN_PROFILE, { ...ADMIN_CLOUD_USER, emailVerified: false })).toBe('local');
    expect(isPrimaryCloudAdmin({ ...ADMIN_CLOUD_USER, emailVerified: false })).toBe(false);
  });
});
