const { app, BrowserWindow, ipcMain, shell, dialog, powerSaveBlocker, session, Notification } = require('electron');
const { execFile, exec, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
} catch (err) {
  console.warn('electron-updater unavailable:', err.message);
}

const isDev = !app.isPackaged;
let mainWindow = null;
let isClosingAfterBackup = false;
let isUserInitiatedClose = false;
let closeBackupTimer = null;

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function wireAutoUpdater() {
  if (!autoUpdater) return;
  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ state: 'checking', message: 'Checking for updates...' });
  });
  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({
      state: 'available',
      version: info.version,
      releaseNotes: typeof info.releaseNotes === 'string' ? info.releaseNotes : '',
      message: `Version ${info.version} is available!`,
    });
  });
  autoUpdater.on('update-not-available', (info) => {
    sendUpdateStatus({
      state: 'up-to-date',
      version: info?.version || app.getVersion(),
      message: `You are on the latest version (v${app.getVersion()}).`,
    });
  });
  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      state: 'downloading',
      percent: Math.round(progress.percent || 0),
      message: `Downloading update (${Math.round(progress.percent || 0)}%)...`,
    });
  });
  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({
      state: 'downloaded',
      version: info.version,
      message: `Version ${info.version} downloaded. Restart to install.`,
    });
  });
  autoUpdater.on('error', (err) => {
    sendUpdateStatus({
      state: 'error',
      message: err?.message || 'Update check failed.',
    });
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 960,
    minHeight: 640,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0B0D12',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // Auto-backup interceptor ONLY on in-app X button click so NSIS installer / OS WM_CLOSE exits immediately!
  mainWindow.on('close', (e) => {
    if (!isUserInitiatedClose || isClosingAfterBackup || !mainWindow || mainWindow.isDestroyed()) return;
    e.preventDefault();
    isClosingAfterBackup = true;
    try {
      mainWindow.webContents.send('app:before-close-backup');
    } catch {
      mainWindow.destroy();
      return;
    }
    closeBackupTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.destroy();
      }
    }, 2500);
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    const allowedPermissions = new Set(['media', 'audioCapture', 'geolocation', 'notifications']);
    const isTrustedOrigin = (origin) => {
      if (!origin || origin === 'null') return true;
      return origin.startsWith('file://') || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:');
    };
    session.defaultSession.setPermissionCheckHandler((_wc, permission, requestingOrigin) => {
      return allowedPermissions.has(permission) && isTrustedOrigin(requestingOrigin);
    });
    session.defaultSession.setPermissionRequestHandler((wc, permission, callback) => {
      const origin = wc?.getURL?.() || '';
      callback(allowedPermissions.has(permission) && isTrustedOrigin(origin));
    });

    wireAutoUpdater();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window controls IPC
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('window:close', () => {
  isUserInitiatedClose = true;
  mainWindow?.close();
});
ipcMain.on('app:close-backup-done', () => {
  if (closeBackupTimer) {
    clearTimeout(closeBackupTimer);
    closeBackupTimer = null;
  }
  isClosingAfterBackup = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.destroy();
  }
});
ipcMain.handle('window:isMaximized', () => mainWindow?.isMaximized() ?? false);
ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('orbit:notify', (_event, { title, body } = {}) => {
  try {
    if (!Notification.isSupported()) return;
    const n = new Notification({
      title: String(title || 'Orbit Hub'),
      body: String(body || ''),
      silent: false,
    });
    n.on('click', () => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
    n.show();
  } catch {}
});

// Auto-Updater IPC
ipcMain.handle('updater:check', async (_event, { feedUrl } = {}) => {
  if (!autoUpdater) {
    return { state: 'error', message: 'Auto-updater is not initialized.' };
  }
  if (isDev) {
    return {
      state: 'up-to-date',
      version: app.getVersion(),
      message: `Running in Dev Mode (v${app.getVersion()}). Package the Windows installer to test live updates.`,
    };
  }
  const hasCustomFeed = Boolean(feedUrl && feedUrl.trim());
  const defaultConfigPath = path.join(process.resourcesPath, 'app-update.yml');
  if (!hasCustomFeed && !fs.existsSync(defaultConfigPath)) {
    const msg = `Orbit Hub v${app.getVersion()} is installed. Enter an Update Feed URL below (or click "Install Local .exe") to update without reinstalling.`;
    sendUpdateStatus({ state: 'up-to-date', version: app.getVersion(), message: msg });
    return { state: 'up-to-date', version: app.getVersion(), message: msg };
  }
  try {
    if (hasCustomFeed) {
      autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl.trim() });
    }
    const result = await autoUpdater.checkForUpdates();
    return {
      state: result?.updateInfo?.version && result.updateInfo.version !== app.getVersion() ? 'available' : 'up-to-date',
      version: result?.updateInfo?.version || app.getVersion(),
    };
  } catch (err) {
    const msg = err?.message || 'Unable to reach update server. Check your Update Feed URL.';
    sendUpdateStatus({ state: 'error', message: msg });
    return { state: 'error', message: msg };
  }
});

function launchInstallerAndExit(installerPath) {
  isClosingAfterBackup = true;
  isUserInitiatedClose = false;
  if (closeBackupTimer) {
    clearTimeout(closeBackupTimer);
    closeBackupTimer = null;
  }
  if (process.platform === 'win32') {
    // 100% Bulletproof hands-free Windows upgrade:
    // 1. Wait for current Orbit Hub PID + force-close any leftover Chromium helpers
    // 2. Cleanly uninstall old program files & clear any stale uninstall key (never touches %APPDATA%\orbit-hub user data!)
    // 3. Run new Setup silently (/S) with zero dialogs
    // 4. Automatically relaunch the updated Orbit Hub.exe
    const safePath = installerPath.replace(/'/g, "''");
    const psScript = [
      `Wait-Process -Id ${process.pid} -ErrorAction SilentlyContinue`,
      `Start-Sleep -Milliseconds 900`,
      `Get-Process -Name 'Orbit Hub' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue`,
      `Start-Sleep -Milliseconds 600`,
      `$un = "$env:LOCALAPPDATA\\Programs\\orbit-hub\\Uninstall Orbit Hub.exe"`,
      `if (Test-Path $un) { Start-Process -FilePath $un -ArgumentList '/currentuser /S' -Wait -ErrorAction SilentlyContinue }`,
      `Start-Sleep -Milliseconds 400`,
      `if (Test-Path "$env:LOCALAPPDATA\\Programs\\orbit-hub") { Remove-Item "$env:LOCALAPPDATA\\Programs\\orbit-hub" -Recurse -Force -ErrorAction SilentlyContinue }`,
      `Get-ChildItem 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall' -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-ItemProperty $_.PSPath -ErrorAction SilentlyContinue; if ($p.DisplayName -like 'Orbit Hub*') { Remove-Item $_.PSPath -Recurse -Force -ErrorAction SilentlyContinue } }`,
      `Start-Process -FilePath '${safePath}' -ArgumentList '/S' -Wait`,
      `$exe = "$env:LOCALAPPDATA\\Programs\\orbit-hub\\Orbit Hub.exe"`,
      `if (Test-Path $exe) { Start-Process -FilePath $exe }`,
    ].join('; ');
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psScript],
      { detached: true, stdio: 'ignore', windowsHide: true }
    );
    child.unref();
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
      app.exit(0);
    }, 200);
  } else {
    shell.openPath(installerPath);
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.destroy();
      app.exit(0);
    }, 400);
  }
}

ipcMain.handle('updater:installLocal', async () => {
  const isMac = process.platform === 'darwin';
  const result = await dialog.showOpenDialog(mainWindow, {
    title: isMac
      ? 'Select Orbit Hub Update Installer (.dmg / .pkg / .zip)'
      : 'Select Orbit Hub Update Installer (.exe)',
    filters: isMac
      ? [{ name: 'macOS Installer', extensions: ['dmg', 'pkg', 'zip'] }]
      : [{ name: 'Windows Installer', extensions: ['exe'] }],
    properties: ['openFile'],
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  launchInstallerAndExit(result.filePaths[0]);
  return { canceled: false, path: result.filePaths[0] };
});

// ============================================================================
// GIT PULL & REINSTALL UPDATER (WINDOWS & MACOS) — STREAMING + CANCELLABLE
// ============================================================================
let activeUpdateChild = null;
let updateCancelRequested = false;

function killActiveUpdateChild() {
  if (!activeUpdateChild) return;
  const pid = activeUpdateChild.pid;
  try {
    if (process.platform === 'win32' && pid) {
      exec(`taskkill /pid ${pid} /T /F`, () => {});
    } else {
      activeUpdateChild.kill('SIGTERM');
    }
  } catch {}
  activeUpdateChild = null;
}

function stripAnsi(str) {
  return String(str || '').replace(/\x1b\[[0-9;]*m/g, '').trim();
}

function getBuildEnv() {
  const env = { ...process.env };
  if (process.platform === 'darwin') {
    const extra = '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin';
    env.PATH = env.PATH ? `${extra}:${env.PATH}` : extra;
  }
  return env;
}

function spawnStep(cmd, cwd, onLine) {
  return new Promise((resolve, reject) => {
    if (updateCancelRequested) {
      return reject(new Error('__CANCELLED__'));
    }
    const child = spawn(cmd, { cwd, shell: true, windowsHide: true, env: getBuildEnv() });
    activeUpdateChild = child;
    let lastLines = [];

    const handleChunk = (buf) => {
      const lines = buf
        .toString('utf8')
        .split(/\r?\n/)
        .map((l) => stripAnsi(l))
        .filter(Boolean);
      for (const line of lines) {
        if (onLine) onLine(line);
        lastLines.push(line);
        if (lastLines.length > 12) lastLines.shift();
      }
    };

    child.stdout?.on('data', handleChunk);
    child.stderr?.on('data', handleChunk);

    child.on('error', (err) => {
      if (activeUpdateChild === child) activeUpdateChild = null;
      reject(err);
    });

    child.on('close', (code) => {
      if (activeUpdateChild === child) activeUpdateChild = null;
      if (updateCancelRequested) {
        return reject(new Error('__CANCELLED__'));
      }
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(lastLines.slice(-4).join(' | ') || `Command exited with code ${code}`));
      }
    });
  });
}

ipcMain.handle('updater:cancelGit', async () => {
  updateCancelRequested = true;
  killActiveUpdateChild();
  sendUpdateStatus({
    state: 'cancelled',
    percent: 0,
    message: 'Update stopped by user. Click Retry to run again.',
    platform: process.platform,
  });
  return { ok: true };
});

function execAsync(cmd, cwd, timeoutMs = 600000) {
  return new Promise((resolve, reject) => {
    exec(cmd, { cwd, timeout: timeoutMs, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        reject(new Error((stderr || stdout || err.message || '').trim()));
      } else {
        resolve({ stdout: (stdout || '').trim(), stderr: (stderr || '').trim() });
      }
    });
  });
}

function resolveGitRepoPath(customPath) {
  const os = require('os');
  const candidates = [
    customPath && customPath.trim() ? customPath.trim() : null,
    path.join(__dirname, '..'),
    path.join(os.homedir(), 'Downloads', 'Desktop App'),
    path.join(os.homedir(), 'Orbit-Hub'),
    path.join(os.homedir(), 'Documents', 'Orbit-Hub'),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, '.git'))) {
      return candidate;
    }
  }
  return null;
}

ipcMain.handle('updater:pickGitRepoFolder', async (_event, defaultPath) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Local Orbit Hub Git Repository Folder',
    defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
    properties: ['openDirectory'],
  });
  if (result.canceled || !result.filePaths || !result.filePaths[0]) {
    return { canceled: true };
  }
  return { canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('updater:checkGit', async (_event, { repoUrl, branch = 'main', repoPath } = {}) => {
  const targetBranch = (branch || 'main').trim() || 'main';
  const resolved = resolveGitRepoPath(repoPath);
  if (!resolved) {
    const msg =
      'Local Git repository folder not found. Click "Select Repo Folder" to point to your cloned Orbit-Hub folder.';
    const payload = { state: 'error', message: msg, platform: process.platform };
    sendUpdateStatus(payload);
    return payload;
  }

  try {
    sendUpdateStatus({
      state: 'checking',
      message: `Fetching latest updates from Git (${targetBranch})...`,
      repoPath: resolved,
      platform: process.platform,
    });

    if (repoUrl && repoUrl.trim()) {
      try {
        await execAsync(`git remote set-url origin "${repoUrl.trim()}"`, resolved, 15000);
      } catch {
        // Keep existing origin if set-url fails
      }
    }

    await execAsync(`git fetch origin ${targetBranch}`, resolved, 60000);
    const { stdout: behindStr } = await execAsync(
      `git rev-list --count HEAD..origin/${targetBranch}`,
      resolved,
      15000
    );
    const commitsBehind = parseInt(behindStr, 10) || 0;

    let latestCommitMessage = '';
    try {
      const { stdout: msgOut } = await execAsync(
        `git log -1 --pretty=%s origin/${targetBranch}`,
        resolved,
        15000
      );
      latestCommitMessage = msgOut;
    } catch {}

    let remoteVersion = app.getVersion();
    try {
      const { stdout: pkgStr } = await execAsync(
        `git show origin/${targetBranch}:package.json`,
        resolved,
        15000
      );
      const parsed = JSON.parse(pkgStr);
      if (parsed?.version) remoteVersion = parsed.version;
    } catch {}

    if (commitsBehind > 0) {
      const payload = {
        state: 'available',
        version: remoteVersion,
        remoteVersion,
        commitsBehind,
        latestCommitMessage,
        repoPath: resolved,
        platform: process.platform,
        message: `${commitsBehind} new commit${commitsBehind > 1 ? 's' : ''} available on ${targetBranch} (v${remoteVersion}).`,
      };
      sendUpdateStatus(payload);
      return payload;
    }

    const upToDatePayload = {
      state: 'up-to-date',
      version: app.getVersion(),
      remoteVersion,
      commitsBehind: 0,
      latestCommitMessage,
      repoPath: resolved,
      platform: process.platform,
      message: `Orbit Hub v${app.getVersion()} is up to date with Git (${targetBranch}).`,
    };
    sendUpdateStatus(upToDatePayload);
    return upToDatePayload;
  } catch (err) {
    const msg = `Git check failed: ${err?.message || 'Ensure git is installed and internet is connected.'}`;
    const payload = { state: 'error', message: msg, repoPath: resolved, platform: process.platform };
    sendUpdateStatus(payload);
    return payload;
  }
});

ipcMain.handle(
  'updater:pullAndReinstallGit',
  async (_event, { branch = 'main', repoPath, reinstall = true } = {}) => {
    const targetBranch = (branch || 'main').trim() || 'main';
    const resolved = resolveGitRepoPath(repoPath);
    if (!resolved) {
      const payload = {
        state: 'error',
        message: 'Local Git repository folder not found. Select your Orbit-Hub folder first.',
        platform: process.platform,
      };
      sendUpdateStatus(payload);
      return payload;
    }

    updateCancelRequested = false;
    killActiveUpdateChild();

    const isMac = process.platform === 'darwin';
    let currentPercent = 5;
    const emitProgress = (percent, message, logLine) => {
      currentPercent = Math.max(currentPercent, Math.min(99, percent));
      sendUpdateStatus({
        state: 'downloading',
        percent: currentPercent,
        message,
        logLine,
        repoPath: resolved,
        platform: process.platform,
      });
    };

    try {
      emitProgress(10, `Step 1/4: Pulling latest commits from origin/${targetBranch}...`);
      await spawnStep(`git pull --ff-only origin ${targetBranch}`, resolved, (line) => {
        emitProgress(20, `Step 1/4: Pulling latest commits from origin/${targetBranch}...`, line);
      });

      emitProgress(30, 'Step 2/4: Syncing npm dependencies...');
      await spawnStep('npm install --no-audit --no-fund', resolved, (line) => {
        emitProgress(42, 'Step 2/4: Syncing npm dependencies...', line);
      });

      emitProgress(50, 'Step 3/4: Compiling TypeScript & Vite bundle...');
      await spawnStep('npm run build', resolved, (line) => {
        let p = currentPercent;
        if (line.includes('transforming')) p = 56;
        else if (line.includes('rendering chunks')) p = 62;
        else if (line.includes('built in')) p = 68;
        emitProgress(p, 'Step 3/4: Compiling TypeScript & Vite bundle...', line);
      });

      if (!reinstall) {
        const donePayload = {
          state: 'downloaded',
          percent: 100,
          repoPath: resolved,
          platform: process.platform,
          message: 'Git pull & rebuild complete! Click Reload App to apply.',
        };
        sendUpdateStatus(donePayload);
        return donePayload;
      }

      // Build ONLY the fast Setup installer into an isolated output dir (avoids locked file conflicts!)
      const outDirName = `release-update-${Date.now().toString(36)}`;
      const builderCmd = isMac
        ? `npx electron-builder --mac dmg --publish never --config.directories.output=${outDirName}`
        : `npx electron-builder --win nsis --publish never --config.directories.output=${outDirName}`;

      emitProgress(70, `Step 4/4: Packaging ${isMac ? 'macOS (.dmg)' : 'Windows Setup (.exe)'}...`);
      await spawnStep(builderCmd, resolved, (line) => {
        let p = currentPercent;
        if (line.includes('packaging')) p = 74;
        else if (line.includes('searching for node modules')) p = 79;
        else if (line.includes('updating asar')) p = 84;
        else if (line.includes('building') && line.includes('nsis')) p = 89;
        else if (line.includes('building') && line.includes('dmg')) p = 89;
        else if (line.includes('block map')) p = 94;
        emitProgress(p, `Step 4/4: Packaging ${isMac ? 'macOS (.dmg)' : 'Windows Setup (.exe)'}...`, line);
      });

      const releaseDir = path.join(resolved, outDirName);
      let installerPath = '';
      if (fs.existsSync(releaseDir)) {
        const files = fs
          .readdirSync(releaseDir)
          .map((name) => ({
            name,
            fullPath: path.join(releaseDir, name),
            mtime: fs.statSync(path.join(releaseDir, name)).mtimeMs,
          }))
          .sort((a, b) => b.mtime - a.mtime);

        const match = isMac
          ? files.find((f) => f.name.endsWith('.dmg') || f.name.endsWith('.pkg'))
          : files.find((f) => f.name.endsWith('.exe') && f.name.toLowerCase().includes('setup')) ||
            files.find((f) => f.name.endsWith('.exe'));

        if (match) installerPath = match.fullPath;
      }

      if (installerPath) {
        const donePayload = {
          state: 'downloaded',
          percent: 100,
          installerPath,
          repoPath: resolved,
          platform: process.platform,
          message: `Installer ready (${path.basename(installerPath)}). Launching reinstall...`,
        };
        sendUpdateStatus(donePayload);
        launchInstallerAndExit(installerPath);
        return donePayload;
      }

      const fallbackPayload = {
        state: 'downloaded',
        percent: 100,
        repoPath: resolved,
        platform: process.platform,
        message: 'Build succeeded! Check the release/ folder to run the new installer.',
      };
      sendUpdateStatus(fallbackPayload);
      if (fs.existsSync(releaseDir)) shell.openPath(releaseDir);
      return fallbackPayload;
    } catch (err) {
      if (err?.message === '__CANCELLED__' || updateCancelRequested) {
        const cancelPayload = {
          state: 'cancelled',
          percent: 0,
          message: 'Update stopped by user. Click Retry to run again.',
          repoPath: resolved,
          platform: process.platform,
        };
        sendUpdateStatus(cancelPayload);
        return cancelPayload;
      }
      const payload = {
        state: 'error',
        message: `Git update/reinstall failed: ${err?.message || 'Unknown error'}`,
        repoPath: resolved,
        platform: process.platform,
      };
      sendUpdateStatus(payload);
      return payload;
    }
  }
);

ipcMain.handle('updater:download', async () => {
  if (!autoUpdater) return false;
  await autoUpdater.downloadUpdate();
  return true;
});

ipcMain.on('updater:install', () => {
  if (autoUpdater) {
    autoUpdater.quitAndInstall(false, true);
  }
});

// Google OAuth 2.0 Loopback flow for Windows Desktop
ipcMain.handle('oauth:google', async (_event, { clientId, scope }) => {
  const PORT = 42813;
  const redirectUri = `http://127.0.0.1:${PORT}/oauth/callback`;

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.url && req.url.startsWith('/oauth/callback')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`
          <!doctype html>
          <html>
            <head><title>Orbit — Google Drive Connected</title></head>
            <body style="background:#0B0D12;color:#E2E8F0;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
              <div style="text-align:center;max-width:420px;padding:32px;border:1px solid #1E293B;border-radius:16px;background:#12151E;">
                <h2 style="margin:0 0 8px;color:#34D399;">Connecting Orbit to Google Drive...</h2>
                <p id="msg" style="color:#94A3B8;font-size:14px;">Completing sign-in. You can close this tab shortly.</p>
              </div>
              <script>
                const hash = new URLSearchParams(window.location.hash.slice(1));
                const token = hash.get('access_token');
                const expiresIn = hash.get('expires_in');
                const error = hash.get('error') || new URLSearchParams(window.location.search).get('error');
                fetch('/oauth/token', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ access_token: token, expires_in: expiresIn, error })
                }).then(() => {
                  document.getElementById('msg').textContent = token
                    ? 'Connected! You can close this tab and return to Orbit.'
                    : 'Sign-in failed: ' + (error || 'No token received');
                });
              </script>
            </body>
          </html>
        `);
        return;
      }

      if (req.url === '/oauth/token' && req.method === 'POST') {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          server.close();
          try {
            const parsed = JSON.parse(body);
            if (parsed.access_token) {
              resolve({
                accessToken: parsed.access_token,
                expiresIn: Number(parsed.expires_in || 3600),
              });
            } else {
              reject(new Error(parsed.error || 'OAuth did not return an access token'));
            }
          } catch (e) {
            reject(e);
          }
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    const timeout = setTimeout(() => {
      try { server.close(); } catch {}
      reject(new Error('Google sign-in timed out after 3 minutes'));
    }, 180000);

    server.on('close', () => clearTimeout(timeout));
    server.on('error', (err) => {
      clearTimeout(timeout);
      reject(err);
    });

    server.listen(PORT, '127.0.0.1', () => {
      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', clientId);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'token');
      authUrl.searchParams.set('scope', scope);
      authUrl.searchParams.set('include_granted_scopes', 'true');
      authUrl.searchParams.set('prompt', 'consent');
      shell.openExternal(authUrl.toString());
    });
  });
});

// ============================================================================
// OFFLINE FOLDER SYNC IPC (Works with Google Drive for Desktop, OneDrive, Local, Syncthing)
// ============================================================================
ipcMain.handle('sync:pickFolder', async (_event, defaultPath) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Offline Sync Folder (Local, Google Drive for Desktop, OneDrive, Syncthing)',
    defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true };
  }
  return { canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('sync:detectCloudFolders', async () => {
  const os = require('os');
  const home = os.homedir();
  const candidates = [
    { label: 'Google Drive (G:\\My Drive)', path: 'G:\\My Drive' },
    { label: 'Google Drive (H:\\My Drive)', path: 'H:\\My Drive' },
    { label: 'Google Drive (D:\\My Drive)', path: 'D:\\My Drive' },
    { label: 'Google Drive (Home)', path: path.join(home, 'Google Drive') },
    { label: 'OneDrive', path: path.join(home, 'OneDrive') },
    { label: 'Documents\\Orbit Hub', path: path.join(home, 'Documents', 'Orbit Hub') },
  ];
  return candidates.filter((c) => c.label.startsWith('Documents') || fs.existsSync(c.path));
});

ipcMain.handle('sync:readFile', async (_event, { folderPath, fileName }) => {
  try {
    if (!folderPath || !fileName) return { exists: false };
    const safeName = path.basename(String(fileName));
    if (!safeName || safeName === '.' || safeName === '..') {
      return { exists: false, error: 'Invalid sync file name' };
    }
    const fullPath = path.join(folderPath, safeName);
    if (!fs.existsSync(fullPath)) return { exists: false, fullPath };
    const content = fs.readFileSync(fullPath, 'utf-8');
    const stat = fs.statSync(fullPath);
    return { exists: true, fullPath, content, mtimeMs: stat.mtimeMs };
  } catch (err) {
    return { exists: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('sync:writeFile', async (_event, { folderPath, fileName, content }) => {
  try {
    if (!folderPath || !fileName) throw new Error('Sync folder or file name missing');
    const safeName = path.basename(String(fileName));
    if (!safeName || safeName === '.' || safeName === '..') {
      throw new Error('Invalid sync file name');
    }
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }
    const fullPath = path.join(folderPath, safeName);
    const tmpPath = `${fullPath}.tmp`;
    fs.writeFileSync(tmpPath, content, 'utf-8');
    fs.renameSync(tmpPath, fullPath);
    return { ok: true, fullPath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('sync:openFolder', async (_event, folderPath) => {
  if (!folderPath) return false;
  if (!fs.existsSync(folderPath)) {
    try { fs.mkdirSync(folderPath, { recursive: true }); } catch {}
  }
  await shell.openPath(folderPath);
  return true;
});

// ============================================================================
// FULL PORTABLE BACKUP IPC (Overwrites Data Every Time, Copies App Only on Version Change)
// ============================================================================
function copyDirSyncOverwrite(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirSyncOverwrite(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

ipcMain.handle('backup:runFullBackup', async (_event, { folderPath, snapshotJson }) => {
  try {
    if (!folderPath || !snapshotJson) {
      return { ok: false, error: 'Backup folder or snapshot missing' };
    }
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    // 1. Always overwrite the complete database snapshot atomically + keep 3-day dated rolling snapshots
    const dataPath = path.join(folderPath, 'orbit-hub-full-backup.json');
    const tmpDataPath = `${dataPath}.tmp`;
    fs.writeFileSync(tmpDataPath, snapshotJson, 'utf-8');
    fs.renameSync(tmpDataPath, dataPath);

    try {
      const todayKey = new Date().toISOString().slice(0, 10);
      const datedPath = path.join(folderPath, `orbit-hub-backup-${todayKey}.json`);
      const tmpDatedPath = `${datedPath}.tmp`;
      fs.writeFileSync(tmpDatedPath, snapshotJson, 'utf-8');
      fs.renameSync(tmpDatedPath, datedPath);

      const datedFiles = fs
        .readdirSync(folderPath)
        .filter((f) => /^orbit-hub-backup-\d{4}-\d{2}-\d{2}\.json$/.test(f))
        .sort()
        .reverse();
      for (const oldFile of datedFiles.slice(3)) {
        try {
          fs.unlinkSync(path.join(folderPath, oldFile));
        } catch {}
      }
    } catch {}

    // 2. Check backed-up app version — skip app copy if version is unchanged!
    const currentVersion = app.getVersion();
    const versionFile = path.join(folderPath, 'orbit-app-version.txt');
    const appDirDest = path.join(folderPath, 'Orbit-Hub-App');
    const setupExeDest = path.join(folderPath, 'Orbit-Hub-Setup.exe');

    const prevVersion = fs.existsSync(versionFile)
      ? fs.readFileSync(versionFile, 'utf-8').trim()
      : '';
    const hasExistingAppBackup = fs.existsSync(setupExeDest) || fs.existsSync(path.join(appDirDest, 'Orbit Hub.exe'));

    let appCopied = false;
    let appSkippedSameVersion = false;
    let appBackupMode = 'none';

    if (prevVersion === currentVersion && hasExistingAppBackup) {
      appSkippedSameVersion = true;
      appBackupMode = fs.existsSync(setupExeDest) ? 'installer' : 'portable-app';
    } else if (app.isPackaged) {
      // Check if an installer .exe for this version exists nearby, otherwise copy the portable installed app directory
      const execDir = path.dirname(process.execPath);
      const os = require('os');
      const setupCandidates = [
        path.join(execDir, `Orbit Hub Setup ${currentVersion}.exe`),
        path.join(os.homedir(), 'Downloads', `Orbit Hub Setup ${currentVersion}.exe`),
        path.join(os.homedir(), 'Downloads', 'Desktop App', 'release', `Orbit Hub Setup ${currentVersion}.exe`),
      ];
      const foundSetup = setupCandidates.find((p) => fs.existsSync(p));

      if (foundSetup) {
        fs.copyFileSync(foundSetup, setupExeDest);
        appCopied = true;
        appBackupMode = 'installer';
      } else if (fs.existsSync(execDir)) {
        copyDirSyncOverwrite(execDir, appDirDest);
        appCopied = true;
        appBackupMode = 'portable-app';
      }

      if (appCopied) {
        fs.writeFileSync(versionFile, currentVersion, 'utf-8');
      }
    }

    // 3. Always keep a crisp 2-step restore guide in the backup folder
    const guidePath = path.join(folderPath, 'RESTORE-ON-NEW-PC.txt');
    const guideText = [
      `Orbit Hub Full Backup (v${currentVersion})`,
      `Last Backed Up: ${new Date().toLocaleString()}`,
      '',
      'How to restore on a different Windows PC:',
      '1. Run Orbit-Hub-Setup.exe (or open Orbit-Hub-App\\Orbit Hub.exe).',
      '2. Click "Setup Sync" in the top bar -> "Full System Backup" -> "Restore Full Backup"',
      '   and select "orbit-hub-full-backup.json" from this folder.',
      'All profiles, accounts, transactions, buckets, bills, splits, and settings will be restored.',
    ].join('\r\n');
    fs.writeFileSync(guidePath, guideText, 'utf-8');

    return {
      ok: true,
      dataPath,
      appCopied,
      appSkippedSameVersion,
      appBackupMode,
      version: currentVersion,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
});

ipcMain.handle('backup:readFullBackup', async (_event, { folderPath }) => {
  try {
    if (!folderPath) return { exists: false };
    const fullPath = path.join(folderPath, 'orbit-hub-full-backup.json');
    if (!fs.existsSync(fullPath)) return { exists: false, fullPath };
    const content = fs.readFileSync(fullPath, 'utf-8');
    return { exists: true, fullPath, content };
  } catch (err) {
    return { exists: false, error: err instanceof Error ? err.message : String(err) };
  }
});

// Native PDF Export via hidden BrowserWindow + printToPDF (no about:blank popup!)
ipcMain.handle('export:pdf', async (_event, { html, defaultFileName }) => {
  let pdfWin = null;
  try {
    const saveRes = await dialog.showSaveDialog(mainWindow || undefined, {
      title: 'Save Travel Plan as PDF',
      defaultPath: defaultFileName || 'Orbit_Travel_Plan.pdf',
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (saveRes.canceled || !saveRes.filePath) {
      return { ok: false, canceled: true };
    }

    pdfWin = new BrowserWindow({
      show: false,
      width: 960,
      height: 1200,
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
      },
    });

    await pdfWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    const pdfBuffer = await pdfWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
    });
    fs.writeFileSync(saveRes.filePath, pdfBuffer);
    shell.showItemInFolder(saveRes.filePath);
    return { ok: true, filePath: saveRes.filePath };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    if (pdfWin && !pdfWin.isDestroyed()) {
      pdfWin.destroy();
    }
  }
});

// ================= MOUSE WIGGLER / KEEP-AWAKE =================
let wigglerBlockerId = null;
let wigglerInterval = null;
let wigglerStopTimeout = null;
let wigglerNudges = 0;
let wigglerActive = false;

function nudgeCursorOnce() {
  wigglerNudges += 1;
  if (process.platform === 'win32') {
    const ps = [
      'Add-Type -TypeDefinition @"',
      'using System; using System.Runtime.InteropServices;',
      'public class OrbitCursor {',
      '  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }',
      '  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);',
      '  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);',
      '}',
      '"@;',
      '$p = New-Object OrbitCursor+POINT;',
      '[OrbitCursor]::GetCursorPos([ref]$p) | Out-Null;',
      '[OrbitCursor]::SetCursorPos($p.X + 1, $p.Y) | Out-Null;',
      'Start-Sleep -Milliseconds 60;',
      '[OrbitCursor]::SetCursorPos($p.X, $p.Y) | Out-Null;',
    ].join(' ');
    execFile('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', ps], () => {});
  }
}

function stopWigglerInternal() {
  wigglerActive = false;
  if (wigglerInterval) {
    clearInterval(wigglerInterval);
    wigglerInterval = null;
  }
  if (wigglerStopTimeout) {
    clearTimeout(wigglerStopTimeout);
    wigglerStopTimeout = null;
  }
  if (wigglerBlockerId !== null && powerSaveBlocker.isStarted(wigglerBlockerId)) {
    powerSaveBlocker.stop(wigglerBlockerId);
  }
  wigglerBlockerId = null;
}

ipcMain.handle('wiggler:start', (_event, { intervalSec = 60, nudgeMouse = true, durationMin = 0 }) => {
  stopWigglerInternal();
  wigglerActive = true;
  wigglerNudges = 0;
  wigglerBlockerId = powerSaveBlocker.start('prevent-display-sleep');
  if (nudgeMouse) {
    const ms = Math.max(15, Number(intervalSec) || 60) * 1000;
    wigglerInterval = setInterval(nudgeCursorOnce, ms);
  }
  if (durationMin && Number(durationMin) > 0) {
    wigglerStopTimeout = setTimeout(() => {
      stopWigglerInternal();
    }, Number(durationMin) * 60 * 1000);
  }
  return { active: true, nudges: wigglerNudges };
});

ipcMain.handle('wiggler:stop', () => {
  stopWigglerInternal();
  return { active: false, nudges: wigglerNudges };
});

ipcMain.handle('wiggler:status', () => {
  return { active: wigglerActive, nudges: wigglerNudges };
});

app.on('before-quit', () => {
  stopWigglerInternal();
});
