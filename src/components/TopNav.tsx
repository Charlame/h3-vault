import { Plus } from 'lucide-react';
import type { ActiveTab } from '../types/vault';

interface TopNavProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenCreate: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: '总览' },
  { id: 'faces', label: '脸库' },
  { id: 'skills', label: 'Skills' },
  { id: 'scripts', label: '剧本' },
  { id: 'pairings', label: '组合' },
];

export function TopNav({ activeTab, onTabChange, onOpenCreate }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-[#FFFFFF]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-8 px-5 sm:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('overview')}
          className="whitespace-nowrap shrink-0 text-[17px] font-semibold tracking-tight text-[#18181B] transition-opacity hover:opacity-75"
        >
          H3 Vault
        </button>

        {/* Zone 2: Clean single-line text navigation */}
        <nav
          className="hidden md:flex items-center gap-8"
          aria-label="主导航"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-[#18181B]'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 bottom-0 h-[1.5px] bg-[#18181B] transition-opacity duration-150 ${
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
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#18181B] px-4 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#27272A]"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2} />
          新建资产
        </button>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        className="flex md:hidden items-center gap-6 overflow-x-auto border-t border-[#F4F4F5] px-5"
        aria-label="移动端主导航"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                active ? 'text-[#18181B]' : 'text-[#71717A]'
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[1.5px] bg-[#18181B]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
