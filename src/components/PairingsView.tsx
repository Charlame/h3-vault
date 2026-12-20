import { useState } from 'react';
import { Copy, Heart, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { FaceAsset, FaceImage, PairingAsset, SkillAsset } from '../types/vault';
import { formatCombinedPrompt } from '../lib/storage';
import { PortraitImage } from './PortraitImage';
import { ConfirmDialog } from './ConfirmDialog';

interface PairingsViewProps {
  pairings: PairingAsset[];
  faces: FaceAsset[];
  skills: SkillAsset[];
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  onSavePairing: (
    input: Omit<PairingAsset, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<PairingAsset>;
  onToggleFavorite: (pairId: string) => void;
  onDeletePairing: (pairId: string) => void;
  onOpenFace: (face: FaceAsset) => void;
  onOpenSkill: (skillId: string) => void;
  onCopyText: (text: string, label?: string) => void;
}

export function PairingsView({
  pairings,
  faces,
  skills,
  getImageUrl,
  onSavePairing,
  onToggleFavorite,
  onDeletePairing,
  onOpenFace,
  onOpenSkill,
  onCopyText,
}: PairingsViewProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [faceId, setFaceId] = useState('');
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(true);
  const [error, setError] = useState('');
  const [deletingPair, setDeletingPair] = useState<PairingAsset | null>(null);

  const openCreate = () => {
    setEditingId(null);
    setName('');
    setFaceId(faces[0]?.id || '');
    setSelectedSkillIds(skills[0] ? [skills[0].id] : []);
    setNotes('');
    setFavorite(true);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (pair: PairingAsset) => {
    setEditingId(pair.id);
    setName(pair.name);
    setFaceId(pair.faceId);
    setSelectedSkillIds(pair.skillIds);
    setNotes(pair.notes);
    setFavorite(pair.favorite);
    setError('');
    setModalOpen(true);
  };

  const toggleSkillSelect = (skillId: string) => {
    setSelectedSkillIds((curr) =>
      curr.includes(skillId) ? curr.filter((id) => id !== skillId) : [...curr, skillId]
    );
  };

  const handleSubmit = async () => {
    if (!faceId) {
      setError('请选择一张脸');
      return;
    }
    if (selectedSkillIds.length === 0) {
      setError('请至少选择一个 Skill');
      return;
    }
    const face = faces.find((f) => f.id === faceId);
    const firstSkill = skills.find((s) => s.id === selectedSkillIds[0]);
    const finalName =
      name.trim() ||
      `${face?.name.split('·')[0].trim() || '角色'} · ${firstSkill?.name || '组合'}`;
    await onSavePairing({
      id: editingId || undefined,
      name: finalName,
      faceId,
      skillIds: selectedSkillIds,
      notes,
      favorite,
    });
    setModalOpen(false);
  };

  const sorted = [...pairings].sort(
    (a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt)
  );

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      <div className="flex flex-col gap-4 border-b border-[#E4E4E7] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
            脸 × Skill 组合
          </h1>
          <p className="mt-1 text-xs text-[#71717A] tabular-nums">
            共 {pairings.length} 组配方 · 一键拼接角色 Prompt、Skill 模板与生成参数
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={faces.length === 0 || skills.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-3.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          新建组合
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-20 text-center">
          <p className="text-sm font-medium text-[#18181B]">还没有收藏配对组合</p>
          <p className="mt-1 text-xs text-[#71717A]">
            {faces.length === 0 || skills.length === 0
              ? '请先至少添加 1 张脸型和 1 条 Skill'
              : '把常用的脸与顺手的 Skill 绑定起来，出图时一键复制整套配方'}
          </p>
          {faces.length > 0 && skills.length > 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-5 h-9 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white hover:bg-[#27272A]"
            >
              创建第一个组合
            </button>
          )}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {sorted.map((pair) => {
            const face = faces.find((f) => f.id === pair.faceId);
            const linkedSkills = pair.skillIds
              .map((id) => skills.find((s) => s.id === id))
              .filter((s): s is SkillAsset => Boolean(s));
            if (!face) return null;
            const cover = face.images.find((i) => i.isCover) || face.images[0];

            return (
              <article
                key={pair.id}
                className="flex flex-col gap-5 rounded-xl border border-[#E4E4E7] bg-white p-5 sm:flex-row"
              >
                <button
                  type="button"
                  onClick={() => onOpenFace(face)}
                  className="w-full shrink-0 overflow-hidden rounded-lg border border-[#E4E4E7] sm:w-32"
                >
                  <PortraitImage
                    src={getImageUrl(cover)}
                    alt={face.name}
                    fallbackTitle={face.name}
                    className="aspect-[3/4] w-full"
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-base font-semibold tracking-tight text-[#18181B]">
                        {pair.name}
                      </h2>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(pair.id)}
                          aria-label={pair.favorite ? '取消置顶' : '置顶收藏'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#52525B] hover:bg-[#F4F4F5]"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${pair.favorite ? 'fill-[#18181B] text-[#18181B]' : ''}`}
                            strokeWidth={1.75}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(pair)}
                          aria-label="编辑组合"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#52525B] hover:bg-[#F4F4F5]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPair(pair)}
                          aria-label="删除组合"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#71717A] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#71717A]">
                      <button
                        type="button"
                        onClick={() => onOpenFace(face)}
                        className="hover:text-[#2563EB]"
                      >
                        {face.name}
                      </button>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {face.params.seed ? `Seed ${face.params.seed}` : face.model}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      {linkedSkills.map((sk) => (
                        <button
                          key={sk.id}
                          type="button"
                          onClick={() => onOpenSkill(sk.id)}
                          className="block text-left text-xs text-[#27272A] underline decoration-[#D4D4D8] underline-offset-2 transition-colors hover:text-[#2563EB]"
                        >
                          + {sk.name}
                          <span className="ml-1.5 text-[#A1A1AA] no-underline">{sk.category}</span>
                        </button>
                      ))}
                    </div>

                    {pair.notes && (
                      <p className="mt-3 text-xs leading-relaxed text-[#52525B]">{pair.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#F4F4F5] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          formatCombinedPrompt(face, linkedSkills),
                          `已复制「${pair.name}」完整配方`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#18181B] px-3 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-[#27272A]"
                    >
                      <Copy className="h-3 w-3" />
                      合并复制配方
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E4E4E7] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E4E7] pb-4">
              <h2 className="text-base font-semibold text-[#18181B]">
                {editingId ? '编辑配对组合' : '新建配对组合'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="关闭"
                className="text-[#71717A] hover:text-[#18181B]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="pair-name" className="block text-xs font-medium text-[#52525B]">
                  组合名称（留空则自动命名）
                </label>
                <input
                  id="pair-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：林栖 · 画册定妆组合"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E4E4E7] px-3 text-sm text-[#18181B] focus:border-[#18181B] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pair-face" className="block text-xs font-medium text-[#52525B]">
                  选择角色脸型
                </label>
                <select
                  id="pair-face"
                  value={faceId}
                  onChange={(e) => setFaceId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E4E4E7] bg-white px-3 text-sm text-[#18181B] focus:border-[#18181B] focus:outline-none"
                >
                  {faces.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}（{f.model}）
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#52525B]">
                  勾选搭配的 Skills（可多选）
                </span>
                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-[#E4E4E7] p-2.5">
                  {skills.map((s) => {
                    const checked = selectedSkillIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-[#FAFAFA]"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSkillSelect(s.id)}
                            className="h-3.5 w-3.5 rounded accent-[#18181B]"
                          />
                          <span className="font-medium text-[#18181B]">{s.name}</span>
                        </span>
                        <span className="text-[11px] text-[#71717A]">{s.category}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="pair-notes" className="block text-xs font-medium text-[#52525B]">
                  搭配心得（可选）
                </label>
                <textarea
                  id="pair-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="例如：冷光特写稳，肤质最自然"
                  className="mt-1.5 w-full rounded-lg border border-[#E4E4E7] p-3 text-xs text-[#18181B] focus:border-[#18181B] focus:outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#52525B]">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#18181B]"
                />
                置顶收藏到总览页
              </label>

              {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

              <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] hover:border-[#A1A1AA]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="h-9 rounded-lg bg-[#18181B] px-5 text-xs font-medium text-white hover:bg-[#27272A]"
                >
                  保存组合
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deletingPair)}
        title="删除配对组合"
        description={`确定删除组合「${deletingPair?.name || ''}」吗？不会删除原始脸图与 Skill。`}
        confirmLabel="确认删除"
        destructive
        onCancel={() => setDeletingPair(null)}
        onConfirm={() => {
          if (deletingPair) onDeletePairing(deletingPair.id);
          setDeletingPair(null);
        }}
      />
    </div>
  );
}
