import { ArrowRight, Copy, FolderOpen, HardDrive, Link2, RefreshCw } from 'lucide-react';
import type {
  ActiveTab,
  AssetCategory,
  FaceAsset,
  FaceImage,
  PairingAsset,
  SkillAsset,
  SyncState,
} from '../types/vault';
import { formatCombinedPrompt, getAssetCategory } from '../lib/storage';
import { FaceCard } from './FaceCard';
import { PortraitImage } from './PortraitImage';
import { PWAInstallButton } from './PWAInstallButton';

interface OverviewViewProps {
  faces: FaceAsset[];
  skills: SkillAsset[];
  scriptCount?: number;
  pairings: PairingAsset[];
  isSample: boolean;
  syncState: SyncState;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  onNavigate: (tab: ActiveTab) => void;
  onNavigateCategory: (category: AssetCategory) => void;
  onOpenFace: (face: FaceAsset) => void;
  onOpenSkill: (skillId: string) => void;
  onToggleFaceFavorite: (faceId: string) => void;
  onCopyText: (text: string, label?: string) => void;
  onOpenSyncDrawer: () => void;
  onConnectDirectory: () => void;
  onRefreshDirectory: () => void;
  onOpenCreateFace: (defaultCategory?: AssetCategory) => void;
}

export function OverviewView({
  faces,
  skills,
  scriptCount = 0,
  pairings,
  isSample,
  syncState,
  getImageUrl,
  getImageSize,
  onNavigate,
  onNavigateCategory,
  onOpenFace,
  onOpenSkill,
  onToggleFaceFavorite,
  onCopyText,
  onOpenSyncDrawer,
  onConnectDirectory,
  onRefreshDirectory,
  onOpenCreateFace,
}: OverviewViewProps) {
  const charCount = faces.filter((f) => getAssetCategory(f) === 'character').length;
  const sceneCount = faces.filter((f) => getAssetCategory(f) === 'scene').length;
  const otherCount = faces.filter((f) => getAssetCategory(f) === 'other').length;

  const featuredFaces = [...faces]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);
  const recentSkills = [...skills]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const topPairings = [...pairings]
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 3);

  const storageLabel =
    syncState.mode === 'directory' && syncState.directoryName
      ? `直连目录：${syncState.directoryName}`
      : isSample
        ? '示例画廊 · 连接本地文件夹即可实时管理'
        : '浏览器本地存储（支持导出 ZIP 备份）';

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
      {/* Editorial Hero Header */}
      <section className="flex flex-col gap-7 border-b border-[#E5E3DC] pb-10 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#7A766E]">
            Minimax H3 · H3 Image
          </p>
          <h1 className="mt-3 text-balance text-4xl font-semibold tracking-[-0.03em] text-[#171614] sm:text-[46px] sm:leading-[1.08]">
            本地ai资产库
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-[1.7] text-[#595650]">
            集中陈列你的角色、场景与姿势参考图，搭配可复用的 Skill 模板与剧本文档，随时查阅、归组与一键复制。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {syncState.mode === 'directory' ? (
            <button
              type="button"
              onClick={onRefreshDirectory}
              disabled={syncState.busy}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:border-[#C9C6BC] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncState.busy ? 'animate-spin' : ''}`} />
              刷新目录
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectDirectory}
              disabled={syncState.busy}
              className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:border-[#C9C6BC] disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
              连接本地文件夹
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSyncDrawer}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:border-[#C9C6BC] hover:text-[#171614]"
          >
            <HardDrive className="h-3.5 w-3.5" strokeWidth={1.75} />
            目录与备份
          </button>
          <PWAInstallButton variant="toolbar" />
        </div>
      </section>

      {/* Open Hairline-Divided Stat Index */}
      <section className="flex flex-col gap-6 border-b border-[#E5E3DC] py-7 lg:flex-row lg:items-center lg:justify-between">
        <div className="grid grid-cols-3 gap-x-8 gap-y-5 sm:grid-cols-5 sm:gap-x-10">
          <button
            type="button"
            onClick={() => onNavigateCategory('character')}
            className="group text-left"
          >
            <div className="text-[28px] font-medium leading-none tracking-[-0.03em] text-[#171614] tabular-nums transition-colors group-hover:text-[#244C7E]">
              {charCount}
            </div>
            <div className="mt-2 text-xs text-[#7A766E]">角色</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateCategory('scene')}
            className="group text-left"
          >
            <div className="text-[28px] font-medium leading-none tracking-[-0.03em] text-[#171614] tabular-nums transition-colors group-hover:text-[#244C7E]">
              {sceneCount}
            </div>
            <div className="mt-2 text-xs text-[#7A766E]">场景</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigateCategory('other')}
            className="group text-left"
          >
            <div className="text-[28px] font-medium leading-none tracking-[-0.03em] text-[#171614] tabular-nums transition-colors group-hover:text-[#244C7E]">
              {otherCount}
            </div>
            <div className="mt-2 text-xs text-[#7A766E]">其他</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('skills')}
            className="group text-left"
          >
            <div className="text-[28px] font-medium leading-none tracking-[-0.03em] text-[#171614] tabular-nums transition-colors group-hover:text-[#244C7E]">
              {skills.length}
            </div>
            <div className="mt-2 text-xs text-[#7A766E]">Skills</div>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scripts')}
            className="group text-left"
          >
            <div className="text-[28px] font-medium leading-none tracking-[-0.03em] text-[#171614] tabular-nums transition-colors group-hover:text-[#244C7E]">
              {scriptCount}
            </div>
            <div className="mt-2 text-xs text-[#7A766E]">剧本</div>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSyncDrawer}
          className="text-left text-xs text-[#7A766E] transition-colors hover:text-[#171614] lg:text-right"
        >
          <span>{storageLabel}</span>
          {syncState.permissionNeeded && (
            <span className="ml-2 font-medium text-[#244C7E]">· 需重新授权</span>
          )}
        </button>
      </section>

      {/* Featured Reference Gallery */}
      <section className="pt-14">
        <div className="mb-7 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#171614]">
              精选参考
            </h2>
            <p className="mt-1 text-xs text-[#7A766E]">
              点击任意卡片查看多图参考、完整 Prompt、文件名与实际大小
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('faces')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:text-[#171614]"
          >
            浏览全部参考
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {featuredFaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D3D0C6] bg-white/70 px-6 py-20 text-center">
            <p className="text-sm font-medium text-[#171614]">当前还没有参考图资产</p>
            <p className="mt-1.5 text-xs text-[#7A766E]">
              上传你的角色、场景或其他参考图，或连接本地文件夹开始管理
            </p>
            <div className="mt-6 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenCreateFace('character')}
                className="h-9 rounded-full bg-[#171614] px-5 text-xs font-medium text-[#F7F6F3] transition-colors hover:bg-[#2C2A26]"
              >
                添加第一张参考图
              </button>
              <button
                type="button"
                onClick={onConnectDirectory}
                className="h-9 rounded-full border border-[#E5E3DC] bg-white px-5 text-xs font-medium text-[#171614] transition-colors hover:border-[#C9C6BC]"
              >
                连接本地文件夹
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {featuredFaces.map((face) => (
              <FaceCard
                key={face.id}
                face={face}
                showCategory
                getImageUrl={getImageUrl}
                getImageSize={getImageSize}
                onOpen={onOpenFace}
                onToggleFavorite={onToggleFaceFavorite}
                onCopyPrompt={(f) => onCopyText(f.params.prompt, `已复制「${f.name}」的 Prompt`)}
                onCopySeed={(f) => onCopyText(f.params.seed, `已复制 Seed：${f.params.seed}`)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Split Lower Row: Quick Pairings + Recent Skills */}
      <section className="mt-16 grid grid-cols-1 gap-14 border-t border-[#E5E3DC] pt-14 lg:grid-cols-12">
        {/* Pairings */}
        <div className="lg:col-span-7">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#171614]">
              常用角色 × Skill 组合
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('pairings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:text-[#171614]"
            >
              管理组合
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {topPairings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D3D0C6] bg-white/70 px-6 py-12 text-center text-xs text-[#7A766E]">
              暂无收藏组合。可以在「组合」页或参考图详情中绑定常用 Skill。
            </div>
          ) : (
            <div className="divide-y divide-[#E5E3DC] border-y border-[#E5E3DC]">
              {topPairings.map((pair) => {
                const face = faces.find((f) => f.id === pair.faceId);
                const linkedSkills = pair.skillIds
                  .map((id) => skills.find((s) => s.id === id))
                  .filter((s): s is SkillAsset => Boolean(s));
                if (!face) return null;
                const cover = face.images.find((i) => i.isCover) || face.images[0];
                const objectPos =
                  getAssetCategory(face) === 'character' ? 'object-top' : 'object-center';
                return (
                  <div
                    key={pair.id}
                    className="flex flex-col gap-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenFace(face)}
                      className="flex min-w-0 items-center gap-4 text-left"
                    >
                      <PortraitImage
                        src={getImageUrl(cover)}
                        alt={face.name}
                        fallbackTitle={face.name}
                        className="h-16 w-12 shrink-0 rounded-lg border border-[#E5E3DC]"
                        imgClassName={`h-full w-full object-cover ${objectPos}`}
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[14.5px] font-medium text-[#171614]">
                          {pair.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#7A766E]">
                          <span>{face.name}</span>
                          <span aria-hidden="true" className="text-[#C9C6BC]">
                            ·
                          </span>
                          <span className="truncate">
                            {linkedSkills.map((s) => s.name).join(' + ') || '未关联 Skill'}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          formatCombinedPrompt(face, linkedSkills),
                          `已复制「${pair.name}」完整配方`
                        )
                      }
                      className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#E5E3DC] bg-white px-3.5 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:border-[#C9C6BC]"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                      复制完整配方
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Skills */}
        <div className="lg:col-span-5">
          <div className="mb-6 flex items-baseline justify-between gap-4">
            <h2 className="text-[20px] font-semibold tracking-[-0.02em] text-[#171614]">
              常用 Skills
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:text-[#171614]"
            >
              全部 Skills
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {recentSkills.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D3D0C6] bg-white/70 px-6 py-12 text-center text-xs text-[#7A766E]">
              暂无 Skills。点击右上角「新建资产」开始沉淀你的提示词模板。
            </div>
          ) : (
            <div className="divide-y divide-[#E5E3DC] border-y border-[#E5E3DC]">
              {recentSkills.map((skill) => (
                <div
                  key={skill.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenSkill(skill.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-[14px] font-medium text-[#171614] transition-colors hover:text-[#244C7E]">
                      {skill.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#7A766E]">
                      <span>{skill.category}</span>
                      <span aria-hidden="true" className="text-[#C9C6BC]">
                        ·
                      </span>
                      <span>{skill.model}</span>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSkill(skill.id)}
                      aria-label={`编辑 ${skill.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#7A766E] transition-colors hover:bg-[#ECEAE3] hover:text-[#171614]"
                    >
                      <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyText(skill.content, `已复制 Skill「${skill.name}」`)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-[#E5E3DC] bg-white px-3 text-xs font-medium text-[#171614] whitespace-nowrap transition-colors hover:border-[#C9C6BC]"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                      复制
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
