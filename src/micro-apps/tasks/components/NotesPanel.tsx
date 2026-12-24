import React, { useEffect, useMemo, useRef, useState } from 'react';
import { orbitConfirm } from '../../../shell/ConfirmDialog';
import {
  BookOpen,
  Plus,
  Trash2,
  Pin,
  Search,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  CheckSquare,
  Heading1,
  Heading2,
  Quote,
  Code,
  Highlighter,
  Table,
  Minus,
  Clock,
  Copy,
  Check,
  X,
  FolderPlus,
} from 'lucide-react';
import type { NotePage, NoteSection } from '../types';
import { sanitizeRichHtml, stripHtmlSafely } from '../../../core/sanitize';

interface NotesPanelProps {
  sections: NoteSection[];
  pages: NotePage[];
  onSaveNotes: (sections: NoteSection[], pages: NotePage[]) => void;
}

const SECTION_COLORS = ['#10B981', '#6366F1', '#F59E0B', '#EC4899', '#06B6D4', '#8B5CF6'];

const DEFAULT_SECTIONS: NoteSection[] = [
  { id: 'sec_personal', name: 'Personal', color: '#10B981' },
  { id: 'sec_work', name: 'Work', color: '#6366F1' },
  { id: 'sec_ideas', name: 'Ideas & Plans', color: '#F59E0B' },
];

function stripHtml(html: string): string {
  return stripHtmlSafely(html);
}

export const NotesPanel: React.FC<NotesPanelProps> = ({
  sections: incomingSections,
  pages,
  onSaveNotes,
}) => {
  const sections = incomingSections.length > 0 ? incomingSections : DEFAULT_SECTIONS;
  const [activeSectionId, setActiveSectionId] = useState<string>(sections[0]?.id || 'sec_personal');
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [showAddSection, setShowAddSection] = useState(false);
  const [newSecName, setNewSecName] = useState('');
  const [newSecColor, setNewSecColor] = useState(SECTION_COLORS[0]);
  const [tagInput, setTagInput] = useState('');
  const [copiedPage, setCopiedPage] = useState(false);

  const editorRef = useRef<HTMLDivElement>(null);

  const sectionPages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return pages
      .filter((p) => {
        if (!q && p.sectionId !== activeSectionId) return false;
        if (q) {
          const hay = `${p.title} ${stripHtml(p.contentHtml)} ${p.tags.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort(
        (a, b) =>
          Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) ||
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
  }, [pages, activeSectionId, search]);

  const activePage = useMemo(() => {
    if (activePageId) {
      const found = pages.find((p) => p.id === activePageId);
      if (found) return found;
    }
    return sectionPages[0] || null;
  }, [pages, activePageId, sectionPages]);

  // Sync contentEditable DOM whenever switching to a different page
  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.innerHTML = sanitizeRichHtml(activePage?.contentHtml || '');
    }
  }, [activePage?.id]);

  const handleAddSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSecName.trim()) return;
    const sec: NoteSection = {
      id: `sec_${Date.now().toString(36)}`,
      name: newSecName.trim(),
      color: newSecColor,
    };
    const nextSections = [...sections, sec];
    onSaveNotes(nextSections, pages);
    setActiveSectionId(sec.id);
    setNewSecName('');
    setShowAddSection(false);
  };

  const handleDeleteSection = async (sec: NoteSection) => {
    if (sections.length <= 1) return;
    const count = pages.filter((p) => p.sectionId === sec.id).length;
    if (!(await orbitConfirm({ title: 'Delete Section', message: `Delete section "${sec.name}"${count > 0 ? ` and its ${count} page(s)` : ''}?` }))) return;
    const nextSections = sections.filter((s) => s.id !== sec.id);
    const nextPages = pages.filter((p) => p.sectionId !== sec.id);
    onSaveNotes(nextSections, nextPages);
    if (activeSectionId === sec.id) {
      setActiveSectionId(nextSections[0]?.id || '');
      setActivePageId(null);
    }
  };

  const handleCreatePage = () => {
    const nowIso = new Date().toISOString();
    const page: NotePage = {
      id: `pg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      sectionId: activeSectionId,
      title: 'Untitled Page',
      contentHtml: '',
      tags: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    onSaveNotes(sections, [page, ...pages]);
    setActivePageId(page.id);
  };

  const updateActivePage = (patch: Partial<NotePage>) => {
    if (!activePage) return;
    const nowIso = new Date().toISOString();
    const nextPages = pages.map((p) =>
      p.id === activePage.id ? { ...p, ...patch, updatedAt: nowIso } : p
    );
    onSaveNotes(sections, nextPages);
  };

  const handleDeletePage = async (id: string, title: string) => {
    if (!(await orbitConfirm({ title: 'Delete Page', message: `Delete page "${title || 'Untitled Page'}"?` }))) return;
    const nextPages = pages.filter((p) => p.id !== id);
    onSaveNotes(sections, nextPages);
    if (activePageId === id) setActivePageId(null);
  };

  const execFmt = (cmd: string, value?: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand(cmd, false, value);
    updateActivePage({ contentHtml: sanitizeRichHtml(editorRef.current.innerHTML) });
  };

  const insertHtmlSnippet = (html: string) => {
    if (!editorRef.current) return;
    editorRef.current.focus();
    document.execCommand('insertHTML', false, sanitizeRichHtml(html));
    updateActivePage({ contentHtml: sanitizeRichHtml(editorRef.current.innerHTML) });
  };

  const handleInsertCheckbox = () => {
    insertHtmlSnippet(
      `<div class="flex items-center gap-2 my-1"><input type="checkbox" class="accent-emerald-500 cursor-pointer" /><span>To-do item</span></div>`
    );
  };

  const handleInsertTable = () => {
    insertHtmlSnippet(
      `<table style="width:100%;border-collapse:collapse;margin:8px 0;font-size:12px;"><thead><tr><th style="border:1px solid rgba(148,163,184,0.3);padding:6px;text-align:left;">Column 1</th><th style="border:1px solid rgba(148,163,184,0.3);padding:6px;text-align:left;">Column 2</th><th style="border:1px solid rgba(148,163,184,0.3);padding:6px;text-align:left;">Notes</th></tr></thead><tbody><tr><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">Item</td><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">Value</td><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">—</td></tr><tr><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">Item 2</td><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">Value 2</td><td style="border:1px solid rgba(148,163,184,0.25);padding:6px;">—</td></tr></tbody></table><p><br></p>`
    );
  };

  const handleInsertTimestamp = () => {
    const stamp = new Date().toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    insertHtmlSnippet(`<span style="color:#10B981;font-weight:600;">[${stamp}]</span> `);
  };

  const handleCopyPlain = async () => {
    if (!activePage) return;
    const text = `${activePage.title}\n\n${stripHtml(activePage.contentHtml)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPage(true);
      setTimeout(() => setCopiedPage(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const activeSection = sections.find((s) => s.id === (activePage?.sectionId || activeSectionId)) || sections[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[600px]">
      {/* PANE 1: NOTEBOOK SECTIONS (OneNote Colored Tabs) */}
      <div className="lg:col-span-2 rounded-2xl bg-orbit-card border border-white/8 p-3 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" /> Sections
            </span>
            <button
              type="button"
              onClick={() => setShowAddSection((v) => !v)}
              title="Add Notebook Section"
              className="p-1 rounded-lg hover:bg-white/10 text-slate-400 hover:text-emerald-400"
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </button>
          </div>

          {showAddSection && (
            <form onSubmit={handleAddSection} className="p-2 rounded-xl bg-orbit-bg border border-emerald-500/35 space-y-2">
              <input
                type="text"
                required
                autoFocus
                placeholder="Section name..."
                value={newSecName}
                onChange={(e) => setNewSecName(e.target.value)}
                className="w-full px-2 py-1 rounded-lg bg-orbit-card border border-white/10 text-xs text-white focus:outline-none"
              />
              <div className="flex items-center gap-1">
                {SECTION_COLORS.map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setNewSecColor(col)}
                    className={`w-4 h-4 rounded-full transition ${newSecColor === col ? 'ring-2 ring-white scale-110' : ''}`}
                    style={{ backgroundColor: col }}
                  />
                ))}
              </div>
              <div className="flex justify-end gap-1">
                <button type="button" onClick={() => setShowAddSection(false)} className="px-2 py-0.5 text-[10px] text-slate-400">
                  Cancel
                </button>
                <button type="submit" className="px-2.5 py-0.5 rounded bg-emerald-500 text-slate-950 font-semibold text-[10px]">
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1">
            {sections.map((sec) => {
              const isSelected = activeSectionId === sec.id && !search.trim();
              const count = pages.filter((p) => p.sectionId === sec.id).length;
              return (
                <div
                  key={sec.id}
                  className={`group flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                    isSelected
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                  style={{ borderLeft: `3px solid ${isSelected ? sec.color : 'transparent'}` }}
                  onClick={() => {
                    setActiveSectionId(sec.id);
                    setSearch('');
                    setActivePageId(null);
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: sec.color }} />
                    <span className="truncate">{sec.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] font-mono-num text-slate-500">{count}</span>
                    {sections.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSection(sec);
                        }}
                        aria-label={`Delete section ${sec.name}`}
                        className="orbit-tap sm:opacity-0 sm:group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* PANE 2: PAGES LIST */}
      <div className="lg:col-span-3 rounded-2xl bg-orbit-card border border-white/8 p-3 flex flex-col gap-3">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search all notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-6 py-1.5 rounded-xl bg-orbit-bg border border-white/8 text-xs text-white placeholder:text-slate-500 focus:border-emerald-500/60 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleCreatePage}
            title="New Page"
            className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" /> Page
          </button>
        </div>

        <div className="space-y-1.5 overflow-y-auto max-h-[540px] pr-0.5">
          {sectionPages.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <p className="text-xs text-slate-500">
                {search ? 'No matching pages found.' : 'No pages in this section yet.'}
              </p>
              {!search && (
                <button
                  type="button"
                  onClick={handleCreatePage}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-emerald-400 font-semibold"
                >
                  + Create First Page
                </button>
              )}
            </div>
          ) : (
            sectionPages.map((pg) => {
              const isSelected = activePage?.id === pg.id;
              const preview = stripHtml(pg.contentHtml).slice(0, 70);
              return (
                <div
                  key={pg.id}
                  onClick={() => setActivePageId(pg.id)}
                  className={`group p-2.5 rounded-xl border cursor-pointer transition space-y-1 ${
                    isSelected
                      ? 'bg-orbit-bg border-emerald-500/45'
                      : 'bg-orbit-bg/50 border-white/5 hover:border-white/15'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-semibold text-white truncate">
                      {pg.title || 'Untitled Page'}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {pg.pinned && <Pin className="w-3 h-3 text-emerald-400" />}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePage(pg.id, pg.title);
                        }}
                        aria-label={`Delete page ${pg.title || 'Untitled'}`}
                        className="orbit-tap sm:opacity-0 sm:group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {preview || 'Empty page...'}
                  </p>
                  <div className="text-[9px] font-mono-num text-slate-500">
                    {new Date(pg.updatedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* PANE 3: RICH ONENOTE-STYLE CANVAS */}
      <div className="lg:col-span-7 rounded-2xl bg-orbit-card border border-white/8 flex flex-col overflow-hidden">
        {!activePage ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-3">
            <BookOpen className="w-10 h-10 text-emerald-400/50" />
            <h3 className="text-sm font-bold text-white">OneNote-Style Workspace</h3>
            <p className="text-xs text-slate-400 max-w-sm">
              Organize thoughts into color-coded sections and pages with headings, checklists, tables, highlights, and instant search.
            </p>
            <button
              type="button"
              onClick={handleCreatePage}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs"
            >
              + New Note Page
            </button>
          </div>
        ) : (
          <>
            {/* Formatting Ribbon */}
            <div className="px-3 py-2 bg-orbit-bg border-b border-white/8 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-0.5">
                {[
                  { icon: <Heading1 className="w-3.5 h-3.5" />, title: 'Heading 1', onClick: () => execFmt('formatBlock', 'H2') },
                  { icon: <Heading2 className="w-3.5 h-3.5" />, title: 'Heading 2', onClick: () => execFmt('formatBlock', 'H3') },
                  { icon: <Bold className="w-3.5 h-3.5" />, title: 'Bold (Ctrl+B)', onClick: () => execFmt('bold') },
                  { icon: <Italic className="w-3.5 h-3.5" />, title: 'Italic (Ctrl+I)', onClick: () => execFmt('italic') },
                  { icon: <Underline className="w-3.5 h-3.5" />, title: 'Underline (Ctrl+U)', onClick: () => execFmt('underline') },
                  { icon: <Strikethrough className="w-3.5 h-3.5" />, title: 'Strikethrough', onClick: () => execFmt('strikeThrough') },
                  { icon: <Highlighter className="w-3.5 h-3.5 text-amber-400" />, title: 'Highlight', onClick: () => execFmt('hiliteColor', 'rgba(245, 158, 11, 0.35)') },
                  { icon: <List className="w-3.5 h-3.5" />, title: 'Bullet List', onClick: () => execFmt('insertUnorderedList') },
                  { icon: <ListOrdered className="w-3.5 h-3.5" />, title: 'Numbered List', onClick: () => execFmt('insertOrderedList') },
                  { icon: <CheckSquare className="w-3.5 h-3.5 text-emerald-400" />, title: 'Insert To-Do Checkbox', onClick: handleInsertCheckbox },
                  { icon: <Quote className="w-3.5 h-3.5" />, title: 'Quote Block', onClick: () => execFmt('formatBlock', 'BLOCKQUOTE') },
                  { icon: <Code className="w-3.5 h-3.5" />, title: 'Code Block', onClick: () => execFmt('formatBlock', 'PRE') },
                  { icon: <Table className="w-3.5 h-3.5 text-indigo-400" />, title: 'Insert Table', onClick: handleInsertTable },
                  { icon: <Minus className="w-3.5 h-3.5" />, title: 'Insert Divider', onClick: () => execFmt('insertHorizontalRule') },
                  { icon: <Clock className="w-3.5 h-3.5" />, title: 'Insert Date & Time', onClick: handleInsertTimestamp },
                ].map((btn) => (
                  <button
                    key={btn.title}
                    type="button"
                    title={btn.title}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      btn.onClick();
                    }}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition"
                  >
                    {btn.icon}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateActivePage({ pinned: !activePage.pinned })}
                  title={activePage.pinned ? 'Unpin page' : 'Pin page'}
                  className={`p-1.5 rounded-lg transition ${
                    activePage.pinned ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleCopyPlain}
                  title="Copy page text"
                  className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[11px] text-slate-300 flex items-center gap-1"
                >
                  {copiedPage ? <><Check className="w-3 h-3 text-emerald-400" /> Copied</> : <><Copy className="w-3 h-3" /> Copy</>}
                </button>
              </div>
            </div>

            {/* Page Title & Metadata */}
            <div className="px-5 pt-4 pb-2 border-b border-white/6 space-y-2">
              <div className="flex items-center gap-2 text-[10px] text-slate-500">
                <span
                  className="px-2 py-0.5 rounded-full font-semibold text-white"
                  style={{ backgroundColor: `${activeSection?.color || '#10B981'}30`, color: activeSection?.color || '#10B981' }}
                >
                  {activeSection?.name || 'Notes'}
                </span>
                <span className="font-mono-num">
                  Updated {new Date(activePage.updatedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                </span>
              </div>
              <input
                type="text"
                value={activePage.title}
                onChange={(e) => updateActivePage({ title: e.target.value })}
                placeholder="Page title..."
                className="w-full bg-transparent text-xl font-bold text-white placeholder:text-slate-600 focus:outline-none"
              />
              {/* Tags Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                {activePage.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-300 text-[10px] font-medium"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => updateActivePage({ tags: activePage.tags.filter((t) => t !== tag) })}
                      className="hover:text-white"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  placeholder="+ tag"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && tagInput.trim()) {
                      e.preventDefault();
                      const clean = tagInput.trim().replace(/^#/, '');
                      if (!activePage.tags.includes(clean)) {
                        updateActivePage({ tags: [...activePage.tags, clean] });
                      }
                      setTagInput('');
                    }
                  }}
                  className="bg-transparent text-[11px] text-slate-300 placeholder:text-slate-600 focus:outline-none w-20"
                />
              </div>
            </div>

            {/* Editable Rich Canvas */}
            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={() => {
                if (editorRef.current) {
                  updateActivePage({ contentHtml: sanitizeRichHtml(editorRef.current.innerHTML) });
                }
              }}
              onClick={(e) => {
                // Persist checkbox checked attribute inside HTML when clicked!
                const target = e.target as HTMLElement;
                if (target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'checkbox') {
                  const cb = target as HTMLInputElement;
                  if (cb.checked) cb.setAttribute('checked', 'checked');
                  else cb.removeAttribute('checked');
                  if (editorRef.current) {
                    updateActivePage({ contentHtml: sanitizeRichHtml(editorRef.current.innerHTML) });
                  }
                }
              }}
              className="flex-1 p-5 text-sm text-slate-200 leading-relaxed focus:outline-none overflow-y-auto min-h-[380px] [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-white [&_h2]:my-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-emerald-300 [&_h3]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_blockquote]:border-l-2 [&_blockquote]:border-emerald-500 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-slate-400 [&_pre]:bg-orbit-bg [&_pre]:p-3 [&_pre]:rounded-xl [&_pre]:font-mono [&_pre]:text-xs"
            />
          </>
        )}
      </div>
    </div>
  );
};
