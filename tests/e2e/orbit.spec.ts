import { test, expect, type Page } from '@playwright/test';

function parseAlpha(rgba: string): number {
  const m = rgba.match(/rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(?:,\s*([\d.]+)\s*)?\)/i);
  if (!m) return 1;
  return m[1] === undefined ? 1 : Number(m[1]);
}

function attachErrorGuards(page: Page) {
  const errors: string[] = [];
  const cspViolations: string[] = [];

  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text();
      if (
        txt.includes('fonts.googleapis.com') ||
        txt.includes('fonts.gstatic.com') ||
        txt.includes('accounts.google.com/gsi') ||
        txt.includes('api.github.com') ||
        txt.includes('api.themoviedb.org')
      ) {
        return;
      }
      if (/content security policy/i.test(txt)) {
        cspViolations.push(txt);
      } else {
        errors.push(`console.error: ${txt}`);
      }
    }
  });

  return { errors, cspViolations };
}

async function createFirstWorkspace(page: Page, name = 'Tester One') {
  const nameInput = page.getByPlaceholder('e.g. Alex, Priya, Sam...');
  await expect(nameInput).toBeVisible({ timeout: 10_000 });
  await nameInput.fill(name);
  await page.getByRole('button', { name: /Create Clean Workspace/i }).click();
  await expect(nameInput).toBeHidden({ timeout: 8000 });
}

async function dismissWalkthroughIfOpen(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
  await expect(dialog).toBeVisible({ timeout: 8000 });
  await dialog.getByRole('button', { name: 'Skip walkthrough' }).click();
  await expect(dialog).toBeHidden();
}

test.describe('Orbit Hub Real-Browser E2E', () => {
  test('onboarding creates isolated non-Admin profile and launches transparent frosted walkthrough (dark & light)', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Updated copy on Welcome screen
    await expect(page.getByText('Welcome to Orbit Hub')).toBeVisible();
    await expect(page.getByText(/Zero-Knowledge Cloud Sync/i).first()).toBeVisible();

    await createFirstWorkspace(page, 'Tester One');

    // Transparent Walkthrough auto-launches
    const dialog = page.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
    await expect(dialog).toBeVisible();

    const glass = dialog.locator('.orbit-walkthrough-glass');
    const darkBg = await glass.evaluate((el) => getComputedStyle(el).backgroundColor);
    const darkBlur = await glass.evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(parseAlpha(darkBg)).toBeLessThan(0.78);
    expect(darkBlur).toContain('blur');
    await page.screenshot({ path: 'test-results/walkthrough-dark.png' });

    // Step navigation (Next -> Back -> Esc)
    await dialog.getByRole('button', { name: 'Next' }).click();
    await expect(dialog.getByText('Set up Finances once, track monthly')).toBeVisible();
    await dialog.getByRole('button', { name: 'Back' }).click();
    await expect(dialog.getByText('Your clean command bar')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Verify new profile persisted & does NOT show ADMIN badge
    await expect(page.getByText('Tester One').first()).toBeVisible();
    const headerText = await page.locator('header').innerText();
    expect(headerText).not.toMatch(/\bADMIN\b/i);

    // Toggle Light Mode via top-bar Theme button, then replay walkthrough via Profile -> Tour
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(200);
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('light'))).toBe(true);

    // Open Profile modal and click real "Tour" replay button
    await page.locator('header').getByRole('button', { name: /Tester One/i }).click();
    await page.getByRole('button', { name: /Tour/i }).click();

    const dialogLight = page.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
    await expect(dialogLight).toBeVisible();
    const lightGlass = dialogLight.locator('.orbit-walkthrough-glass');
    const lightBg = await lightGlass.evaluate((el) => getComputedStyle(el).backgroundColor);
    const lightBlur = await lightGlass.evaluate((el) => getComputedStyle(el).backdropFilter);
    expect(parseAlpha(lightBg)).toBeLessThan(0.78);
    expect(lightBlur).toContain('blur');
    await page.screenshot({ path: 'test-results/walkthrough-light.png' });
    await page.keyboard.press('Escape');
    await expect(dialogLight).toBeHidden();

    // Confirm version badge & persisted profile
    await expect(page.getByText('v3.31.0')).toBeVisible();
    await expect(page.getByText('Tester One').first()).toBeVisible();

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('navigates all 6 micro-apps + Cloud Sync modal with zero errors', async ({ page }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Nav Tester');
    await dismissWalkthroughIfOpen(page);

    const navLabels = ['Finances', 'Life Desk', 'Habits & Fitness', 'Planner', 'Arcade', 'Community', 'Orbit Hub'];
    for (const label of navLabels) {
      const btn = page.locator('aside').getByRole('button', { name: new RegExp(`^${label}`, 'i') }).first();
      await expect(btn).toBeVisible();
      await btn.click();
      await page.waitForTimeout(550);
      if (label === 'Finances') {
        const monthSel = page.getByLabel('Active finance month');
        await expect(monthSel).toBeVisible();
        const selectedLabel = await monthSel.evaluate(
          (el) => (el as HTMLSelectElement).selectedOptions[0]?.textContent?.trim() || ''
        );
        expect(selectedLabel.length).toBeGreaterThan(3);
        await page.screenshot({ path: 'test-results/finance-dark.png' });
      }
    }

    await page.screenshot({ path: 'test-results/home-dark.png' });

    // Open Cloud Sync modal via green Cloud button
    const syncBtn = page.locator('[data-tour="sync"]').first();
    await expect(syncBtn).toBeVisible();
    await syncBtn.click();
    await expect(page.getByText(/Sync & Database/i).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/sync-modal.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Keep-Awake Mini popup runs under strict CSP with zero 404 or console errors', async ({ page }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/keep-awake.html?intervalSec=15&durationMin=30', { waitUntil: 'domcontentloaded' });

    await expect(page.getByText('Orbit Keep-Awake Mini')).toBeVisible();
    await expect(page.locator('#badge')).toHaveText('Active');
    await expect(page.locator('#pulses')).toContainText('Pulses: 1');

    await page.locator('#toggleBtn').click();
    await expect(page.locator('#badge')).toHaveText('Stopped');
    await page.locator('#toggleBtn').click();
    await expect(page.locator('#badge')).toHaveText('Active');
    await expect(page.locator('#log')).toContainText('Stopped Keep-Awake');

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('has zero horizontal overflow on mobile viewport (390x844)', async ({ page }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Mobile Tester');
    await dismissWalkthroughIfOpen(page);
    await page.screenshot({ path: 'test-results/mobile-home.png' });

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(2);

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });
});
