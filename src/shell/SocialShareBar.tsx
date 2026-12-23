import React, { useState } from 'react';
import {
  Check,
  Instagram,
  Link2,
  Linkedin,
  MessageCircle,
  Send,
  Share2,
} from 'lucide-react';
import {
  buildOrbitDeepLink,
  buildSocialShareUrls,
  openExternalShareUrl,
  shareToInstagramFlow,
  shareViaNativeSheet,
  type SocialSharePayload,
} from '../core/socialShare';

interface SocialShareBarProps extends SocialSharePayload {
  /** Optional lazy PNG generator so native Share & Instagram attach the real card image */
  getFile?: () => Promise<File | null>;
  label?: string;
  compact?: boolean;
  onNotify?: (msg: string) => void;
}

export const SocialShareBar: React.FC<SocialShareBarProps> = ({
  title,
  text,
  url,
  hashtags,
  ref,
  app,
  getFile,
  label = 'Share to Socials',
  compact = false,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const notify = (msg: string) => onNotify?.(msg);
  const targetUrl = url || buildOrbitDeepLink({ ref, app });
  const shareUrls = buildSocialShareUrls({ title, text, url: targetUrl, hashtags, ref, app });

  const handleNative = async () => {
    setBusy('native');
    try {
      const res = await shareViaNativeSheet({ title, text, url: targetUrl, getFile });
      if (res === 'shared') {
        notify('Shared with Orbit Hub link!');
      } else if (res === 'unsupported') {
        await navigator.clipboard?.writeText(`${text.trim()}\n\n${targetUrl}`).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
        notify('Link & caption copied — ready to paste anywhere!');
      }
    } finally {
      setBusy(null);
    }
  };

  const handleInstagram = async () => {
    setBusy('instagram');
    try {
      await shareToInstagramFlow({ title, text, url: targetUrl, getFile, onNotify: notify });
    } finally {
      setBusy(null);
    }
  };

  const handleCopyLink = async () => {
    const body = text.includes(targetUrl) ? text.trim() : `${text.trim()}\n\n${targetUrl}`;
    await navigator.clipboard?.writeText(body).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    notify('Copied post + clickable Orbit Hub link!');
  };

  const handleLinkedIn = async () => {
    // LinkedIn's offsite sharer only reads the URL, so copy caption too for 1-step paste
    await navigator.clipboard?.writeText(text.includes(targetUrl) ? text : `${text}\n\n${targetUrl}`).catch(() => {});
    openExternalShareUrl(shareUrls.linkedin);
    notify('Opened LinkedIn (caption copied to paste)!');
  };

  const btnBase = compact
    ? 'h-8 px-2 rounded-lg text-[10.5px] font-semibold inline-flex items-center justify-center gap-1 border cursor-pointer transition active:scale-[0.97] disabled:opacity-50'
    : 'h-8 px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 border cursor-pointer transition active:scale-[0.97] disabled:opacity-50';

  return (
    <div className="space-y-1.5">
      {!compact && (
        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-400 px-0.5">
          <span className="font-semibold text-slate-300">{label}</span>
          <span className="truncate opacity-80">Links open Orbit Hub</span>
        </div>
      )}

      <div className={`grid gap-1.5 ${compact ? 'grid-cols-4' : 'grid-cols-4'}`}>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleNative()}
          aria-label="Share via device"
          title="Open device share sheet (attaches card PNG when supported)"
          className={`${btnBase} border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400`}
        >
          <Share2 className="w-3 h-3 shrink-0" />
          <span className="truncate">Share</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openExternalShareUrl(shareUrls.whatsapp);
            notify('Opened WhatsApp share!');
          }}
          aria-label="Share on WhatsApp"
          title="Share directly on WhatsApp"
          className={`${btnBase} border-emerald-500/30 bg-orbit-bg hover:bg-emerald-500/12 text-emerald-400`}
        >
          <MessageCircle className="w-3 h-3 shrink-0" />
          <span className="truncate">WA</span>
        </button>

        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void handleInstagram()}
          aria-label="Share on Instagram"
          title="Share card & caption to Instagram"
          className={`${btnBase} border-pink-500/30 bg-orbit-bg hover:bg-pink-500/12 text-pink-400`}
        >
          <Instagram className="w-3 h-3 shrink-0" />
          <span className="truncate">IG</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openExternalShareUrl(shareUrls.x);
            notify('Opened X post composer!');
          }}
          aria-label="Share on X"
          title="Post directly to X (Twitter)"
          className={`${btnBase} border-white/10 bg-orbit-bg hover:bg-white/8 text-slate-200`}
        >
          <span className="font-black text-[11px] leading-none">𝕏</span>
          <span className="truncate">Post</span>
        </button>

        <button
          type="button"
          onClick={() => void handleLinkedIn()}
          aria-label="Share on LinkedIn"
          title="Share on LinkedIn (caption copied)"
          className={`${btnBase} border-sky-500/30 bg-orbit-bg hover:bg-sky-500/12 text-sky-400`}
        >
          <Linkedin className="w-3 h-3 shrink-0" />
          <span className="truncate">IN</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openExternalShareUrl(shareUrls.telegram);
            notify('Opened Telegram share!');
          }}
          aria-label="Share on Telegram"
          title="Share directly on Telegram"
          className={`${btnBase} border-cyan-500/30 bg-orbit-bg hover:bg-cyan-500/12 text-cyan-400`}
        >
          <Send className="w-3 h-3 shrink-0" />
          <span className="truncate">TG</span>
        </button>

        <button
          type="button"
          onClick={() => {
            openExternalShareUrl(shareUrls.threads);
            notify('Opened Threads post composer!');
          }}
          aria-label="Share on Threads"
          title="Post directly to Threads"
          className={`${btnBase} border-white/10 bg-orbit-bg hover:bg-white/8 text-slate-300`}
        >
          <span className="font-extrabold text-[11px] leading-none">@</span>
          <span className="truncate">Threads</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          aria-label="Copy share link"
          title="Copy caption + clickable Orbit Hub link"
          className={`${btnBase} border-white/10 bg-orbit-bg hover:bg-white/8 text-slate-300`}
        >
          {copied ? (
            <Check className="w-3 h-3 text-emerald-400 shrink-0" />
          ) : (
            <Link2 className="w-3 h-3 shrink-0" />
          )}
          <span className="truncate">{copied ? 'Copied' : 'Link'}</span>
        </button>
      </div>
    </div>
  );
};
