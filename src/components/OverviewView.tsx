import { ArrowRight, Copy, FolderOpen, HardDrive, Link2, RefreshCw } from 'lucide-react';
import type {
  ActiveTab,
  FaceAsset,
  FaceImage,
  PairingAsset,
  SkillAsset,
  SyncState,
} from '../types/vault';
import { formatCombinedPrompt } from '../lib/storage';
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
  onOpenFace: (face: FaceAsset) => void;
  onOpenSkill: (skillId: string) => void;
  onToggleFaceFavorite: (faceId: string) => void;
  onCopyText: (text: string, label?: string) => void;
  onOpenSyncDrawer: () => void;
  onConnectDirectory: () => void;
  onRefreshDirectory: () => void;
  onOpenCreateFace: () => void;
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
  onOpenFace,
  onOpenSkill,
  onToggleFaceFavorite,
  onCopyText,
  onOpenSyncDrawer,
  onConnectDirectory,
  onRefreshDirectory,
  onOpenCreateFace,
}: OverviewViewProps) {
  const totalImages = faces.reduce((acc, f) => acc + f.images.length, 0);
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
        ? '当前为示例画廊，可连接你的本地文件夹开始管理真实资产'
        : '浏览器本地存储模式（支持导出完整备份包）';

  return (
    <div className="mx-auto max-w-[1360px] px-5 pb-20 pt-8 sm:px-8 sm:pt-10">
      {/* Intro & Local Folder Bar */}
      <section className="flex flex-col gap-6 border-b border-[#E4E4E7] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#71717A]">
            Minimax H3 · H3 Image
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#18181B] sm:text-[38px] sm:leading-[1.15]">
            个人脸库与 Skills 资产画廊
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#52525B]">
            把抽卡得到的角色脸型、多角度参考、关键生成参数和常用 Skill 集中陈列在一个清爽画廊里，随时翻阅、配对、一键复制。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {syncState.mode === 'directory' ? (
            <button
              type="button"
              onClick={onRefreshDirectory}
              disabled={syncState.busy}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#A1A1AA] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncState.busy ? 'animate-spin' : ''}`} />
              刷新目录
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectDirectory}
              disabled={syncState.busy}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#A1A1AA] disabled:opacity-50"
            >
              <FolderOpen className="h-3.5 w-3.5" strokeWidth={1.75} />
              连接本地文件夹
            </button>
          )}
          <button
            type="button"
            onClick={onOpenSyncDrawer}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:border-[#A1A1AA] hover:text-[#18181B]"
          >
            <HardDrive className="h-3.5 w-3.5" strokeWidth={1.75} />
            目录与备份
          </button>
          <PWAInstallButton variant="toolbar" />
        </div>
      </section>

      {/* Quiet Sync Line + Full-Width Tabular Stat Strip */}
      <section className="flex flex-col gap-6 border-b border-[#E4E4E7] py-6 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-5">
          <div>
            <div className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {faces.length}
            </div>
            <div className="mt-0.5 text-xs text-[#71717A]">脸型资产</div>
          </div>
          <div>
            <div className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {totalImages}
            </div>
            <div className="mt-0.5 text-xs text-[#71717A]">参考图片</div>
          </div>
          <div>
            <div className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {skills.length}
            </div>
            <div className="mt-0.5 text-xs text-[#71717A]">Skills 模板</div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('scripts')}
            className="text-left transition-opacity hover:opacity-75"
          >
            <div className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {scriptCount}
            </div>
            <div className="mt-0.5 text-xs text-[#71717A]">剧本文档</div>
          </button>
          <div>
            <div className="text-2xl font-semibold tracking-tight text-[#18181B] tabular-nums">
              {pairings.length}
            </div>
            <div className="mt-0.5 text-xs text-[#71717A]">收藏组合</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSyncDrawer}
          className="text-left text-xs text-[#71717A] transition-colors hover:text-[#18181B] md:text-right"
        >
          <span>{storageLabel}</span>
          {syncState.permissionNeeded && (
            <span className="ml-2 font-medium text-[#2563EB]">· 需重新授权</span>
          )}
        </button>
      </section>

      {/* Featured Portraits Gallery */}
      <section className="pt-12">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-[#18181B]">
              精选脸库
            </h2>
            <p className="mt-1 text-xs text-[#71717A]">
              点击人像可查看多角度参考图、完整 Prompt 与参数
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('faces')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:text-[#18181B]"
          >
            查看全部脸库
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>

        {featuredFaces.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-16 text-center">
            <p className="text-sm font-medium text-[#18181B]">当前还没有脸型资产</p>
            <p className="mt-1 text-xs text-[#71717A]">
              上传你的抽卡人像，或连接包含图片与 skills 的本地文件夹
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenCreateFace}
                className="h-9 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white transition-colors hover:bg-[#27272A]"
              >
                添加第一张脸
              </button>
              <button
                type="button"
                onClick={onConnectDirectory}
                className="h-9 rounded-lg border border-[#E4E4E7] bg-white px-4 text-xs font-medium text-[#18181B] transition-colors hover:border-[#A1A1AA]"
              >
                连接本地文件夹
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featuredFaces.map((face) => (
              <FaceCard
                key={face.id}
                face={face}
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
      <section className="mt-14 grid grid-cols-1 gap-12 border-t border-[#E4E4E7] pt-12 lg:grid-cols-12">
        {/* Pairings */}
        <div className="lg:col-span-7">
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold tracking-tight text-[#18181B]">
              常用脸 × Skill 组合
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('pairings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:text-[#18181B]"
            >
              管理组合
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {topPairings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-10 text-center text-xs text-[#71717A]">
              暂无收藏组合。可以在「组合」页或脸部详情中绑定常用 Skill。
            </div>
          ) : (
            <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
              {topPairings.map((pair) => {
                const face = faces.find((f) => f.id === pair.faceId);
                const linkedSkills = pair.skillIds
                  .map((id) => skills.find((s) => s.id === id))
                  .filter((s): s is SkillAsset => Boolean(s));
                if (!face) return null;
                const cover = face.images.find((i) => i.isCover) || face.images[0];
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
                        className="h-16 w-12 shrink-0 rounded-lg border border-[#E4E4E7]"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-[15px] font-medium text-[#18181B]">
                          {pair.name}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-[#71717A]">
                          <span>{face.name}</span>
                          <span aria-hidden="true">·</span>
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
                      className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-white px-3.5 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#A1A1AA]"
                    >
                      <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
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
          <div className="mb-5 flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold tracking-tight text-[#18181B]">
              常用 Skills
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('skills')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#52525B] whitespace-nowrap transition-colors hover:text-[#18181B]"
            >
              全部 Skills
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>

          {recentSkills.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#D4D4D8] bg-white px-6 py-10 text-center text-xs text-[#71717A]">
              暂无 Skills。点击右上角「新建资产」开始沉淀你的提示词模板。
            </div>
          ) : (
            <div className="divide-y divide-[#E4E4E7] border-y border-[#E4E4E7]">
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
                    <div className="truncate text-[14px] font-medium text-[#18181B] transition-colors hover:text-[#2563EB]">
                      {skill.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#71717A]">
                      <span>{skill.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{skill.model}</span>
                    </div>
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenSkill(skill.id)}
                      aria-label={`编辑 ${skill.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#71717A] transition-colors hover:bg-[#F4F4F5] hover:text-[#18181B]"
                    >
                      <Link2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyText(skill.content, `已复制 Skill「${skill.name}」`)}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 text-xs font-medium text-[#18181B] whitespace-nowrap transition-colors hover:border-[#A1A1AA]"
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
