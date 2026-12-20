import { useState } from 'react';
import { Copy, Heart, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { FaceAsset, FaceImage, PairingAsset, SkillAsset } from '../types/vault';
import { formatCombinedPrompt, getAssetCategory } from '../lib/storage';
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
      setError('请选择一个参考资产');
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
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-9 sm:px-8 sm:pt-12">
      <div className="flex flex-col gap-5 border-b border-[#E5E3DC] pb-7 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#7A766E]">
            Pairings
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-[-0.025em] text-[#171614] sm:text-[34px]">
            角色 × Skill 组合
          </h1>
          <p className="mt-1.5 text-[13px] text-[#7A766E] tabular-nums">
            共 {pairings.length} 组配方 · 一键拼接参考图 Prompt、Skill 模板与生成参数
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          disabled={faces.length === 0 || skills.length === 0}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          新建组合
        </button>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-12 flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3D0C6] bg-white/70 px-6 py-20 text-center">
          <p className="text-sm font-medium text-[#171614]">还没有收藏配对组合</p>
          <p className="mt-1.5 text-xs text-[#7A766E]">
            {faces.length === 0 || skills.length === 0
              ? '请先至少添加 1 项参考资产和 1 条 Skill'
              : '把常用的角色或场景与顺手的 Skill 绑定起来，出图时一键复制整套配方'}
          </p>
          {faces.length > 0 && skills.length > 0 && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-6 h-9 rounded-full bg-[#171614] px-5 text-xs font-medium text-[#F7F6F3] hover:bg-[#2C2A26]"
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
            const objPos = getAssetCategory(face) === 'character' ? 'object-top' : 'object-center';

            return (
              <article
                key={pair.id}
                className="flex flex-col gap-5 rounded-xl border border-[#E5E3DC] bg-white p-5 sm:flex-row"
              >
                <button
                  type="button"
                  onClick={() => onOpenFace(face)}
                  className="w-full shrink-0 overflow-hidden rounded-lg border border-[#E5E3DC] sm:w-32"
                >
                  <PortraitImage
                    src={getImageUrl(cover)}
                    alt={face.name}
                    fallbackTitle={face.name}
                    className="aspect-[3/4] w-full"
                    imgClassName={`h-full w-full object-cover ${objPos}`}
                  />
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="truncate text-base font-semibold tracking-tight text-[#171614]">
                        {pair.name}
                      </h2>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(pair.id)}
                          aria-label={pair.favorite ? '取消置顶' : '置顶收藏'}
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#595650] hover:bg-[#F0EFEA]"
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${pair.favorite ? 'fill-[#171614] text-[#171614]' : ''}`}
                            strokeWidth={1.75}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(pair)}
                          aria-label="编辑组合"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#595650] hover:bg-[#F0EFEA]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPair(pair)}
                          aria-label="删除组合"
                          className="inline-flex h-7 w-7 items-center justify-center rounded text-[#7A766E] hover:text-[#B42318]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#7A766E]">
                      <button
                        type="button"
                        onClick={() => onOpenFace(face)}
                        className="hover:text-[#244C7E]"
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
                          className="block text-left text-xs text-[#2C2A26] underline decoration-[#D3D0C6] underline-offset-2 transition-colors hover:text-[#244C7E]"
                        >
                          + {sk.name}
                          <span className="ml-1.5 text-[#9E9A90] no-underline">{sk.category}</span>
                        </button>
                      ))}
                    </div>

                    {pair.notes && (
                      <p className="mt-3 text-xs leading-relaxed text-[#595650]">{pair.notes}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-2 border-t border-[#F0EFEA] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          formatCombinedPrompt(face, linkedSkills),
                          `已复制「${pair.name}」完整配方`
                        )
                      }
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#171614] px-3.5 text-xs font-medium text-[#F7F6F3] whitespace-nowrap transition-colors hover:bg-[#2C2A26]"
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
            className="w-full max-w-lg rounded-2xl border border-[#E5E3DC] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E3DC] pb-4">
              <h2 className="text-base font-semibold text-[#171614]">
                {editingId ? '编辑配对组合' : '新建配对组合'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="关闭"
                className="text-[#7A766E] hover:text-[#171614]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="pair-name" className="block text-xs font-medium text-[#595650]">
                  组合名称（留空则自动命名）
                </label>
                <input
                  id="pair-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：林栖 · 画册定妆组合"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="pair-face" className="block text-xs font-medium text-[#595650]">
                  选择角色 / 场景参考
                </label>
                <select
                  id="pair-face"
                  value={faceId}
                  onChange={(e) => setFaceId(e.target.value)}
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#E5E3DC] bg-white px-3 text-sm text-[#171614] focus:border-[#171614] focus:outline-none"
                >
                  {faces.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}（{f.model}）
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#595650]">
                  勾选搭配的 Skills（可多选）
                </span>
                <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-[#E5E3DC] p-2.5">
                  {skills.map((s) => {
                    const checked = selectedSkillIds.includes(s.id);
                    return (
                      <label
                        key={s.id}
                        className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1.5 text-xs hover:bg-[#F7F6F3]"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSkillSelect(s.id)}
                            className="h-3.5 w-3.5 rounded accent-[#171614]"
                          />
                          <span className="font-medium text-[#171614]">{s.name}</span>
                        </span>
                        <span className="text-[11px] text-[#7A766E]">{s.category}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="pair-notes" className="block text-xs font-medium text-[#595650]">
                  搭配心得（可选）
                </label>
                <textarea
                  id="pair-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="例如：冷光特写稳，肤质最自然"
                  className="mt-1.5 w-full rounded-lg border border-[#E5E3DC] p-3 text-xs text-[#171614] focus:border-[#171614] focus:outline-none"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#595650]">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  className="h-3.5 w-3.5 rounded accent-[#171614]"
                />
                置顶收藏到总览页
              </label>

              {error && <p className="text-xs font-medium text-[#B42318]">{error}</p>}

              <div className="flex items-center justify-end gap-2 border-t border-[#E5E3DC] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-9 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] hover:border-[#9E9A90]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="h-9 rounded-lg bg-[#171614] px-5 text-xs font-medium text-white hover:bg-[#2C2A26]"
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
        description={`确定删除组合「${deletingPair?.name || ''}」吗？不会删除原始参考图与 Skill。`}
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
