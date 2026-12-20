import { Check, Copy, Heart } from 'lucide-react';
import type { FaceAsset, FaceImage } from '../types/vault';
import { formatFileSize, prepareImageDragOut } from '../lib/storage';
import { PortraitImage } from './PortraitImage';

export type FaceGridDensity = 'small' | 'medium' | 'large';

interface FaceCardProps {
  face: FaceAsset;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  density?: FaceGridDensity;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (faceId: string) => void;
  onOpen: (face: FaceAsset) => void;
  onToggleFavorite: (faceId: string) => void;
  onCopyPrompt: (face: FaceAsset) => void;
  onCopySeed: (face: FaceAsset) => void;
}

export function FaceCard({
  face,
  getImageUrl,
  getImageSize,
  density = 'medium',
  selectable = false,
  selected = false,
  onToggleSelect,
  onOpen,
  onToggleFavorite,
  onCopyPrompt,
  onCopySeed,
}: FaceCardProps) {
  const cover = face.images.find((i) => i.isCover) || face.images[0];
  const imgUrl = getImageUrl(cover);
  const coverSize = getImageSize ? getImageSize(cover) : cover?.sizeBytes;
  const formattedSize = formatFileSize(coverSize);
  const isFolderStack = face.images.length > 1;

  const metaParts: string[] = [face.model];
  if (density !== 'small' && face.params.seed) {
    metaParts.push(`Seed ${face.params.seed.slice(0, 8)}`);
  }
  if (isFolderStack) {
    metaParts.push(`${face.images.length} 张`);
  }
  if (formattedSize) {
    metaParts.push(formattedSize);
  }

  const handlePrimaryClick = () => {
    if (selectable && onToggleSelect) {
      onToggleSelect(face.id);
      return;
    }
    onOpen(face);
  };

  return (
    <article className="group flex flex-col">
      <div className="relative">
        {/* Subtle stacked card edge indicating multi-image character folder */}
        {isFolderStack && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 inset-x-2 bottom-2 rounded-xl border border-[#D4D4D8] bg-[#F4F4F5] transition-transform duration-200 group-hover:-translate-y-0.5"
          />
        )}

        <div
          className={`relative overflow-hidden rounded-xl border bg-[#FFFFFF] transition-colors duration-150 ${
            selected
              ? 'border-[#18181B] ring-2 ring-[#18181B]'
              : 'border-[#E4E4E7] group-hover:border-[#A1A1AA]'
          }`}
        >
          <button
            type="button"
            onClick={handlePrimaryClick}
            className="block w-full text-left"
            aria-label={selectable ? `选择 ${face.name}` : `查看 ${face.name}`}
            aria-pressed={selectable ? selected : undefined}
          >
            <PortraitImage
              src={imgUrl}
              alt={face.name}
              fallbackTitle={face.name}
              className="aspect-[3/4] w-full"
              imgClassName="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.025]"
              draggable={!selectable && Boolean(imgUrl)}
              onDragStart={(e) => {
                if (selectable || !cover) return;
                e.stopPropagation();
                prepareImageDragOut(e.dataTransfer, imgUrl, cover.fileName);
              }}
            />
          </button>

          {/* Selection Checkbox overlay during organize/merge mode */}
          {selectable ? (
            <button
              type="button"
              onClick={handlePrimaryClick}
              aria-label={selected ? `取消选择 ${face.name}` : `选择 ${face.name}`}
              className={`absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border transition-colors ${
                selected
                  ? 'border-[#18181B] bg-[#18181B] text-white'
                  : 'border-[#D4D4D8] bg-white/95 text-transparent hover:border-[#18181B]'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          ) : (
            <>
              {/* Subtle hover quick actions with measured scrim */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/65 via-black/25 to-transparent p-3 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
                <div className="pointer-events-auto flex items-center gap-1.5">
                  {face.params.prompt.trim() && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyPrompt(face);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-white/95 px-2.5 text-[11px] font-medium text-[#18181B] whitespace-nowrap transition-colors hover:bg-white"
                    >
                      <Copy className="h-3 w-3" strokeWidth={1.75} />
                      Prompt
                    </button>
                  )}
                  {face.params.seed.trim() && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopySeed(face);
                      }}
                      className="inline-flex h-8 items-center rounded-md bg-white/90 px-2.5 font-mono text-[11px] text-[#18181B] tabular-nums whitespace-nowrap transition-colors hover:bg-white"
                    >
                      Seed
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(face.id);
                  }}
                  aria-label={face.favorite ? '取消收藏' : '收藏'}
                  className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-md bg-white/95 text-[#18181B] transition-colors hover:bg-white"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${face.favorite ? 'fill-[#18181B] text-[#18181B]' : 'text-[#52525B]'}`}
                    strokeWidth={1.75}
                  />
                </button>
              </div>

              {/* Quiet favorite marker when favorited */}
              {face.favorite && (
                <div className="pointer-events-none absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#18181B] opacity-95 transition-opacity group-hover:opacity-0">
                  <Heart className="h-3.5 w-3.5 fill-[#18181B]" strokeWidth={1.75} />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Zero-pill unboxed caption */}
      <div className={`${density === 'small' ? 'mt-2' : 'mt-3'} flex items-baseline justify-between gap-2 px-0.5`}>
        <button
          type="button"
          onClick={handlePrimaryClick}
          className={`truncate text-left font-medium tracking-tight text-[#18181B] transition-colors hover:text-[#2563EB] ${
            density === 'small'
              ? 'text-[13px]'
              : density === 'large'
                ? 'text-[16px]'
                : 'text-[15px]'
          }`}
        >
          {face.name}
        </button>
      </div>
      <div
        className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-0.5 text-[#71717A] tabular-nums ${
          density === 'small' ? 'text-[11px]' : 'text-xs'
        }`}
      >
        {metaParts.map((part, idx) => (
          <span key={part} className="inline-flex items-center gap-1.5">
            {idx > 0 && <span aria-hidden="true">·</span>}
            <span
              className={
                part.startsWith('Seed ') || /\s(?:B|KB|MB|GB)$/.test(part)
                  ? 'font-mono text-[11px]'
                  : ''
              }
            >
              {part}
            </span>
          </span>
        ))}
      </div>
    </article>
  );
}
