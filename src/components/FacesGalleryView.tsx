import { useEffect, useMemo, useState } from 'react';
import { FolderPlus, HardDrive, Heart, Plus, Search, X } from 'lucide-react';
import type { AssetCategory, FaceAsset, FaceImage } from '../types/vault';
import { ASSET_CATEGORY_LABELS, getAssetCategory } from '../lib/storage';
import { FaceCard, type FaceGridDensity } from './FaceCard';

const GRID_SIZE_KEY = 'h3_vault_face_grid_size';

const GRID_CLASSES: Record<FaceGridDensity, string> = {
  large: 'mt-9 grid grid-cols-1 gap-x-9 gap-y-14 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3',
  medium: 'mt-9 grid grid-cols-1 gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  small: 'mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6',
};

const SIZE_OPTIONS: { id: FaceGridDensity; label: string }[] = [
  { id: 'small', label: '小' },
  { id: 'medium', label: '中' },
  { id: 'large', label: '大' },
];

type CategoryFilter = 'ALL' | AssetCategory;
type ModelFilter = 'ALL' | 'H3' | 'H3 Image';
type SortOrder = 'updated' | 'favorite' | 'name';

interface FacesGalleryViewProps {
  faces: FaceAsset[];
  initialCategory?: CategoryFilter;
  onConsumeInitialCategory?: () => void;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  onOpenFace: (face: FaceAsset) => void;
  onToggleFavorite: (faceId: string) => void;
  onCopyText: (text: string, label?: string) => void;
  onOpenCreate: (defaultCategory?: AssetCategory) => void;
  onOpenSyncDrawer: () => void;
  onMergeFaces?: (faceIds: string[], folderName: string) => Promise<FaceAsset | null>;
}

export function FacesGalleryView({
  faces,
  initialCategory,
  onConsumeInitialCategory,
  getImageUrl,
  getImageSize,
  onOpenFace,
  onToggleFavorite,
  onCopyText,
  onOpenCreate,
  onOpenSyncDrawer,
  onMergeFaces,
}: FacesGalleryViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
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
    if (initialCategory) {
      setCategoryFilter(initialCategory);
      setActiveTag('ALL');
      onConsumeInitialCategory?.();
    }
  }, [initialCategory, onConsumeInitialCategory]);

  useEffect(() => {
    try {
      localStorage.setItem(GRID_SIZE_KEY, gridSize);
    } catch {
      // ignore
    }
  }, [gridSize]);

  const counts = useMemo(() => {
    let character = 0;
    let scene = 0;
    let other = 0;
    for (const f of faces) {
      const cat = getAssetCategory(f);
      if (cat === 'scene') scene += 1;
      else if (cat === 'other') other += 1;
      else character += 1;
    }
    return { all: faces.length, character, scene, other };
  }, [faces]);

  const categoryScoped = useMemo(
    () =>
      categoryFilter === 'ALL'
        ? faces
        : faces.filter((f) => getAssetCategory(f) === categoryFilter),
    [faces, categoryFilter]
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const f of categoryScoped) {
      for (const t of f.tags) {
        if (t.trim()) set.add(t.trim());
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }, [categoryScoped]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categoryScoped
      .filter((f) => {
        if (modelFilter !== 'ALL' && f.model !== modelFilter) return false;
        if (onlyFav && !f.favorite) return false;
        if (activeTag !== 'ALL' && !f.tags.includes(activeTag)) return false;
        if (q) {
          const hay = [
            f.name,
            f.notes,
            f.model,
            ASSET_CATEGORY_LABELS[getAssetCategory(f)],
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
  }, [categoryScoped, query, modelFilter, onlyFav, activeTag, sortOrder]);

  const hasFilter =
    query.trim() !== '' || modelFilter !== 'ALL' || onlyFav || activeTag !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setModelFilter('ALL');
    setActiveTag('ALL');
    setOnlyFav(false);
  };

  const defaultAddCategory: AssetCategory =
    categoryFilter === 'ALL' ? 'character' : categoryFilter;

  const createLabel =
    categoryFilter === 'scene'
      ? '添加场景'
      : categoryFilter === 'other'
        ? '添加参考'
        : '添加角色';

  const emptyTitle =
    categoryScoped.length === 0
      ? categoryFilter === 'scene'
        ? '还没有场景参考图'
        : categoryFilter === 'other'
          ? '还没有动作或其他参考图'
          : '资产库还是空的'
      : '没有符合筛选条件的参考图';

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

  const categoryTabs: { id: CategoryFilter; label: string; count: number }[] = [
    { id: 'ALL', label: '全部', count: counts.all },
    { id: 'character', label: '角色', count: counts.character },
    { id: 'scene', label: '场景', count: counts.scene },
    { id: 'other', label: '其他', count: counts.other },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-9 sm:px-8 sm:pt-12">
      {/* Header Row */}
      <div className="flex flex-col gap-5 border-b border-[#E5E3DC] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766E]">
            Visual Reference
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#171614] sm:text-[34px]">
            角色与参考图
          </h1>
          <p className="mt-1.5 text-[13px] text-[#7A766E] tabular-nums">
            共 {counts.all} 组资产 · 角色 {counts.character} · 场景 {counts.scene} · 其他 {counts.other}
            {faces.some((f) => f.images.length > 1) ? ' · 叠层卡片内含多张参考' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onMergeFaces && faces.length >= 2 && (
            <button
              type="button"
              onClick={() => (organizeMode ? exitOrganizeMode() : setOrganizeMode(true))}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                organizeMode
                  ? 'border-[#171614] bg-[#171614] text-[#F7F6F3]'
                  : 'border-[#E5E3DC] bg-white text-[#595650] hover:border-[#C9C6BC] hover:text-[#171614]'
              }`}
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              {organizeMode ? '退出整理' : '合并归组'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSyncDrawer}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:border-[#C9C6BC] hover:text-[#171614]"
          >
            <HardDrive className="h-3.5 w-3.5" strokeWidth={1.75} />
            导入 / 备份
          </button>
          <button
            type="button"
            onClick={() => onOpenCreate(defaultAddCategory)}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
            {createLabel}
          </button>
        </div>
      </div>

      {/* Category Underline Tabs */}
      <div
        className="flex items-center gap-7 overflow-x-auto border-b border-[#E5E3DC] text-sm"
        role="tablist"
        aria-label="参考图分类"
      >
        {categoryTabs.map((tab) => {
          const active = categoryFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setCategoryFilter(tab.id);
                setActiveTag('ALL');
              }}
              className={`relative flex items-baseline gap-1.5 py-3.5 whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? 'font-medium text-[#171614]'
                  : 'text-[#7A766E] hover:text-[#171614]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  active ? 'text-[#595650]' : 'text-[#A6A298]'
                }`}
              >
                {tab.count}
              </span>
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-[-1px] h-[1.5px] bg-[#171614]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Organize / Merge Bar */}
      {organizeMode && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleMergeSubmit();
          }}
          className="mt-5 flex flex-col gap-3 rounded-xl border border-[#C9C6BC] bg-white px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="text-xs text-[#595650]">
            勾选需要收纳进同一文件夹的参考图卡片（已选{' '}
            <span className="font-mono font-semibold text-[#171614] tabular-nums">
              {selectedIds.length}
            </span>{' '}
            项），例如同一个角色的正脸、侧颜与三视图。
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={mergeName}
              onChange={(e) => setMergeName(e.target.value)}
              placeholder="输入分组名称…"
              className="h-8 w-44 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] px-2.5 text-xs text-[#171614] focus:border-[#171614] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={selectedIds.length < 2 || merging}
              className="inline-flex h-8 items-center gap-1 rounded-full bg-[#171614] px-3.5 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26] disabled:opacity-40"
            >
              <FolderPlus className="h-3.5 w-3.5" strokeWidth={1.75} />
              合并归组
            </button>
            <button
              type="button"
              onClick={exitOrganizeMode}
              className="h-8 rounded-full border border-[#E5E3DC] bg-white px-3 text-xs text-[#7A766E] hover:text-[#171614]"
            >
              取消
            </button>
          </div>
        </form>
      )}

      {/* Quiet Single-Line Filter Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9E9A90]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索名称、Seed、Prompt…"
              className="h-9 w-full rounded-full border border-[#E5E3DC] bg-white pl-9 pr-8 text-xs text-[#171614] placeholder:text-[#9E9A90] transition-colors focus:border-[#171614] focus:outline-none"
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

          {/* Model Segmented Control */}
          <div
            className="inline-flex items-center gap-0.5 rounded-full bg-[#ECEAE3] p-0.5"
            role="group"
            aria-label="模型筛选"
          >
            {(['ALL', 'H3 Image', 'H3'] as ModelFilter[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModelFilter(m)}
                className={`h-8 rounded-full px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  modelFilter === m
                    ? 'bg-white text-[#171614]'
                    : 'text-[#595650] hover:text-[#171614]'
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
            className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium whitespace-nowrap transition-colors ${
              onlyFav
                ? 'border-[#171614] bg-[#171614] text-[#F7F6F3]'
                : 'border-[#E5E3DC] bg-white text-[#595650] hover:border-[#C9C6BC] hover:text-[#171614]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${onlyFav ? 'fill-[#F7F6F3]' : ''}`} strokeWidth={1.75} />
            仅看收藏
          </button>
        </div>

        {/* Display Size & Sort */}
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#7A766E] whitespace-nowrap">尺寸</span>
            <div
              className="inline-flex items-center gap-0.5 rounded-full bg-[#ECEAE3] p-0.5"
              role="group"
              aria-label="参考图展示大小"
            >
              {SIZE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGridSize(opt.id)}
                  aria-pressed={gridSize === opt.id}
                  className={`h-8 min-w-[32px] rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    gridSize === opt.id
                      ? 'bg-white text-[#171614]'
                      : 'text-[#595650] hover:text-[#171614]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="face-sort" className="text-xs text-[#7A766E] whitespace-nowrap">
              排序
            </label>
            <select
              id="face-sort"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="h-9 rounded-full border border-[#E5E3DC] bg-white px-3.5 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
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
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-[#E5E3DC]/80 pb-4 text-xs">
          <button
            type="button"
            onClick={() => setActiveTag('ALL')}
            className={`whitespace-nowrap pb-0.5 transition-colors ${
              activeTag === 'ALL'
                ? 'border-b border-[#171614] font-medium text-[#171614]'
                : 'text-[#7A766E] hover:text-[#171614]'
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
                  ? 'border-b border-[#171614] font-medium text-[#171614]'
                  : 'text-[#7A766E] hover:text-[#171614]'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {/* Gallery Grid */}
      {filtered.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3D0C6] bg-white/70 px-6 py-24 text-center">
          <p className="text-[15px] font-medium text-[#171614]">{emptyTitle}</p>
          <p className="mt-1.5 text-xs text-[#7A766E]">
            {categoryScoped.length === 0
              ? '点击添加参考图，或直接将图片拖入窗口即可自动收录'
              : '试试换个关键词，或清除当前筛选条件'}
          </p>
          <div className="mt-6 flex items-center gap-2">
            {hasFilter ? (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 rounded-full border border-[#E5E3DC] bg-white px-5 text-xs font-medium text-[#171614] hover:border-[#C9C6BC]"
              >
                清除筛选
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenCreate(defaultAddCategory)}
                className="h-9 rounded-full bg-[#171614] px-5 text-xs font-medium text-[#F7F6F3] hover:bg-[#2C2A26]"
              >
                {createLabel}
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
              showCategory={categoryFilter === 'ALL'}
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
