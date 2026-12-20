import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Check,
  Copy,
  Heart,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { FaceAsset, FaceImage, ModelTag, PairingAsset, SkillAsset } from '../types/vault';
import {
  formatFileSize,
  formatSkillToMarkdown,
  getSkillFileName,
  getTextByteSize,
  splitFilePath,
} from '../lib/storage';
import { PortraitImage } from './PortraitImage';
import { ConfirmDialog } from './ConfirmDialog';

interface SkillsViewProps {
  skills: SkillAsset[];
  categories: string[];
  faces: FaceAsset[];
  pairings: PairingAsset[];
  initialSkillId?: string | null;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  onSaveSkill: (
    input: Omit<SkillAsset, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<SkillAsset>;
  onRenameSkillFile: (skillId: string, newStem: string) => Promise<boolean>;
  onToggleFavorite: (skillId: string) => void;
  onDeleteSkill: (skillId: string) => void;
  onAddCategory: (name: string) => void;
  onRemoveCategory: (name: string) => void;
  onCopyText: (text: string, label?: string) => void;
  onOpenFace: (face: FaceAsset) => void;
}

function renderHighlightedTemplate(content: string): ReactNode[] {
  const parts = content.split(/(\{[a-zA-Z0-9_\u4e00-\u9fa5]+\})/g);
  return parts.map((part, idx) => {
    if (/^\{[a-zA-Z0-9_\u4e00-\u9fa5]+\}$/.test(part)) {
      return (
        <span
          key={idx}
          className="rounded bg-[#244C7E]/10 px-1 py-0.5 font-medium text-[#244C7E]"
        >
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function SkillsView({
  skills,
  categories,
  faces,
  pairings,
  initialSkillId,
  getImageUrl,
  onSaveSkill,
  onRenameSkillFile,
  onToggleFavorite,
  onDeleteSkill,
  onAddCategory,
  onRemoveCategory,
  onCopyText,
  onOpenFace,
}: SkillsViewProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSkillId || skills[0]?.id || null
  );
  const [editing, setEditing] = useState(false);
  const [creatingNew, setCreatingNew] = useState(false);
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [renamingFile, setRenamingFile] = useState(false);
  const [fileNameDraft, setFileNameDraft] = useState('');
  const [savingFileName, setSavingFileName] = useState(false);

  // Editor form state
  const [draftName, setDraftName] = useState('');
  const [draftCategory, setDraftCategory] = useState(categories[0] || '工作流模板');
  const [draftModel, setDraftModel] = useState<ModelTag>('通用');
  const [draftTags, setDraftTags] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftFavorite, setDraftFavorite] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (initialSkillId) {
      setSelectedId(initialSkillId);
      setCreatingNew(false);
      setEditing(false);
      setRenamingFile(false);
    }
  }, [initialSkillId]);

  useEffect(() => {
    setRenamingFile(false);
    setFileNameDraft('');
  }, [selectedId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return skills
      .filter((s) => {
        if (activeCategory === 'FAV' && !s.favorite) return false;
        if (activeCategory !== 'ALL' && activeCategory !== 'FAV' && s.category !== activeCategory) {
          return false;
        }
        if (q) {
          const hay = [s.name, s.category, s.model, s.content, s.notes, ...s.tags]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt));
  }, [skills, query, activeCategory]);

  const selectedSkill = useMemo(
    () => skills.find((s) => s.id === selectedId) || null,
    [skills, selectedId]
  );

  const relatedFaces = useMemo(() => {
    if (!selectedSkill) return [];
    const faceIds = new Set(
      pairings.filter((p) => p.skillIds.includes(selectedSkill.id)).map((p) => p.faceId)
    );
    return faces.filter((f) => faceIds.has(f.id));
  }, [selectedSkill, pairings, faces]);

  const detectedVars = useMemo(() => {
    if (!selectedSkill) return [];
    const matches = selectedSkill.content.match(/\{[a-zA-Z0-9_\u4e00-\u9fa5]+\}/g) || [];
    return Array.from(new Set(matches));
  }, [selectedSkill]);

  const startCreate = () => {
    setCreatingNew(true);
    setEditing(true);
    setRenamingFile(false);
    setFormError('');
    setDraftName('');
    setDraftCategory(
      activeCategory !== 'ALL' && activeCategory !== 'FAV'
        ? activeCategory
        : categories[0] || '工作流模板'
    );
    setDraftModel('通用');
    setDraftTags('');
    setDraftContent('');
    setDraftNotes('');
    setDraftFavorite(false);
  };

  const startEdit = (skill: SkillAsset) => {
    setCreatingNew(false);
    setEditing(true);
    setRenamingFile(false);
    setFormError('');
    setDraftName(skill.name);
    setDraftCategory(skill.category);
    setDraftModel(skill.model);
    setDraftTags(skill.tags.join(', '));
    setDraftContent(skill.content);
    setDraftNotes(skill.notes);
    setDraftFavorite(skill.favorite);
  };

  const selectedFileName = selectedSkill ? getSkillFileName(selectedSkill) : '';
  const selectedFileParts = selectedFileName
    ? splitFilePath(selectedFileName)
    : { dir: '', stem: '', ext: '.md' };

  const startRenameFile = () => {
    if (!selectedSkill) return;
    setFileNameDraft(splitFilePath(getSkillFileName(selectedSkill)).stem);
    setRenamingFile(true);
  };

  const cancelRenameFile = () => {
    setRenamingFile(false);
    setFileNameDraft('');
  };

  const submitRenameFile = async () => {
    if (!selectedSkill || savingFileName) return;
    setSavingFileName(true);
    try {
      const ok = await onRenameSkillFile(selectedSkill.id, fileNameDraft);
      if (ok) {
        setRenamingFile(false);
        setFileNameDraft('');
      }
    } finally {
      setSavingFileName(false);
    }
  };

  const handleSave = async () => {
    if (!draftName.trim()) {
      setFormError('请填写 Skill 名称');
      return;
    }
    if (!draftContent.trim()) {
      setFormError('请填写 Skill 正文内容');
      return;
    }
    const tags = draftTags
      .split(/[,，\s]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const saved = await onSaveSkill({
      id: creatingNew ? undefined : selectedSkill?.id,
      name: draftName.trim(),
      category: draftCategory.trim() || '工作流模板',
      model: draftModel,
      tags,
      content: draftContent,
      notes: draftNotes,
      favorite: draftFavorite,
    });
    setSelectedId(saved.id);
    setCreatingNew(false);
    setEditing(false);
    setFormError('');
  };

  const handleAddCat = () => {
    if (!newCatName.trim()) return;
    onAddCategory(newCatName.trim());
    setNewCatName('');
    setAddingCat(false);
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-9 sm:px-8 sm:pt-12">
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-[#E5E3DC] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766E]">
            Prompt Skills
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#171614] sm:text-[34px]">
            Skills 管理
          </h1>
          <p className="mt-1.5 text-[13px] text-[#7A766E] tabular-nums">
            共 {skills.length} 条模板 · {categories.length} 个分类 · 支持{' '}
            <span className="font-mono text-[#244C7E]">{'{变量}'}</span> 高亮提示与一键复制
          </p>
        </div>

        <button
          type="button"
          onClick={startCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          新建 Skill
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E5E3DC] pb-4 text-xs">
        <button
          type="button"
          onClick={() => setActiveCategory('ALL')}
          className={`whitespace-nowrap pb-0.5 transition-colors ${
            activeCategory === 'ALL'
              ? 'border-b border-[#171614] font-medium text-[#171614]'
              : 'text-[#7A766E] hover:text-[#171614]'
          }`}
        >
          全部（{skills.length}）
        </button>
        <button
          type="button"
          onClick={() => setActiveCategory('FAV')}
          className={`whitespace-nowrap pb-0.5 transition-colors ${
            activeCategory === 'FAV'
              ? 'border-b border-[#171614] font-medium text-[#171614]'
              : 'text-[#7A766E] hover:text-[#171614]'
          }`}
        >
          已收藏（{skills.filter((s) => s.favorite).length}）
        </button>
        {categories.map((cat) => {
          const count = skills.filter((s) => s.category === cat).length;
          return (
            <span key={cat} className="group inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`whitespace-nowrap pb-0.5 transition-colors ${
                  activeCategory === cat
                    ? 'border-b border-[#171614] font-medium text-[#171614]'
                    : 'text-[#7A766E] hover:text-[#171614]'
                }`}
              >
                {cat}（{count}）
              </button>
              {count === 0 && (
                <button
                  type="button"
                  onClick={() => onRemoveCategory(cat)}
                  aria-label={`删除空分类 ${cat}`}
                  className="text-[#D3D0C6] opacity-0 transition-opacity hover:text-[#B42318] group-hover:opacity-100"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          );
        })}

        {addingCat ? (
          <div className="inline-flex items-center gap-1">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddCat();
                if (e.key === 'Escape') {
                  setAddingCat(false);
                  setNewCatName('');
                }
              }}
              placeholder="分类名称"
              autoFocus
              className="h-6 w-24 rounded border border-[#171614] bg-white px-2 text-xs text-[#171614] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddCat}
              aria-label="确认添加分类"
              className="text-[#171614]"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAddingCat(false);
                setNewCatName('');
              }}
              aria-label="取消"
              className="text-[#7A766E]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setAddingCat(true)}
            className="inline-flex items-center gap-1 text-[#7A766E] hover:text-[#171614]"
          >
            <Plus className="h-3 w-3" />
            分类
          </button>
        )}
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
              placeholder="搜索 Skill 名称、正文或标签…"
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
                没有找到匹配的 Skill
              </div>
            ) : (
              filtered.map((skill) => {
                const active = !creatingNew && skill.id === selectedId;
                return (
                  <button
                    key={skill.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(skill.id);
                      setCreatingNew(false);
                      setEditing(false);
                    }}
                    className={`flex w-full items-start justify-between gap-3 px-2 py-3.5 text-left transition-colors ${
                      active ? 'bg-[#F0EFEA]' : 'hover:bg-[#F7F6F3]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium text-[#171614]">
                          {skill.name}
                        </span>
                        {skill.favorite && (
                          <Heart className="h-3 w-3 shrink-0 fill-[#171614] text-[#171614]" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#7A766E]">
                        <span>{skill.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{skill.model}</span>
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
                  {creatingNew ? '新建 Skill' : '编辑 Skill'}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(false);
                    setCreatingNew(false);
                    setFormError('');
                  }}
                  aria-label="取消编辑"
                  className="text-[#7A766E] hover:text-[#171614]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="skill-name" className="block text-xs font-medium text-[#595650]">
                    名称
                  </label>
                  <input
                    id="skill-name"
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="例如：北窗柔光画廊棚"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="skill-cat"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      分类
                    </label>
                    <select
                      id="skill-cat"
                      value={draftCategory}
                      onChange={(e) => setDraftCategory(e.target.value)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="skill-model"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      适用模型
                    </label>
                    <select
                      id="skill-model"
                      value={draftModel}
                      onChange={(e) => setDraftModel(e.target.value as ModelTag)}
                      className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                    >
                      <option value="通用">通用</option>
                      <option value="H3 Image">H3 Image</option>
                      <option value="H3">H3</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="skill-tags" className="block text-xs font-medium text-[#595650]">
                    标签（逗号或空格分隔）
                  </label>
                  <input
                    id="skill-tags"
                    type="text"
                    value={draftTags}
                    onChange={(e) => setDraftTags(e.target.value)}
                    placeholder="棚拍, 柔光, 低反差"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="skill-content"
                      className="block text-xs font-medium text-[#595650]"
                    >
                      Skill 正文 / 提示词模板
                    </label>
                    <span className="text-[11px] text-[#7A766E]">
                      用 <code className="font-mono text-[#244C7E]">{'{subject}'}</code> 标记可替换变量
                    </span>
                  </div>
                  <textarea
                    id="skill-content"
                    rows={8}
                    value={draftContent}
                    onChange={(e) => setDraftContent(e.target.value)}
                    placeholder="在这里写下你的提示词结构、控制词或 Markdown 规则…"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-[13px] leading-relaxed text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="skill-notes" className="block text-xs font-medium text-[#595650]">
                    使用备注（可选）
                  </label>
                  <textarea
                    id="skill-notes"
                    rows={2}
                    value={draftNotes}
                    onChange={(e) => setDraftNotes(e.target.value)}
                    placeholder="记录推荐 CFG、常见翻车点或适用题材…"
                    className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] bg-white p-3 text-xs leading-relaxed text-[#171614] focus:border-[#171614] focus:outline-none"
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
                      setFormError('');
                    }}
                    className="h-9 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] hover:border-[#9E9A90]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleSave}
                    className="h-9 rounded-lg bg-[#171614] px-5 text-xs font-medium text-white hover:bg-[#2C2A26]"
                  >
                    保存 Skill
                  </button>
                </div>
              </div>
            </div>
          ) : selectedSkill ? (
            <div className="rounded-xl border border-[#E5E3DC] bg-white p-6 sm:p-8">
              <div className="flex flex-col gap-4 border-b border-[#E5E3DC] pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#171614]">
                    {selectedSkill.name}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[#7A766E]">
                    <span>{selectedSkill.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedSkill.model}</span>
                    {selectedSkill.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{selectedSkill.tags.join(' / ')}</span>
                      </>
                    )}
                  </div>

                  {/* Skill filename + inline rename */}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A766E]">
                    <span className="shrink-0">文件名：</span>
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
                            aria-label="新 Skill 文件名"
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
                          aria-label="确认重命名文件"
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#171614] text-white transition-colors hover:bg-[#2C2A26] disabled:opacity-50"
                        >
                          <Check className="h-3 w-3" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRenameFile}
                          disabled={savingFileName}
                          aria-label="取消重命名文件"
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
                        <span aria-hidden="true" className="shrink-0 text-[#9E9A90]">
                          ·
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-[#7A766E] tabular-nums">
                          {formatFileSize(getTextByteSize(formatSkillToMarkdown(selectedSkill)))}
                        </span>
                        <button
                          type="button"
                          onClick={startRenameFile}
                          aria-label="重命名 Skill 文件"
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[#7A766E] transition-colors hover:bg-[#F0EFEA] hover:text-[#171614]"
                        >
                          <Pencil className="h-3 w-3" strokeWidth={1.75} />
                          重命名文件
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onCopyText(selectedSkill.content, `已复制 Skill「${selectedSkill.name}」`)
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#171614] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
                  >
                    <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                    复制内容
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(selectedSkill.id)}
                    aria-label={selectedSkill.favorite ? '取消收藏' : '收藏'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#595650] hover:border-[#9E9A90] hover:text-[#171614]"
                  >
                    <Heart
                      className={`h-4 w-4 ${selectedSkill.favorite ? 'fill-[#171614] text-[#171614]' : ''}`}
                      strokeWidth={1.75}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(selectedSkill)}
                    aria-label="编辑"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#595650] hover:border-[#9E9A90] hover:text-[#171614]"
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    aria-label="删除"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E3DC] bg-white text-[#7A766E] hover:border-[#B42318] hover:text-[#B42318]"
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              {/* Template Content with safe variable highlighting */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[#7A766E]">正文模板</h3>
                  {detectedVars.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#7A766E]">
                      <span>检测到变量：</span>
                      <span className="font-mono text-[#244C7E]">{detectedVars.join(' · ')}</span>
                    </div>
                  )}
                </div>
                <pre className="mt-2.5 whitespace-pre-wrap break-words rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-4 font-mono text-[13px] leading-[1.7] text-[#171614]">
                  {renderHighlightedTemplate(selectedSkill.content)}
                </pre>
              </div>

              {/* Notes */}
              {selectedSkill.notes && (
                <div className="mt-6 border-t border-[#E5E3DC] pt-5">
                  <h3 className="text-xs font-medium text-[#7A766E]">使用说明</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#45423C]">
                    {selectedSkill.notes}
                  </p>
                </div>
              )}

              {/* Associated Faces / References */}
              <div className="mt-6 border-t border-[#E5E3DC] pt-5">
                <h3 className="text-xs font-medium text-[#7A766E]">
                  常用搭配的参考（{relatedFaces.length}）
                </h3>
                {relatedFaces.length === 0 ? (
                  <p className="mt-2 text-xs text-[#9E9A90]">
                    暂未绑定任何角色或场景参考，可在「组合」页或参考图详情中快速配对。
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {relatedFaces.map((face) => {
                      const cover = face.images.find((i) => i.isCover) || face.images[0];
                      return (
                        <button
                          key={face.id}
                          type="button"
                          onClick={() => onOpenFace(face)}
                          className="flex items-center gap-2.5 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-1.5 pr-3 text-left transition-colors hover:border-[#9E9A90]"
                        >
                          <PortraitImage
                            src={getImageUrl(cover)}
                            alt={face.name}
                            className="h-11 w-9 rounded"
                          />
                          <div className="text-xs font-medium text-[#171614]">{face.name}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D3D0C6] bg-white px-6 py-24 text-center">
              <p className="text-sm font-medium text-[#171614]">选择左侧 Skill 查看或创建新模板</p>
              <button
                type="button"
                onClick={startCreate}
                className="mt-4 h-9 rounded-lg bg-[#171614] px-4 text-xs font-medium text-white hover:bg-[#2C2A26]"
              >
                新建 Skill
              </button>
            </div>
          )}
        </section>
      </div>

      {selectedSkill && (
        <ConfirmDialog
          open={confirmDeleteOpen}
          title="删除 Skill"
          description={`确定删除「${selectedSkill.name}」吗？引用它的配对组合也会同步移除该 Skill。`}
          confirmLabel="确认删除"
          destructive
          onCancel={() => setConfirmDeleteOpen(false)}
          onConfirm={() => {
            setConfirmDeleteOpen(false);
            const nextId = skills.find((s) => s.id !== selectedSkill.id)?.id || null;
            onDeleteSkill(selectedSkill.id);
            setSelectedId(nextId);
          }}
        />
      )}
    </div>
  );
}
