import { test, expect, type Page } from '@playwright/test';

const PROJECT_ID = 'orbit-hub-66a1c';
const AUTH_EMULATOR = 'http://127.0.0.1:9099';
const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080';
const SYNC_PASSPHRASE = 'OrbitE2EPassphrase#2026';

async function createVerifiedEmulatorUser(email: string, password: string) {
  const signUpRes = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-emulator-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  if (!signUpRes.ok) {
    throw new Error(`Auth emulator signUp failed: ${signUpRes.status} ${await signUpRes.text()}`);
  }
  const signUp = (await signUpRes.json()) as { localId: string; idToken: string };

  // Mark emailVerified = true using Auth Emulator admin endpoint
  const verifyRes = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:update?key=demo-emulator-api-key`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({ localId: signUp.localId, emailVerified: true }),
    }
  );
  if (!verifyRes.ok) {
    throw new Error(`Auth emulator verify failed: ${verifyRes.status} ${await verifyRes.text()}`);
  }

  // Re-fetch ID token so claim email_verified: true is baked into the JWT
  const signInRes = await fetch(
    `${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-emulator-api-key`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    }
  );
  const signedIn = (await signInRes.json()) as { localId: string; idToken: string };
  return { uid: signedIn.localId, idToken: signedIn.idToken };
}

async function onboardAndDismissTour(page: Page, profileName: string) {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const nameInput = page.getByPlaceholder('e.g. Alex, Priya, Sam...');
  await expect(nameInput).toBeVisible({ timeout: 10_000 });
  await nameInput.fill(profileName);
  await page.getByRole('button', { name: /Create Clean Workspace/i }).click();
  await expect(nameInput).toBeHidden();

  const tour = page.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
  await expect(tour).toBeVisible({ timeout: 8_000 });
  await tour.getByRole('button', { name: 'Skip walkthrough' }).click();
  await expect(tour).toBeHidden();
}

async function signInAndUnlockCloud(page: Page, email: string, password: string) {
  await page.locator('[data-tour="sync"]').first().click();
  await expect(page.getByText(/Sync & Database/i).first()).toBeVisible();

  await page.getByPlaceholder('Email address').fill(email);
  await page.getByPlaceholder(/Account password/i).fill(password);
  await page.getByRole('button', { name: /^Sign In$/ }).click();

  const passInput = page.getByPlaceholder(/Enter Sync Passphrase/i);
  await expect(passInput).toBeVisible({ timeout: 15_000 });
  await passInput.fill(SYNC_PASSPHRASE);
  await page.getByRole('button', { name: /Unlock & Start Real-Time Sync/i }).click();

  await expect(page.getByRole('button', { name: /Push to Cloud/i })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Close Sync Modal' }).click();
  await expect(page.getByRole('button', { name: 'Close Sync Modal' })).toBeHidden();
}

test.describe('Authenticated CRUD + Firebase Emulator E2E Sync', () => {
  test('full account -> transaction -> reload -> zero-knowledge Firestore sync -> cross-device restore -> 403 isolation', async ({
    browser,
  }) => {
    const suffix = Date.now().toString(36);
    const emailA = `e2e-a-${suffix}@orbit.test`;
    const emailB = `e2e-b-${suffix}@orbit.test`;
    const pass = 'OrbitTestPass#2026';

    const userA = await createVerifiedEmulatorUser(emailA, pass);
    const userB = await createVerifiedEmulatorUser(emailB, pass);

    // ===== DEVICE 1 =====
    const ctx1 = await browser.newContext();
    const page1 = await ctx1.newPage();

    await onboardAndDismissTour(page1, 'Device One');
    await signInAndUnlockCloud(page1, emailA, pass);

    // Navigate to Finances -> Accounts and create HDFC E2E Bank (Opening ₹50,000)
    await page1.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page1.getByRole('button', { name: /Accounts/i }).first().click();
    await page1.getByRole('button', { name: /Add Account/i }).click();

    await page1.getByPlaceholder(/SBI Savings or UPI Wallet/i).fill('HDFC E2E Bank');
    const openingInput = page1.locator('form input[type="number"]').first();
    await openingInput.fill('50000');
    await page1.locator('form button[type="submit"]').filter({ hasText: 'Save' }).click();
    await expect(page1.getByText('HDFC E2E Bank').first()).toBeVisible();

    // Record Expense ₹425 ("E2E Specialty Coffee") from HDFC E2E Bank
    await page1.getByRole('button', { name: /New Entry/i }).click();
    await page1.getByPlaceholder(/0\.00 · e\.g\. 90\+58/i).fill('425');
    await page1.locator('form select').first().selectOption('HDFC E2E Bank');
    const notesInput = page1.locator('form input[type="text"], form textarea').last();
    await notesInput.fill('E2E Specialty Coffee');
    await page1.getByRole('button', { name: /^Add Transaction$/i }).click();
    await expect(page1.getByRole('button', { name: /^Add Transaction$/i })).toBeHidden();

    // Verify Overview Net Balance shows ₹49,575
    await page1.getByRole('button', { name: /^Overview/i }).first().click();
    await expect(page1.getByText(/49,575/).first()).toBeVisible({ timeout: 10_000 });

    // Allow debounced delta sync write to reach Firestore Emulator BEFORE reloading
    let rawDocsJson = '';
    await expect
      .poll(
        async () => {
          const res = await fetch(
            `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${userA.uid}/orbitDocs`,
            { headers: { Authorization: 'Bearer owner' } }
          );
          if (!res.ok) return '';
          const body = (await res.json()) as { documents?: Array<{ name: string }> };
          rawDocsJson = JSON.stringify(body);
          return rawDocsJson;
        },
        { timeout: 20_000 }
      )
      .toContain('__finance');

    // Full reload verifies IndexedDB persistence
    await page1.reload({ waitUntil: 'domcontentloaded' });
    await page1.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await expect(page1.getByText(/49,575/).first()).toBeVisible({ timeout: 10_000 });
    await expect(page1.getByText('HDFC E2E Bank').first()).toBeVisible();

    // Zero-Knowledge assertion: Firestore contains ciphertext, ZERO plaintext bank/note strings!
    expect(rawDocsJson).toContain('AES-256-GCM');
    expect(rawDocsJson).not.toContain('HDFC E2E Bank');
    expect(rawDocsJson).not.toContain('E2E Specialty Coffee');

    // Owner list query on /users/{uid}/orbitDocs must succeed (regression check for firestore.rules list permission)
    const userAListRes = await fetch(
      `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${userA.uid}/orbitDocs`,
      { headers: { Authorization: `Bearer ${userA.idToken}` } }
    );
    expect(userAListRes.status).toBe(200);
    await ctx1.close();

    // ===== DEVICE 2 (FRESH BROWSER CONTEXT) =====
    const ctx2 = await browser.newContext();
    const page2 = await ctx2.newPage();
    await onboardAndDismissTour(page2, 'Device Two');
    await signInAndUnlockCloud(page2, emailA, pass);

    // Cleanly wait for E2EE decrypt & restore onto brand-new device
    await page2.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await expect(page2.getByText(/49,575/).first()).toBeVisible({ timeout: 20_000 });
    await expect(page2.getByText('HDFC E2E Bank').first()).toBeVisible();
    await ctx2.close();

    // ===== SECURITY: CROSS-USER FIRESTORE RULES ISOLATION =====
    const unauthorizedGetRes = await fetch(
      `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${userA.uid}/orbitDocs/workspace_snapshot`,
      { headers: { Authorization: `Bearer ${userB.idToken}` } }
    );
    expect(unauthorizedGetRes.status).toBe(403);

    const unauthorizedListRes = await fetch(
      `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/users/${userA.uid}/orbitDocs`,
      { headers: { Authorization: `Bearer ${userB.idToken}` } }
    );
    expect(unauthorizedListRes.status).toBe(403);

    // ===== SECURITY: /sharedShopLists/{shortId} CAPABILITY-LINK RULES =====
    const shortId = `Ab3kL9mQ`;
    const shopDocUrl = `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/sharedShopLists/${shortId}`;
    const shopColUrl = `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/sharedShopLists`;

    // Owner creates short shopping list
    const shopCreateRes = await fetch(shopDocUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.idToken}` },
      body: JSON.stringify({
        fields: {
          ownerUid: { stringValue: userA.uid },
          title: { stringValue: 'Weekend Shop' },
          currency: { stringValue: 'INR' },
          createdAt: { stringValue: '2026-12-19' },
          updatedAt: { stringValue: new Date().toISOString() },
          items: { arrayValue: { values: [] } },
        },
      }),
    });
    expect(shopCreateRes.status).toBe(200);

    // Unauthenticated list enumeration must be denied (403)
    const shopListRes = await fetch(shopColUrl);
    expect(shopListRes.status).toBe(403);

    // Unauthenticated capability-link GET allowed (200)
    const shopGetRes = await fetch(shopDocUrl);
    expect(shopGetRes.status).toBe(200);

    // Unauthenticated bounded PATCH of items + updatedAt allowed (200)
    const shopPatchRes = await fetch(
      `${shopDocUrl}?updateMask.fieldPaths=items&updateMask.fieldPaths=updatedAt`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fields: {
            updatedAt: { stringValue: new Date().toISOString() },
            items: {
              arrayValue: {
                values: [
                  {
                    mapValue: {
                      fields: {
                        id: { stringValue: 'it1' },
                        n: { stringValue: 'Rice' },
                        q: { stringValue: '5 kg' },
                        c: { stringValue: 'Food' },
                        p: { doubleValue: 320 },
                        d: { booleanValue: true },
                      },
                    },
                  },
                ],
              },
            },
          },
        }),
      }
    );
    expect(shopPatchRes.status).toBe(200);

    // Verified owner full update (including title) must succeed (200) — regression check for Refresh / Need to Buy upgrade
    const ownerUpdateRes = await fetch(shopDocUrl, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userA.idToken}` },
      body: JSON.stringify({
        fields: {
          ownerUid: { stringValue: userA.uid },
          title: { stringValue: 'Need to Buy (2026-12-19)' },
          currency: { stringValue: 'INR' },
          createdAt: { stringValue: '2026-12-19' },
          updatedAt: { stringValue: new Date().toISOString() },
          items: { arrayValue: { values: [] } },
        },
      }),
    });
    expect(ownerUpdateRes.status).toBe(200);

    // Unauthenticated title tamper must be denied (403)
    const unauthTitleRes = await fetch(`${shopDocUrl}?updateMask.fieldPaths=title`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { title: { stringValue: 'Hacked Title' } } }),
    });
    expect(unauthTitleRes.status).toBe(403);

    // Tampering with ownerUid must be denied (403)
    const tamperOwnerRes = await fetch(`${shopDocUrl}?updateMask.fieldPaths=ownerUid`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { ownerUid: { stringValue: userB.uid } } }),
    });
    expect(tamperOwnerRes.status).toBe(403);

    // Other user / unauthenticated cannot delete (403)
    const unauthDelRes = await fetch(shopDocUrl, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userB.idToken}` },
    });
    expect(unauthDelRes.status).toBe(403);

    // Owner delete succeeds (200)
    const ownerDelRes = await fetch(shopDocUrl, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userA.idToken}` },
    });
    expect(ownerDelRes.status).toBe(200);
  });
});
