import { useEffect, useState } from 'react';
import { AppWindow, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'toolbar' | 'drawer';
}

export function PWAInstallButton({ variant = 'toolbar' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, inIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showGuide]);

  // Hide automatically when already running as a standalone app window
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'drawer'
      ? 'flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] transition-colors hover:border-[#9E9A90]'
      : 'inline-flex h-10 items-center gap-2 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#595650] whitespace-nowrap transition-colors hover:border-[#9E9A90] hover:text-[#244C7E]';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <AppWindow className="h-3.5 w-3.5" strokeWidth={1.75} />
        {isInstallable ? '安装为独立窗口' : '桌面独立窗口'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2E42]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="安装为独立应用窗口"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5E3DC] bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E3DC] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#233347]">安装为独立应用窗口</h2>
                <p className="mt-0.5 text-xs text-[#7A766E]">
                  无浏览器地址栏，可固定到桌面、任务栏或程序坞
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="关闭"
                className="text-[#7A766E] hover:text-[#244C7E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs leading-relaxed text-[#45423C]">
              {inIframe && (
                <div className="rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 text-[#595650]">
                  当前处于预览窗口中，请先在独立浏览器标签页打开本应用网址，再按下方步骤安装，同时也能直接读写本地文件夹。
                </div>
              )}

              {isIOS ? (
                <div className="space-y-1.5">
                  <div className="font-medium text-[#233347]">iPhone / iPad（Safari）</div>
                  <p>1. 点击底部工具栏的「分享」按钮。</p>
                  <p>2. 向下滑动并选择「添加到主屏幕」。</p>
                  <p>3. 以后从主屏幕图标打开即可全屏独立运行。</p>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="font-medium text-[#233347]">Chrome / Edge 桌面端（推荐）</div>
                    <p>1. 点击地址栏右侧的安装图标，或打开浏览器菜单。</p>
                    <p>2. 选择「安装 H3 Vault」或「应用 → 将此站点作为应用安装」。</p>
                    <p>3. 安装后会生成独立窗口图标，支持离线启动和直连本地文件夹。</p>
                  </div>
                  <div className="space-y-1.5 border-t border-[#F0EFEA] pt-3">
                    <div className="font-medium text-[#233347]">macOS Safari</div>
                    <p>点击顶部菜单「文件 → 添加到程序坞」，即可作为独立窗口应用打开。</p>
                  </div>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 rounded-lg bg-[#244C7E] px-5 text-xs font-medium text-white hover:bg-[#1B3B63]"
              >
                知道了
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
