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

async function selectMobileTab(page: Page, groupLabel: string, optionName: RegExp | string) {
  await page.getByRole('button', { name: new RegExp(`^${groupLabel}:`, 'i') }).click();
  const menu = page.getByRole('menu', { name: new RegExp(`^${groupLabel}$`, 'i') });
  await expect(menu).toBeVisible();
  await menu.getByRole('menuitem', { name: optionName }).first().click();
}

test.describe('Orbit Hub Real-Browser E2E', () => {
  test('onboarding creates isolated non-Admin profile and launches transparent frosted walkthrough (dark & light)', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    // Updated copy on Welcome screen
    await expect(page.getByText('Welcome to Orbit Hub')).toBeVisible();
    await expect(page.getByText(/Optional encrypted Cloud Sync/i).first()).toBeVisible();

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

    // Confirm version badge & persisted profile + bottom-left Refresh & Sync button
    await expect(page.getByText(/^v\d+\.\d+\.\d+$/)).toBeVisible();
    await expect(page.getByText('Tester One').first()).toBeVisible();
    const refreshBtn = page.getByRole('button', { name: 'Refresh and sync now' });
    await expect(refreshBtn).toBeVisible();
    await refreshBtn.click();
    await expect(page.getByRole('status')).toContainText(/Refreshed|Synced|Already up to date/i);
    await page.screenshot({ path: 'test-results/refresh-sidebar-light-v3561.png' });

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
        await expect(page.getByRole('button', { name: /^Bills$/i })).toBeVisible();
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

  test('mobile UX (390x844): zero nav/doc overflow, floating dock, More sheet, Grocery filter sheet, Community CTA bounds', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Mobile Tester');
    await dismissWalkthroughIfOpen(page);

    const assertNoOverflow = async (label: string) => {
      const stats = await page.evaluate(() => {
        const nav = document.querySelector('nav');
        return {
          docOverflow: document.documentElement.scrollWidth - window.innerWidth,
          navOverflow: nav ? nav.scrollWidth - nav.clientWidth : 0,
        };
      });
      expect(stats.docOverflow, `${label} docOverflow`).toBeLessThanOrEqual(2);
      expect(stats.navOverflow, `${label} navOverflow`).toBeLessThanOrEqual(1);
    };

    await assertNoOverflow('Home');
    await page.screenshot({ path: 'test-results/mobile-home.png' });

    // Mobile ProfileModal: clean 2-row header, clear Sign In, ZERO role selector dropdown for test user!
    await page.locator('[data-tour="profile"]').click();
    await expect(page.getByText('Orbit Profiles')).toBeVisible();
    await expect(page.getByRole('button', { name: /Sign In & Sync to Cloud/i })).toBeVisible();
    await expect(page.getByLabel(/Role for Mobile Tester/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'App Tour' })).toBeVisible();
    await page.screenshot({ path: 'test-results/profile-mobile.png' });
    await page.getByRole('button', { name: 'Close Profiles' }).click();

    // Mobile More sheet: prominent Sign In card right at the top
    await page.locator('nav').getByRole('button', { name: 'More' }).click();
    const moreFirst = page.getByRole('dialog', { name: 'More' });
    await expect(moreFirst).toBeVisible();
    await expect(moreFirst.getByRole('button', { name: /Sign In to Orbit Cloud/i })).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/more-sheet-mobile.png' });
    await moreFirst.getByRole('button', { name: 'App Settings' }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/settings-mobile.png' });
    await page.getByRole('button', { name: 'Close Settings' }).click();

    // Mobile SyncModal: crisp Cloud / Security / Offline tabs with zero wrap
    await page.locator('[data-tour="sync"]').click();
    await expect(page.getByText(/Sync & Database/i).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/sync-modal-mobile.png' });
    await page.getByRole('button', { name: 'Close Sync Modal' }).click();

    const nav = page.locator('nav');
    await nav.getByRole('button', { name: 'Finances' }).click();
    await page.waitForTimeout(350);
    await assertNoOverflow('Finances');

    await nav.getByRole('button', { name: 'Life Desk' }).click();
    await page.waitForTimeout(350);
    await assertNoOverflow('Life Desk');

    // Open Home & Shop -> Filter & Sheet Tools bottom sheet
    await selectMobileTab(page, 'Life Desk tabs', /Home & Shop/i);
    await page.waitForTimeout(300);
    const filterBtn = page.getByRole('button', { name: 'Filter and sheet tools' });
    await expect(filterBtn).toBeVisible();
    await filterBtn.click();
    const filterDialog = page.getByRole('dialog', { name: 'Filter & Sheet Tools' });
    await expect(filterDialog).toBeVisible();
    await filterDialog.getByRole('button', { name: 'Close Filter & Sheet Tools' }).click();
    await expect(filterDialog).toBeHidden();
    await assertNoOverflow('Home & Shop');

    await nav.getByRole('button', { name: 'Habits' }).click();
    await page.waitForTimeout(350);
    await assertNoOverflow('Habits');

    // More sheet -> Planner
    await nav.getByRole('button', { name: 'More' }).click();
    const moreDialog = page.getByRole('dialog', { name: 'More' });
    await expect(moreDialog).toBeVisible();
    await moreDialog.getByRole('button', { name: /Planner/i }).click();
    await expect(moreDialog).toBeHidden();
    await page.waitForTimeout(350);
    await assertNoOverflow('Planner');

    // More sheet -> Arcade (verify all 4 games mobile-friendly with zero horizontal overflow)
    await nav.getByRole('button', { name: 'More' }).click();
    const moreArcade = page.getByRole('dialog', { name: 'More' });
    await expect(moreArcade).toBeVisible();
    await moreArcade.getByRole('button', { name: /Arcade/i }).click();
    await expect(moreArcade).toBeHidden();
    await page.waitForTimeout(350);
    await assertNoOverflow('Arcade Snake');
    await page.screenshot({ path: 'test-results/arcade-mobile.png' });

    for (const gameLabel of ['Tetris', '2048', 'Memory']) {
      await selectMobileTab(page, 'Arcade games', new RegExp(`^${gameLabel}$`, 'i'));
      await page.waitForTimeout(220);
      await assertNoOverflow(`Arcade ${gameLabel}`);
    }

    // More sheet -> Community (check Buy Me a Coffee bounds & Arcade Leaderboard tab)
    await nav.getByRole('button', { name: 'More' }).click();
    const moreDialog2 = page.getByRole('dialog', { name: 'More' });
    await expect(moreDialog2).toBeVisible();
    await moreDialog2.getByRole('button', { name: /Community/i }).click();
    await expect(moreDialog2).toBeHidden();
    await page.waitForTimeout(350);
    await assertNoOverflow('Community');

    await selectMobileTab(page, 'Community tabs', /Arcade/i);
    await page.waitForTimeout(250);
    await expect(page.getByText('Global leaderboard')).toBeVisible();
    await expect(page.getByText('Vote next game')).toBeVisible();
    await assertNoOverflow('Community Leaderboard');
    await page.screenshot({ path: 'test-results/community-leaderboard.png' });

    const coffeeLink = page.getByRole('link', { name: /Support|Buy Me a Coffee/i });
    await expect(coffeeLink).toBeVisible();
    const box = await coffeeLink.boundingBox();
    expect(box, 'Support link boundingBox').not.toBeNull();
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(390);

    // Activate ORBIS from Hub Home ("Try ORBIS") on mobile
    await nav.getByRole('button', { name: 'Home' }).click();
    await page.waitForTimeout(300);
    await assertNoOverflow('Home Return');
    const mobileOrbisBtn = page.getByRole('button', { name: 'Try ORBIS Local AI' });
    await expect(mobileOrbisBtn).toBeVisible();
    await mobileOrbisBtn.click();
    const mobileOrbisDialog = page.getByRole('dialog', { name: 'ORBIS Local AI Assistant' });
    await expect(mobileOrbisDialog).toBeVisible();
    await page.waitForTimeout(320);
    await page.screenshot({ path: 'test-results/orbis-mobile.png' });
    await mobileOrbisDialog.getByRole('button', { name: 'Close ORBIS' }).click();
    await expect(mobileOrbisDialog).toBeHidden();

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('ORBIS Hub portal activates with rotating orb, Daily Brief, Alt+O, "50rs for Snack", Confirm & Undo', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Orbis Tester');
    await dismissWalkthroughIfOpen(page);

    // Confirm Hub shows pure rotating ORBIS icon + minimal Weather symbol (no wide banner!)
    const orbisBtn = page.getByRole('button', { name: 'Try ORBIS Local AI' });
    await expect(orbisBtn).toBeVisible();
    await expect(page.getByRole('button', { name: 'Talk to ORBIS' })).toHaveCount(0);
    await expect(page.getByText('Add Local Weather')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Monthly Receipt' })).toHaveCount(0);
    await page.screenshot({ path: 'test-results/hub-orbis-dark.png' });

    // Click minimal Weather symbol -> reveals corner Edit icon -> navigates to App Settings Weather Location
    await page.getByRole('button', { name: /^Local Weather|^Weather:/i }).click();
    const weatherDialog = page.getByRole('dialog', { name: 'Local Weather Details' });
    await expect(weatherDialog).toBeVisible();
    const editWeatherBtn = weatherDialog.getByRole('button', { name: 'Edit weather location' });
    await expect(editWeatherBtn).toBeVisible();
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/weather-popover-v3750.png' });
    await editWeatherBtn.click();
    const setDlg = page.getByRole('dialog', { name: 'App Settings' });
    await expect(setDlg).toBeVisible();
    await expect(setDlg.getByLabel('Weather city search')).toBeVisible();
    await page.screenshot({ path: 'test-results/settings-weather-v3750.png' });
    await setDlg.getByRole('button', { name: 'Close Settings' }).click();
    await expect(setDlg).toBeHidden();

    // Capture Light Mode Hub readability check, then cycle to JARVIS HUD theme!
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/hub-orbis-light.png' });

    // Cycle Light -> JARVIS HUD
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(250);
    await expect.poll(() => page.evaluate(() => document.documentElement.classList.contains('jarvis'))).toBe(true);
    await page.screenshot({ path: 'test-results/hub-jarvis.png' });

    // Open ORBIS in JARVIS theme -> auto-opens Stark Arc-Reactor audio-reactive Canvas stage!
    await orbisBtn.click();
    const dialog = page.getByRole('dialog', { name: 'ORBIS Local AI Assistant' });
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('canvas')).toBeVisible();
    await expect(dialog.getByText(/Awaiting Command/i)).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/orbis-voice-stage-jarvis.png' });

    // Switch back to Dark via close -> Toggle Theme -> reopen Orb view (Gemini Aurora)
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(200);
    await orbisBtn.click();
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('canvas')).toBeVisible();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/orbis-voice-stage-aurora.png' });

    // Switch to Chat view to test Daily Brief, "50rs for Snack", Confirm & Undo
    await dialog.getByRole('button', { name: 'Switch to Chat View' }).click();
    await expect(dialog.getByText('Core Ready')).toBeVisible();
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/orbis-hud-empty.png' });

    // Conversational Daily Brief (natural prose, first-name greeting, no bullet dumps)
    await dialog.getByRole('button', { name: /Daily Brief/i }).click();
    await expect(dialog.getByText(/Good (morning|afternoon|evening), Orbis\./i)).toBeVisible();

    const input = dialog.getByPlaceholder(/50rs for Snack/i);
    await input.fill('50rs for Snack');
    await input.press('Enter');

    await expect(dialog.getByLabel('Amount')).toHaveValue('50');
    await expect(dialog.getByLabel('Category', { exact: true })).toHaveValue('Food');
    await expect(dialog.getByLabel('Sub-category', { exact: true })).toHaveValue('Snacks & Coffee');
    await page.screenshot({ path: 'test-results/orbis-desktop.png' });

    await dialog.getByRole('button', { name: 'Confirm' }).click();
    await expect(dialog.getByText(/Logged Expense/i)).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Undo' })).toBeVisible();

    // Agentic Multi-Tab Planner: Ask -> Quick Reply -> Plan Preview -> Save -> Walk Me Through It
    await input.fill('Plan a trip to Ooty');
    await input.press('Enter');
    await expect(dialog.getByText(/How many days, starting from where/i)).toBeVisible();
    const ootyChip = dialog.getByRole('button', {
      name: /Plan 3 day trip to Ooty from Bangalore/i,
    });
    await expect(ootyChip).toBeVisible();
    await ootyChip.click();

    await expect(dialog.getByRole('heading', { name: '3-Day Ooty Getaway' })).toBeVisible();
    await expect(dialog.getByText('Government Botanical Garden').first()).toBeVisible();
    await expect(dialog.getByText(/7:00 AM – 6:30 PM/).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/orbis-ooty-plan.png' });

    await dialog.getByRole('button', { name: /Save to Planner/i }).click();
    await expect(dialog.getByRole('button', { name: /Open in Planner/i })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Walk Me Through It/i })).toBeVisible();
    await expect(dialog.getByRole('button', { name: /Share Link/i })).toBeVisible();
    await dialog.getByRole('button', { name: /Walk Me Through It/i }).click();
    await expect(dialog.getByText(/Here is your 3-Day Ooty Getaway walkthrough:/i)).toBeVisible();

    // Open consolidated ORBIS AI Settings via gear icon (Basic view has Advanced collapsed!)
    await dialog.getByRole('button', { name: 'Open ORBIS Settings' }).click();
    await expect(page.getByRole('button', { name: 'ORBIS AI' })).toBeVisible();
    await expect(page.getByText('AI Brain')).toBeVisible();
    await expect(page.getByText(/Daily Summary on Open/i)).toBeVisible();
    // Advanced Settings collapsed by default (clean non-confusing UI)
    const advBtn = page.getByRole('button', { name: /Advanced Settings/i });
    await expect(advBtn).toHaveAttribute('aria-expanded', 'false');

    // Switch to Gemini brain -> Advanced Settings auto-opens with Gemini API Key ONLY (no WebGPU clutter!)
    await page.getByRole('button', { name: /Gemini\s*Cloud/i }).click();
    await expect(advBtn).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByLabel('Gemini API key')).toBeVisible();
    await expect(page.getByText('Local GPU Model (WebGPU)')).toHaveCount(0);
    await page.getByLabel('Gemini API key').fill('AIzaTestKeyForUiCheck1234567890');
    await page.getByRole('switch', { name: 'Toggle voice replies' }).click();
    await expect(page.getByText('Voice Engine')).toBeVisible();
    await page.getByRole('button', { name: 'Gemini', exact: true }).last().click();
    await expect(page.getByLabel('Gemini voice')).toHaveValue('Charon');
    await page.screenshot({ path: 'test-results/orbis-settings-advanced.png' });

    // Light Mode check on ORBIS Settings + Advanced
    await page.getByRole('button', { name: 'Close Settings' }).click();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Summon ORBIS from inside Finances using Alt+O & confirm Search Ctrl K is centered in topbar!
    await page.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page.waitForTimeout(300);
    const headerBox = await page.locator('header').boundingBox();
    const searchBox = await page.locator('header [data-tour="search"]').boundingBox();
    const crumbBox = await page.locator('header').getByText('Finances', { exact: true }).last().boundingBox();
    expect(Boolean(headerBox && searchBox && crumbBox && searchBox.x > crumbBox.x && Math.abs((searchBox.x + searchBox.width / 2) - (headerBox.x + headerBox.width / 2)) < 8)).toBe(true);
    await page.keyboard.press('Alt+o');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('viral growth surfaces: Monthly Receipt removed, zero-login trip.html, and shop.html WhatsApp CTA', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Viral Tester');
    await dismissWalkthroughIfOpen(page);

    // Confirm Monthly Receipt & Roast has been removed from Hub Home
    await expect(page.getByRole('button', { name: /Monthly Receipt/i })).toHaveCount(0);
    await expect(page.getByText(/Monthly Receipt & Roast/i)).toHaveCount(0);

    // Standalone zero-login trip.html with compact inline payload
    const sampleTripPayload = Buffer.from(
      JSON.stringify({
        title: '3-Day Ooty Getaway',
        destination: 'Ooty',
        numDays: 3,
        travelers: 2,
        budgetTarget: 15000,
        currency: 'INR',
        stops: [{ d: 1, f: 'Ooty Center', p: 'Botanical Garden', t: '08:30', h: 2, km: 3, m: 15, c: 200, n: 'Open 7:00 AM – 6:30 PM' }],
        stays: [{ n: 'Sterling Fern Hill', ci: '2026-12-26', co: '2026-12-28', c: 6000, nt: 'Check-in 12 PM' }],
        transports: [],
        checklist: [{ id: 'c1', t: 'Warm Jacket', p: false }],
      })
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    await page.goto(`/trip.html#t=${sampleTripPayload}`, { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('3-Day Ooty Getaway')).toBeVisible();
    await expect(page.getByText('Botanical Garden').first()).toBeVisible();
    await expect(page.getByText('Open 7:00 AM – 6:30 PM')).toBeVisible();
    await expect(page.getByText(/Planned free in 10 seconds with Orbit Hub/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/trip-share-page.png' });

    // Standalone shop.html WhatsApp button + growth footer CTA
    await page.goto('/shop.html', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('link', { name: 'WhatsApp' })).toBeVisible();
    await expect(page.getByText(/Track home pantry & groceries free with Orbit Hub/i)).toBeVisible();

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Finances credit cards: multiple cards, spend goes minus, live limit preview, Pay Bill nullifies to ₹0 (desktop & mobile)', async ({
    page,
  }) => {
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Card Tester');
    await dismissWalkthroughIfOpen(page);

    // Navigate to Finances -> Accounts
    await page.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: /Accounts/i }).first().click();
    await page.waitForTimeout(250);

    // 1. Add a Bank Account ("HDFC Bank", Opening ₹50,000)
    await page.getByRole('button', { name: 'Add Account' }).click();
    await page.getByPlaceholder(/SBI Savings/i).fill('HDFC Bank');
    const addForm = page.locator('form').filter({ hasText: 'Opening' });
    await addForm.locator('input[type="number"]').first().fill('50000');
    await addForm.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('HDFC Bank').first()).toBeVisible();

    // 2. Add first Credit Card ("HDFC Regalia", Limit ₹1,00,000, Current Due ₹0)
    await page.getByRole('button', { name: 'Add Account' }).click();
    const cardForm = page.locator('form').filter({ hasText: 'Note / Tag' });
    await cardForm.locator('select').first().selectOption('credit_card');
    await expect(page.getByText(/Credit Card Rules & Limits/i)).toBeVisible();
    await cardForm.getByPlaceholder(/HDFC Regalia/i).fill('HDFC Regalia');
    await cardForm.getByPlaceholder('e.g. 150000', { exact: true }).fill('100000');
    await cardForm.getByPlaceholder('e.g. 15', { exact: true }).fill('15');
    await cardForm.getByPlaceholder('e.g. 5', { exact: true }).fill('5');
    await cardForm.getByPlaceholder('e.g. 4821', { exact: true }).fill('4821');
    await cardForm.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('HDFC Regalia').first()).toBeVisible();

    // 3. Add second Credit Card ("Axis Ace", Limit ₹50,000, Current Due ₹2,000 -> stored as -₹2,000)
    await page.getByRole('button', { name: 'Add Account' }).click();
    const cardForm2 = page.locator('form').filter({ hasText: 'Note / Tag' });
    await cardForm2.locator('select').first().selectOption('credit_card');
    await cardForm2.getByPlaceholder(/HDFC Regalia/i).fill('Axis Ace');
    await cardForm2.locator('input[step="0.01"]').first().fill('2000');
    await cardForm2.getByPlaceholder('e.g. 150000').fill('50000');
    await cardForm2.getByPlaceholder('e.g. 4821').fill('9012');
    await cardForm2.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Axis Ace').first()).toBeVisible();

    // 4. Log ₹5,000 expense on HDFC Regalia -> verify live Card Used preview (no misleading "Low" badge!)
    await page.getByRole('button', { name: /New Entry/i }).click();
    const txForm = page.locator('form').filter({ hasText: /Add Transaction/i });
    await txForm.getByPlaceholder('0.00 · e.g. 90+58').fill('5000');
    await txForm.locator('select').first().selectOption('HDFC Regalia');
    await expect(txForm.getByText(/Card Used:/i)).toBeVisible();
    await expect(txForm.getByText('Avail ₹95.0k (5%)')).toBeVisible();
    await expect(txForm.getByText('Low', { exact: true })).toHaveCount(0);
    await txForm.getByRole('button', { name: 'Add Transaction' }).click();
    await expect(txForm).toBeHidden();

    // 5. Filter to Cards -> verify KPIs & unfold HDFC Regalia bento card
    await page.getByRole('button', { name: 'Cards', exact: true }).click();
    await page.waitForTimeout(200);
    await expect(page.getByText(/Card Dues \(2\)/i)).toBeVisible();
    await page.getByRole('button', { name: /HDFC Regalia/i }).first().click();
    await page.waitForTimeout(250);
    await expect(page.getByText(/Outstanding Due/i)).toBeVisible();
    await expect(page.getByText('5% used', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Available:/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-credit-cards.png' });

    // 6. Check mobile 390x844 overflow on Accounts Cards + Pay Bill modal
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(200);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow, 'Credit cards mobile docOverflow').toBeLessThanOrEqual(2);

    await page.getByRole('button', { name: 'Pay Bill' }).click();
    const payModal = page.getByRole('dialog', { name: /Pay HDFC Regalia Bill/i });
    await expect(payModal).toBeVisible();
    await expect(payModal.getByText(/zero double-counting/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-credit-cards-mobile.png' });

    // 7. Pay & Clear Card in full -> returns to ₹0 Clear, HDFC Bank drops from ₹50,000 to ₹45,000
    await payModal.getByRole('button', { name: /Pay & Clear Card/i }).click();
    await expect(payModal).toBeHidden();
    await page.waitForTimeout(250);
    await expect(page.getByText(/₹0 Clear/i).first()).toBeVisible();

    await page.getByRole('button', { name: 'All', exact: true }).click();
    await page.waitForTimeout(200);
    const bankBtn = page.getByRole('button', { name: /HDFC Bank/i }).filter({ hasText: '45,000' }).first();
    await expect(bankBtn).toBeVisible();

    // 8. Credit Card -> Bank Bucket Flow (Grocery ₹5,000 bucket in HDFC Bank, spend ₹1,040 on HDFC Regalia)
    await page.getByRole('button', { name: 'Bank', exact: true }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /HDFC Bank/i }).filter({ hasText: '45,000' }).first().click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /Add Bucket/i }).click();
    const bucketForm = page.locator('form').filter({ has: page.getByPlaceholder(/Internet, Sewage, Current/i) });
    await bucketForm.getByPlaceholder(/Internet, Sewage, Current/i).fill('Grocery');
    await bucketForm.locator('select').first().selectOption('Grocery');
    await bucketForm.locator('input[type="number"]').first().fill('5000');
    await bucketForm.getByRole('button', { name: /Add Bucket|Save/i }).click();
    await expect(page.getByText('Grocery').first()).toBeVisible();

    // Log ₹1,040 Grocery expense on HDFC Regalia (switch to desktop for wide TransactionModal check)
    await page.setViewportSize({ width: 1280, height: 840 });
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /New Entry/i }).click();
    const ccBucketForm = page.locator('form').filter({ hasText: /Add Transaction/i });
    await ccBucketForm.getByPlaceholder('0.00 · e.g. 90+58').fill('1040');
    await ccBucketForm.locator('select').first().selectOption('HDFC Regalia');
    // Select Grocery category from custom dropdown
    await ccBucketForm.locator('button').filter({ hasText: /Salary|Food|Bills|Grocery|Others|Select/i }).first().click();
    await ccBucketForm.getByRole('button', { name: 'Grocery', exact: true }).first().click();

    // Only 1 matching bank bucket exists -> redundant dropdown box stays hidden; preview ring shows (via HDFC Bank) + Card only toggle!
    await expect(ccBucketForm.getByLabel('Count credit card spend against bucket')).toHaveCount(0);
    await expect(ccBucketForm.getByText('(via HDFC Bank)')).toBeVisible();
    await expect(ccBucketForm.getByRole('button', { name: 'Card only' })).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-cc-bucket-modal.png' });
    await ccBucketForm.getByRole('button', { name: 'Add Transaction' }).click();
    await expect(ccBucketForm).toBeHidden();
    await page.waitForTimeout(250);

    // Assert Overview Recent Activity shows accurate 21% spent (never fake 0% spent!)
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(page.getByText(/21% spent · 79% left/i)).toBeVisible();
    await expect(page.getByText(/0% spent · 100% left/i)).toHaveCount(0);
    await page.getByRole('button', { name: /Accounts/i }).first().click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Bank', exact: true }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /HDFC Bank/i }).filter({ hasText: '45,000' }).first().click();
    await page.waitForTimeout(200);

    // Assert HDFC Bank shows CC Hold + Grocery bucket shows "via CC"
    await expect(page.getByText(/incl\. ₹1\.0k CC Hold/i)).toBeVisible();
    await expect(page.getByText(/₹1\.0k via CC/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-cc-bucket-hold.png' });

    // Open Pay Bill on HDFC Regalia -> verify Grocery reserve notice!
    await page.getByRole('button', { name: 'Cards', exact: true }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /HDFC Regalia/i }).first().click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Pay Bill' }).click();
    const payModal2 = page.getByRole('dialog', { name: /Pay HDFC Regalia Bill/i });
    await expect(payModal2.getByText(/already reserved from/i)).toBeVisible();
    await expect(payModal2.getByText(/Grocery/i)).toBeVisible();
    await payModal2.getByRole('button', { name: /Pay & Clear Card/i }).click();
    await expect(payModal2).toBeHidden();

    // Return to HDFC Bank -> CC Hold cleared, Grocery STILL ₹3,960 left (zero double-deduction!)
    await page.getByRole('button', { name: 'Bank', exact: true }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /HDFC Bank/i }).filter({ hasText: '43,960' }).first().click();
    await page.waitForTimeout(200);
    await expect(page.getByText(/CC Hold/i)).toHaveCount(0);
    await expect(page.getByText('₹3,960.00').first()).toBeVisible();

    // 9. Verify Analytics Insights Panel + Wealth & Loans Tracker EMI debit account selector
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await page.waitForTimeout(300);
    await expect(page.getByText('Savings Rate')).toBeVisible();
    await expect(page.getByText('Payment Mode Split')).toBeVisible();
    await expect(page.getByText('Monthly Commitments Breakdown')).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-analytics-v350.png' });

    await page.getByRole('button', { name: /^Wealth$/i }).click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Add Manually/i }).click();
    await expect(page.getByLabel('EMI debit account or credit card')).toBeVisible();

    // 10. Edit Account Type (move Bank -> Savings / Emergency) + clean 2-tier KPI cards
    await page.getByRole('button', { name: /Accounts/i }).first().click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('button', { name: /\+ Cash in Hand/i })).toBeVisible();
    await expect(page.getByText('Bank Accounts').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/finance-accounts-kpi-dark-v3531.png' });
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/finance-accounts-kpi-light-v3531.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));
    await page.getByRole('button', { name: 'Bank', exact: true }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /HDFC Bank/i }).filter({ hasText: '43,960' }).first().click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: 'Edit Type' }).click();
    await page.getByLabel('Account type for HDFC Bank').selectOption('savings');
    await page.getByRole('button', { name: 'Save Account' }).click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Savings', exact: true }).click();
    await page.waitForTimeout(200);
    await expect(page.getByRole('button', { name: /HDFC Bank/i }).first()).toBeVisible();

    // 11. Excess unallocated cash -> Allocate / Mark as Unallocated Fund + no contradictory /day left on Grocery
    await expect(page.getByText(/\/day left/i)).toHaveCount(0);
    await expect(page.getByText(/Excess .* not in buckets yet/i)).toBeVisible();
    await page.getByRole('button', { name: /Allocate \/ Mark/i }).click();
    await page.getByRole('button', { name: 'Mark as Unallocated Fund' }).click();
    await page.waitForTimeout(200);
    await expect(page.getByText(/Unallocated Fund:/i).first()).toBeVisible();
    await expect(page.getByText(/Fully Allocated/i)).toHaveCount(0);
    await page.screenshot({ path: 'test-results/finance-accounts-v3540.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('Meal Planner & Recipe Studio E2E (Desktop + Mobile 390×844 + /recipe.html CSP)', async ({ browser }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Chef Vignesh');
    await dismissWalkthroughIfOpen(page);

    // Navigate to Life Desk -> Shop -> Meals & Recipes
    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.waitForTimeout(300);
    // Dedicated Checklists tab renders cleanly WITHOUT Home & Shop duplicate pills
    await page.getByRole('button', { name: /^Checklists$/i }).first().click();
    await page.waitForTimeout(200);
    await expect(page.getByRole('button', { name: /Grocery & Pantry/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Reusable Checklists/i })).toHaveCount(0);
    await page.getByRole('button', { name: /Home & Shop|Shop/i }).first().click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('button', { name: /Reusable Checklists/i })).toHaveCount(0);
    await page.getByRole('button', { name: /Meals & Recipes/i }).click();
    await page.waitForTimeout(250);

    // Import a Reel caption recipe ($0 local parser)
    await page.getByRole('button', { name: /\+ Import|Import/i }).first().click();
    await page.locator('textarea').first().fill([
      'Chettinad Pepper Chicken by @madras.kitchen',
      'https://www.instagram.com/reel/ORBIT123/',
      'Serves 2',
      'Ingredients:',
      '- Chicken: 500 g',
      '- Black Pepper: 2 tbsp',
      '- Salt to taste',
      'Steps:',
      '1. Dry roast peppercorns for 2 min and grind coarsely.',
      '2. Simmer chicken in masala for 15 min until oil separates.',
    ].join('\n'));
    await page.getByRole('button', { name: /Parse Free/i }).click();
    // Auto-slides to Stage 2 ('2. Review Recipe') — input textarea hidden!
    await expect(page.getByRole('button', { name: /Edit Source/i })).toBeVisible();
    await page.getByRole('button', { name: /Save to Recipes Vault/i }).click();
    await page.waitForTimeout(250);

    // Verify Recipe card appears in Vault with NO IG button inside Vault
    await expect(page.getByText('Chettinad Pepper Chicken').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^IG$/i })).toHaveCount(0);

    // Open recipe card on Desktop -> detail opens BELOW the search bar & recipe cards!
    await page.getByText('Chettinad Pepper Chicken').first().click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('button', { name: /Start Cook Mode/i })).toBeVisible();
    const detailBox = await page.getByRole('button', { name: /Start Cook Mode/i }).boundingBox();
    const searchBox = await page.getByPlaceholder(/Search recipe/i).boundingBox();
    expect(detailBox && searchBox && detailBox.y > searchBox.y).toBe(true);

    // Dark screenshot of Vault with top detail panel
    await page.screenshot({ path: 'test-results/meals-vault-dark-v3550.png' });

    // Light screenshot
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/meals-vault-light-v3550.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));

    // Edit All ingredient/tweak & save
    await page.getByRole('button', { name: /Edit All/i }).click();
    await page.locator('input[required]').first().fill('Chettinad Pepper Chicken Roast');
    await page.getByRole('button', { name: /Save Recipe/i }).click();
    await page.waitForTimeout(200);
    await expect(page.getByText('Chettinad Pepper Chicken Roast').first()).toBeVisible();

    // Open Planner -> slot editor -> assign recipe -> verify Week Summary & Pantry Diff
    const mealsMain = page.getByRole('main');
    await mealsMain.getByRole('button', { name: 'Planner', exact: true }).click();
    await page.waitForTimeout(200);
    await mealsMain.getByRole('button', { name: /\+ Add meal/i }).first().click();
    await page.waitForTimeout(150);
    await page.getByText('Chettinad Pepper Chicken Roast').first().click();
    await page.getByRole('button', { name: /Save Meal/i }).click();
    await page.waitForTimeout(250);
    await expect(mealsMain.getByText('Chettinad Pepper Chicken Roast').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/meals-planner-dark-v3550.png' });

    // Switch to Cook Mode -> verify per-step circular timer
    await mealsMain.getByRole('button', { name: 'Cook', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(mealsMain.getByRole('button', { name: /^Start$/i }).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/meals-cook-dark-v3550.png' });

    // Switch to Share Studio -> verify theme switcher & offline link generation
    await mealsMain.getByRole('button', { name: 'Share', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(mealsMain.getByText(/Warm Paper/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/meals-share-dark-v3550.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Verify standalone zero-login /recipe.html CSP & offline hash rendering
    const viewerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const vPage = await viewerCtx.newPage();
    const viewerGuards = attachErrorGuards(vPage);
    const offlineJson = Buffer.from(
      JSON.stringify({
        name: 'Chettinad Pepper Chicken Roast',
        mealType: 'Dinner',
        diet: 'non-veg',
        cuisine: 'South Indian',
        prepMins: 10,
        cookMins: 15,
        servings: 2,
        rating: 5,
        ingredients: [{ n: 'Chicken', q: '500 g', qv: 500, qu: 'g', sc: true }],
        stepItems: [{ text: 'Simmer gently for 15 min', timerMins: 15 }],
        myTweaks: 'Extra curry leaves',
        creatorHandle: '@madras.kitchen',
      })
    )
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    await vPage.goto(`/recipe.html#j=${offlineJson}`, { waitUntil: 'domcontentloaded' });
    await expect(vPage.getByRole('heading', { name: 'Chettinad Pepper Chicken Roast' })).toBeVisible();
    await vPage.getByRole('button', { name: '2×' }).click();
    await expect(vPage.getByText('1000 g')).toBeVisible();
    await vPage.screenshot({ path: 'test-results/recipe-public-mobile-v3550.png' });
    expect(viewerGuards.cspViolations).toEqual([]);
    expect(viewerGuards.errors).toEqual([]);

    // Mobile 390×844 MealsStudio layout check (zero horizontal overflow, dedicated full-page detail)
    await vPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(vPage, 'Mobile Chef');
    await dismissWalkthroughIfOpen(vPage);
    await vPage.locator('nav').getByRole('button', { name: 'Life Desk' }).click();
    await vPage.waitForTimeout(250);
    await selectMobileTab(vPage, 'Life Desk tabs', /Home & Shop/i);
    await vPage.waitForTimeout(250);
    await vPage.getByRole('button', { name: /Meals/i }).first().click();
    await vPage.waitForTimeout(250);
    const overflow = await vPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
    await vPage.screenshot({ path: 'test-results/meals-mobile-v3550.png' });
    expect(viewerGuards.cspViolations).toEqual([]);
    expect(viewerGuards.errors).toEqual([]);
    await viewerCtx.close();
  });

  test('Media & Journal Cupboard E2E (Dashboard first, fixed left inspector, dates & records, Mobile 390×844)', async ({
    browser,
  }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Reader Vignesh');
    await dismissWalkthroughIfOpen(page);

    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Media & Journal/i }).first().click();
    await page.waitForTimeout(250);

    // Dashboard is the front tab
    await expect(page.getByText('Book Cupboard').first()).toBeVisible();
    await expect(page.getByText('Movies & Series').first()).toBeVisible();

    // Add a Book manually — verify Search & Add now uses automatic Books | Movies & Series | Manual tabs (no Open Lib/Big Book/TMDB picker!)
    await page.getByRole('button', { name: /Search & Add/i }).first().click();
    await expect(page.getByRole('button', { name: 'Books', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Movies & Series', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open Lib', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Big Book', exact: true })).toHaveCount(0);
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Manual', exact: true }).click();
    await page.getByPlaceholder('Title (any language)').fill('Ponniyin Selvan');
    await page.getByPlaceholder('Optional').fill('Kalki');
    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill('2026-12-01');
    await dateInputs.nth(1).fill('2026-12-10');
    await page.getByPlaceholder(/Where you got it/i).fill('Volume 1 hardcover finished!');
    await page.getByRole('button', { name: /\+ Add to Books with Record/i }).click();
    await page.waitForTimeout(250);

    // Compact Title Card Grid — full Quotes/Review/Records hidden until clicked!
    await expect(page.getByText('2026-12-01 → 2026-12-10')).toBeVisible();
    await expect(page.getByText(/My Review/i)).toHaveCount(0);
    await page.screenshot({ path: 'test-results/media-books-cards-light-check-v3770.png' });
    await page.getByRole('button', { name: /Ponniyin Selvan/i }).click();
    const bookDlg = page.getByRole('dialog', { name: 'Ponniyin Selvan' });
    await expect(bookDlg).toBeVisible();
    await expect(bookDlg.getByText('10d')).toBeVisible();
    await expect(bookDlg.getByText('Start Date')).toBeVisible();
    await expect(bookDlg.getByText('Complete Date')).toBeVisible();
    await bookDlg.getByRole('button', { name: 'Close details' }).click();

    // Add a Movie manually -> verify ONLY single "Watched Date" (no Start/Complete pair!)
    await page.getByRole('button', { name: /Add/i }).first().click();
    await page.getByRole('button', { name: 'Manual', exact: true }).click();
    await page.locator('select').first().selectOption('movie');
    await expect(page.getByText('Watched Date')).toBeVisible();
    await expect(page.getByText('Start Date')).toHaveCount(0);
    await page.getByPlaceholder('Title (any language)').fill('Interstellar');
    await page.getByRole('button', { name: /\+ Add to Movies & Series with Record/i }).click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /Interstellar/i }).click();
    const movDlg = page.getByRole('dialog', { name: 'Interstellar' });
    await expect(movDlg.getByText('Watched Date')).toBeVisible();
    await expect(movDlg.getByText('Start Date')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/media-movie-detail-v3770.png' });
    await movDlg.getByRole('button', { name: 'Close details' }).click();

    // Dashboard overview screenshot (nth(1) targets Media & Journal's Dashboard, not Life Desk's)
    await page.getByRole('button', { name: 'Dashboard', exact: true }).nth(1).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/media-dashboard-dark-v3560.png' });

    // Cupboard: verify fixed left inspector does NOT shift right column on click
    await page.getByRole('button', { name: /^Cupboard$/i }).first().click();
    await page.waitForTimeout(250);
    const cupboardBefore = await page.locator('.media-cupboard').first().boundingBox();
    await page.locator('.media-cb-slot').first().click();
    await page.waitForTimeout(350);
    const cupboardAfter = await page.locator('.media-cupboard').first().boundingBox();
    expect(cupboardBefore && cupboardAfter && Math.abs(cupboardBefore.x - cupboardAfter.x) < 1).toBe(true);
    expect(cupboardBefore && cupboardAfter && Math.abs(cupboardBefore.y - cupboardAfter.y) < 1).toBe(true);

    // Capture a new record from Left Inspector
    await page.getByRole('button', { name: /\+ Log Record/i }).first().click();
    await page.getByPlaceholder(/Chapter, episode/i).fill('Best Tamil classic read');
    await page.getByRole('button', { name: 'Save Record' }).click();
    await page.waitForTimeout(200);
    await expect(page.getByText('Best Tamil classic read')).toBeVisible();

    // Verify Quotes · What I Liked & My Review are separated + Edit Details works
    await expect(page.getByText(/Quotes · What I Liked/i)).toBeVisible();
    await expect(page.getByText(/My Review/i)).toBeVisible();
    await page.getByRole('button', { name: /^Edit$/i }).first().click();
    await expect(page.getByText(/Edit Book Details/i)).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.screenshot({ path: 'test-results/media-cupboard-dark-v3560.png' });

    // Verify Shelf Alignment toggle (Left -> Center -> Right)
    await page.getByRole('button', { name: 'Arrange Left' }).click();
    await page.waitForTimeout(150);
    const leftCls = await page.locator('.media-cubby-row').first().getAttribute('class');
    expect(leftCls || '').toContain('!justify-start');
    await page.screenshot({ path: 'test-results/media-cupboard-left-v3570.png' });
    await page.getByRole('button', { name: 'Arrange Center' }).click();

    // Light mode check
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/media-cupboard-light-v3560.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));

    // Share Studio check
    await page.getByRole('button', { name: /^Share$/i }).first().click();
    await page.waitForTimeout(250);
    await expect(page.getByText(/Pick Title \(Smart Filter\)/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/media-share-dark-v3560.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 zero-overflow check (3D Spines + Covers grid)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mobile Reader');
    await dismissWalkthroughIfOpen(mPage);
    await mPage.locator('nav').getByRole('button', { name: 'Life Desk' }).click();
    await mPage.waitForTimeout(250);
    await selectMobileTab(mPage, 'Life Desk tabs', /Media & Journal/i);
    await mPage.waitForTimeout(200);
    await mPage.getByRole('button', { name: 'Add title' }).click();
    await mPage.getByRole('button', { name: 'Manual', exact: true }).click();
    await mPage.getByPlaceholder('Title (any language)').fill('Atomic Habits');
    await mPage.getByRole('button', { name: /\+ Add to Books with Record/i }).click();
    await mPage.waitForTimeout(200);
    await mPage.getByRole('button', { name: 'Shelf', exact: true }).click();
    await mPage.waitForTimeout(250);
    const overflowSpines = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowSpines).toBe(false);
    await mPage.getByLabel('Mobile shelf view').selectOption('covers');
    await mPage.waitForTimeout(250);
    const overflowCovers = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflowCovers).toBe(false);
    await mPage.screenshot({ path: 'test-results/media-mobile-v3560.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('Arcade cross-device upgrade (Snake, Tetris Hold/Next, 2048 Undo/5x5, Memory 3D modes) on Desktop & Mobile', async ({ browser }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Arcade Tester');
    await dismissWalkthroughIfOpen(page);

    await page.locator('aside').getByRole('button', { name: /^Arcade/i }).first().click();
    await page.waitForTimeout(350);
    await expect(page.getByRole('button', { name: /Mute Arcade sound/i })).toBeVisible();
    await expect(page.getByText('Snake Xenzia').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/arcade-snake-desk-v3590.png' });

    // Tetris
    await page.getByRole('button', { name: 'Tetris', exact: true }).first().click();
    await page.waitForTimeout(220);
    await expect(page.getByText('Hold (C)', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/arcade-tetris-desk-v3590.png' });

    // 2048
    await page.getByRole('button', { name: '2048', exact: true }).first().click();
    await page.waitForTimeout(220);
    await expect(page.getByRole('button', { name: '5×5', exact: true })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/arcade-2048-desk-v3590.png' });

    // Memory Match
    await page.getByRole('button', { name: 'Memory Match', exact: true }).first().click();
    await page.waitForTimeout(220);
    await expect(page.getByRole('button', { name: '4×5', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Peek cards once' }).click();
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/arcade-memory-desk-v3590.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 zero-overflow across Tetris & Memory
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Gamer');
    await dismissWalkthroughIfOpen(mPage);
    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /Arcade/i }).click();
    await mPage.waitForTimeout(300);
    await selectMobileTab(mPage, 'Arcade games', /^Tetris$/i);
    await mPage.waitForTimeout(250);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/arcade-tetris-mob-v3590.png' });
    await selectMobileTab(mPage, 'Arcade games', /^Memory$/i);
    await mPage.waitForTimeout(220);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/arcade-memory-mob-v3590.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('App Settings & ORBIS AI redesign (Light mode, 8 fonts, 1-icon text size cycle, i About under Advanced)', async ({ browser }) => {
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await mobCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Vignesh R');
    await dismissWalkthroughIfOpen(page);

    // Open App Settings directly via Mobile More sheet (exact real-user flow)
    await page.locator('nav').getByRole('button', { name: 'More' }).click();
    const moreDlg = page.getByRole('dialog', { name: 'More' });
    await expect(moreDlg).toBeVisible();
    await moreDlg.getByRole('button', { name: /App Settings|Settings/i }).first().click();
    const dlg = page.getByRole('dialog', { name: 'App Settings' });
    await expect(dlg).toBeVisible();
    await dlg.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await page.waitForTimeout(150);

    // Verify 1-icon text size cycles S -> M -> L -> S
    const sizeBtn = dlg.getByRole('button', { name: /Text size/i });
    await expect(sizeBtn).toContainText('M');
    await sizeBtn.click();
    await expect(sizeBtn).toContainText('L');
    await sizeBtn.click();
    await expect(sizeBtn).toContainText('S');

    // Verify 8 font options present
    const fontOptCount = await dlg.getByLabel('Font style').locator('option').count();
    expect(fontOptCount).toBe(8);

    // Verify About is hidden until Advanced Settings -> i About clicked
    await expect(dlg.getByText(/privacy-first personal OS/i)).toBeHidden();
    await page.screenshot({ path: 'test-results/settings-general-mob-light-v3600.png' });

    await dlg.getByRole('button', { name: 'Advanced Settings' }).click();
    await dlg.getByRole('button', { name: /About Orbit Hub/i }).click();
    await expect(dlg.getByText(/privacy-first personal OS/i)).toBeVisible();

    // Switch to ORBIS AI tab -> verify live brain card + strictly brain-contextual Advanced Settings
    await dlg.getByRole('button', { name: /ORBIS AI/i }).click();
    await page.waitForTimeout(200);
    await expect(dlg.getByText('Core Brain')).toBeVisible();
    await expect(dlg.getByText('Voice Replies')).toBeVisible();
    await dlg.getByRole('button', { name: /Advanced Settings/i }).click();
    await page.waitForTimeout(180);
    // Core brain must NOT show Gemini API Key or Local GPU WebGPU downloader!
    await expect(dlg.getByLabel('Gemini API key')).toHaveCount(0);
    await expect(dlg.getByText('Local GPU Model (WebGPU)')).toHaveCount(0);
    await expect(dlg.getByLabel('Voice speed')).toBeVisible();
    await page.screenshot({ path: 'test-results/orbis-core-mob-light-v3720.png' });

    // Switch to Local GPU -> shows WebGPU model cards, hides Gemini API key
    await dlg.getByRole('button', { name: /Local GPU/i }).click();
    await page.waitForTimeout(200);
    await expect(dlg.getByText('Local GPU Model (WebGPU)')).toBeVisible();
    await expect(dlg.getByLabel('Gemini API key')).toHaveCount(0);

    // Switch to Gemini -> shows Gemini API key, hides Local GPU model cards
    await dlg.getByRole('button', { name: /Gemini/i }).first().click();
    await page.waitForTimeout(200);
    await expect(dlg.getByLabel('Gemini API key')).toBeVisible();
    await expect(dlg.getByText('Local GPU Model (WebGPU)')).toHaveCount(0);
    await page.screenshot({ path: 'test-results/orbis-gemini-mob-light-v3720.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await mobCtx.close();
  });

  test('Walkthrough Step 7 personalize + Tabs & Apps show/hide and reorder (Desktop & Mobile)', async ({ browser }) => {
    // Desktop: Complete full walkthrough through Step 7 ("What would you like to access?")
    const deskCtx = await browser.newContext({ viewport: { width: 1280, height: 820 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Custom User');

    const tour = page.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
    await expect(tour).toBeVisible();
    await tour.getByRole('button', { name: 'Go to step 7' }).click();
    await expect(tour.getByText('What would you like to access?')).toBeVisible();
    await expect(tour.getByText(/Profile → App Settings → Advanced Settings → Tabs & Apps/i)).toBeVisible();

    // Pick Essentials preset (Finances + Life Desk only), then finish
    await tour.getByRole('button', { name: /Essentials/i }).click();
    await page.screenshot({ path: 'test-results/walkthrough-personalize-desk-v3610.png' });
    await tour.getByRole('button', { name: 'Save & Start Orbit' }).click();
    await expect(tour).toBeHidden();

    // Sidebar + Hub should show Finances & Life Desk, and hide Arcade / Community / Habits
    const sidebar = page.locator('aside');
    await expect(sidebar.getByRole('button', { name: 'Finances' })).toBeVisible();
    await expect(sidebar.getByRole('button', { name: 'Life Desk' })).toBeVisible();
    await expect(sidebar.getByRole('button', { name: 'Arcade' })).toHaveCount(0);
    await expect(sidebar.getByRole('button', { name: 'Community' })).toHaveCount(0);

    // Open App Settings -> Advanced Settings -> Tabs & Apps, verify "4 hidden" pill, re-enable Arcade & hide a Finance tab
    await page.locator('header').getByRole('button', { name: /Custom User/i }).click();
    await page.getByRole('button', { name: /App Settings|Settings/i }).first().click();
    const dlg = page.getByRole('dialog', { name: 'App Settings' });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('button', { name: /Tabs & Apps/i })).toHaveCount(0);
    await dlg.getByRole('button', { name: /Advanced Settings/i }).click();
    await dlg.getByRole('button', { name: /Tabs & Apps/i }).click();
    await expect(dlg.getByText('4 hidden').first()).toBeVisible();
    await dlg.getByRole('switch', { name: 'Show Arcade' }).click();
    await page.waitForTimeout(150);
    await expect(sidebar.getByRole('button', { name: 'Arcade' })).toBeVisible();
    await page.screenshot({ path: 'test-results/settings-tabs-desk-v3610.png' });

    // Switch to Finances section, hide Splits, confirm visible count updates to 8/9
    await dlg.getByRole('button', { name: /Finances/i }).first().click();
    await dlg.getByRole('switch', { name: 'Hide Splits' }).click();
    await expect(dlg.getByText('8/9')).toBeVisible();
    await dlg.getByRole('button', { name: 'Close Settings' }).click();

    await sidebar.getByRole('button', { name: 'Finances' }).click();
    await page.waitForTimeout(200);
    await expect(page.getByRole('button', { name: 'Splits', exact: true })).toHaveCount(0);

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 Light Mode check for Step 7 + Tabs & Apps editor
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Custom');
    const mTour = mPage.getByRole('dialog', { name: 'Orbit Hub App Walkthrough' });
    await mTour.getByRole('button', { name: 'Go to step 7' }).click();
    await expect(mTour.getByText('What would you like to access?')).toBeVisible();
    await mPage.screenshot({ path: 'test-results/walkthrough-personalize-mob-v3610.png' });
    await mTour.getByRole('button', { name: /Personal Life Desk/i }).click();
    await mTour.getByRole('button', { name: 'Save & Start Orbit' }).click();
    await mPage.waitForTimeout(200);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);

    // Open App Settings via More -> Switch Light -> Expand Advanced Settings -> Tabs & Apps
    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /App Settings/i }).click();
    const mDlg = mPage.getByRole('dialog', { name: 'App Settings' });
    await mDlg.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await mDlg.getByRole('button', { name: /Advanced Settings/i }).click();
    await mDlg.getByRole('button', { name: /Tabs & Apps/i }).click();
    await expect(mDlg.getByRole('button', { name: /Drag to reorder/i }).first()).toBeVisible();
    await mPage.waitForTimeout(180);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/settings-tabs-drag-mob-light-v3740.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('Habits & Fitness Home-first + Cardio/HIIT + Organised Stats works on Desktop & Mobile 390x844', async ({
    browser,
  }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Gym Tester');
    await dismissWalkthroughIfOpen(page);

    await page.locator('aside').getByRole('button', { name: /^Habits & Fitness/i }).first().click();
    await page.waitForTimeout(300);

    // Confirm Home tab is first & default, zero Hevy/CalTrack copy
    const firstTabText = await page.locator('main button:visible').first().innerText();
    expect(firstTabText.trim()).toBe('Home');
    expect(await page.locator('body').innerText()).not.toMatch(/Hevy|CalTrack/i);

    await page.getByRole('button', { name: 'Gym', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(page.getByText('Weekly routine')).toBeVisible();
    await expect(page.getByText('Gym Tools')).toBeVisible();
    await expect(page.getByRole('button', { name: /Edit Days/i })).toBeVisible();

    // Default collapsed exercises + NO Top PRs + NO Community presets inside Gym
    await expect(page.getByRole('button', { name: 'Expand routine exercises' })).toBeVisible();
    await expect(page.getByText('Top PRs')).toHaveCount(0);
    await expect(page.getByText('Community presets')).toHaveCount(0);
    await expect(page.getByText('No weight logged yet')).toBeVisible();

    // Minimal Light Mode Gym screenshot (collapsed exercises + minimal Body Weight + clean All splits)
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/habits-gym-desk-light-v3740.png' });

    // Top-of-screen W·N·D·F set types guide inside Gym Tools
    await page.getByRole('button', { name: 'Set types W N D F guide' }).click();
    const wndfBanner = page.getByRole('status', { name: 'Set types W N D F' });
    await expect(wndfBanner).toBeVisible();
    await expect(wndfBanner.getByText('Warmup', { exact: true })).toBeVisible();
    await expect(wndfBanner.getByText('Failure', { exact: true })).toBeVisible();
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/habits-wndf-desk-light-v3740.png' });
    await wndfBanner.getByRole('button', { name: 'Close set types guide' }).click();
    await page.evaluate(() => document.documentElement.classList.remove('light'));
    await page.waitForTimeout(250);

    // Switch to Mon (Push Day) so Bench Press assertions stay deterministic every day of the week
    await page.getByRole('button', { name: /^Mon\s*Push/i }).click();
    await page.waitForTimeout(180);
    // Expand routine exercises -> confirm drag grip handle exists (no arrows!)
    await page.getByRole('button', { name: 'Expand routine exercises' }).click();
    await expect(page.getByRole('button', { name: 'Drag to reorder Bench Press' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Move Bench Press up' })).toHaveCount(0);

    // Expandable All Splits row previews exercises inline
    await page.getByRole('button', { name: /Push Day.*Mon \/ Thu/i }).click();
    await expect(page.getByRole('button', { name: /Load for /i })).toBeVisible();

    // Edit Days sheet lets you expand a day and jump to Add / Edit Exercises
    await page.getByRole('button', { name: /Edit Days/i }).click();
    const schedDlg = page.getByRole('dialog', { name: 'Edit Weekly Routine' });
    await expect(schedDlg).toBeVisible();
    await schedDlg.getByRole('button', { name: 'Toggle Tue exercises' }).click();
    await expect(schedDlg.getByRole('button', { name: /Add \/ Edit Exercises for Tue/i })).toBeVisible();
    await page.getByRole('button', { name: 'Close modal' }).click();

    // Open Plate Calculator
    await page.getByRole('button', { name: 'Barbell plate calculator' }).click();
    await expect(page.getByRole('dialog', { name: 'Barbell Plate Calculator' })).toBeVisible();
    await page.getByRole('button', { name: '100 kg' }).click();
    await expect(page.getByText('40 kg / side')).toBeVisible();
    await page.getByRole('button', { name: 'Close modal' }).click();

    // Open Add Exercise -> confirm Cardio & HIIT categories + zero "DB"/"Database" copy -> add Manual exercise
    await page.getByRole('button', { name: /\+ Add Exercise|Add Exercise/i }).click();
    const picker = page.getByRole('dialog', { name: 'Add Exercise' });
    await expect(picker).toBeVisible();
    const pickerText = await picker.innerText();
    expect(pickerText).not.toMatch(/\bDB\b|Database/i);
    await picker.getByRole('button', { name: 'HIIT', exact: true }).click();
    await expect(picker.getByText('Burpees')).toBeVisible();
    await picker.getByRole('button', { name: 'Cardio', exact: true }).click();
    await expect(picker.getByText(/Rowing Machine/i)).toBeVisible();
    await picker.getByRole('button', { name: /Add Manual/i }).click();
    await picker.getByLabel('Manual exercise name').fill('Cable Bulgarian Split Squat');
    await picker.getByLabel('Manual exercise muscle group').selectOption('Quads');
    await picker.getByRole('button', { name: /Add Exercise Manually/i }).click();
    await expect(page.getByText('Cable Bulgarian Split Squat', { exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/habits-manual-ex-desk-v3660.png' });

    // Start Live Workout, enter weight, check set -> Rest Dock pops -> Finish
    const startBtn = page.getByRole('button', { name: /Start Workout/i });
    if (await startBtn.isVisible()) {
      await startBtn.click();
      await page.waitForTimeout(200);
      const kgInputs = page.locator('input[aria-label$=" kg"]');
      await kgInputs.first().fill('60');
      await page.locator('button[aria-label="Mark set 1 done"]').first().click();
      await expect(page.getByText('Rest').first()).toBeVisible();
      await page.screenshot({ path: 'test-results/habits-live-desk-v3640.png' });
      await page.getByRole('button', { name: /Finish/i }).click();
      await page.waitForTimeout(250);
    }

    // Log body weight via the Edit icon -> Body Weight & History sheet!
    await page.getByRole('button', { name: 'Edit body weight' }).click();
    const bwDlg = page.getByRole('dialog', { name: 'Body Weight & History' });
    await expect(bwDlg).toBeVisible();
    await bwDlg.getByPlaceholder('kg', { exact: true }).fill('74.5');
    await bwDlg.getByRole('button', { name: 'Log Weight' }).click();
    await page.waitForTimeout(180);
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/habits-bodyweight-sheet-light-v3740.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));
    await page.getByRole('button', { name: 'Close modal' }).click();
    await expect(page.getByText(/Last logged/i)).toBeVisible();
    await expect(page.getByText('Today', { exact: true }).first()).toBeVisible();

    // Edit an exercise inside the active day card
    await page.getByRole('button', { name: 'Edit Bench Press' }).first().click();
    const editExDlg = page.getByRole('dialog', { name: 'Edit Exercise' });
    await expect(editExDlg).toBeVisible();
    await editExDlg.getByLabel('Edit exercise target sets').fill('5');
    await editExDlg.getByRole('button', { name: 'Save Exercise' }).click();
    await page.waitForTimeout(150);

    // Verify Calendar icon in Gym opens Life Desk -> Calendar directly!
    await page.getByRole('button', { name: 'Open Life Desk Calendar' }).click();
    await page.waitForTimeout(300);
    await expect(page.getByText('Day Photo Quadrant')).toBeVisible();
    // Return to Habits -> Stats for export & plan checks
    await page.locator('aside').getByRole('button', { name: /^Habits & Fitness/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Stats', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('button', { name: 'Overview', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Strength', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cardio', exact: true })).toBeVisible();
    await expect(page.getByText('Goals vs Plan vs Achieved')).toBeVisible();
    await expect(page.getByText('Consistency Score')).toBeVisible();
    await expect(page.getByText('Muscle Recovery Readiness')).toBeVisible();

    // Open Export popover under Stats -> confirm Gym CSV, Diet CSV, Body & Runs CSV, Full JSON
    await page.getByRole('button', { name: 'Export fitness data' }).click();
    const exportMenu = page.getByRole('menu', { name: 'Export gym and diet menu' });
    await expect(exportMenu).toBeVisible();
    await expect(exportMenu.getByText('Gym Workouts (CSV)')).toBeVisible();
    await expect(exportMenu.getByText('Diet & Water (CSV)')).toBeVisible();
    await expect(exportMenu.getByText('Body & Runs (CSV)')).toBeVisible();
    await expect(exportMenu.getByText('Full Bundle (JSON)')).toBeVisible();
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/stats-export-desk-light-v3710.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));
    const [gymDl] = await Promise.all([
      page.waitForEvent('download'),
      exportMenu.getByRole('menuitem', { name: /Gym Workouts \(CSV\)/i }).click(),
    ]);
    expect(gymDl.suggestedFilename()).toMatch(/^orbit-gym-workouts-.*\.csv$/);

    // Open Plan Architect -> pick Fat Loss -> Generate Smart Plan -> AUTO-TRANSITIONS to Stage 2 (Plan & Edit)!
    await page.getByRole('button', { name: /Devise Plan/i }).click();
    const architect = page.getByRole('dialog', { name: 'Devise & Edit Fitness Plan' });
    await expect(architect).toBeVisible();
    await architect.getByLabel('Current weight kg').fill('74.5');
    await architect.getByLabel('Goal weight kg').fill('71');
    await architect.getByLabel('Height cm').fill('176');
    await architect.getByRole('button', { name: /Generate Smart Plan/i }).click();
    // Confirm Stage 2 opens cleanly WITHOUT Setup inputs stacked above!
    await expect(architect.getByText('Your generated plan')).toBeVisible();
    await expect(architect.getByLabel('Current weight kg')).toHaveCount(0);
    await architect.getByLabel('Plan weekly workouts').fill('5');
    await architect.getByLabel('Plan weekly run km').fill('18');
    await page.evaluate(() => document.documentElement.classList.add('light'));
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/plan-architect-desk-light-v3720.png' });
    await page.evaluate(() => document.documentElement.classList.remove('light'));
    await architect.getByRole('button', { name: /Save Editable Plan/i }).click();
    await page.waitForTimeout(250);
    await expect(page.getByText('Custom Plan')).toBeVisible();
    await expect(page.getByRole('cell', { name: '5 /wk' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '18 km' })).toBeVisible();
    await expect(page.getByText('Healthy')).toBeVisible();

    // Log Today's daily wellness & verify Achieved updates live
    await page.getByRole('button', { name: /Log Today/i }).click();
    await page.getByLabel('Steps today').fill('8400');
    await page.getByLabel('Protein grams today').fill('142');
    await page.getByRole('button', { name: 'Save Today' }).click();
    await page.waitForTimeout(220);
    await expect(page.getByRole('cell', { name: '8,400' })).toBeVisible();
    await expect(page.getByRole('cell', { name: '142 g' })).toBeVisible();
    await page.screenshot({ path: 'test-results/habits-goals-plan-desk-dark-v3650.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 Dark + Light verification
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Gym');
    await dismissWalkthroughIfOpen(mPage);

    await mPage.locator('nav').getByRole('button', { name: 'Habits' }).click();
    await mPage.waitForTimeout(250);
    await selectMobileTab(mPage, 'Habits tabs', /^Gym$/i);
    await mPage.waitForTimeout(250);
    await expect(mPage.getByText('Weekly routine')).toBeVisible();
    await expect(mPage.getByRole('button', { name: 'Expand routine exercises' })).toBeVisible();
    await expect(mPage.getByRole('button', { name: 'Barbell plate calculator' })).toBeVisible();
    await expect(mPage.getByRole('button', { name: 'Set types W N D F guide' })).toBeVisible();
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/habits-gym-mob-dark-v3740.png' });

    const mobStart = mPage.getByRole('button', { name: /Start Workout/i });
    if (await mobStart.isVisible()) {
      await mobStart.click();
      await mPage.waitForTimeout(200);
      await mPage.locator('button[aria-label="Mark set 1 done"]').first().click();
      await mPage.waitForTimeout(150);
      expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
      await mPage.screenshot({ path: 'test-results/habits-live-mob-dark-v3640.png' });
      await mPage.getByRole('button', { name: 'Discard workout' }).click();
    }

    // Switch to Light mode via More -> App Settings and check Analytics on Mobile 390×844
    await selectMobileTab(mPage, 'Habits tabs', /^Stats$/i);
    await mPage.waitForTimeout(250);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /App Settings/i }).click();
    const mSet = mPage.getByRole('dialog', { name: 'App Settings' });
    await mSet.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await mSet.getByRole('button', { name: 'Close Settings' }).click();
    await mPage.waitForTimeout(240);
    await expect(mPage.getByText('Goals vs Plan vs Achieved')).toBeVisible();
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/habits-goals-plan-mob-light-v3650.png' });

    // Verify Plan Architect AI engine switcher (Smart | Gemini AI | Local AI) + zero mobile overflow
    await mPage.getByRole('button', { name: /Devise Plan/i }).click();
    const mArch = mPage.getByRole('dialog', { name: 'Devise & Edit Fitness Plan' });
    await expect(mArch.getByRole('button', { name: 'Gemini AI' })).toBeVisible();
    await expect(mArch.getByRole('button', { name: 'Local AI' })).toBeVisible();
    await mArch.getByRole('button', { name: 'Gemini AI' }).click();
    await expect(mArch.getByLabel('AI plan preferences')).toBeVisible();
    await mPage.waitForTimeout(180);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/habits-plan-ai-mob-light-v3660.png' });
    await mArch.getByRole('button', { name: 'Smart', exact: true }).click();
    await mArch.getByRole('button', { name: /Generate Smart Plan/i }).click();
    await expect(mArch.getByText('Your generated plan')).toBeVisible();
    await mPage.waitForTimeout(260);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/plan-architect-mob-light-v3720.png' });
    await mArch.getByRole('button', { name: /Edit Inputs/i }).click();
    await expect(mArch.getByText('Choose your goal')).toBeVisible();
    await mArch.getByRole('button', { name: 'Close modal' }).click();

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('Diet tab + Notification Bell + Gemini Token Usage Ring + Rich Motion on Desktop & Mobile 390x844', async ({
    browser,
  }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Diet Tester');
    await dismissWalkthroughIfOpen(page);

    // Top bar Notification Bell popover
    const bellBtn = page.getByRole('button', { name: /^Notifications/i });
    await expect(bellBtn).toBeVisible();
    await bellBtn.click();
    const bellDlg = page.getByRole('dialog', { name: 'Notification Center' });
    await expect(bellDlg).toBeVisible();
    await bellDlg.getByRole('button', { name: /Send Test Alert/i }).click();
    await expect(bellDlg.getByText('Notifications Active')).toBeVisible();
    await bellDlg.getByRole('button', { name: 'Close notifications' }).click();

    // Top bar Gemini AI Token Usage Circle popover
    const ringBtn = page.getByRole('button', { name: /Gemini AI token usage/i });
    await expect(ringBtn).toBeVisible();
    await ringBtn.click();
    const ringDlg = page.getByRole('dialog', { name: 'Gemini AI Token Usage' });
    await expect(ringDlg).toBeVisible();
    await expect(ringDlg.getByText('Breakdown Today')).toBeVisible();
    await page.waitForTimeout(260);
    await page.screenshot({ path: 'test-results/gemini-ring-desk-dark-v3670.png' });
    await ringDlg.getByRole('button', { name: 'Close token usage' }).click();

    // Open Habits -> Diet
    await page.locator('aside').getByRole('button', { name: /^Habits & Fitness/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Diet', exact: true }).first().click();
    await page.waitForTimeout(300);
    await expect(page.getByText('kcal remaining')).toBeVisible();
    await expect(page.getByText('Quick Re-Log')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Scan meal photo' })).toBeVisible();
    // Verify Micros button aligns flush with Water cup strip
    const cupBox = await page.getByRole('button', { name: 'Water cup 8' }).boundingBox();
    const microsBox = await page.getByRole('button', { name: 'Micros', exact: true }).boundingBox();
    expect(cupBox && microsBox && Math.abs(cupBox.y - microsBox.y) < 2).toBe(true);

    // Fill water cup & add a meal via Log Food -> Reuse History -> verify totals update live!
    await page.getByRole('button', { name: 'Water cup 4' }).click();
    await page.getByRole('button', { name: 'Log Food' }).click();
    const dietAddDlg = page.getByRole('dialog', { name: /Log Food/i });
    await dietAddDlg.getByRole('button', { name: 'Reuse History' }).click();
    await dietAddDlg.getByRole('button', { name: 'Quick add Grilled Chicken Rice Bowl' }).click();
    await page.waitForTimeout(250);
    await expect(page.getByText('620 kcal · 48g P').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/caltrack-diet-desk-dark-v3710.png' });

    // Confirm Stats -> Goals vs Plan vs Achieved auto-received the 620 kcal & 48g protein!
    await page.getByRole('button', { name: 'Stats', exact: true }).click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('cell', { name: '620 kcal' })).toBeVisible();
    // Capture Light Mode Desktop Diet
    await page.getByRole('button', { name: 'Diet', exact: true }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(250);
    expect(await page.locator('body').innerText()).not.toMatch(/CalTrack|Hevy/i);
    await page.screenshot({ path: 'test-results/diet-desk-light-v3710.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 Light Mode check (zero overflow!)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Diet');
    await dismissWalkthroughIfOpen(mPage);

    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /App Settings/i }).click();
    const mSet = mPage.getByRole('dialog', { name: 'App Settings' });
    await mSet.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await mSet.getByRole('button', { name: 'Close Settings' }).click();

    await mPage.locator('nav').getByRole('button', { name: 'Habits' }).click();
    await mPage.waitForTimeout(250);
    await selectMobileTab(mPage, 'Habits tabs', /^Diet$/i);
    await mPage.waitForTimeout(300);
    await expect(mPage.getByText('kcal remaining')).toBeVisible();
    await mPage.getByRole('button', { name: 'Water cup 5' }).click();
    await mPage.waitForTimeout(180);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/diet-mob-light-v3710.png' });

    // Open Gemini Ring popover on Mobile 390x844
    await mPage.getByRole('button', { name: /Gemini AI token usage/i }).click();
    await expect(mPage.getByRole('dialog', { name: 'Gemini AI Token Usage' })).toBeVisible();
    await mPage.waitForTimeout(260);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/gemini-ring-mob-light-v3670.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('Diet Reuse + AI Re-check/Calibration + Calendar Layer Toggles & Photo Quadrant (Desktop & Mobile)', async ({
    browser,
  }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Quad Tester');
    await dismissWalkthroughIfOpen(page);

    // 1. Habits -> Diet -> Log Food -> AI & Smart tab -> Re-check & Calibrate using recipe name & ingredients
    await page.locator('aside').getByRole('button', { name: /^Habits & Fitness/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Diet', exact: true }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Log Food' }).click();
    const dlg = page.getByRole('dialog', { name: /Log Food/i });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'AI & Smart' })).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Reuse History' })).toBeVisible();
    await expect(dlg.getByRole('button', { name: 'Manual', exact: true })).toBeVisible();

    await dlg.getByLabel('Meal or recipe name').fill('Idli with Sambar');
    await dlg.getByLabel('Ingredients and prep notes').fill('3 idli, 1 sambar, 1 tbsp coconut chutney');
    await dlg.getByRole('button', { name: /Re-check & Calibrate/i }).click();
    await page.waitForTimeout(260);
    // Automatically slid to Stage 2 ('review')!
    await expect(dlg.getByRole('button', { name: /Edit photo \/ ingredients/i })).toBeVisible();
    // Macros auto-filled from recipe + ingredients (3*58 + 120 + 48 = 342 kcal)
    await expect(dlg.getByLabel('Calories per serving')).toHaveValue('342');
    await expect(dlg.getByText(/Offline check matched/i)).toBeVisible();
    // Amend quantity -> macros scale live (2 * 342 = 684 kcal)
    await dlg.getByRole('button', { name: '2×', exact: true }).click();
    await expect(dlg.getByText('684 kcal')).toBeVisible();
    await dlg.getByLabel(/Save \/ update calibrated recipe/i).check();
    await page.waitForTimeout(180);
    await page.screenshot({ path: 'test-results/caltrack-ai-calibrate-desk-v3680.png' });
    await dlg.getByRole('button', { name: /Add 2× to Daily Log/i }).click();
    await page.waitForTimeout(250);
    await expect(page.getByText('Idli with Sambar').first()).toBeVisible();

    // 2. Open Reuse History -> pick Idli with Sambar -> amend quantity to 3 -> verify 3 * 342 = 1026 kcal live!
    await page.getByRole('button', { name: 'Log Food' }).click();
    const reuseDlg = page.getByRole('dialog', { name: /Log Food/i });
    await reuseDlg.getByRole('button', { name: 'Reuse History' }).click();
    await reuseDlg.getByLabel('Search reusable meals').fill('Idli with Sambar');
    await reuseDlg.getByRole('button', { name: 'Reuse and scale Idli with Sambar' }).click();
    await expect(reuseDlg.getByText(/Reusing/i)).toBeVisible();
    await reuseDlg.getByRole('button', { name: '3×', exact: true }).click();
    await expect(reuseDlg.getByText('1026 kcal')).toBeVisible();
    await reuseDlg.getByRole('button', { name: 'Close diet modal' }).click();

    // 3. Edit an existing logged meal directly -> verify edit sheet opens with saved ingredients
    await page.getByRole('button', { name: 'Edit meal Idli with Sambar' }).first().click();
    const editDlg = page.getByRole('dialog', { name: 'Edit & AI Calibrate Meal' });
    await expect(editDlg).toBeVisible();
    await expect(editDlg.getByLabel('Ingredients and prep notes')).toHaveValue(/coconut chutney/i);
    await editDlg.getByRole('button', { name: 'Close diet modal' }).click();

    // 4. Life Desk -> Calendar -> Shashti / Birthdays / Diet / Workout toggles & 2x2 Day Photo Quadrant
    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Calendar/i }).first().click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('button', { name: 'Shashti', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Birthdays', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Diet', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Workout', exact: true })).toBeVisible();
    await expect(page.getByText('Day Photo Quadrant')).toBeVisible();
    await expect(page.getByText('Morning', { exact: true })).toBeVisible();
    await expect(page.getByText('Lunch', { exact: true })).toBeVisible();
    await expect(page.getByText('Diet / Dinner', { exact: true })).toBeVisible();

    // Load Shashti & Festivals + Art via clean ⋯ Calendar actions menu -> verify toggle hides/shows it
    await page.getByRole('button', { name: 'Calendar actions' }).click();
    await expect(page.getByRole('menu', { name: 'Calendar actions menu' })).toBeVisible();
    await page.getByRole('button', { name: /Shashti & Festivals \+ Art/i }).click();
    await page.waitForTimeout(250);
    await expect(page.getByRole('button', { name: 'Events & Bills', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Shashti', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Shashti', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'Events & Bills', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Events & Bills', exact: true })).toHaveAttribute('aria-pressed', 'false');

    // Reload and verify Calendar layer filters remain persisted!
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Calendar/i }).first().click();
    await page.waitForTimeout(300);
    await expect(page.getByRole('button', { name: 'Shashti', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Events & Bills', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await page.screenshot({ path: 'test-results/calendar-persisted-v3750.png' });

    // Restore both ON before continuing
    await page.getByRole('button', { name: 'Shashti', exact: true }).click();
    await page.getByRole('button', { name: 'Events & Bills', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Shashti', exact: true })).toHaveAttribute('aria-pressed', 'true');
    // Collapsible Quick Add drawer opens cleanly with photo attachment control!
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('Quick Add Reminder')).toBeVisible();
    await expect(page.getByLabel('Attach photo')).toBeVisible();
    await page.getByRole('button', { name: 'Close reminder form' }).click();
    await page.screenshot({ path: 'test-results/calendar-quadrant-desk-dark-v3690.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390x844 Light Mode check on Hub Home + Calendar Quadrant (all 5 weeks compact above fold!)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Quad');
    await dismissWalkthroughIfOpen(mPage);

    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /App Settings/i }).click();
    const mSet = mPage.getByRole('dialog', { name: 'App Settings' });
    await mSet.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await mSet.getByRole('button', { name: 'Close Settings' }).click();
    await mPage.waitForTimeout(200);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/hub-mob-light-v3750.png' });

    await mPage.locator('nav').getByRole('button', { name: 'Life Desk' }).click();
    await mPage.waitForTimeout(250);
    await selectMobileTab(mPage, 'Life Desk tabs', /Calendar & Reminders/i);
    await mPage.waitForTimeout(300);
    await mPage.getByRole('button', { name: 'Calendar actions' }).click();
    await mPage.getByRole('button', { name: /Shashti & Festivals \+ Art/i }).click();
    await mPage.waitForTimeout(250);
    await expect(mPage.getByText('Day Photo Quadrant')).toBeVisible();
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/calendar-quadrant-mob-light-v3690.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('Itemized Bill Notes + Paste Text + Grocery Sync + Bucket Usage Account Filters (Desktop & Mobile)', async ({
    browser,
  }) => {
    const deskCtx = await browser.newContext({ viewport: { width: 1366, height: 860 } });
    const page = await deskCtx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'Bill Tester');
    await dismissWalkthroughIfOpen(page);

    // 1. Open Finances once so :finance record exists, then seed 2 accounts & 4 realistic buckets into IndexedDB
    await page.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page.waitForTimeout(350);
    await page.evaluate(async () => {
      const req = indexedDB.open('orbit_hub_db', 1);
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const tx = db.transaction(['microApps', 'settings'], 'readwrite');
      const store = tx.objectStore('microApps');
      const settings = tx.objectStore('settings');
      const activeId = await new Promise<string | undefined>((res, rej) => {
        const g = settings.get('activeProfileId');
        g.onsuccess = () => res(g.result as string | undefined);
        g.onerror = () => rej(g.error);
      });
      const profiles = await new Promise<Array<{ id: string }> | undefined>((res, rej) => {
        const g = settings.get('profiles');
        g.onsuccess = () => res(g.result as Array<{ id: string }> | undefined);
        g.onerror = () => rej(g.error);
      });
      const pid = activeId || profiles?.[0]?.id;
      const nowIso = new Date().toISOString();
      const ym = nowIso.slice(0, 7);
      const seedPayload = {
        version: 3,
        currency: 'INR',
        customCategories: ['Food', 'Bills', 'Entertainment', 'Grocery', 'Salary'],
        accounts: [
          { name: 'HDFC Daily', openingBalance: 25000, color: '#10B981', group: 'bank', updatedAt: nowIso },
          { name: 'Airtel Bills', openingBalance: 12000, color: '#38BDF8', group: 'bank', updatedAt: nowIso },
          { name: 'SBI Savings', openingBalance: 40000, color: '#6366F1', group: 'savings', updatedAt: nowIso },
        ],
        budgets: [],
        transactions: [
          { id: 'seed_sal', timestamp: nowIso, displayTime: 'Today', type: 'income', amount: 45000, category: 'Salary', account: 'HDFC Daily', notes: 'Monthly Salary', updatedAt: nowIso },
          { id: 'seed_veg', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 1000, category: 'Food', subCategory: 'Veggies & Meat', account: 'HDFC Daily', notes: 'Vegetables', items: [{ id: 'si1', name: 'Tomato', qtyValue: 2, qtyUnit: 'kg', qty: '2 kg', price: 110, groceryCategory: 'Produce' }], updatedAt: nowIso },
          { id: 'seed_ent', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 2600, category: 'Entertainment', account: 'HDFC Daily', notes: 'Movies', updatedAt: nowIso },
          { id: 'seed_ott', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 765, category: 'Entertainment', subCategory: 'OTT', account: 'HDFC Daily', notes: 'OTT Transfer', updatedAt: nowIso },
          { id: 'seed_med', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 3600, category: 'Health', account: 'HDFC Daily', notes: 'Parents Insurance', updatedAt: nowIso },
          { id: 'seed_net', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 3200, category: 'Bills', subCategory: 'Internet / Wi-Fi', account: 'Airtel Bills', notes: 'Fiber 6mo', updatedAt: nowIso },
          { id: 'seed_sav', timestamp: nowIso, displayTime: 'Today', type: 'expense', amount: 4000, category: 'Savings', account: 'SBI Savings', notes: 'Gold SIP', updatedAt: nowIso },
        ],
        paydayPlan: {
          hubAccount: 'HDFC Daily',
          upiDailyLimit: 100000,
          contributors: [{ id: 'primary', name: 'Salary', originalSalary: 50000, budgetedShare: 50000 }],
          envelopes: [
            { id: 'e_ott', label: 'OTT Transfer to Vaishu', account: 'HDFC Daily', category: 'Entertainment', subCategory: 'OTT', amount: 300, mode: 'stay' },
            { id: 'e_med', label: 'Amma & Appa Insurance', account: 'HDFC Daily', category: 'Health', amount: 2000, mode: 'stay' },
            { id: 'e_ent', label: 'Entertainment', account: 'HDFC Daily', category: 'Entertainment', amount: 2000, mode: 'stay' },
            { id: 'e_veg', label: 'Veggies & Fruits', account: 'HDFC Daily', category: 'Food', subCategory: 'Veggies & Meat', amount: 5000, mode: 'stay' },
            { id: 'e_net', label: 'Internet / Wi-Fi', account: 'Airtel Bills', category: 'Bills', subCategory: 'Internet / Wi-Fi', amount: 4000, mode: 'transfer' },
            { id: 'e_cur', label: 'Electricity (EB)', account: 'Airtel Bills', category: 'Bills', subCategory: 'Electricity', amount: 3000, mode: 'transfer' },
            { id: 'e_gas', label: 'Gas Cylinder', account: 'Airtel Bills', category: 'Bills', subCategory: 'Gas', amount: 1200, mode: 'transfer' },
            { id: 'e_gold', label: 'Gold Fund', account: 'SBI Savings', category: 'Savings', amount: 10000, mode: 'transfer' },
            { id: 'e_trv', label: 'Travel Fund', account: 'SBI Savings', category: 'Savings', subCategory: 'Travel', amount: 8000, mode: 'transfer' },
          ],
          completedTransfers: { [ym]: ['transfer::Airtel Bills'] },
          updatedAt: nowIso,
        },
        updatedAt: nowIso,
      };
      if (pid) {
        store.put({ appId: `${pid}::finance`, payload: seedPayload, updatedAt: nowIso });
        store.put({
          appId: `${pid}::tasks`,
          payload: {
            version: 1,
            tasks: [],
            reminders: [],
            groceryItems: [
              { id: 'g_tom', name: 'Tomato', qty: '1 kg', category: 'Produce', stockStatus: 'out_of_stock', checked: true, updatedAt: nowIso },
              { id: 'g_dal', name: 'Toor Dal', qty: '1 kg', category: 'Grains & Staples', stockStatus: 'running_low', checked: false, updatedAt: nowIso },
            ],
            updatedAt: nowIso,
          },
          updatedAt: nowIso,
        });
      }
      await new Promise<void>((res, rej) => {
        tx.oncomplete = () => res();
        tx.onerror = () => rej(tx.error);
      });
      db.close();
    });

    // Reload -> Finances -> check Bucket Usage & Remaining FIRST + capture Desktop Dark screenshot
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page.waitForTimeout(350);

    // Wait for approved zero-scroll Ring Cards + Used Amount Details view (with progressive disclosure Filters button!)
    await expect(page.getByRole('heading', { name: /Bucket Usage & Remaining/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'This Month' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Incl. Rollover' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Used Amount Details' })).toBeVisible();
    await expect(page.getByText('Total Used', { exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Category', exact: true })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Account', exact: true })).toBeVisible();
    await page.screenshot({ path: 'test-results/bucket-rings-dark-v3800.png' });

    // Progressive disclosure: click Filters -> reveals Account & Category dropdowns + status pills!
    await page.getByRole('button', { name: /^Filters/i }).click();
    await expect(page.getByLabel('Filter buckets by account')).toBeVisible();
    await expect(page.getByLabel('Filter buckets by category')).toBeVisible();
    await page.getByLabel('Filter buckets by account').selectOption('Airtel Bills');
    await page.getByRole('tab', { name: 'Account', exact: true }).click();
    await page.waitForTimeout(180);
    await expect(page.getByText(/3 buckets/i)).toBeVisible();

    // Reset filters cleanly & switch back to Category detail mode + This Month basis
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('tab', { name: 'Category', exact: true }).click();
    await page.getByRole('button', { name: /^Filters/i }).click();

    // Verify Analytics Studio renders interactive visuals
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await page.waitForTimeout(350);
    await expect(page.getByRole('heading', { name: /Interactive Analytics Studio/i })).toBeVisible();
    await expect(page.getByText('Money Flow Map')).toBeVisible();
    await expect(page.getByText('Cashflow Waterfall Bridge')).toBeVisible();
    await expect(page.getByText('Spending Intensity Calendar')).toBeVisible();
    await expect(page.getByText('Expense Landscape')).toBeVisible();
    await expect(page.getByText('When Your Money Leaks (Day × Time)')).toBeVisible();
    await expect(page.getByText('Itemized Bill Intelligence')).toBeVisible();
    await page.screenshot({ path: 'test-results/analytics-studio-dark-v3780.png', fullPage: true });
    await page.getByRole('button', { name: 'Overview', exact: true }).first().click();
    await page.waitForTimeout(250);

    // 2. Open New Entry -> check smaller Amount placeholder + NO native datalist dropdown + inline typeahead + Paste Text + opt-in Grocery Sync
    await page.getByRole('button', { name: /New Entry/i }).first().click();
    const amtInput = page.getByPlaceholder('0.00 · e.g. 90+58');
    await expect(amtInput).toBeVisible();
    await expect(amtInput).toHaveClass(/placeholder:text-xs/);
    await page.locator('form select').first().selectOption('HDFC Daily');

    await expect(page.getByRole('button', { name: 'Scan bill photo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Pick Grocery items' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add item row' })).toBeVisible();

    // Verify NO native datalist / dropdown arrow on Item name input & inline match appears only on typing!
    await page.getByRole('button', { name: 'Add item row' }).click();
    const itemNameInput = page.getByLabel('Item name').first();
    await expect(itemNameInput).not.toHaveAttribute('list');
    await expect(page.locator('datalist#orbit-grocery-suggestions')).toHaveCount(0);
    await itemNameInput.fill('Tom');
    await expect(page.getByRole('listbox', { name: 'Matching pantry items' })).toBeVisible();
    await page.screenshot({ path: 'test-results/tx-typeahead-desk-dark-v3780.png' });
    await itemNameInput.fill('zzzznoitemmatch');
    await expect(page.getByRole('listbox', { name: 'Matching pantry items' })).toHaveCount(0);
    await page.getByRole('button', { name: /Remove zzzznoitemmatch/i }).click();

    await page.getByRole('button', { name: 'Paste bill text' }).click();
    await page.locator('textarea[placeholder*="Tomato 1kg 60"]').fill('Tomato 1kg 60\nOnion - 2 kg - 90\nCarrot 500g 45');
    await page.getByRole('button', { name: 'Parse Rows' }).click();

    await expect(page.getByText('Items Total:')).toBeVisible();
    await expect(amtInput).toHaveValue('195');
    // Grocery stock sync MUST default to unchecked (strictly opt-in!)
    const syncBox = page.getByLabel(/Update Grocery stock on save/i);
    await expect(syncBox).not.toBeChecked();
    await syncBox.check();
    await page.screenshot({ path: 'test-results/tx-items-desk-dark-v3770.png' });
    await page.getByRole('button', { name: 'Add Transaction', exact: true }).click();
    await page.waitForTimeout(300);

    // Verify ledger shows expandable "3 items" pill + expands Carrot
    await page.getByRole('button', { name: /Ledger/i }).first().click();
    await page.waitForTimeout(250);
    const itemsPill = page.getByRole('button', { name: '3 items' }).first();
    await expect(itemsPill).toBeVisible();
    await itemsPill.click();
    await expect(page.getByText('Carrot').first()).toBeVisible();
    await page.screenshot({ path: 'test-results/tx-ledger-items-v3760.png' });

    // Confirm Grocery Pantry interlink synced all 3 items as In stock!
    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: /Home & Shop/i }).first().click();
    await page.waitForTimeout(300);
    await expect(page.getByText('Tomato').last()).toBeVisible();
    await expect(page.getByText('Onion').last()).toBeVisible();

    // Light Mode check on zero-scroll Ring Cards + Used Amount Details + Analytics Studio
    await page.locator('aside').getByRole('button', { name: /^Finances/i }).first().click();
    await page.waitForTimeout(250);
    await page.getByRole('button', { name: 'Overview', exact: true }).first().click();
    await page.getByRole('button', { name: 'Toggle Theme' }).click();
    await page.waitForTimeout(250);
    await page.getByRole('heading', { name: /Bucket Usage & Remaining/i }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/bucket-rings-light-v3800.png' });
    await page.getByRole('tab', { name: 'Account', exact: true }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: 'test-results/bucket-rings-acc-light-v3800.png' });
    await page.getByRole('tab', { name: 'Category', exact: true }).click();
    await page.getByRole('button', { name: 'Analytics', exact: true }).click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: 'test-results/analytics-studio-light-v3780.png', fullPage: true });
    await page.getByRole('button', { name: 'Overview', exact: true }).first().click();
    await page.waitForTimeout(200);
    await page.getByRole('button', { name: /New Entry/i }).first().click();
    await page.getByRole('button', { name: 'Add item row' }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/tx-items-desk-light-v3780.png' });
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();

    // Populated Mobile 390×844 screenshot scrolled directly to Bucket Usage Ring Cards (zero overflow!)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.getByRole('heading', { name: /Bucket Usage & Remaining/i }).scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await page.screenshot({ path: 'test-results/bucket-rings-mob-light-v3800.png' });

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await deskCtx.close();

    // Mobile 390×844 Light Mode check (zero horizontal overflow on Analytics Studio & Modal!)
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mobCtx.newPage();
    const mobGuards = attachErrorGuards(mPage);
    await mPage.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(mPage, 'Mob Bill');
    await dismissWalkthroughIfOpen(mPage);

    await mPage.locator('nav').getByRole('button', { name: 'More' }).click();
    await mPage.getByRole('dialog', { name: 'More' }).getByRole('button', { name: /App Settings/i }).click();
    const mSet = mPage.getByRole('dialog', { name: 'App Settings' });
    await mSet.getByRole('button', { name: 'Apply Pine & Blush theme' }).click();
    await mSet.getByRole('button', { name: 'Close Settings' }).click();

    await mPage.locator('nav').getByRole('button', { name: 'Finances' }).click();
    await mPage.waitForTimeout(250);
    await selectMobileTab(mPage, 'Finances tabs', /^Analytics$/i);
    await mPage.waitForTimeout(350);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/analytics-studio-mob-v3780.png' });
    await selectMobileTab(mPage, 'Finances tabs', /^Overview$/i);
    await mPage.waitForTimeout(200);
    await mPage.getByRole('button', { name: 'Add Transaction' }).click();
    await mPage.getByRole('button', { name: 'Paste bill text' }).click();
    await mPage.locator('textarea[placeholder*="Tomato 1kg 60"]').fill('Tomato 1kg 60\nMilk 1 L 54');
    await mPage.getByRole('button', { name: 'Parse Rows' }).click();
    await mPage.waitForTimeout(220);
    expect(await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
    await mPage.screenshot({ path: 'test-results/tx-items-mob-light-v3780.png' });

    expect(mobGuards.cspViolations).toEqual([]);
    expect(mobGuards.errors).toEqual([]);
    await mobCtx.close();
  });

  test('LifeGrid-inspired suite: ORBIS Brain Dump + Undo, Daily Score ring, Quick Calm, Sleep Log, Roadmap, Vision, Courses & Milestone Badge', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    const { errors, cspViolations } = attachErrorGuards(page);

    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await createFirstWorkspace(page, 'LifeGrid Test');
    await dismissWalkthroughIfOpen(page);

    // 1. Daily Score ring renders on HubHome
    await expect(page.getByLabel(/Daily score \d+ percent/i)).toBeVisible();

    // 2. ORBIS Brain Dump splits multi-intent paragraph, commits checked items, and Undo all rolls back
    await page.keyboard.press('Alt+o');
    const orbis = page.getByRole('dialog', { name: 'ORBIS Local AI Assistant' });
    await expect(orbis).toBeVisible();
    await orbis.getByRole('button', { name: 'Open Brain Dump mode' }).click();
    await orbis.locator('textarea').fill('Paid 250rs coffee, buy milk and onions, call dentist tomorrow 4pm');
    await orbis.getByRole('button', { name: /Sort Free \(Offline\)/i }).click();
    await expect(orbis.getByText(/Review items \(4\/4 selected\)/i)).toBeVisible();
    await orbis.getByRole('button', { name: /Add 4 Selected/i }).click();
    await expect(orbis.getByText(/Added 4 items/i)).toBeVisible();
    await orbis.getByRole('button', { name: /Undo/i }).first().click();
    await expect(orbis.getByText(/Undid 4 Brain Dump items/i)).toBeVisible();
    await orbis.getByRole('button', { name: 'Close ORBIS' }).click();

    // 3. Life Desk -> Life Goals -> Roadmap & Vision tabs
    await page.locator('aside').getByRole('button', { name: /^Life Desk/i }).first().click();
    await page.getByRole('button', { name: /^Life Goals$/i }).first().click();
    await page.getByRole('button', { name: 'Roadmap', exact: true }).click();
    await expect(page.getByText(/Year-at-a-Glance Roadmap/i)).toBeVisible();
    await page.getByRole('button', { name: 'Vision', exact: true }).click();
    await expect(page.getByText(/Your Vision Canvas is ready/i)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Warm Scrapbook' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Photos (0)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print A4' })).toBeVisible();

    // 4. Life Desk -> Media & Journal -> Courses tab
    await page.getByRole('button', { name: /Media & Journal/i }).first().click();
    await page.getByRole('button', { name: 'Courses', exact: true }).click();
    await page.getByPlaceholder('Course title...').fill('TypeScript Deep Dive');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByText('TypeScript Deep Dive')).toBeVisible();
    await expect(page.getByText('0/10 modules')).toBeVisible();

    // 5. Life Desk -> Calendar & Reminders -> External Calendars (.ics) dialog
    await page.getByRole('button', { name: /Calendar & Reminders/i }).first().click();
    await page.getByRole('button', { name: 'Calendar actions' }).click();
    await page.getByRole('button', { name: /External Calendars \(\.ics\)/i }).click();
    const icsDlg = page.getByRole('dialog', { name: 'External Calendars (.ics)' });
    await expect(icsDlg).toBeVisible();
    await icsDlg.getByRole('button', { name: 'Close external calendars' }).click();

    // 6. Habits -> Quick Calm breathing reset, Sleep Log & Milestone Badge
    await page.locator('aside').getByRole('button', { name: /^Habits/i }).first().click();
    await expect(page.getByText('Sleep Log')).toBeVisible();
    await page.getByRole('button', { name: /Calm/i }).first().click();
    const calmDlg = page.getByRole('dialog', { name: 'Quick Calm Breathing Reset' });
    await expect(calmDlg).toBeVisible();
    await calmDlg.getByRole('button', { name: 'Close Quick Calm' }).click();
    await page.getByRole('button', { name: 'Stats', exact: true }).first().click();
    await page.getByRole('button', { name: 'Share milestone badge' }).click();
    const badgeDlg = page.getByRole('dialog', { name: 'Privacy-Safe Milestone Badge' });
    await expect(badgeDlg).toBeVisible();
    await expect(badgeDlg.getByText('Zero private numbers shared')).toBeVisible();
    await badgeDlg.getByRole('button', { name: 'Close badge modal' }).click();

    expect(cspViolations).toEqual([]);
    expect(errors).toEqual([]);
    await ctx.close();
  });
});
