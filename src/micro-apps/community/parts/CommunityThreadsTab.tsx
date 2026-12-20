import React, { useState } from 'react';
import { Send, Trash2, Plus, Lock, Unlock, X } from 'lucide-react';
import type { CommunityThread } from './communityMeta';
import type { CommunityAppController } from './useCommunityApp';

export const CommunityThreadsTab: React.FC<{ ctx: CommunityAppController }> = ({ ctx }) => {
  const { activeThread, activeThreadId, canPost, chatText, cloud, filteredThreads, handleCreateThread, handleDeleteMessage, handleDeleteThread, handleSendThreadMessage, handleToggleLockThread, isModerator, newThreadTitle, newThreadTopic, searchQuery, section, setActiveThreadId, setChatText, setNewThreadTitle, setNewThreadTopic, threadMessages } = ctx;
  const [composerOpenMobile, setComposerOpenMobile] = useState(false);
  return (
    <>
      {section === 'threads' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Thread List + New Thread */}
          <div className="lg:col-span-4 space-y-3">
            <button
              type="button"
              onClick={() => setComposerOpenMobile((v) => !v)}
              className="orbit-tap lg:hidden w-full h-11 px-3.5 rounded-2xl bg-orbit-card border border-white/10 text-xs font-bold text-white flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-2">
                {composerOpenMobile ? <X className="w-4 h-4 text-slate-400" /> : <Plus className="w-4 h-4 text-emerald-400" />}
                {composerOpenMobile ? 'Close New Thread' : 'Start a Community Thread'}
              </span>
              <span className="text-[10px] font-semibold text-emerald-400">
                {composerOpenMobile ? '' : 'Tap to write'}
              </span>
            </button>
            <form
              onSubmit={(e) => {
                handleCreateThread(e);
                setComposerOpenMobile(false);
              }}
              className={`${composerOpenMobile ? 'block' : 'hidden'} lg:block p-3.5 rounded-2xl bg-orbit-card border border-white/10 space-y-2`}
            >
              <div className="text-xs font-bold text-white">Start a Community Thread</div>
              <input
                value={newThreadTitle}
                onChange={(e) => setNewThreadTitle(e.target.value)}
                placeholder="Thread topic (e.g. Ideas for v3.17)"
                className="w-full px-3 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                required
              />
              <div className="flex items-center gap-2">
                <select
                  value={newThreadTopic}
                  onChange={(e) => setNewThreadTopic(e.target.value as CommunityThread['topic'])}
                  className="flex-1 px-2.5 py-1.5 rounded-xl bg-orbit-bg border border-white/10 text-xs text-slate-200"
                >
                  <option>App Improvement</option>
                  <option>General Chat</option>
                  <option>Tips &amp; Workflows</option>
                  <option>Beta Testing</option>
                  <option>Q&amp;A</option>
                </select>
                <button
                  type="submit"
                  disabled={!canPost}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Start
                </button>
              </div>
              {!canPost && (
                <p className="text-[10px] text-amber-300">
                  Sign in via Setup Sync → Orbit Cloud to start or chat in threads.
                </p>
              )}
            </form>

            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {filteredThreads.length === 0 ? (
                <div className="p-6 text-center rounded-2xl border border-dashed border-white/10 text-xs text-slate-500">
                  {searchQuery.trim() ? 'No threads match your search.' : 'No threads yet. Start the first discussion!'}
                </div>
              ) : (
                filteredThreads.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveThreadId(t.id)}
                    className={`p-3 rounded-2xl border cursor-pointer transition ${
                      activeThreadId === t.id
                        ? 'bg-emerald-500/12 border-emerald-500/40'
                        : 'bg-orbit-card border-white/8 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-white/8 text-[9px] font-bold text-slate-300">
                            {t.topic}
                          </span>
                          {t.locked && <Lock className="w-3 h-3 text-amber-400" />}
                        </div>
                        <div className="text-xs font-bold text-white truncate mt-1">{t.title}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          By {t.authorName} · {t.messageCount || 0} msgs
                        </div>
                      </div>
                      {(isModerator || (cloud.user && cloud.user.uid === t.authorUid)) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteThread(t.id);
                          }}
                          className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          title="Delete Thread"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right: Active Thread Live Chat */}
          <div className="lg:col-span-8 rounded-2xl bg-orbit-card border border-white/10 flex flex-col min-h-[460px] max-h-[600px]">
            {!activeThread ? (
              <div className="flex-1 flex items-center justify-center text-center text-xs text-slate-500 p-8">
                Select a thread or start a new one to chat with the community.
              </div>
            ) : (
              <>
                <div className="px-4 py-3 border-b border-white/8 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-extrabold text-white flex items-center gap-2">
                      {activeThread.title}
                      {activeThread.locked && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          Locked
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {activeThread.topic} · Started by {activeThread.authorName}
                    </div>
                  </div>
                  {isModerator && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleLockThread(activeThread)}
                        className="px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-amber-300 flex items-center gap-1 cursor-pointer"
                      >
                        {activeThread.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                        {activeThread.locked ? 'Unlock' : 'Lock'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(activeThread.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-xs text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete Thread
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {threadMessages.length === 0 ? (
                    <div className="text-center text-xs text-slate-500 py-10">
                      No messages yet — say hello or share your idea!
                    </div>
                  ) : (
                    threadMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-2xl border text-xs ${
                          m.authorRole === 'admin'
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : m.authorRole === 'moderator'
                            ? 'bg-indigo-500/10 border-indigo-500/30'
                            : 'bg-orbit-bg border-white/6'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 font-bold text-white">
                            <span>{m.authorName}</span>
                            {m.authorRole === 'admin' && (
                              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[9px] font-extrabold">
                                Admin
                              </span>
                            )}
                            {m.authorRole === 'moderator' && (
                              <span className="px-1.5 py-0.2 rounded-full bg-indigo-500 text-white text-[9px] font-extrabold">
                                Moderator
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500">
                            <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {(isModerator || (cloud.user && cloud.user.uid === m.authorUid)) && (
                              <button
                                type="button"
                                onClick={() => handleDeleteMessage(activeThread.id, m.id)}
                                className="text-slate-500 hover:text-rose-400 cursor-pointer"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-slate-200 whitespace-pre-line leading-relaxed">{m.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendThreadMessage} className="p-3 border-t border-white/8 flex items-center gap-2">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    disabled={!canPost || (Boolean(activeThread.locked) && !isModerator)}
                    placeholder={
                      activeThread.locked && !isModerator
                        ? 'Thread is locked'
                        : canPost
                        ? 'Write a message in this thread...'
                        : 'Sign in via Orbit Cloud to chat'
                    }
                    className="flex-1 px-3.5 py-2 rounded-xl bg-orbit-bg border border-white/10 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={!canPost || !chatText.trim()}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
};
