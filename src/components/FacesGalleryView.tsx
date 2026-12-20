import { useEffect, useMemo, useState } from 'react';
import { FolderPlus, HardDrive, Heart, Plus, Search, X } from 'lucide-react';
import type { FaceAsset, FaceImage } from '../types/vault';
import { FaceCard, type FaceGridDensity } from './FaceCard';

const GRID_SIZE_KEY = 'h3_vault_face_grid_size';

const GRID_CLASSES: Record<FaceGridDensity, string> = {
  large: 'mt-8 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3',
  medium: 'mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  small: 'mt-8 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
};

const SIZE_OPTIONS: { id: FaceGridDensity; label: string }[] = [
  { id: 'small', label: '小' },
  { id: 'medium', label: '中' },
  { id: 'large', label: '大' },
];

interface FacesGalleryViewProps {
  faces: FaceAsset[];
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  onOpenFace: (face: FaceAsset) => void;
  onToggleFavorite: (faceId: string) => void;
  onCopyText: (text: string, label?: string) => void;
  onOpenCreate: () => void;
  onOpenSyncDrawer: () => void;
  onMergeFaces?: (faceIds: string[], folderName: string) => Promise<FaceAsset | null>;
}

type ModelFilter = 'ALL' | 'H3' | 'H3 Image';
type SortOrder = 'updated' | 'favorite' | 'name';

export function FacesGalleryView({
  faces,
  getImageUrl,
  getImageSize,
  onOpenFace,
  onToggleFavorite,
  onCopyText,
  onOpenCreate,
  onOpenSyncDrawer,
  onMergeFaces,
}: FacesGalleryViewProps) {
  const [query, setQuery] = useState('');
  const [modelFilter, setModelFilter] = useState<ModelFilter>('ALL');
  const [activeTag, setActiveTag] = useState<string>('ALL');
  const [onlyFav, setOnlyFav] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('updated');
  const [organizeMode, setOrganizeMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [mergeName, setMergeName] = useState('');
  const [merging, setMerging] = useState(false);
  const [gridSize, setGridSize] = useState<FaceGridDensity>(() => {
    try {
      const saved = localStorage.getItem(GRID_SIZE_KEY);
      if (saved === 'small' || saved === 'medium' || saved === 'large') return saved;
    } catch {
      // ignore
    }
    return 'medium';
  });

  useEffect(() => {
    try {
      localStorage.setItem(GRID_SIZE_KEY, gridSize);
    } catch {
      // ignore
    }
  }, [gridSize]);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const f of faces) {
      for (const t of f.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [faces]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return faces
      .filter((f) => {
        if (modelFilter !== 'ALL' && f.model !== modelFilter) return false;
        if (onlyFav && !f.favorite) return false;
        if (activeTag !== 'ALL' && !f.tags.includes(activeTag)) return false;
        if (q) {
          const hay = [
            f.name,
            f.notes,
            f.model,
            f.params.prompt,
            f.params.seed,
            f.params.modelVersion,
            ...f.tags,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortOrder === 'name') return a.name.localeCompare(b.name, 'zh-CN');
        if (sortOrder === 'favorite') {
          return Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt);
        }
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [faces, query, modelFilter, onlyFav, activeTag, sortOrder]);

  const hasFilter = query.trim() !== '' || modelFilter !== 'ALL' || onlyFav || activeTag !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setModelFilter('ALL');
    setActiveTag('ALL');
    setOnlyFav(false);
  };

  const toggleSelectFace = (faceId: string) => {
    setSelectedIds((curr) => {
      if (curr.includes(faceId)) {
        return curr.filter((id) => id !== faceId);
      }
      const next = [...curr, faceId];
      if (!mergeName.trim() && next.length === 1) {
        const picked = faces.find((f) => f.id === faceId);
        if (picked) setMergeName(picked.name);
      }
      return next;
    });
  };

  const exitOrganizeMode = () => {
    setOrganizeMode(false);
    setSelectedIds([]);
    setMergeName('');
  };

  const handleMergeSubmit = async () => {
    if (!onMergeFaces || selectedIds.length < 2 || merging) return;
    setMerging(true);
    try {
      const merged = await onMergeFaces(selectedIds, mergeName);
      if (merged) {
        exitOrganizeMode();
      }
    } finally {
      setMerging(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      {/* Header Row */}
      <div className="flex flex-col gap-4 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
            脸库画廊
          </h1>
          <p className="mt-1 text-xs text-[#71717A] tabular-nums">
            共 {faces.length} 个角色卡片
            {hasFilter ? ` · 当前筛选出 ${filtered.length} 个` : ''}
            {faces.some((f) => f.images.length > 1) ? ' · 叠层卡片代表包含多张参考图的文件夹' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onMergeFaces && faces.length >= 2 && (
            <button
              type="button"
              onClick={() => (organizeMode ? exitOrganizeMode() : setOrganizeMode(true))}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
                organizeMode
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#A1A1AA] hover:text-[#18181B]'
              }`}
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {organizeMode ? '退出整理' : '合并归组'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSyncDrawer}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:border-[#A1A1AA] hover:text-[#18181B]"
          >
            <HardDrive className="h-3.5 w-3.5" strokeWidth={1.75} />
            导入 / 备份
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            添加脸型
          </button>
        </div>
      </div>

      {/* Inline Organize / Merge Bar */}
      {organizeMode && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleMergeSubmit();
          }}
          className="mt-5 flex flex-col gap-3 rounded-xl border border-[#18181B]/20 bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-xs text-[#52525B]">
            请勾选同一个角色的正脸、三视图等卡片（已选{' '}
            <span className="font-mono font-semibold text-[#18181B] tabular-nums">
              {selectedIds.length}
            </span>{' '}
            项），将收纳进同一角色文件夹。
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={mergeName}
              onChange={(e) => setMergeName(e.target.value)}
              placeholder="输入角色文件夹名称…"
              className="h-8 w-44 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 text-xs text-[#18181B] focus:border-[#18181B] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={selectedIds.length < 2 || merging}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#18181B] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A] disabled:opacity-40"
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              合并为一个角色
            </button>
            <button
              type="button"
              onClick={exitOrganizeMode}
              className="h-8 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs text-[#71717A] hover:text-[#18181B]"
            >
              取消
            </button>
          </div>
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索名称、Seed、Prompt…"
              className="h-9 w-full rounded-lg border border-[#E4E4E7] bg-white pl-9 pr-8 text-xs text-[#18181B] placeholder:text-[#A1A1AA] transition-colors focus:border-[#18181B] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="清除搜索"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#A1A1AA] hover:text-[#18181B]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Model Segmented Control */}
          <div
            className="inline-flex items-center gap-0.5 rounded-lg bg-[#F1F1F3] p-0.5"
            role="group"
            aria-label="模型筛选"
          >
            {(['ALL', 'H3 Image', 'H3'] as ModelFilter[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModelFilter(m)}
                className={`h-8 rounded-md px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  modelFilter === m
                    ? 'bg-white text-[#18181B] shadow-xs'
                    : 'text-[#52525B] hover:text-[#18181B]'
                }`}
              >
                {m === 'ALL' ? '全部模型' : m}
              </button>
            ))}
          </div>

          {/* Favorite Toggle */}
          <button
            type="button"
            onClick={() => setOnlyFav((v) => !v)}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
              onlyFav
                ? 'border-[#18181B] bg-[#18181B] text-white'
                : 'border-[#E4E4E7] bg-white text-[#52525B] hover:border-[#A1A1AA] hover:text-[#18181B]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFav ? 'fill-white' : ''}`} strokeWidth={1.75} />
            仅看收藏
          </button>
        </div>

        {/* Display Size & Sort */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#71717A] whitespace-nowrap">展示</span>
            <div
              className="inline-flex items-center gap-0.5 rounded-lg bg-[#F1F1F3] p-0.5"
              role="group"
              aria-label="脸库展示大小"
            >
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGridSize(opt.id)}
                  aria-pressed={gridSize === opt.id}
                  className={`h-8 min-w-[32px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    gridSize === opt.id
                      ? 'bg-white text-[#18181B] shadow-xs'
                      : 'text-[#52525B] hover:text-[#18181B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="face-sort" className="text-xs text-[#71717A] whitespace-nowrap">
              排序
            </label>
            <select
              id="face-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="h-9 rounded-lg border border-[#E4E4E7] bg-white px-3 text-xs text-[#18181B] focus:border-[#18181B] focus:outline-none"
            >
              <option value="updated">最近更新</option>
              <option value="favorite">收藏优先</option>
              <option value="name">按名称</option>
            </select>
          </div>
        </div>
      </div>

      {/* Interactive Tag Filter Strip */}
      {allTags.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-[#E4E4E7] pb-4 text-xs">
          <button
            type="button"
            onClick={() => setActiveTag('ALL')}
            className={`whitespace-nowrap pb-0.5 transition-colors ${
              activeTag === 'ALL'
                ? 'border-b border-[#18181B] font-medium text-[#18181B]'
                : 'text-[#71717A] hover:text-[#18181B]'
            }`}
          >
            全部标签
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag((curr) => (curr === tag ? 'ALL' : tag))}
              className={`whitespace-nowrap pb-0.5 transition-colors ${
                activeTag === tag
                  ? 'border-b border-[#18181B] font-medium text-[#18181B]'
                  : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-20 text-center">
          <p className="text-sm font-medium text-[#18181B]">
            {faces.length === 0 ? '脸库还是空的' : '没有符合条件的脸型'}
          </p>
          <p className="mt-1 text-xs text-[#71717A]">
            {faces.length === 0
              ? '上传你的第一张抽卡脸图，或通过目录与备份导入'
              : '试试换个关键词，或清除当前筛选条件'}
          </p>
          <div className="mt-5 flex items-center gap-2">
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] hover:border-[#A1A1AA]"
              >
                清除筛选
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCreate}
                className="h-9 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A]"
              >
                添加脸型
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className={GRID_CLASSES[gridSize]}>
          {filtered.map((face) => (
            <FaceCard
              key={face.id}
              face={face}
              getImageUrl={getImageUrl}
              getImageSize={getImageSize}
              density={gridSize}
              selectable={organizeMode}
              selected={selectedIds.includes(face.id)}
              onToggleSelect={toggleSelectFace}
              onOpen={onOpenFace}
              onToggleFavorite={onToggleFavorite}
              onCopyPrompt={(f) => onCopyText(f.params.prompt, `已复制「${f.name}」的 Prompt`)}
              onCopySeed={(f) => onCopyText(f.params.seed, `已复制 Seed：${f.params.seed}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
