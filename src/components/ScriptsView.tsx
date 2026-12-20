import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Heart,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ScriptAsset } from '../types/vault';
import {
  formatFileSize,
  getScriptFileName,
  getTextByteSize,
  splitFilePath,
} from '../lib/storage';
import { ConfirmDialog } from './ConfirmDialog';

interface ScriptsViewProps {
  scripts: ScriptAsset[];
  initialCreateMode?: 'paste' | null;
  onConsumeInitialCreate?: () => void;
  onSaveScript: (input: {
    id?: string;
    fileName?: string;
    title?: string;
    content: string;
    notes?: string;
    favorite?: boolean;
  }) => Promise<ScriptAsset>;
  onRenameScriptFile: (scriptId: string, newStem: string) => Promise<boolean>;
  onToggleFavorite: (scriptId: string) => void;
  onDeleteScript: (scriptId: string) => void;
  onImportFiles: (files: File[]) => Promise<number>;
  onDownloadScript: (script: ScriptAsset) => void;
  onCopyText: (text: string, label?: string) => void;
}

export function ScriptsView({
  scripts,
  initialCreateMode,
  onConsumeInitialCreate,
  onSaveScript,
  onRenameScriptFile,
  onToggleFavorite,
  onDeleteScript,
  onImportFiles,
  onDownloadScript,
  onCopyText,
}: ScriptsViewProps) {
  const [query, setQuery] = useState('');
  const [onlyFav, setOnlyFav] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(scripts[0]?.id || null);
  const [editing, setEditing] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);
  const [focusBodyOnCreate, setFocusBodyOnCreate] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Inline rename state
  const [renamingFile, setRenamingFile] = useState(false);
  const [fileNameDraft, setFileNameDraft] = useState('');
  const [savingFileName, setSavingFileName] = useState(false);

  // Inline note editing state
  const [editingNoteInline, setEditingNoteInline] = useState(false);
  const [inlineNoteDraft, setInlineNoteDraft] = useState('');
  const [savingNoteInline, setSavingNoteInline] = useState(false);

  // Editor form state
  const [draftFileStem, setDraftFileStem] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftFavorite, setDraftFavorite] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!selectedId && scripts.length > 0) {
      setSelectedId(scripts[0].id);
    } else if (selectedId && !scripts.some((s) => s.id === selectedId)) {
      setSelectedId(scripts[0]?.id || null);
    }
  }, [scripts, selectedId]);

  useEffect(() => {
    setRenamingFile(false);
    setFileNameDraft('');
    setEditingNoteInline(false);
    setInlineNoteDraft('');
  }, [selectedId]);

  const startCreate = (pasteFocus = false) => {
    setCreatingNew(true);
    setEditing(true);
    setRenamingFile(false);
    setEditingNoteInline(false);
    setFocusBodyOnCreate(pasteFocus);
    setFormError('');
    setDraftFileStem('');
    setDraftTitle('');
    setDraftNotes('');
    setDraftContent('');
    setDraftFavorite(false);
  };

  useEffect(() => {
    if (initialCreateMode === 'paste') {
      startCreate(true);
      onConsumeInitialCreate?.();
    }
  }, [initialCreateMode, onConsumeInitialCreate]);

  useEffect(() => {
    if (editing && focusBodyOnCreate) {
      const timer = window.setTimeout(() => {
        bodyTextareaRef.current?.focus();
      }, 40);
      return () => window.clearTimeout(timer);
    }
  }, [editing, focusBodyOnCreate]);

  const totalBytes = useMemo(
    () => scripts.reduce((sum, s) => sum + getTextByteSize(s.content), 0),
    [scripts]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scripts
      .filter((s) => {
        if (onlyFav && !s.favorite) return false;
        if (q) {
          const hay = [s.title, s.fileName, s.notes || '', s.content].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [scripts, query, onlyFav]);

  const selectedScript = useMemo(
    () => scripts.find((s) => s.id === selectedId) || null,
    [scripts, selectedId]
  );

  const selectedFileName = selectedScript ? getScriptFileName(selectedScript) : '';
  const selectedFileParts = selectedFileName
    ? splitFilePath(selectedFileName)
    : { dir: '', stem: '', ext: '.md' };

  const startEdit = (script: ScriptAsset) => {
    const parts = splitFilePath(getScriptFileName(script));
    setCreatingNew(false);
    setEditing(true);
    setRenamingFile(false);
    setEditingNoteInline(false);
    setFocusBodyOnCreate(false);
    setFormError('');
    setDraftFileStem(parts.stem);
    setDraftTitle(script.title);
    setDraftNotes(script.notes || '');
    setDraftContent(script.content);
    setDraftFavorite(script.favorite);
  };

  const handleSave = async () => {
    if (!draftContent.trim()) {
      setFormError('请先输入或粘贴文本内容');
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const ext = !creatingNew && selectedFileParts.ext ? selectedFileParts.ext : '.md';
      const fileName = draftFileStem.trim() ? `${draftFileStem.trim()}${ext}` : undefined;
      const saved = await onSaveScript({
        id: creatingNew ? undefined : selectedScript?.id,
        fileName,
        title: draftTitle.trim() || undefined,
        content: draftContent,
        notes: draftNotes,
        favorite: draftFavorite,
      });
      setSelectedId(saved.id);
      setCreatingNew(false);
      setEditing(false);
      setFocusBodyOnCreate(false);
    } finally {
      setSaving(false);
    }
  };

  const startRenameFile = () => {
    if (!selectedScript) return;
    setFileNameDraft(splitFilePath(getScriptFileName(selectedScript)).stem);
    setRenamingFile(true);
  };

  const cancelRenameFile = () => {
    setRenamingFile(false);
    setFileNameDraft('');
  };

  const submitRenameFile = async () => {
    if (!selectedScript || savingFileName) return;
    setSavingFileName(true);
    try {
      const ok = await onRenameScriptFile(selectedScript.id, fileNameDraft);
      if (ok) {
        setRenamingFile(false);
        setFileNameDraft('');
      }
    } finally {
      setSavingFileName(false);
    }
  };

  const startInlineNote = () => {
    if (!selectedScript) return;
    setInlineNoteDraft(selectedScript.notes || '');
    setEditingNoteInline(true);
  };

  const cancelInlineNote = () => {
    setEditingNoteInline(false);
    setInlineNoteDraft('');
  };

  const submitInlineNote = async () => {
    if (!selectedScript || savingNoteInline) return;
    setSavingNoteInline(true);
    try {
      await onSaveScript({
        id: selectedScript.id,
        fileName: selectedScript.fileName,
        title: selectedScript.title,
        content: selectedScript.content,
        notes: inlineNoteDraft,
        favorite: selectedScript.favorite,
      });
      setEditingNoteInline(false);
      setInlineNoteDraft('');
    } finally {
      setSavingNoteInline(false);
    }
  };

  const handleImportChange = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onImportFiles(Array.from(files));
  };

  const draftByteSize = getTextByteSize(draftContent);
  const selectedByteSize = selectedScript ? getTextByteSize(selectedScript.content) : 0;
  const selectedLineCount = selectedScript
    ? selectedScript.content.split(/\r?\n/).length
    : 0;

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-9 sm:px-8 sm:pt-12">
      {/* Hidden .md/.txt file picker */}
      <input
        ref={importInputRef}
        type="file"
        accept=".md,.markdown,.txt"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleImportChange(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-[#E5E3DC] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766E]">
            Scripts & Prompts
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#171614] sm:text-[34px]">
            提示词 / 剧本库
          </h1>
          <p className="mt-1.5 text-[13px] text-[#7A766E] tabular-nums">
            共 {scripts.length} 篇 Markdown 文档
            {totalBytes > 0 ? ` · ${formatFileSize(totalBytes)}` : ''} · 存放于{' '}
            <span className="font-mono text-[#171614]">scripts/</span> 目录，可直接粘贴生成或拖入 .md
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:border-[#C9C6BC] hover:text-[#171614]"
          >
            <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
            导入 .md
          </button>
          <button
            type="button"
            onClick={() => startCreate(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:border-[#C9C6BC]"
          >
            <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.75} />
            粘贴新建
          </button>
          <button
            type="button"
            onClick={() => startCreate(false)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            新建 .md
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E5E3DC] pb-4 text-xs">
        <button
          type="button"
          onClick={() => setOnlyFav(false)}
          className={`whitespace-nowrap pb-0.5 transition-colors ${
            !onlyFav
              ? 'border-b border-[#171614] font-medium text-[#171614]'
              : 'text-[#7A766E] hover:text-[#171614]'
          }`}
        >
          全部（{scripts.length}）
        </button>
        <button
          type="button"
          onClick={() => setOnlyFav(true)}
          className={`whitespace-nowrap pb-0.5 transition-colors ${
            onlyFav
              ? 'border-b border-[#171614] font-medium text-[#171614]'
              : 'text-[#7A766E] hover:text-[#171614]'
          }`}
        >
          已收藏（{scripts.filter((s) => s.favorite).length}）
        </button>
      </div>

      {/* Two-column Workbench */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left List */}
        <aside className="lg:col-span-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9E9A90]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、文件名或正文…"
              className="h-9 w-full rounded-lg border border-[#E5E3DC] bg-white pl-9 pr-8 text-xs text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="清除搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9E9A90] hover:text-[#171614]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-4 divide-y divide-[#E5E3DC] border-y border-[#E5E3DC]">
            {filtered.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#7A766E]">
                {scripts.length === 0 ? '还没有保存的提示词或剧本文档' : '没有找到匹配的文档'}
              </div>
            ) : (
              filtered.map((script) => {
                const active = !creatingNew && script.id === selectedId;
                const fileName = getScriptFileName(script);
                const sizeLabel = formatFileSize(getTextByteSize(script.content));
                return (
                  <button
                    key={script.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(script.id);
                      setCreatingNew(false);
                      setEditing(false);
                    }}
                    className={`flex w-full items-start justify-between gap-3 px-2.5 py-3.5 text-left transition-colors ${
                      active ? 'bg-[#F0EFEA]' : 'hover:bg-[#F7F6F3]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium text-[#171614]">
                          {script.title}
                        </span>
                        {script.favorite && (
                          <Heart className="h-3 w-3 shrink-0 fill-[#171614] text-[#171614]" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-[#7A766E] tabular-nums">
                        <span className="truncate">{fileName}</span>
                        <span aria-hidden="true" className="shrink-0">
                          ·
                        </span>
                        <span className="shrink-0">{sizeLabel}</span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Reader / Editor */}
        <section className="lg:col-span-8">
          {editing ? (
            <div className="rounded-xl border border-[#E5E3DC] bg-white p-6">
              <div className="flex items-center justify-between border-b border-[#E5E3DC] pb-4">
                <h2 className="text-base font-semibold text-[#171614]">
                  {creatingNew
                    ? focusBodyOnCreate
                      ? '粘贴文本新建 .md 文档'
                      : '新建提示词 / 剧本文档'
                    : '编辑文档'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setCreatingNew(false);
                    setFocusBodyOnCreate(false);
                    setFormError('');
                  }}
                  aria-label="取消编辑"
                  className="text-[#7A766E] hover:text-[#171614]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="script-filename"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      文件名（留空自动生成）
                    </label>
                    <div className="mt-1.5 flex h-10 items-center rounded-lg border border-[#E5E3DC] bg-white px-3 focus-within:border-[#171614]">
                      <input
                        id="script-filename"
                        type="text"
                        value={draftFileStem}
                        onChange={(e) => setDraftFileStem(e.target.value)}
                        placeholder="ep01_scene_prompt"
                        className="min-w-0 flex-1 bg-transparent font-mono text-xs text-[#171614] placeholder:text-[#9E9A90] focus:outline-none"
                      />
                      <span className="shrink-0 font-mono text-xs text-[#7A766E]">
                        {!creatingNew && selectedFileParts.ext ? selectedFileParts.ext : '.md'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="script-title"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      显示标题（留空提取首行）
                    </label>
                    <input
                      id="script-title"
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="例如：第一幕 · 雨夜街拍分镜"
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="script-notes"
                    className="block text-xs font-medium text-[#595650]"
                  >
                    备注（可选，仅展示在应用内，点「复制全文」和导出 .md 不会包含）
                  </label>
                  <input
                    id="script-notes"
                    type="text"
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="例如：适用角色、拍摄场景、搭配 Skill 或使用说明…"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-xs text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="script-content"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      Markdown / 文本内容
                    </label>
                    <span className="font-mono text-[11px] text-[#7A766E] tabular-nums">
                      {draftContent.length} 字符 · {formatFileSize(draftByteSize)}
                    </span>
                  </div>
                  <textarea
                    ref={bodyTextareaRef}
                    id="script-content"
                    rows={14}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="直接粘贴提示词、分镜剧本或 Markdown 文档内容…"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-4 font-mono text-[13px] leading-[1.7] text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:bg-white focus:outline-none"
                  />
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#595650]">
                  <input
                    type="checkbox"
                    checked={draftFavorite}
                    onChange={(e) => setDraftFavorite(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D3D0C6] accent-[#171614]"
                  />
                  设为收藏常用
                </label>

                {formError && (
                  <p className="text-xs font-medium text-[#B42318]">{formError}</p>
                )}

                <div className="flex items-center justify-end gap-2 border-t border-[#E5E3DC] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setCreatingNew(false);
                      setFocusBodyOnCreate(false);
                      setFormError('');
                    }}
                    className="h-9 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] hover:border-[#9E9A90]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSave()}
                    disabled={saving}
                    className="h-9 rounded-lg bg-[#171614] px-5 text-xs font-medium text-white hover:bg-[#2C2A26] disabled:opacity-50"
                  >
                    {creatingNew ? '保存为 .md 文档' : '保存修改'}
                  </button>
                </div>
              </div>
            </div>
          ) : selectedScript ? (
            <div className="rounded-xl border border-[#E5E3DC] bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-4 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#171614]">
                    {selectedScript.title}
                  </h2>

                  {/* Filename + file size + inline rename */}
                  <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-[#7A766E]">
                    <span className="shrink-0">文件：</span>
                    {renamingFile ? (
                      <form
                        className="flex min-w-0 items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitRenameFile();
                        }}
                      >
                        <div className="flex min-w-0 items-center rounded-md border border-[#171614] bg-white px-2 py-0.5 font-mono text-[11px] text-[#171614]">
                          <input
                            type="text"
                            value={fileNameDraft}
                            onChange={(e) => setFileNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                cancelRenameFile();
                              }
                            }}
                            aria-label="新文档文件名"
                            autoFocus
                            disabled={savingFileName}
                            className="h-5 w-40 min-w-[80px] bg-transparent font-mono text-[11px] text-[#171614] focus:outline-none sm:w-52"
                          />
                          <span className="shrink-0 text-[#7A766E]">
                            {selectedFileParts.ext || '.md'}
                          </span>
                        </div>
                        <button
                          type="submit"
                          disabled={savingFileName}
                          aria-label="确认重命名文档"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#171614] text-white transition-colors hover:bg-[#2C2A26] disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRenameFile}
                          disabled={savingFileName}
                          aria-label="取消重命名文档"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#7A766E] transition-colors hover:text-[#171614]"
                        >
                          <X className="h-3 w-3" strokeWidth={2} />
                        </button>
                      </form>
                    ) : (
                      <>
                        <span
                          className="truncate font-mono text-[11px] text-[#595650]"
                          title={selectedFileName}
                        >
                          {selectedFileName}
                        </span>
                        <span aria-hidden="true" className="text-[#9E9A90]">
                          ·
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono tabular-nums">
                          {formatFileSize(selectedByteSize)}
                        </span>
                        <span aria-hidden="true" className="text-[#9E9A90]">
                          ·
                        </span>
                        <span className="shrink-0 whitespace-nowrap tabular-nums">
                          {selectedLineCount} 行
                        </span>
                        <button
                          type="button"
                          onClick={startRenameFile}
                          aria-label="重命名文档"
                          className="ml-0.5 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#7A766E] transition-colors hover:bg-[#F0EFEA] hover:text-[#171614]"
                        >
                          <Pencil className="h-3 w-3" strokeWidth={1.75} />
                          重命名
                        </button>
                      </>
                    )}
                  </div>

                  {/* Quiet Script Note (UI only — never included in Copy All or exported .md) */}
                  <div className="mt-2.5">
                    {editingNoteInline ? (
                      <form
                        className="flex min-w-0 max-w-xl items-center gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitInlineNote();
                        }}
                      >
                        <input
                          type="text"
                          value={inlineNoteDraft}
                          onChange={(e) => setInlineNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              e.stopPropagation();
                              cancelInlineNote();
                            }
                          }}
                          placeholder="输入剧本备注（不会随「复制全文」复制）…"
                          aria-label="剧本备注"
                          autoFocus
                          disabled={savingNoteInline}
                          className="h-7 min-w-0 flex-1 rounded-md border border-[#171614] bg-white px-2.5 text-xs text-[#171614] placeholder:text-[#9E9A90] focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={savingNoteInline}
                          aria-label="保存备注"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#171614] text-white transition-colors hover:bg-[#2C2A26] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelInlineNote}
                          disabled={savingNoteInline}
                          aria-label="取消编辑备注"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#7A766E] transition-colors hover:text-[#171614]"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </form>
                    ) : selectedScript.notes?.trim() ? (
                      <button
                        type="button"
                        onClick={startInlineNote}
                        title="点击修改备注（不会随「复制全文」复制）"
                        className="group inline-flex max-w-full items-start gap-1.5 text-left text-[12.5px] leading-relaxed text-[#595650] transition-colors hover:text-[#171614]"
                      >
                        <span className="shrink-0 text-[#9E9A90]">备注：</span>
                        <span className="break-words">{selectedScript.notes}</span>
                        <Pencil
                          className="mt-0.5 h-3 w-3 shrink-0 text-[#9E9A90] opacity-0 transition-opacity group-hover:opacity-100"
                          strokeWidth={1.75}
                        />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={startInlineNote}
                        className="inline-flex items-center gap-1 text-[11px] text-[#9E9A90] transition-colors hover:text-[#171614]"
                      >
                        <Plus className="h-3 w-3" strokeWidth={1.75} />
                        添加备注
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onCopyText(selectedScript.content, `已复制「${selectedScript.title}」全文`)
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    复制全文
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadScript(selectedScript)}
                    aria-label="下载 .md 文件"
                    title="下载 .md 文件"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#595650] hover:border-[#9E9A90] hover:text-[#171614]"
                  >
                    <Download className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(selectedScript.id)}
                    aria-label={selectedScript.favorite ? '取消收藏' : '收藏'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#595650] hover:border-[#9E9A90] hover:text-[#171614]"
                  >
                    <Heart
                      className={`h-4 w-4 ${selectedScript.favorite ? 'fill-[#171614] text-[#171614]' : ''}`}
                      strokeWidth={1.75}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(selectedScript)}
                    aria-label="编辑文档"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#595650] hover:border-[#9E9A90] hover:text-[#171614]"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    aria-label="删除文档"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#7A766E] hover:border-[#B42318] hover:text-[#B42318]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div className="mt-6">
                <pre className="whitespace-pre-wrap break-words rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-5 font-mono text-[13px] leading-[1.75] text-[#171614]">
                  {selectedScript.content}
                </pre>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D3D0C6] bg-white px-6 py-24 text-center">
              <p className="text-sm font-medium text-[#171614]">
                粘贴一段提示词或导入已有 .md 文档
              </p>
              <p className="mt-1 text-xs text-[#7A766E]">
                也可直接把 .md / .txt 文件拖进当前页面
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => startCreate(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171614] px-4 text-xs font-medium text-white hover:bg-[#2C2A26]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.75} />
                  粘贴新建 .md
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] hover:border-[#9E9A90]"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                  导入本地 .md
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {selectedScript && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          title="删除文档"
          description={`确定删除「${selectedScript.fileName}」吗？若已连接本地文件夹，scripts/ 下的对应文件也会一并移除。`}
          confirmLabel="确认删除"
          destructive
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={() => {
            setConfirmDeleteOpen(false);
            const nextId = scripts.find((s) => s.id !== selectedScript.id)?.id || null;
            onDeleteScript(selectedScript.id);
            setSelectedId(nextId);
          }}
        />
      )}
    </div>
  );
}
