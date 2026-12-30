import { fetchWithTimeout } from '../core/http';
import { APP_VERSION } from '../core/version';
import React, { useEffect, useState } from 'react';
import {
  X,
  Download,
  Monitor,
  Apple,
  Globe,
  CheckCircle2,
  ExternalLink,
  Copy,
  Check,
  ShieldCheck,
  Loader2,
} from 'lucide-react';

interface DownloadAppsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

interface LatestReleaseInfo {
  tag_name: string;
  published_at: string;
  html_url: string;
  assets: ReleaseAsset[];
}

const REPO = 'MRVKY220895/Orbit-Hub';
const LATEST_WIN_URL = `https://github.com/${REPO}/releases/latest/download/Orbit-Hub-Windows-Setup.exe`;
const LATEST_MAC_ARM_URL = `https://github.com/${REPO}/releases/latest/download/Orbit-Hub-macOS-AppleSilicon.dmg`;
const LATEST_MAC_INTEL_URL = `https://github.com/${REPO}/releases/latest/download/Orbit-Hub-macOS-Intel.dmg`;
const RELEASES_PAGE_URL = `https://github.com/${REPO}/releases/latest`;

function formatSize(bytes?: number): string {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DownloadAppsModal: React.FC<DownloadAppsModalProps> = ({ isOpen, onClose }) => {
  const detectedOs = (() => {
    const ua = navigator.userAgent.toLowerCase();
    if (/android|iphone|ipad|ipod|mobile/.test(ua)) return 'mobile' as const;
    if (ua.includes('mac')) return 'mac' as const;
    if (ua.includes('win')) return 'windows' as const;
    return 'windows' as const;
  })();

  const [guideTab, setGuideTab] = useState<'windows' | 'mac'>(detectedOs === 'mac' ? 'mac' : 'windows');
  const [release, setRelease] = useState<LatestReleaseInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    fetchWithTimeout(`https://api.github.com/repos/${REPO}/releases/latest`, { timeoutMs: 8000, retries: 1 })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: LatestReleaseInfo | null) => {
        if (active && data?.tag_name) setRelease(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const assets = release?.assets || [];
  const winAsset =
    assets.find((a) => a.name === 'Orbit-Hub-Windows-Setup.exe') ||
    assets.find((a) => a.name.toLowerCase().endsWith('.exe') && !a.name.toLowerCase().includes('uninstaller'));
  const macArmAsset =
    assets.find((a) => a.name === 'Orbit-Hub-macOS-AppleSilicon.dmg') ||
    assets.find((a) => a.name.toLowerCase().includes('arm64') && a.name.toLowerCase().endsWith('.dmg'));
  const macIntelAsset =
    assets.find((a) => a.name === 'Orbit-Hub-macOS-Intel.dmg') ||
    assets.find((a) => a.name.toLowerCase().endsWith('.dmg') && !a.name.toLowerCase().includes('arm64'));

  const winDownloadUrl = winAsset?.browser_download_url || LATEST_WIN_URL;
  const macArmDownloadUrl = macArmAsset?.browser_download_url || LATEST_MAC_ARM_URL;
  const macIntelDownloadUrl = macIntelAsset?.browser_download_url || LATEST_MAC_INTEL_URL;

  const handleCopyShareLink = async () => {
    const shareText = [
      `Orbit Hub Desktop & Web (${release?.tag_name || 'Latest'})`,
      `Web App: https://orbit-hub-66a1c.web.app`,
      `Windows (.exe): ${winDownloadUrl}`,
      `macOS Apple Silicon (.dmg): ${macArmDownloadUrl}`,
      `macOS Intel (.dmg): ${macIntelDownloadUrl}`,
      `All Releases: ${RELEASES_PAGE_URL}`,
    ].join('\n');
    await navigator.clipboard.writeText(shareText);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto orbit-sheet-fade">
      <div className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-2xl bg-orbit-card border border-white/10 shadow-2xl overflow-hidden sm:my-auto pb-safe orbit-enter-soft">
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <div className="w-9 h-1 rounded-full bg-white/20" aria-hidden="true" />
        </div>
        {/* Flat calm Header (no rainbow gradient or sparkle icon) */}
        <div className="px-5 sm:px-6 py-4 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center flex-wrap gap-2">
              <h2 className="text-base font-extrabold text-white">Download Orbit Hub Desktop</h2>
              {loading ? (
                <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin" />
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono-num font-bold">
                  {release?.tag_name || `v${APP_VERSION}`}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Always links to the latest release for Windows &amp; macOS · Syncs in real time with this Web App.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/8 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Download Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Windows Card */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                detectedOs === 'windows'
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-orbit-bg border-white/10'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Monitor className="w-4 h-4 text-emerald-400" />
                    Windows (x64)
                  </div>
                  {detectedOs === 'windows' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-500 text-slate-950">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Windows 10 / 11 Installer (.exe){winAsset ? ` · ${formatSize(winAsset.size)}` : ''}
                </p>
              </div>
              <a
                href={winDownloadUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Download className="w-4 h-4" /> Download for Windows (.exe)
              </a>
            </div>

            {/* macOS Card — calm secondary styling so one emerald primary CTA leads */}
            <div
              className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${
                detectedOs === 'mac'
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-orbit-bg border-white/10'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-white font-bold text-sm">
                    <Apple className="w-4 h-4 text-slate-200" />
                    macOS (.dmg)
                  </div>
                  {detectedOs === 'mac' && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-500 text-slate-950">
                      Recommended
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Apple Silicon (M1–M4) &amp; Intel Macs
                </p>
              </div>
              <div className="flex flex-col gap-1.5">
                <a
                  href={macArmDownloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`orbit-tap w-full py-2 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition ${
                    detectedOs === 'mac'
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                      : 'bg-white/10 hover:bg-white/18 text-white'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" /> Apple Silicon (M1–M4){macArmAsset ? ` · ${formatSize(macArmAsset.size)}` : ''}
                </a>
                <a
                  href={macIntelDownloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="orbit-tap w-full py-1.5 px-3 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 font-semibold text-[11px] flex items-center justify-center gap-1.5 transition"
                >
                  <Download className="w-3 h-3" /> Intel Mac (.dmg){macIntelAsset ? ` · ${formatSize(macIntelAsset.size)}` : ''}
                </a>
              </div>
            </div>
          </div>

          {/* Share / Releases Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-orbit-bg border border-white/8 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>Prefer no install? Use this Web App directly or click browser <strong>Install App (PWA)</strong>.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="orbit-tap min-h-[38px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
              >
                {copiedUrl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400 orbit-icon-pop" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedUrl ? 'Copied Links!' : 'Copy All Links'}
              </button>
              <a
                href={release?.html_url || RELEASES_PAGE_URL}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 text-indigo-300 text-[11px] font-semibold flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" /> All Releases
              </a>
            </div>
          </div>

          {/* Step-by-Step How-To Install Guide */}
          <div className="rounded-2xl bg-orbit-bg border border-white/10 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                How to Install &amp; Sync (Step-by-Step)
              </div>
              <div className="flex items-center gap-1 p-0.5 rounded-xl bg-orbit-card border border-white/8">
                <button
                  type="button"
                  onClick={() => setGuideTab('windows')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    guideTab === 'windows' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  Windows Guide
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTab('mac')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    guideTab === 'mac' ? 'bg-indigo-500/20 text-indigo-300' : 'text-slate-400'
                  }`}
                >
                  macOS Guide
                </button>
              </div>
            </div>

            {guideTab === 'windows' ? (
              <ol className="space-y-2 text-xs text-slate-300 list-decimal pl-5">
                <li>
                  Click <strong>Download for Windows (.exe)</strong> above to get the latest <code className="text-emerald-300">Orbit-Hub-Windows-Setup.exe</code>.
                </li>
                <li>
                  Double-click the downloaded <code className="text-slate-200">.exe</code> file. If Windows Defender SmartScreen appears (normal for unsigned preview builds), click <strong>More info → Run anyway</strong>.
                </li>
                <li>
                  Orbit Hub installs automatically and opens on your desktop (no admin rights required).
                </li>
                <li>
                  <strong>Choose Your Mode:</strong> Use <strong>100% Local Mode</strong> immediately, OR click <strong>Setup Sync → Orbit Cloud</strong> to sign in with your Email + Zero-Knowledge Sync Passphrase for real-time Web ↔ Windows sync.
                </li>
              </ol>
            ) : (
              <ol className="space-y-2 text-xs text-slate-300 list-decimal pl-5">
                <li>
                  Download <strong>Apple Silicon (M1–M4)</strong> for modern Macs, or <strong>Intel Mac</strong> for older Macs.
                </li>
                <li>
                  Open the <code className="text-indigo-300">.dmg</code> file and drag <strong>Orbit Hub</strong> into your <strong>Applications</strong> folder.
                </li>
                <li>
                  <strong>First Launch (macOS Gatekeeper):</strong> Because preview builds are unsigned, right-click (or Control-click) <strong>Orbit Hub</strong> in Applications → click <strong>Open → Open</strong>. (Or run <code className="text-amber-300">xattr -cr "/Applications/Orbit Hub.app"</code> in Terminal once.)
                </li>
                <li>
                  <strong>Choose Your Mode:</strong> Use <strong>100% Local Mode</strong> offline, OR click <strong>Setup Sync → Orbit Cloud</strong> to sync in real time with Web &amp; Windows using Zero-Knowledge AES-256-GCM encryption.
                </li>
              </ol>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-white/6 text-[11px] text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Your data stays 100% private — Zero-Knowledge E2EE when Cloud Sync is enabled, or 100% local IndexedDB offline.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
