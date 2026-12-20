import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FolderOutput,
  Heart,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FaceAsset, FaceImage, PairingAsset, SkillAsset } from '../types/vault';
import {
  ASSET_CATEGORY_LABELS,
  formatCombinedPrompt,
  formatFileSize,
  getAssetCategory,
  prepareImageDragOut,
  splitFilePath,
} from '../lib/storage';
import { PortraitImage } from './PortraitImage';
import { ConfirmDialog } from './ConfirmDialog';

interface FaceDetailModalProps {
  face: FaceAsset | null;
  skills: SkillAsset[];
  pairings: PairingAsset[];
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  onClose: () => void;
  onEdit: (face: FaceAsset) => void;
  onDelete: (faceId: string) => void;
  onToggleFavorite: (faceId: string) => void;
  onAddRefImages: (faceId: string, files: File[]) => void;
  onSetCover: (faceId: string, imageId: string) => void;
  onRemoveImage: (faceId: string, imageId: string) => void;
  onRenameImage: (faceId: string, imageId: string, newStem: string) => Promise<boolean>;
  onCopyImage?: (img: FaceImage) => Promise<boolean>;
  onSplitImage?: (faceId: string, imageId: string) => Promise<FaceAsset | null>;
  onCopyText: (text: string, label?: string) => void;
  onOpenSkill: (skillId: string) => void;
  onCreatePairing: (faceId: string, skillIds: string[], name: string) => void;
  onDeletePairing: (pairId: string) => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 5;
const ZOOM_STEP = 0.25;

export function FaceDetailModal({
  face,
  skills,
  pairings,
  getImageUrl,
  getImageSize,
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
  onAddRefImages,
  onSetCover,
  onRemoveImage,
  onRenameImage,
  onCopyImage,
  onSplitImage,
  onCopyText,
  onOpenSkill,
  onCreatePairing,
  onDeletePairing,
}: FaceDetailModalProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [bindingSkillId, setBindingSkillId] = useState('');
  const [renamingImage, setRenamingImage] = useState(false);
  const [imageNameDraft, setImageNameDraft] = useState('');
  const [savingImageName, setSavingImageName] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const internalDragRef = useRef(false);
  const inlineViewportRef = useRef<HTMLDivElement | null>(null);
  const fullscreenViewportRef = useRef<HTMLDivElement | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const panSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const getActiveViewport = useCallback(
    () => (fullscreen ? fullscreenViewportRef.current : inlineViewportRef.current),
    [fullscreen]
  );

  const clampPan = useCallback(
    (nextPan: { x: number; y: number }, nextZoom: number, viewportEl: HTMLElement | null) => {
      if (nextZoom <= 1.001) return { x: 0, y: 0 };
      const rect = viewportEl?.getBoundingClientRect();
      const maxX = rect ? (rect.width * (nextZoom - 1)) / 2 + 120 : 600;
      const maxY = rect ? (rect.height * (nextZoom - 1)) / 2 + 120 : 600;
      return {
        x: Math.max(-maxX, Math.min(maxX, nextPan.x)),
        y: Math.max(-maxY, Math.min(maxY, nextPan.y)),
      };
    },
    []
  );

  const applyZoom = useCallback(
    (
      updater: number | ((prev: number) => number),
      focalOffset?: { x: number; y: number }
    ) => {
      const viewportEl = getActiveViewport();
      const prevZoom = zoomRef.current;
      const prevPan = panRef.current;
      const rawNext = typeof updater === 'function' ? updater(prevZoom) : updater;
      const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(rawNext * 100) / 100));

      let nextPan = { x: 0, y: 0 };
      if (clamped > 1.001) {
        if (focalOffset) {
          const ratio = clamped / prevZoom;
          nextPan = clampPan(
            {
              x: focalOffset.x - (focalOffset.x - prevPan.x) * ratio,
              y: focalOffset.y - (focalOffset.y - prevPan.y) * ratio,
            },
            clamped,
            viewportEl
          );
        } else {
          nextPan = clampPan(prevPan, clamped, viewportEl);
        }
      }

      zoomRef.current = clamped;
      panRef.current = nextPan;
      setZoom(clamped);
      setPan(nextPan);
    },
    [clampPan, getActiveViewport]
  );

  const resetZoom = useCallback(() => {
    zoomRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!face) return;
    const coverIdx = face.images.findIndex((i) => i.isCover);
    setActiveIndex(coverIdx >= 0 ? coverIdx : 0);
    setBindingSkillId('');
    setRenamingImage(false);
    setImageNameDraft('');
    setFullscreen(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [face?.id]);

  useEffect(() => {
    setRenamingImage(false);
    setImageNameDraft('');
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [activeIndex]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [fullscreen]);

  useEffect(() => {
    if (!face) return;
    if (activeIndex >= face.images.length && face.images.length > 0) {
      setActiveIndex(face.images.length - 1);
    }
  }, [face, activeIndex]);

  useEffect(() => {
    if (!face) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmDeleteOpen || renamingImage) return;
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        if (fullscreen) {
          setFullscreen(false);
          return;
        }
        onClose();
        return;
      }
      if (isInput) return;

      if (e.key === 'ArrowRight' && face.images.length > 1) {
        setActiveIndex((i) => (i + 1) % face.images.length);
      } else if (e.key === 'ArrowLeft' && face.images.length > 1) {
        setActiveIndex((i) => (i - 1 + face.images.length) % face.images.length);
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom((z) => z + ZOOM_STEP);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoom((z) => z - ZOOM_STEP);
      } else if (e.key === '0') {
        e.preventDefault();
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [face, confirmDeleteOpen, renamingImage, fullscreen, onClose, applyZoom, resetZoom]);

  useEffect(() => {
    if (!face) return;
    const viewportEl = getActiveViewport();
    if (!viewportEl) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = viewportEl.getBoundingClientRect();
      const focal = {
        x: e.clientX - (rect.left + rect.width / 2),
        y: e.clientY - (rect.top + rect.height / 2),
      };
      const factor = Math.exp(-e.deltaY * 0.0018);
      applyZoom((prev) => prev * factor, focal);
    };

    viewportEl.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewportEl.removeEventListener('wheel', handleWheel);
  }, [face, fullscreen, getActiveViewport, applyZoom]);

  const handleViewportPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1.001 || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    panSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    setIsPanning(true);
  };

  const handleViewportPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    const nextPan = {
      x: session.originX + (e.clientX - session.startX),
      y: session.originY + (e.clientY - session.startY),
    };
    setPan(clampPan(nextPan, zoom, e.currentTarget));
  };

  const handleViewportPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const session = panSessionRef.current;
    if (!session || session.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    panSessionRef.current = null;
    setIsPanning(false);
  };

  const handleViewportDoubleClick = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (Math.abs(zoom - 1) > 0.01) {
      resetZoom();
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    applyZoom(2.25, {
      x: e.clientX - (rect.left + rect.width / 2),
      y: e.clientY - (rect.top + rect.height / 2),
    });
  };

  if (!face) return null;

  const activeImg = face.images[activeIndex] || face.images[0];
  const category = getAssetCategory(face);
  const categoryLabel = ASSET_CATEGORY_LABELS[category];
  const thumbObjPos = category === 'character' ? 'object-top' : 'object-center';
  const activeFileParts = activeImg ? splitFilePath(activeImg.fileName) : { dir: '', stem: '', ext: '' };
  const activeFileSizeLabel = formatFileSize(
    activeImg ? (getImageSize ? getImageSize(activeImg) : activeImg.sizeBytes) : undefined
  );
  const relatedPairings = pairings.filter((p) => p.faceId === face.id);

  const startRenameImage = () => {
    if (!activeImg) return;
    setImageNameDraft(splitFilePath(activeImg.fileName).stem);
    setRenamingImage(true);
  };

  const cancelRenameImage = () => {
    setRenamingImage(false);
    setImageNameDraft('');
  };

  const submitRenameImage = async () => {
    if (!activeImg || savingImageName) return;
    setSavingImageName(true);
    try {
      const ok = await onRenameImage(face.id, activeImg.id, imageNameDraft);
      if (ok) {
        setRenamingImage(false);
        setImageNameDraft('');
      }
    } finally {
      setSavingImageName(false);
    }
  };

  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (valid.length > 0) {
      onAddRefImages(face.id, valid);
    }
  };

  const handleQuickBind = () => {
    if (!bindingSkillId) return;
    const skill = skills.find((s) => s.id === bindingSkillId);
    if (!skill) return;
    onCreatePairing(face.id, [skill.id], `${face.name.split('·')[0].trim()} · ${skill.name}`);
    setBindingSkillId('');
  };

  const paramRows = [
    { label: '模型版本', value: face.params.modelVersion || face.model },
    { label: 'Seed', value: face.params.seed || '—' },
    { label: 'CFG', value: face.params.cfg ? String(face.params.cfg) : '—' },
    { label: 'Steps', value: face.params.steps ? String(face.params.steps) : '—' },
    {
      label: '分辨率',
      value:
        face.params.width && face.params.height
          ? `${face.params.width} × ${face.params.height}`
          : '—',
    },
    { label: '采样器', value: face.params.sampler || '—' },
  ];

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#1E2E42]/55 p-0 backdrop-blur-[2px] sm:p-5"
        role="dialog"
        aria-modal="true"
        aria-label={`${face.name} 详情`}
        onClick={onClose}
      >
        <div
          className="relative flex h-full w-full max-w-[1220px] flex-col overflow-hidden bg-white sm:h-[90vh] sm:rounded-2xl sm:border sm:border-[#E5E3DC] lg:flex-row"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left: High-res Gallery Lightbox */}
          <div
            className={`relative flex flex-1 flex-col bg-[#F0EFEA] transition-colors ${
              dragOver ? 'ring-2 ring-inset ring-[#244C7E]' : ''
            }`}
            onDragOver={(e) => {
              if (internalDragRef.current) return;
              if (!Array.from(e.dataTransfer.types).includes('Files')) return;
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              if (internalDragRef.current) return;
              e.preventDefault();
              setDragOver(false);
              handleFiles(e.dataTransfer.files);
            }}
          >
            {/* Top floating bar inside image area */}
            <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-5">
              <div className="flex min-w-0 flex-1 items-center gap-1.5 text-xs text-[#595650] tabular-nums">
                {face.images.length > 0 && activeImg ? (
                  <>
                    <span className="shrink-0 whitespace-nowrap">
                      {activeIndex + 1} / {face.images.length}
                    </span>
                    <span aria-hidden="true" className="shrink-0 text-[#9E9A90]">
                      ·
                    </span>
                    {renamingImage ? (
                      <form
                        className="flex min-w-0 flex-1 items-center gap-1"
                        onSubmit={(e) => {
                          e.preventDefault();
                          void submitRenameImage();
                        }}
                      >
                        <div className="flex min-w-0 flex-1 max-w-[320px] items-center rounded-md border border-[#244C7E] bg-white px-2 py-0.5 font-mono text-[11px] text-[#233347]">
                          {activeFileParts.dir && (
                            <span className="shrink-0 text-[#9E9A90]">{activeFileParts.dir}</span>
                          )}
                          <input
                            type="text"
                            value={imageNameDraft}
                            onChange={(e) => setImageNameDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                cancelRenameImage();
                              }
                            }}
                            aria-label="新图片文件名"
                            autoFocus
                            disabled={savingImageName}
                            className="h-6 min-w-[60px] flex-1 bg-transparent font-mono text-[11px] text-[#233347] focus:outline-none"
                          />
                          {activeFileParts.ext && (
                            <span className="shrink-0 text-[#7A766E]">{activeFileParts.ext}</span>
                          )}
                        </div>
                        <button
                          type="submit"
                          disabled={savingImageName}
                          aria-label="确认重命名"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#244C7E] text-white transition-colors hover:bg-[#1B3B63] disabled:opacity-50"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={cancelRenameImage}
                          disabled={savingImageName}
                          aria-label="取消重命名"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#7A766E] transition-colors hover:text-[#244C7E]"
                        >
                          <X className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </form>
                    ) : (
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="truncate font-mono text-[11px] text-[#595650]"
                          title={activeImg.fileName}
                        >
                          {activeImg.fileName}
                        </span>
                        {activeFileSizeLabel && (
                          <>
                            <span aria-hidden="true" className="shrink-0 text-[#9E9A90]">
                              ·
                            </span>
                            <span className="shrink-0 whitespace-nowrap font-mono text-[11px] text-[#7A766E] tabular-nums">
                              {activeFileSizeLabel}
                            </span>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={startRenameImage}
                          aria-label="重命名图片文件"
                          title="重命名图片文件"
                          className="inline-flex h-6 shrink-0 items-center gap-1 rounded px-1.5 text-[11px] font-medium text-[#7A766E] transition-colors hover:bg-white hover:text-[#244C7E]"
                        >
                          <Pencil className="h-3 w-3" strokeWidth={1.75} />
                          <span className="hidden sm:inline">重命名</span>
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  '暂无图片'
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {activeImg && onCopyImage && (
                  <button
                    type="button"
                    onClick={() => void onCopyImage(activeImg)}
                    title="复制图片（可直接 Ctrl+V 粘贴到其他应用）"
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 text-xs font-medium text-[#233347] transition-colors hover:border-[#9E9A90]"
                  >
                    <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span className="hidden sm:inline">复制图</span>
                  </button>
                )}
                {activeImg && !activeImg.isCover && (
                  <button
                    type="button"
                    onClick={() => onSetCover(face.id, activeImg.id)}
                    className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E5E3DC] bg-white px-2.5 text-xs font-medium text-[#233347] transition-colors hover:border-[#9E9A90]"
                  >
                    <Star className="h-3 w-3" strokeWidth={1.75} />
                    设为封面
                  </button>
                )}
                {activeImg && face.images.length > 1 && onSplitImage && (
                  <button
                    type="button"
                    onClick={() => void onSplitImage(face.id, activeImg.id)}
                    aria-label="拆分为独立卡片"
                    title="从当前分组文件夹拆分为独立卡片"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#595650] transition-colors hover:border-[#244C7E] hover:text-[#244C7E]"
                  >
                    <FolderOutput className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
                {activeImg && face.images.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveImage(face.id, activeImg.id)}
                    aria-label="移除当前参考图"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#7A766E] transition-colors hover:border-[#B42318] hover:text-[#B42318]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭灯箱"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E5E3DC] bg-white text-[#233347] transition-colors hover:bg-[#F7F6F3] lg:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Main Image Frame */}
            <div
              ref={inlineViewportRef}
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerEnd}
              onPointerCancel={handleViewportPointerEnd}
              onDoubleClick={handleViewportDoubleClick}
              className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 pb-14 sm:px-8 ${
                zoom > 1.001
                  ? isPanning
                    ? 'cursor-grabbing touch-none select-none'
                    : 'cursor-grab touch-none select-none'
                  : ''
              }`}
            >
              <div
                style={
                  Math.abs(zoom - 1) > 0.001 || pan.x !== 0 || pan.y !== 0
                    ? {
                        transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                        transition: isPanning ? 'none' : 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }
                    : undefined
                }
                className="flex h-full max-h-[60vh] w-full items-center justify-center lg:max-h-[70vh]"
              >
                <PortraitImage
                  src={getImageUrl(activeImg)}
                  alt={face.name}
                  fallbackTitle={face.name}
                  className="flex h-full w-full items-center justify-center rounded-lg bg-transparent"
                  imgClassName={`max-h-full max-w-full rounded-lg object-contain ${
                    zoom > 1.001
                      ? 'pointer-events-none select-none'
                      : 'cursor-grab active:cursor-grabbing'
                  }`}
                  draggable={zoom <= 1.001 && Boolean(activeImg && getImageUrl(activeImg))}
                  onDragStart={(e) => {
                    if (!activeImg || zoom > 1.001) return;
                    internalDragRef.current = true;
                    e.stopPropagation();
                    prepareImageDragOut(e.dataTransfer, getImageUrl(activeImg), activeImg.fileName);
                  }}
                  onDragEnd={() => {
                    internalDragRef.current = false;
                  }}
                />
              </div>

              {face.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((i) => (i - 1 + face.images.length) % face.images.length)
                    }
                    aria-label="上一张"
                    className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5E3DC] bg-white/95 text-[#244C7E] transition-colors hover:bg-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((i) => (i + 1) % face.images.length)}
                    aria-label="下一张"
                    className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5E3DC] bg-white/95 text-[#244C7E] transition-colors hover:bg-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              {/* Zoom & Fullscreen Floating Toolbar */}
              {activeImg && getImageUrl(activeImg) && (
                <div className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-full border border-[#E5E3DC] bg-white/95 px-1.5 py-1 shadow-sm backdrop-blur-sm">
                  <button
                    type="button"
                    onClick={() => applyZoom((z) => z - ZOOM_STEP)}
                    disabled={zoom <= MIN_ZOOM}
                    aria-label="缩小图片"
                    title="缩小 (-)"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] disabled:opacity-35"
                  >
                    <ZoomOut className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={resetZoom}
                    title={zoom === 1 ? '滚轮或双击图片可放大细节' : '点击重置为 100% (快捷键 0)'}
                    className={`min-w-[46px] rounded-full px-1.5 py-1 text-center font-mono text-[11px] tabular-nums transition-colors ${
                      zoom !== 1
                        ? 'font-medium text-[#244C7E] hover:bg-[#F0EFEA]'
                        : 'text-[#595650] hover:bg-[#F0EFEA]'
                    }`}
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    onClick={() => applyZoom((z) => z + ZOOM_STEP)}
                    disabled={zoom >= MAX_ZOOM}
                    aria-label="放大图片"
                    title="放大 (+)"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] disabled:opacity-35"
                  >
                    <ZoomIn className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                  <span aria-hidden="true" className="mx-0.5 h-3.5 w-px bg-[#E5E3DC]" />
                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    aria-label="全屏查看大图"
                    title="全屏看图"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E]"
                  >
                    <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              )}
            </div>

            {/* Multi-image Thumbnail Strip */}
            <div className="flex items-center gap-2.5 overflow-x-auto border-t border-[#E5E3DC] bg-white/70 px-4 py-3 sm:px-5">
              {face.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className={`relative h-16 w-12 shrink-0 overflow-hidden rounded-md border transition-all ${
                    idx === activeIndex
                      ? 'border-[#244C7E] ring-1 ring-[#244C7E]'
                      : 'border-[#E5E3DC] opacity-75 hover:opacity-100'
                  }`}
                  aria-label={`切换到 ${img.label}`}
                >
                  <PortraitImage
                    src={getImageUrl(img)}
                    alt={img.label}
                    className="h-full w-full"
                    imgClassName={`h-full w-full object-cover ${thumbObjPos}`}
                    draggable={Boolean(getImageUrl(img))}
                    onDragStart={(e) => {
                      internalDragRef.current = true;
                      e.stopPropagation();
                      prepareImageDragOut(e.dataTransfer, getImageUrl(img), img.fileName);
                    }}
                    onDragEnd={() => {
                      internalDragRef.current = false;
                    }}
                  />
                  {img.isCover && (
                    <span className="absolute bottom-0 inset-x-0 bg-[#1E2E42]/65 py-0.5 text-center text-[9px] font-medium text-white">
                      封面
                    </span>
                  )}
                </button>
              ))}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-16 w-14 shrink-0 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-[#9E9A90] bg-white text-[#595650] transition-colors hover:border-[#244C7E] hover:text-[#244C7E]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span className="text-[10px]">加图</span>
              </button>
            </div>
          </div>

          {/* Right: Metadata, Params, Prompt & Linked Skills */}
          <div className="flex w-full shrink-0 flex-col border-t border-[#E5E3DC] bg-white lg:w-[430px] lg:border-l lg:border-t-0">
            {/* Header Actions */}
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E3DC] px-6 py-5">
              <div className="min-w-0">
                <h2 className="truncate text-xl font-semibold tracking-[-0.02em] text-[#233347]">
                  {face.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#7A766E]">
                  <span>{categoryLabel}</span>
                  <span aria-hidden="true" className="text-[#C9C6BC]">·</span>
                  <span>{face.model}</span>
                  {face.tags.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-[#C9C6BC]">·</span>
                      <span>{face.tags.join(' / ')}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFavorite(face.id)}
                  aria-label={face.favorite ? '取消收藏' : '收藏'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E]"
                >
                  <Heart
                    className={`h-4 w-4 ${face.favorite ? 'fill-[#244C7E] text-[#244C7E]' : ''}`}
                    strokeWidth={1.75}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(face)}
                  aria-label={`编辑${categoryLabel}资产`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E]"
                >
                  <Pencil className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label={`删除${categoryLabel}资产`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#7A766E] transition-colors hover:bg-[#FEF2F2] hover:text-[#B42318]"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭"
                  className="ml-1 hidden h-8 w-8 items-center justify-center rounded-md text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] lg:inline-flex"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
              {/* Notes */}
              {face.notes && (
                <section>
                  <h3 className="text-xs font-medium text-[#7A766E]">备注</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#34455A]">
                    {face.notes}
                  </p>
                </section>
              )}

              {/* Prompt */}
              <section>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[#7A766E]">正向提示词 Prompt</h3>
                  <button
                    type="button"
                    onClick={() => onCopyText(face.params.prompt, '已复制正向 Prompt')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#233347] hover:text-[#244C7E]"
                  >
                    <Copy className="h-3 w-3" />
                    复制
                  </button>
                </div>
                <div className="mt-2 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-[12px] leading-relaxed text-[#34455A]">
                  {face.params.prompt || <span className="text-[#9E9A90]">未记录提示词</span>}
                </div>
              </section>

              {/* Negative Prompt */}
              {face.params.negativePrompt && (
                <section>
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-medium text-[#7A766E]">负向提示词</h3>
                    <button
                      type="button"
                      onClick={() => onCopyText(face.params.negativePrompt, '已复制负向 Prompt')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#595650] hover:text-[#244C7E]"
                    >
                      <Copy className="h-3 w-3" />
                      复制
                    </button>
                  </div>
                  <div className="mt-2 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-[11px] leading-relaxed text-[#595650]">
                    {face.params.negativePrompt}
                  </div>
                </section>
              )}

              {/* Generation Params */}
              <section>
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium text-[#7A766E]">生成参数</h3>
                  {face.params.seed && (
                    <button
                      type="button"
                      onClick={() => onCopyText(face.params.seed, `已复制 Seed：${face.params.seed}`)}
                      className="text-xs font-medium text-[#595650] hover:text-[#244C7E]"
                    >
                      复制 Seed
                    </button>
                  )}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#E5E3DC] pt-3">
                  {paramRows.map((row) => (
                    <div key={row.label}>
                      <dt className="text-[11px] text-[#7A766E]">{row.label}</dt>
                      <dd className="mt-0.5 truncate font-mono text-[12px] text-[#233347] tabular-nums">
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Linked Skills / Pairings */}
              <section className="border-t border-[#E5E3DC] pt-5">
                <h3 className="text-xs font-medium text-[#7A766E]">已绑定的 Skill 组合</h3>

                {relatedPairings.length === 0 ? (
                  <p className="mt-2 text-xs text-[#9E9A90]">
                    还没有绑定常用 Skill，可在下方快速关联。
                  </p>
                ) : (
                  <div className="mt-2.5 divide-y divide-[#F0EFEA]">
                    {relatedPairings.map((pair) => {
                      const linkedSkills = pair.skillIds
                        .map((id) => skills.find((s) => s.id === id))
                        .filter((s): s is SkillAsset => Boolean(s));
                      return (
                        <div key={pair.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0">
                            <div className="truncate text-[13px] font-medium text-[#233347]">
                              {pair.name}
                            </div>
                            <div className="mt-0.5 flex flex-wrap gap-x-2 text-[11px] text-[#7A766E]">
                              {linkedSkills.map((sk) => (
                                <button
                                  key={sk.id}
                                  type="button"
                                  onClick={() => onOpenSkill(sk.id)}
                                  className="underline decoration-[#D3D0C6] underline-offset-2 hover:text-[#244C7E]"
                                >
                                  {sk.name}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                onCopyText(
                                  formatCombinedPrompt(face, linkedSkills),
                                  `已复制「${pair.name}」配方`
                                )
                              }
                              className="inline-flex h-7 items-center gap-1 rounded border border-[#E5E3DC] px-2 text-[11px] font-medium text-[#233347] hover:border-[#9E9A90]"
                            >
                              <Copy className="h-3 w-3" />
                              合并复制
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePairing(pair.id)}
                              aria-label="解除绑定"
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-[#9E9A90] hover:text-[#B42318]"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {skills.length > 0 && (
                  <div className="mt-3 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9E9A90]" />
                      <select
                        value={bindingSkillId}
                        onChange={(e) => setBindingSkillId(e.target.value)}
                        aria-label="选择要绑定的 Skill"
                        className="h-9 w-full rounded-lg border border-[#E5E3DC] bg-white pl-8 pr-2 text-xs text-[#233347] focus:border-[#244C7E] focus:outline-none"
                      >
                        <option value="">选择 Skill 快速绑定…</option>
                        {skills.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}（{s.category}）
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={handleQuickBind}
                      disabled={!bindingSkillId}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#E5E3DC] bg-white px-3 text-xs font-medium text-[#233347] transition-colors hover:border-[#9E9A90] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      绑定
                    </button>
                  </div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>

      {fullscreen && activeImg && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#1E2E42]/92 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label={`${face.name} 全屏大图`}
          onClick={() => setFullscreen(false)}
        >
          {/* Fullscreen Top Bar */}
          <div
            className="flex items-center justify-between gap-4 px-5 py-3.5 text-white/90"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex min-w-0 items-center gap-2 text-xs tabular-nums">
              <span className="font-medium text-white">{face.name}</span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="text-white/75">
                {activeIndex + 1} / {face.images.length}
              </span>
              <span aria-hidden="true" className="text-white/40">
                ·
              </span>
              <span className="truncate font-mono text-[11px] text-white/75">
                {activeImg.fileName}
              </span>
              {activeFileSizeLabel && (
                <>
                  <span aria-hidden="true" className="text-white/40">
                    ·
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-white/75">
                    {activeFileSizeLabel}
                  </span>
                </>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {onCopyImage && (
                <button
                  type="button"
                  onClick={() => void onCopyImage(activeImg)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
                >
                  <ImageIcon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  复制图
                </button>
              )}
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                aria-label="退出全屏"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 text-xs font-medium text-white transition-colors hover:bg-white/20"
              >
                <Minimize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                退出全屏
              </button>
            </div>
          </div>

          {/* Fullscreen Zoom & Pan Viewport */}
          <div
            ref={fullscreenViewportRef}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={handleViewportPointerDown}
            onPointerMove={handleViewportPointerMove}
            onPointerUp={handleViewportPointerEnd}
            onPointerCancel={handleViewportPointerEnd}
            onDoubleClick={handleViewportDoubleClick}
            className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden px-4 py-2 sm:px-12 ${
              zoom > 1.001
                ? isPanning
                  ? 'cursor-grabbing touch-none select-none'
                  : 'cursor-grab touch-none select-none'
                : 'cursor-zoom-in'
            }`}
          >
            <div
              style={
                Math.abs(zoom - 1) > 0.001 || pan.x !== 0 || pan.y !== 0
                  ? {
                      transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                      transition: isPanning ? 'none' : 'transform 120ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }
                  : undefined
              }
              className="flex h-full w-full items-center justify-center"
            >
              <PortraitImage
                src={getImageUrl(activeImg)}
                alt={face.name}
                fallbackTitle={face.name}
                className="flex h-full w-full items-center justify-center bg-transparent"
                imgClassName={`max-h-full max-w-full rounded-lg object-contain ${
                  zoom > 1.001 ? 'pointer-events-none select-none' : ''
                }`}
                draggable={zoom <= 1.001 && Boolean(getImageUrl(activeImg))}
                onDragStart={(e) => {
                  if (zoom > 1.001) return;
                  e.stopPropagation();
                  prepareImageDragOut(e.dataTransfer, getImageUrl(activeImg), activeImg.fileName);
                }}
              />
            </div>

            {face.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((i) => (i - 1 + face.images.length) % face.images.length)
                  }
                  aria-label="上一张"
                  className="absolute left-4 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex((i) => (i + 1) % face.images.length)}
                  aria-label="下一张"
                  className="absolute right-4 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {/* Fullscreen Bottom Zoom Toolbar */}
          <div
            className="flex items-center justify-center px-4 pb-5 pt-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1 rounded-full border border-white/20 bg-white/95 px-2.5 py-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => applyZoom((z) => z - ZOOM_STEP)}
                disabled={zoom <= MIN_ZOOM}
                aria-label="缩小图片"
                title="缩小 (-)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] disabled:opacity-35"
              >
                <ZoomOut className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                title="恢复 100%"
                className="min-w-[52px] rounded-full px-2 py-1 text-center font-mono text-xs font-medium text-[#244C7E] tabular-nums transition-colors hover:bg-[#F0EFEA]"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => applyZoom((z) => z + ZOOM_STEP)}
                disabled={zoom >= MAX_ZOOM}
                aria-label="放大图片"
                title="放大 (+)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] disabled:opacity-35"
              >
                <ZoomIn className="h-4 w-4" strokeWidth={1.75} />
              </button>
              <span aria-hidden="true" className="mx-1 h-4 w-px bg-[#E5E3DC]" />
              <button
                type="button"
                onClick={() => (Math.abs(zoom - 2) < 0.01 ? resetZoom() : applyZoom(2))}
                className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                  Math.abs(zoom - 2) < 0.01
                    ? 'bg-[#244C7E] text-white'
                    : 'text-[#595650] hover:bg-[#F0EFEA] hover:text-[#244C7E]'
                }`}
              >
                200%
              </button>
              <button
                type="button"
                onClick={resetZoom}
                disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                aria-label="重置缩放"
                title="重置 (0)"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#595650] transition-colors hover:bg-[#F0EFEA] hover:text-[#244C7E] disabled:opacity-35"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title={`删除${categoryLabel}资产`}
        description={`确定删除「${face.name}」吗？其 ${face.images.length} 张参考图和关联配对也会一并移除。`}
        confirmLabel="确认删除"
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete(face.id);
          onClose();
        }}
      />
    </>
  );
}
