import { Plus } from 'lucide-react';
import type { ActiveTab } from '../types/vault';

interface TopNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenCreate: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: '总览' },
  { id: 'faces', label: '角色' },
  { id: 'skills', label: 'Skills' },
  { id: 'scripts', label: '剧本' },
  { id: 'pairings', label: '组合' },
];

export function TopNav({ activeTab, onTabChange, onOpenCreate }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E3DC] bg-[#F7F6F3]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Architectural brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="whitespace-nowrap shrink-0 flex items-center gap-2.5 text-[16px] font-semibold tracking-[-0.02em] text-[#171614] transition-opacity duration-150 hover:opacity-70"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-5 w-5 items-center justify-center rounded-[5px] bg-[#171614] text-[10px] font-mono font-medium text-[#F7F6F3]"
          >
            H3
          </span>
          <span>Vault</span>
        </button>

        {/* Zone 2: Calm single-line navigation */}
        <nav
          className="hidden md:flex items-center gap-9"
          aria-label="主导航"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-5 text-[13.5px] font-medium tracking-[0.01em] whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  active
                    ? 'text-[#171614]'
                    : 'text-[#7A766E] hover:text-[#171614]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-[-1px] h-[1.5px] bg-[#171614] transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={onOpenCreate}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#171614] px-4 text-xs font-medium tracking-[0.01em] text-[#F7F6F3] whitespace-nowrap shrink-0 transition-colors duration-150 hover:bg-[#2C2A26]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          新建资产
        </button>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        className="flex md:hidden items-center gap-6 overflow-x-auto border-t border-[#E5E3DC]/70 px-5"
        aria-label="移动端主导航"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative py-2.5 text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                active ? 'text-[#171614]' : 'text-[#7A766E]'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#171614]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
