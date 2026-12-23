import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Lightbulb,
  Map as MapIcon,
  MessageSquare,
  Plus,
  Share2,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Utensils,
} from 'lucide-react';
import { buildOrbitDeepLink } from '../../../core/socialShare';
import { SocialShareBar } from '../../../shell/SocialShareBar';
import {
  SHARE_KIND_META,
  type CommunityShare,
  type CommunityShareKind,
} from './communityMeta';
import type { CommunityAppController } from './useCommunityApp';

const SHARE_FILTERS: Array<{
  id: 'all' | CommunityShareKind;
  label: string;
  Icon?: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'All' },
  { id: 'meal', label: 'Meals', Icon: Utensils },
  { id: 'media', label: 'Books & Movies', Icon: BookOpen },
  { id: 'trip', label: 'Trips', Icon: MapIcon },
  { id: 'template', label: 'Templates', Icon: ClipboardList },
  { id: 'tip', label: 'Tips', Icon: Lightbulb },
];

function ShareEmbed({ share }: { share: CommunityShare }) {
  if (share.kind === 'template' && share.templatePayload) {
    const tp = share.templatePayload;
    return (
      <div className="rounded-xl bg-orbit-bg border border-white/6 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/6 flex items-center justify-between text-[11.5px] text-slate-400">
          <strong className="text-slate-200 font-semibold">{tp.itemCount} pre-built items</strong>
          <span>Food &amp; Non-Food</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/6">
          {(tp.groups || []).slice(0, 4).map((g) => (
            <div key={g.name} className="px-3.5 py-2.5 flex flex-col gap-0.5">
              <span className="text-xs font-medium text-slate-200 truncate">{g.name}</span>
              <span className="text-[11px] font-mono-num text-slate-500">{g.count} items</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (share.kind === 'meal' && share.mealPayload) {
    const mp = share.mealPayload;
    const phases = new Map<string, typeof mp.ingredients>();
    for (const ing of mp.ingredients || []) {
      const key = ing.group?.trim() || 'Ingredients';
      const arr = phases.get(key) || [];
      arr.push(ing);
      phases.set(key, arr);
    }
    const phaseEntries = Array.from(phases.entries()).slice(0, 2);
    return (
      <div className="rounded-xl bg-orbit-bg border border-white/6 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/6 flex items-center justify-between text-[11.5px] text-slate-400">
          <span className="inline-flex items-center gap-2 text-slate-200 font-medium">
            <span
              className={`w-2.5 h-2.5 rounded-sm border flex items-center justify-center ${
                mp.diet === 'non-veg' ? 'border-rose-500' : 'border-emerald-500'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  mp.diet === 'non-veg' ? 'bg-rose-500' : 'bg-emerald-500'
                }`}
              />
            </span>
            {mp.mealType || 'Meal'}
          </span>
          <span className="font-mono-num">
            {(mp.prepMins || 0) + (mp.cookMins || 0)} min Â· {mp.servings} servings
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/6">
          {phaseEntries.map(([phase, list]) => (
            <div key={phase} className="px-3.5 py-2.5 space-y-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-slate-500">
                {phase}
              </div>
              {list.slice(0, 3).map((ing, i) => (
                <div key={`${ing.name}_${i}`} className="flex justify-between gap-2 text-xs text-slate-300">
                  <span className="truncate">{ing.name}</span>
                  <span className="font-mono-num text-[11px] text-slate-500 shrink-0">
                    {ing.qty}{ing.unit ? ` ${ing.unit}` : ''}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
        {mp.servingNote && (
          <div className="px-3.5 py-2 border-t border-white/6 text-[11.5px] text-slate-400">
            <strong className="text-emerald-400 font-medium">Serving note:</strong> {mp.servingNote}
          </div>
        )}
      </div>
    );
  }

  if (share.kind === 'media' && share.mediaPayload) {
    const md = share.mediaPayload;
    return (
      <div className="rounded-xl bg-orbit-bg border border-white/6 p-3 flex items-center gap-3.5">
        {md.posterUrl ? (
          <img loading="lazy" decoding="async"
            src={md.posterUrl}
            alt={md.title}
            className="w-12 h-18 rounded-md object-cover shrink-0 border border-white/10"
          />
        ) : (
          <div className="w-12 h-18 rounded-md bg-white/5 border border-white/10 flex items-center justify-center text-[9px] font-semibold text-slate-400 text-center p-1 shrink-0">
            {md.kind}
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-slate-400">
            {md.rating ? (
              <span className="font-mono-num font-semibold text-amber-400">â˜… {md.rating.toFixed(1)}</span>
            ) : null}
            {md.author && <span>Â· {md.author}</span>}
            {md.pages ? <span className="font-mono-num">Â· {md.pages}p</span> : null}
            {md.hours ? <span className="font-mono-num">Â· {md.hours}h</span> : null}
            {md.spanLabel && <span className="font-mono-num">Â· {md.spanLabel}</span>}
          </div>
          {md.quote && (
            <p className="border-l-2 border-emerald-500/50 pl-2.5 font-serif italic text-xs text-slate-300 leading-snug">
              â€œ{md.quote}â€
            </p>
          )}
        </div>
      </div>
    );
  }

  if (share.kind === 'trip' && share.tripPayload) {
    const tp = share.tripPayload;
    return (
      <div className="rounded-xl bg-orbit-bg border border-white/6 overflow-hidden">
        <div className="px-3.5 py-2 border-b border-white/6 flex items-center justify-between text-[11.5px]">
          <strong className="text-slate-200 font-semibold">{tp.numDays} days Â· {tp.destination}</strong>
          {tp.budgetPerPerson && <span className="font-mono-num text-slate-400">{tp.budgetPerPerson}</span>}
        </div>
        <div className="px-3.5 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-slate-300">
          {(tp.stops || []).slice(0, 5).map((st, i, arr) => (
            <React.Fragment key={`${st}_${i}`}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded-full bg-white/8 text-[10px] font-mono-num font-semibold text-slate-400 flex items-center justify-center">
                  {i + 1}
                </span>
                {st}
              </span>
              {i < arr.length - 1 && <span className="text-slate-600 text-[11px]">â†’</span>}
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  }

  return null;
}

export const CommunitySharesTab: React.FC<{ ctx: CommunityAppController }> = ({ ctx }) => {
  const {
    section,
    cloud,
    canPost,
    isModerator,
    shares,
    shareComments,
    gameSuggestions,
    searchQuery,
    handleToggleShareVote,
    handleToggleShareSave,
    handleAddShareComment,
    handleCloneShare,
    handleDeleteShare,
    handleToggleGameVote,
    openShareModal,
    setSection,
    setActiveCommentShareId,
  } = ctx;

  const [catFilter, setCatFilter] = useState<'all' | CommunityShareKind>('all');
  const [sortBy, setSortBy] = useState<'liked' | 'latest' | 'saved'>('liked');
  const [openCommentShareId, setOpenCommentShareId] = useState<string | null>(null);
  const [openSocialShareId, setOpenSocialShareId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const visibleShares = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = shares.filter((s) => {
      if (catFilter !== 'all' && s.kind !== catFilter) return false;
      if (!q) return true;
      return `${s.title} ${s.body} ${s.authorName}`.toLowerCase().includes(q);
    });
    return [...filtered].sort((a, b) => {
      if (sortBy === 'latest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'saved') return b.saverUids.length - a.saverUids.length;
      return (b.likerUids.length - b.unlikerUids.length) - (a.likerUids.length - a.unlikerUids.length);
    });
  }, [shares, catFilter, sortBy, searchQuery]);

  const contributors = useMemo(() => {
    const map = new Map<string, { name: string; count: number }>();
    for (const s of shares) {
      const prev = map.get(s.authorName);
      map.set(s.authorName, { name: s.authorName, count: (prev?.count || 0) + 1 });
    }
    return Array.from(map.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
  }, [shares]);

  if (section !== 'shares') return null;

  const uid = cloud.user?.uid || '';

  return (
    <div className="space-y-4">
      {/* Secondary Filter Bar: Quiet borderless tonal chips + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="hidden sm:flex items-center gap-0.5 flex-wrap">
          {SHARE_FILTERS.map(({ id, label, Icon }) => {
            const active = catFilter === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCatFilter(id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-white/10 text-white font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                {label}
              </button>
            );
          })}
        </div>

        {/* Mobile dropdowns */}
        <div className="grid grid-cols-2 gap-2 w-full sm:hidden">
          <select
            aria-label="Filter share category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | CommunityShareKind)}
            className="media-select w-full px-2.5 py-2 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
          >
            <option value="all">All shares</option>
            <option value="meal">Meals</option>
            <option value="media">Books &amp; Movies</option>
            <option value="trip">Trips</option>
            <option value="template">Templates</option>
            <option value="tip">Tips</option>
          </select>
          <select
            aria-label="Sort shares"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="media-select w-full px-2.5 py-2 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
          >
            <option value="liked">Top liked</option>
            <option value="latest">Latest</option>
            <option value="saved">Most saved</option>
          </select>
        </div>

        <select
          aria-label="Sort shares"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="hidden sm:block media-select px-2.5 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-slate-200 cursor-pointer"
        >
          <option value="liked">Top liked</option>
          <option value="latest">Latest</option>
          <option value="saved">Most saved</option>
        </select>
      </div>

      {/* Main Grid + Quiet Side Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_270px] gap-6 items-start">
        <div className="space-y-3 min-w-0">
          {visibleShares.length === 0 ? (
            <div className="p-10 rounded-2xl bg-orbit-card border border-dashed border-white/10 text-center space-y-2.5">
              <p className="text-sm font-semibold text-white">No shared items yet</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Share a recipe from your Meals Vault, a book or movie review, a trip route, or a grocery template so others can clone it in one click.
              </p>
              <button
                type="button"
                onClick={() => openShareModal('meal')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Share first item
              </button>
            </div>
          ) : (
            visibleShares.map((s) => {
              const liked = Boolean(uid && s.likerUids.includes(uid));
              const unliked = Boolean(uid && s.unlikerUids.includes(uid));
              const saved = Boolean(uid && s.saverUids.includes(uid));
              const canDelete = isModerator || (uid && s.authorUid === uid);
              const comments = shareComments[s.id] || [];
              const initials = s.authorName
                .split(/\s+/)
                .slice(0, 2)
                .map((p) => p[0] || '')
                .join('')
                .toUpperCase();
              const meta = SHARE_KIND_META[s.kind];

              return (
                <article
                  key={s.id}
                  className="rounded-2xl bg-orbit-card border border-white/8 hover:border-white/15 p-4 sm:p-5 space-y-3 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0 text-xs">
                      <span className="w-6 h-6 rounded-full bg-white/8 border border-white/10 text-[10px] font-semibold text-slate-200 flex items-center justify-center shrink-0">
                        {initials || 'O'}
                      </span>
                      <span className="font-semibold text-white inline-flex items-center gap-1 truncate">
                        {s.authorName}
                        {s.authorIsAdmin && (
                          <span title="Maintainer">
                            <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                          </span>
                        )}
                      </span>
                      <span className="text-slate-600">Â·</span>
                      <span className="text-slate-400 shrink-0">{s.createdAt.slice(0, 10)}</span>
                      <span className="text-slate-600">Â·</span>
                      <span className="text-slate-300 font-medium shrink-0">{meta.label}</span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleShareSave(s)}
                        aria-label="Bookmark share"
                        className={`inline-flex items-center gap-1 px-1.5 py-1 rounded-lg text-xs font-mono-num transition cursor-pointer ${
                          saved ? 'text-emerald-400' : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
                        <span>{s.saverUids.length}</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDeleteShare(s.id)}
                          aria-label="Delete share"
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-[15px] font-semibold text-white leading-snug">{s.title}</h3>
                    {s.body && (
                      <p className="text-[13px] text-slate-400 leading-relaxed max-w-[68ch]">{s.body}</p>
                    )}
                  </div>

                  <ShareEmbed share={s} />

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/6">
                    <div className="flex items-center gap-2">
                      {/* Grouped monochrome vote capsule */}
                      <div className="inline-flex items-center h-8 rounded-lg bg-orbit-bg border border-white/10 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => handleToggleShareVote(s, 'like')}
                          aria-label="Like"
                          className={`h-full px-2.5 inline-flex items-center gap-1.5 text-xs font-mono-num cursor-pointer transition ${
                            liked
                              ? 'bg-emerald-500/15 text-emerald-400 font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <ThumbsUp className="w-3 h-3" />
                          <span>{s.likerUids.length}</span>
                        </button>
                        <span className="w-px h-4 bg-white/10" />
                        <button
                          type="button"
                          onClick={() => handleToggleShareVote(s, 'unlike')}
                          aria-label="Unlike"
                          className={`h-full px-2.5 inline-flex items-center gap-1.5 text-xs font-mono-num cursor-pointer transition ${
                            unliked
                              ? 'bg-rose-500/15 text-rose-400 font-semibold'
                              : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <ThumbsDown className="w-3 h-3" />
                          <span>{s.unlikerUids.length}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenCommentShareId((curr) => {
                            const next = curr === s.id ? null : s.id;
                            setActiveCommentShareId(next);
                            return next;
                          })
                        }
                        className="h-8 px-2 rounded-lg text-xs font-mono-num text-slate-400 hover:text-white hover:bg-white/[0.04] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>{Math.max(s.commentCount || 0, comments.length)}</span>
                      </button>

                      <button
                        type="button"
                        aria-label="Share post to socials"
                        onClick={() =>
                          setOpenSocialShareId((curr) => (curr === s.id ? null : s.id))
                        }
                        className={`h-8 px-2 rounded-lg text-xs inline-flex items-center gap-1 cursor-pointer transition ${
                          openSocialShareId === s.id
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCloneShare(s)}
                      className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-xs font-medium text-slate-100 inline-flex items-center gap-1.5 cursor-pointer transition active:scale-[0.97]"
                    >
                      <Plus className="w-3 h-3" />
                      {meta.cloneLabel}
                    </button>
                  </div>

                  {openSocialShareId === s.id && (
                    <div className="rounded-xl bg-orbit-bg border border-white/8 p-2.5">
                      <SocialShareBar
                        compact
                        title={`${s.title} â€” Orbit Hub Community`}
                        text={`Check out "${s.title}" on Orbit Hub Community (${meta.label})`}
                        url={buildOrbitDeepLink({ app: 'community', ref: `share-${s.kind}` })}
                        hashtags={['orbithub', 'productivity']}
                        onNotify={(msg) => ctx.showToast(msg)}
                      />
                    </div>
                  )}

                  {openCommentShareId === s.id && (
                    <div className="rounded-xl bg-orbit-bg border border-white/6 p-3 space-y-2">
                      {comments.length === 0 ? (
                        <div className="text-xs text-slate-500">No notes yet â€” share a tip or variation.</div>
                      ) : (
                        <div className="divide-y divide-white/6">
                          {comments.map((c) => (
                            <div key={c.id} className="py-2 first:pt-0 text-xs">
                              <div className="flex items-center gap-1.5">
                                <strong className="text-slate-100 font-semibold">{c.authorName}</strong>
                                {c.isAdmin && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
                                <span className="text-[10.5px] text-slate-500 ml-1">
                                  {c.createdAt.slice(0, 10)}
                                </span>
                              </div>
                              <p className="text-slate-300 mt-0.5 leading-snug">{c.text}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      {canPost && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const txt = (drafts[s.id] || '').trim();
                            if (!txt) return;
                            handleAddShareComment(s.id, txt);
                            setDrafts((prev) => ({ ...prev, [s.id]: '' }));
                          }}
                          className="flex gap-2 pt-1"
                        >
                          <input
                            value={drafts[s.id] || ''}
                            onChange={(e) => setDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))}
                            placeholder="Add a helpful note..."
                            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-orbit-card border border-white/10 text-xs text-white"
                          />
                          <button
                            type="submit"
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
                          >
                            Post
                          </button>
                        </form>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Quiet Editorial Side Rail */}
        <aside className="hidden lg:flex flex-col gap-6 sticky top-4">
          <section className="space-y-2">
            <div className="pb-2 border-b border-white/8 flex items-center justify-between text-[11.5px] font-semibold text-slate-400">
              <span>Top contributors</span>
              <span>Community</span>
            </div>
            {contributors.length === 0 ? (
              <p className="text-xs text-slate-500 py-1">Be the first contributor.</p>
            ) : (
              contributors.map((c, idx) => (
                <div key={c.name} className="flex items-center justify-between py-1 text-xs">
                  <span className="text-slate-200 truncate">
                    <span className="font-mono-num text-slate-500 mr-2">{idx + 1}</span>
                    {c.name}
                  </span>
                  <span className="font-mono-num text-slate-400 shrink-0">{c.count}</span>
                </div>
              ))
            )}
          </section>

          <section className="space-y-2">
            <div className="pb-2 border-b border-white/8 flex items-center justify-between text-[11.5px] font-semibold text-slate-400">
              <span>Next game vote</span>
              <button
                type="button"
                onClick={() => setSection('leaderboard')}
                className="text-emerald-400 hover:underline font-medium cursor-pointer"
              >
                View all
              </button>
            </div>
            {gameSuggestions.length === 0 ? (
              <p className="text-xs text-slate-500 py-1">No game votes yet.</p>
            ) : (
              gameSuggestions.slice(0, 3).map((g) => {
                const liked = Boolean(uid && g.likerUids.includes(uid));
                return (
                  <div key={g.id} className="flex items-center justify-between gap-2 py-1 text-xs">
                    <span className="text-slate-300 truncate">{g.title}</span>
                    <button
                      type="button"
                      onClick={() => handleToggleGameVote(g, 'like')}
                      className={`h-6 px-2 rounded-md border text-[11px] font-mono-num inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                        liked
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                          : 'bg-orbit-bg border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <ThumbsUp className="w-2.5 h-2.5" />
                      {g.likerUids.length}
                    </button>
                  </div>
                );
              })
            )}
          </section>
        </aside>
      </div>
    </div>
  );
};
