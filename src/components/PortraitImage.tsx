import { useEffect, useState, type DragEvent } from 'react';
import { ImageOff } from 'lucide-react';

interface PortraitImageProps {
  src?: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackTitle?: string;
  draggable?: boolean;
  onDragStart?: (e: DragEvent<HTMLImageElement>) => void;
  onDragEnd?: (e: DragEvent<HTMLImageElement>) => void;
}

export function PortraitImage({
  src,
  alt,
  className = '',
  imgClassName = 'h-full w-full object-cover object-top',
  fallbackTitle,
  draggable,
  onDragStart,
  onDragEnd,
}: PortraitImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F1F1F3] px-4 text-center text-[#71717A] ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="mb-2 h-5 w-5 text-[#A1A1AA]" strokeWidth={1.5} />
        <span className="max-w-full truncate text-xs font-medium text-[#52525B]">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F1F1F3] ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        draggable={draggable}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onError={() => setFailed(true)}
        className={imgClassName}
      />
    </div>
  );
}
