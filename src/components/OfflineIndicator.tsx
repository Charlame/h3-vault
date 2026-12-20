import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg border border-[#E5E3DC] bg-white px-3.5 py-2 text-xs font-medium text-[#233347] shadow-md"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#D97706]" strokeWidth={1.75} />
      <span>离线模式 · 当前使用本地缓存</span>
    </div>
  );
}
