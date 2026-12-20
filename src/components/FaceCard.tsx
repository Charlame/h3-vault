import { Check, Copy, Heart } from 'lucide-react';
import type { FaceAsset, FaceImage } from '../types/vault';
import {
  ASSET_CATEGORY_LABELS,
  formatFileSize,
  getAssetCategory,
  prepareImageDragOut,
} from '../lib/storage';
import { PortraitImage } from './PortraitImage';

export type FaceGridDensity = 'small' | 'medium' | 'large';

interface FaceCardProps {
  face: FaceAsset;
  getImageUrl: (img: FaceImage | undefined) => string | undefined;
  getImageSize?: (img: FaceImage | undefined) => number | undefined;
  density?: FaceGridDensity;
  showCategory?: boolean;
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
  showCategory = false,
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
  const category = getAssetCategory(face);
  const objectPosition = category === 'character' ? 'object-top' : 'object-center';

  const metaParts: string[] = [];
  if (showCategory) {
    metaParts.push(ASSET_CATEGORY_LABELS[category]);
  }
  metaParts.push(face.model);
  if (isFolderStack) {
    metaParts.push(`${face.images.length} 张`);
  }
  if (formattedSize) {
    metaParts.push(formattedSize);
  }
  if (density === 'large' && face.params.seed) {
    metaParts.push(`Seed ${face.params.seed.slice(0, 8)}`);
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
        {/* Refined stacked paper edge indicating a multi-image reference folder */}
        {isFolderStack && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-2 inset-x-3 bottom-3 rounded-[10px] border border-[#DFDDD4] bg-[#EFEEE9] transition-transform duration-200 gallery-ease group-hover:-translate-y-0.5"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 inset-x-1.5 bottom-1.5 rounded-[10px] border border-[#E5E3DC] bg-[#F5F4F0] transition-transform duration-200 gallery-ease group-hover:-translate-y-0.5"
            />
          </>
        )}

        <div
          className={`relative overflow-hidden rounded-[10px] border bg-[#FFFFFF] transition-colors duration-200 ${
            selected
              ? 'border-[#171614] ring-2 ring-[#171614] ring-offset-2 ring-offset-[#F7F6F3]'
              : 'border-[#E5E3DC] group-hover:border-[#C9C6BC]'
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
              className="aspect-[3/4] w-full bg-[#EFEEE9]"
              imgClassName={`h-full w-full object-cover ${objectPosition} transition-transform duration-500 gallery-ease group-hover:scale-[1.03]`}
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
                  ? 'border-[#171614] bg-[#171614] text-[#F7F6F3]'
                  : 'border-[#C9C6BC] bg-white/95 text-transparent hover:border-[#171614]'
              }`}
            >
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          ) : (
            <>
              {/* Minimal hover quick actions */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-[#171614]/65 via-[#171614]/20 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
                <div className="pointer-events-auto flex items-center gap-1.5">
                  {face.params.prompt.trim() && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyPrompt(face);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded-full bg-white/95 px-2.5 text-[11px] font-medium text-[#171614] whitespace-nowrap transition-colors hover:bg-white"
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
                      className="inline-flex h-7 items-center rounded-full bg-white/90 px-2.5 font-mono text-[10.5px] text-[#171614] tabular-nums whitespace-nowrap transition-colors hover:bg-white"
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
                  className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#171614] transition-colors hover:bg-white"
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${face.favorite ? 'fill-[#171614] text-[#171614]' : 'text-[#595650]'}`}
                    strokeWidth={1.75}
                  />
                </button>
              </div>

              {/* Quiet favorite marker */}
              {face.favorite && (
                <div className="pointer-events-none absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-[#171614] transition-opacity duration-200 group-hover:opacity-0">
                  <Heart className="h-3 w-3 fill-[#171614]" strokeWidth={1.75} />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Zero-pill unboxed monograph caption */}
      <div
        className={`${density === 'small' ? 'mt-2.5' : 'mt-3.5'} flex items-baseline justify-between gap-2 px-0.5`}
      >
        <button
          type="button"
          onClick={handlePrimaryClick}
          className={`truncate text-left font-medium tracking-[-0.01em] text-[#171614] transition-colors hover:text-[#244C7E] ${
            density === 'small'
              ? 'text-[13px]'
              : density === 'large'
                ? 'text-[16px]'
                : 'text-[14.5px]'
          }`}
        >
          {face.name}
        </button>
      </div>
      <div
        className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 px-0.5 text-[#7A766E] tabular-nums ${
          density === 'small' ? 'text-[11px]' : 'text-[12px]'
        }`}
      >
        {metaParts.map((part, idx) => (
          <span key={part} className="inline-flex items-center gap-1.5">
            {idx > 0 && (
              <span aria-hidden="true" className="text-[#C9C6BC]">
                ·
              </span>
            )}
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
