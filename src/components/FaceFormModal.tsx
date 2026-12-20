import { useEffect, useRef, useState } from 'react';
import { Star, Trash2, Upload, X } from 'lucide-react';
import type { AssetCategory, FaceAsset, FaceImage, FaceModelTag } from '../types/vault';
import type { SaveFaceInput } from '../hooks/useVault';
import {
  ASSET_CATEGORY_LABELS,
  ASSET_CATEGORY_OPTIONS,
  getAssetCategory,
} from '../lib/storage';
import { PortraitImage } from './PortraitImage';

interface FaceFormModalProps {
  open: boolean;
  editingFace: FaceAsset | null;
  defaultCategory?: AssetCategory;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  onClose: () => void;
  onSave: (input: SaveFaceInput) => Promise<FaceAsset>;
}

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string;
  label: string;
  isCover: boolean;
}

export function FaceFormModal({
  open,
  editingFace,
  defaultCategory = 'character',
  getImageUrl,
  onClose,
  onSave,
}: FaceFormModalProps) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<AssetCategory>(defaultCategory);
  const [model, setModel] = useState<FaceModelTag>('H3 Image');
  const [tagsText, setTagsText] = useState('');
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [seed, setSeed] = useState('');
  const [cfg, setCfg] = useState('4.5');
  const [steps, setSteps] = useState('28');
  const [width, setWidth] = useState('1024');
  const [height, setHeight] = useState('1365');
  const [sampler, setSampler] = useState('euler_ancestral');
  const [modelVersion, setModelVersion] = useState('Minimax H3 Image v1.0');

  const [existingImages, setExistingImages] = useState<FaceImage[]>([]);
  const [removedImages, setRemovedImages] = useState<FaceImage[]>([]);
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const pendingUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    setRemovedImages([]);
    setPendingUploads([]);

    if (editingFace) {
      setName(editingFace.name);
      setCategory(getAssetCategory(editingFace));
      setModel(editingFace.model);
      setTagsText(editingFace.tags.join(', '));
      setNotes(editingFace.notes);
      setFavorite(editingFace.favorite);
      setPrompt(editingFace.params.prompt);
      setNegativePrompt(editingFace.params.negativePrompt);
      setSeed(editingFace.params.seed);
      setCfg(String(editingFace.params.cfg || ''));
      setSteps(String(editingFace.params.steps || ''));
      setWidth(String(editingFace.params.width || ''));
      setHeight(String(editingFace.params.height || ''));
      setSampler(editingFace.params.sampler);
      setModelVersion(editingFace.params.modelVersion);
      setExistingImages(editingFace.images.map((i) => ({ ...i })));
    } else {
      setName('');
      setCategory(defaultCategory);
      setModel('H3 Image');
      setTagsText('');
      setNotes('');
      setFavorite(false);
      setPrompt('');
      setNegativePrompt('');
      setSeed('');
      setCfg('4.5');
      setSteps('28');
      setWidth('1024');
      setHeight('1365');
      setSampler('euler_ancestral');
      setModelVersion('Minimax H3 Image v1.0');
      setExistingImages([]);
    }

    return () => {
      for (const u of pendingUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
      pendingUrlsRef.current = [];
    };
  }, [open, editingFace, defaultCategory]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const totalCount = existingImages.length + pendingUploads.length;
  const catLabel = ASSET_CATEGORY_LABELS[category];
  const objectPosition = category === 'character' ? 'object-top' : 'object-center';

  const namePlaceholder =
    category === 'scene'
      ? '例如：北窗画室 · Atelier'
      : category === 'other'
        ? '例如：侧身转身 · Pose Ref'
        : '例如：林栖 · Lin';

  const tagsPlaceholder =
    category === 'scene'
      ? '室内, 自然光, 极简'
      : category === 'other'
        ? '姿势, 动态, 构图'
        : '清冷, 写实, 中画幅';

  const notesPlaceholder =
    category === 'scene'
      ? '记录这个场景的光影方向、氛围特征或适用角色…'
      : category === 'other'
        ? '记录这个动作姿势、道具或构图参考的用途…'
        : '记录这个角色适合的光线、角度或一致性经验…';

  const handleAddFiles = (files: FileList | null) => {
    if (!files) return;
    const imgs = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (imgs.length === 0) return;

    const hasCover =
      existingImages.some((i) => i.isCover) || pendingUploads.some((p) => p.isCover);

    const added: PendingUpload[] = imgs.map((file, idx) => {
      const previewUrl = URL.createObjectURL(file);
      pendingUrlsRef.current.push(previewUrl);
      return {
        id: `pending-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        file,
        previewUrl,
        label: file.name.replace(/\.[^.]+$/, '').slice(0, 20) || `参考图 ${totalCount + idx + 1}`,
        isCover: !hasCover && idx === 0,
      };
    });
    setPendingUploads((curr) => [...curr, ...added]);
  };

  const setCoverExisting = (imgId: string) => {
    setExistingImages((curr) => curr.map((i) => ({ ...i, isCover: i.id === imgId })));
    setPendingUploads((curr) => curr.map((p) => ({ ...p, isCover: false })));
  };

  const setCoverPending = (pendingId: string) => {
    setExistingImages((curr) => curr.map((i) => ({ ...i, isCover: false })));
    setPendingUploads((curr) => curr.map((p) => ({ ...p, isCover: p.id === pendingId })));
  };

  const removeExisting = (img: FaceImage) => {
    setExistingImages((curr) => {
      const next = curr.filter((i) => i.id !== img.id);
      if (img.isCover && next.length > 0) {
        next[0] = { ...next[0], isCover: true };
      } else if (img.isCover && pendingUploads.length > 0) {
        setPendingUploads((p) => p.map((x, idx) => ({ ...x, isCover: idx === 0 })));
      }
      return next;
    });
    setRemovedImages((curr) => [...curr, img]);
  };

  const removePending = (item: PendingUpload) => {
    URL.revokeObjectURL(item.previewUrl);
    setPendingUploads((curr) => {
      const next = curr.filter((p) => p.id !== item.id);
      if (item.isCover && next.length > 0) {
        next[0] = { ...next[0], isCover: true };
      } else if (item.isCover && existingImages.length > 0) {
        setExistingImages((ex) => ex.map((x, idx) => ({ ...x, isCover: idx === 0 })));
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(`请填写${catLabel}名称`);
      return;
    }
    if (totalCount === 0) {
      setError('请至少上传一张参考图片');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const tags = tagsText
        .split(/[,，\s]+/)
        .map((t) => t.trim())
        .filter(Boolean);
      await onSave({
        id: editingFace?.id,
        name: name.trim(),
        category,
        model,
        tags,
        notes,
        favorite,
        existingImages,
        removedImages,
        newFiles: pendingUploads.map((p) => ({
          file: p.file,
          label: p.label,
          isCover: p.isCover,
        })),
        params: {
          prompt: prompt.trim(),
          negativePrompt: negativePrompt.trim(),
          seed: seed.trim(),
          cfg: Number(cfg) || 0,
          steps: Number(steps) || 0,
          width: Number(width) || 0,
          height: Number(height) || 0,
          sampler: sampler.trim(),
          modelVersion: modelVersion.trim() || model,
        },
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试');
      setSaving(false);
    }
  };

  const modalTitle = editingFace ? `编辑${catLabel}资产` : `添加${catLabel}参考`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171614]/45 p-0 backdrop-blur-[2px] sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-3xl flex-col overflow-hidden bg-white sm:max-h-[92vh] sm:rounded-2xl sm:border sm:border-[#E5E3DC]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E3DC] px-6 py-4">
          <h2 className="text-base font-semibold tracking-[-0.01em] text-[#171614]">
            {modalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#7A766E] hover:bg-[#F0EFEA] hover:text-[#171614]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Category Segmented Control */}
          <section>
            <span className="block text-xs font-medium text-[#595650]">资产分类</span>
            <div
              className="mt-2 inline-flex items-center gap-0.5 rounded-full bg-[#ECEAE3] p-0.5"
              role="group"
              aria-label="资产分类"
            >
              {ASSET_CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  aria-pressed={category === opt.id}
                  className={`h-8 rounded-full px-4 text-xs font-medium whitespace-nowrap transition-colors ${
                    category === opt.id
                      ? 'bg-white text-[#171614]'
                      : 'text-[#595650] hover:text-[#171614]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>

          {/* Image Upload & Multi-Ref Strip */}
          <section>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#595650]">
                主图与参考图（支持多图拖拽上传）
              </span>
              <span className="text-[11px] text-[#7A766E] tabular-nums">
                已选 {totalCount} 张
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleAddFiles(e.dataTransfer.files);
              }}
              className={`mt-2 rounded-xl border border-dashed p-4 transition-colors ${
                dragOver
                  ? 'border-[#244C7E] bg-[#244C7E]/5'
                  : 'border-[#D3D0C6] bg-[#F7F6F3]'
              }`}
            >
              <div className="flex flex-wrap items-center gap-3">
                {existingImages.map((img) => (
                  <div key={img.id} className="group relative w-20">
                    <PortraitImage
                      src={getImageUrl(img)}
                      alt={img.label}
                      className={`aspect-[3/4] w-full rounded-lg border ${
                        img.isCover ? 'border-[#171614] ring-1 ring-[#171614]' : 'border-[#E5E3DC]'
                      }`}
                      imgClassName={`h-full w-full object-cover ${objectPosition}`}
                    />
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setCoverExisting(img.id)}
                        title="设为封面"
                        className={`text-[10px] ${
                          img.isCover ? 'font-medium text-[#171614]' : 'text-[#7A766E] hover:text-[#171614]'
                        }`}
                      >
                        {img.isCover ? '封面' : '设封面'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExisting(img)}
                        aria-label="移除图片"
                        className="text-[#9E9A90] hover:text-[#B42318]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}

                {pendingUploads.map((item) => (
                  <div key={item.id} className="group relative w-20">
                    <div
                      className={`aspect-[3/4] w-full overflow-hidden rounded-lg border bg-[#ECEAE3] ${
                        item.isCover ? 'border-[#171614] ring-1 ring-[#171614]' : 'border-[#E5E3DC]'
                      }`}
                    >
                      <img
                        src={item.previewUrl}
                        alt={item.label}
                        className={`h-full w-full object-cover ${objectPosition}`}
                      />
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setCoverPending(item.id)}
                        className={`inline-flex items-center gap-0.5 text-[10px] ${
                          item.isCover ? 'font-medium text-[#171614]' : 'text-[#7A766E] hover:text-[#171614]'
                        }`}
                      >
                        {item.isCover && <Star className="h-2.5 w-2.5 fill-[#171614]" />}
                        {item.isCover ? '封面' : '设封面'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removePending(item)}
                        aria-label="移除图片"
                        className="text-[#9E9A90] hover:text-[#B42318]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleAddFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex aspect-[3/4] w-24 flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#B7B3A8] bg-white px-2 text-center text-[#595650] transition-colors hover:border-[#171614] hover:text-[#171614]"
                >
                  <Upload className="h-4 w-4" strokeWidth={1.75} />
                  <span className="text-[11px]">选择或拖入</span>
                </button>
              </div>
            </div>
          </section>

          {/* Basic Info */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="face-name" className="block text-xs font-medium text-[#595650]">
                {catLabel}名称
              </label>
              <input
                id="face-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={namePlaceholder}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] px-3 text-sm text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-model" className="block text-xs font-medium text-[#595650]">
                来源模型
              </label>
              <select
                id="face-model"
                value={model}
                onChange={(e) => {
                  const next = e.target.value as FaceModelTag;
                  setModel(next);
                  if (!editingFace) {
                    setModelVersion(next === 'H3' ? 'Minimax H3 Base' : 'Minimax H3 Image v1.0');
                  }
                }}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
              >
                <option value="H3 Image">H3 Image</option>
                <option value="H3">H3</option>
              </select>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="face-tags" className="block text-xs font-medium text-[#595650]">
                标签（逗号或空格分隔）
              </label>
              <input
                id="face-tags"
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder={tagsPlaceholder}
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] px-3 text-sm text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-version" className="block text-xs font-medium text-[#595650]">
                具体权重 / 模型版本
              </label>
              <input
                id="face-version"
                type="text"
                value={modelVersion}
                onChange={(e) => setModelVersion(e.target.value)}
                placeholder="Minimax H3 Image v1.0"
                className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] px-3 text-sm text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
              />
            </div>
          </section>

          {/* Prompts */}
          <section className="space-y-4 border-t border-[#E5E3DC] pt-5">
            <div>
              <label htmlFor="face-prompt" className="block text-xs font-medium text-[#595650]">
                正向提示词 Prompt
              </label>
              <textarea
                id="face-prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="粘贴生成时的正向提示词…"
                className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-xs leading-relaxed text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="face-neg" className="block text-xs font-medium text-[#595650]">
                负向提示词（可选）
              </label>
              <textarea
                id="face-neg"
                rows={2}
                value={negativePrompt}
                onChange={(e) => setNegativePrompt(e.target.value)}
                placeholder="airbrushed, plastic skin, watermark…"
                className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-xs leading-relaxed text-[#595650] placeholder:text-[#9E9A90] focus:border-[#171614] focus:bg-white focus:outline-none"
              />
            </div>
          </section>

          {/* Numeric Parameters */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-6">
            <div className="col-span-2">
              <label htmlFor="face-seed" className="block text-[11px] font-medium text-[#595650]">
                Seed
              </label>
              <input
                id="face-seed"
                type="text"
                value={seed}
                onChange={(e) => setSeed(e.target.value)}
                placeholder="482910374"
                className="mt-1 h-9 w-full rounded-lg border border-[#E5E3DC] px-2.5 font-mono text-xs tabular-nums focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-cfg" className="block text-[11px] font-medium text-[#595650]">
                CFG
              </label>
              <input
                id="face-cfg"
                type="number"
                step="0.1"
                value={cfg}
                onChange={(e) => setCfg(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E5E3DC] px-2.5 font-mono text-xs tabular-nums focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-steps" className="block text-[11px] font-medium text-[#595650]">
                Steps
              </label>
              <input
                id="face-steps"
                type="number"
                value={steps}
                onChange={(e) => setSteps(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E5E3DC] px-2.5 font-mono text-xs tabular-nums focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-w" className="block text-[11px] font-medium text-[#595650]">
                宽
              </label>
              <input
                id="face-w"
                type="number"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E5E3DC] px-2.5 font-mono text-xs tabular-nums focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="face-h" className="block text-[11px] font-medium text-[#595650]">
                高
              </label>
              <input
                id="face-h"
                type="number"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="mt-1 h-9 w-full rounded-lg border border-[#E5E3DC] px-2.5 font-mono text-xs tabular-nums focus:border-[#171614] focus:outline-none"
              />
            </div>
          </section>

          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="face-sampler" className="block text-xs font-medium text-[#595650]">
                采样器
              </label>
              <input
                id="face-sampler"
                type="text"
                value={sampler}
                onChange={(e) => setSampler(e.target.value)}
                placeholder="euler_ancestral"
                className="mt-1.5 h-9 w-full rounded-lg border border-[#E5E3DC] px-3 font-mono text-xs focus:border-[#171614] focus:outline-none"
              />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#595650]">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#171614]"
                />
                设为收藏精选（总览页优先展示）
              </label>
            </div>
          </section>

          <div>
            <label htmlFor="face-notes" className="block text-xs font-medium text-[#595650]">
              备注（可选）
            </label>
            <textarea
              id="face-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={notesPlaceholder}
              className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] p-3 text-xs leading-relaxed text-[#171614] placeholder:text-[#9E9A90] focus:border-[#171614] focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#B42318]">{error}</p>}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#E5E3DC] bg-[#F7F6F3] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-full border border-[#E5E3DC] bg-white px-5 text-xs font-medium text-[#171614] hover:border-[#C9C6BC]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={saving}
            className="h-9 rounded-full bg-[#171614] px-5 text-xs font-medium text-[#F7F6F3] hover:bg-[#2C2A26] disabled:opacity-50"
          >
            {saving ? '保存中…' : editingFace ? '保存修改' : '保存到资产库'}
          </button>
        </div>
      </form>
    </div>
  );
}
