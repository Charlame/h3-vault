import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  FolderOpen,
  FolderUp,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { SyncState } from '../types/vault';
import { ConfirmDialog } from './ConfirmDialog';
import { PWAInstallButton } from './PWAInstallButton';

interface SyncDrawerProps {
  open: boolean;
  syncState: SyncState;
  faceCount: number;
  skillCount: number;
  scriptCount?: number;
  pairingCount: number;
  isSample: boolean;
  onClose: () => void;
  onConnectDirectory: () => void;
  onReconnectDirectory: () => void;
  onRefreshDirectory: () => void;
  onPushToDirectory: () => void;
  onDisconnectDirectory: () => void;
  onImportFolderFiles: (files: FileList, mode: 'merge' | 'replace') => void;
  onImportBackupFile: (file: File, mode: 'merge' | 'replace') => void;
  onExportZip: () => void;
  onExportJson: () => void;
  onLoadSample: () => void;
  onClearAll: () => void;
}

export function SyncDrawer({
  open,
  syncState,
  faceCount,
  skillCount,
  scriptCount = 0,
  pairingCount,
  isSample,
  onClose,
  onConnectDirectory,
  onReconnectDirectory,
  onRefreshDirectory,
  onPushToDirectory,
  onDisconnectDirectory,
  onImportFolderFiles,
  onImportBackupFile,
  onExportZip,
  onExportJson,
  onLoadSample,
  onClearAll,
}: SyncDrawerProps) {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !confirmClearOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, confirmClearOpen, onClose]);

  if (!open) return null;

  const formattedTime = syncState.lastSyncedAt
    ? new Date(syncState.lastSyncedAt).toLocaleString('zh-CN', {
        hour12: false,
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '尚未同步';

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex justify-end bg-[#1E2E42]/35 backdrop-blur-[1px]"
        role="dialog"
        aria-modal="true"
        aria-label="本地目录与备份管理"
        onClick={onClose}
      >
        <div
          className="flex h-full w-full max-w-md flex-col border-l border-[#E5E3DC] bg-white shadow-xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#E5E3DC] px-6 py-5">
            <div>
              <h2 className="text-base font-semibold tracking-[-0.01em] text-[#233347]">本地目录与备份</h2>
              <p className="mt-0.5 text-xs text-[#7A766E] tabular-nums">
                {faceCount} 参考图 · {skillCount} Skills · {scriptCount} 剧本 · {pairingCount} 组合
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭抽屉"
              className="text-[#7A766E] hover:text-[#244C7E]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-7 overflow-y-auto px-6 py-6">
            {/* Current Status */}
            <section className="rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] p-4">
              <div className="text-[11px] font-medium text-[#7A766E]">当前存储模式</div>
              <div className="mt-1 text-sm font-semibold text-[#233347]">
                {syncState.mode === 'directory' && syncState.directoryName
                  ? `直连本地文件夹 · ${syncState.directoryName}`
                  : isSample
                    ? '示例画廊（内置演示资产）'
                    : '浏览器本地存储（IndexedDB）'}
              </div>
              <div className="mt-1 text-xs text-[#7A766E] tabular-nums">
                最近更新：{formattedTime}
              </div>

              {syncState.error && (
                <p className="mt-3 text-xs leading-relaxed text-[#B42318]">{syncState.error}</p>
              )}

              {syncState.inSandboxedIframe && (
                <p className="mt-3 text-xs leading-relaxed text-[#595650]">
                  检测到当前处于嵌套预览窗口，浏览器可能限制直连文件夹弹窗。你可先使用下方「导入本地文件夹」与「导出 ZIP 备份包」，或在独立浏览器标签页打开以启用直连读写。
                </p>
              )}
            </section>

            {/* Direct Directory Sync */}
            <section>
              <h3 className="text-xs font-medium text-[#233347]">1. 直连本地文件夹（推荐 Chrome / Edge）</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7A766E]">
                选择你用来放角色、场景参考图与 Skills 的目录后，新增/编辑都会实时写入该目录，不会上传任何云端服务器。
              </p>

              <div className="mt-3 space-y-2">
                {syncState.permissionNeeded && syncState.directoryName ? (
                  <button
                    type="button"
                    onClick={onReconnectDirectory}
                    disabled={syncState.busy}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#244C7E] px-4 text-xs font-medium text-white hover:bg-[#1B3B63] disabled:opacity-50"
                  >
                    <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                    重新授权「{syncState.directoryName}」
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onConnectDirectory}
                    disabled={syncState.busy || !syncState.fsApiSupported}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#244C7E] px-4 text-xs font-medium text-white hover:bg-[#1B3B63] disabled:opacity-45"
                  >
                    <FolderOpen className="h-4 w-4" strokeWidth={1.75} />
                    {syncState.mode === 'directory' ? '切换其他本地文件夹' : '选择本地文件夹'}
                  </button>
                )}

                {syncState.mode === 'directory' && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={onRefreshDirectory}
                      disabled={syncState.busy}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90] disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${syncState.busy ? 'animate-spin' : ''}`} />
                      从目录读取
                    </button>
                    <button
                      type="button"
                      onClick={onPushToDirectory}
                      disabled={syncState.busy}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90] disabled:opacity-50"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      全量写入目录
                    </button>
                  </div>
                )}

                {syncState.mode === 'directory' && (
                  <button
                    type="button"
                    onClick={onDisconnectDirectory}
                    className="w-full py-1.5 text-center text-xs text-[#7A766E] hover:text-[#244C7E]"
                  >
                    断开当前文件夹连接
                  </button>
                )}

                {!syncState.fsApiSupported && (
                  <p className="text-[11px] text-[#7A766E]">
                    当前浏览器不支持 File System Access API，请使用下方导入/导出功能。
                  </p>
                )}
              </div>
            </section>

            {/* Import / Export Backups */}
            <section className="border-t border-[#E5E3DC] pt-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-medium text-[#233347]">2. 导入与导出备份</h3>
                <div className="inline-flex rounded-md bg-[#ECEAE3] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setImportMode('merge')}
                    className={`rounded px-2 py-0.5 font-medium ${
                      importMode === 'merge' ? 'bg-white text-[#233347]' : 'text-[#7A766E]'
                    }`}
                  >
                    合并
                  </button>
                  <button
                    type="button"
                    onClick={() => setImportMode('replace')}
                    className={`rounded px-2 py-0.5 font-medium ${
                      importMode === 'replace' ? 'bg-white text-[#233347]' : 'text-[#7A766E]'
                    }`}
                  >
                    覆盖
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2">
                <input
                  ref={folderInputRef}
                  type="file"
                  multiple
                  webkitdirectory=""
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      onImportFolderFiles(e.target.files, importMode);
                    }
                    e.target.value = '';
                  }}
                />
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".zip,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportBackupFile(f, importMode);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => folderInputRef.current?.click()}
                  disabled={syncState.busy}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90] disabled:opacity-50"
                >
                  <FolderUp className="h-3.5 w-3.5" strokeWidth={1.75} />
                  导入本地文件夹（自动扫描图片与 Markdown）
                </button>

                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  disabled={syncState.busy}
                  className="flex h-9 w-full items-center justify-center gap-2 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.75} />
                  导入备份包（.zip / vault.json）
                </button>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onExportZip}
                    disabled={syncState.busy}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.75} />
                    导出 ZIP 全量包
                  </button>
                  <button
                    type="button"
                    onClick={onExportJson}
                    disabled={syncState.busy}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#595650] hover:border-[#9E9A90] hover:text-[#244C7E] disabled:opacity-50"
                  >
                    <FileJson className="h-3.5 w-3.5" strokeWidth={1.75} />
                    仅导出 JSON
                  </button>
                </div>
              </div>
            </section>

            {/* Folder Structure Guide */}
            <section className="border-t border-[#E5E3DC] pt-6">
              <h3 className="text-xs font-medium text-[#233347]">目录结构说明</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#7A766E]">
                脱离本工具后，你的本地文件夹依然清晰可读。直接往 <code className="font-mono text-[#233347]">faces/</code>、<code className="font-mono text-[#233347]">skills/</code> 或 <code className="font-mono text-[#233347]">scripts/</code> 复制粘贴新文件，切回窗口或点「从目录读取」即会自动识别（也可直接把图片/文件拖入窗口）。
              </p>
              <pre className="mt-2.5 rounded-lg border border-[#E5E3DC] bg-[#F7F6F3] p-3 font-mono text-[11px] leading-relaxed text-[#595650]">
{`你的资产目录/
  vault.json       参数、分类、标签与配对索引
  faces/           角色/场景/其他参考图（支持子文件夹归组）
  skills/          独立的 Markdown / txt Skill 文件
  scripts/         提示词与剧本 Markdown 文档`}
              </pre>
            </section>

            {/* Standalone App Window */}
            <section className="border-t border-[#E5E3DC] pt-6">
              <h3 className="text-xs font-medium text-[#233347]">独立桌面应用窗口</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#7A766E]">
                安装后可从桌面或程序坞直接打开，无浏览器地址栏，并支持离线缓存启动。
              </p>
              <div className="mt-3">
                <PWAInstallButton variant="drawer" />
              </div>
            </section>

            {/* Sample / Reset */}
            <section className="border-t border-[#E5E3DC] pt-6">
              <h3 className="text-xs font-medium text-[#233347]">演示与重置</h3>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={onLoadSample}
                  className="h-9 flex-1 rounded-lg border border-[#E5E3DC] bg-white text-xs font-medium text-[#233347] hover:border-[#9E9A90]"
                >
                  载入示例资产
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearOpen(true)}
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#E5E3DC] bg-white px-4 text-xs font-medium text-[#B42318] hover:border-[#B42318]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  清空当前画廊
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        title="清空当前画廊"
        description="确定清空当前加载的全部参考图、Skills、剧本与配对组合吗？若已连接本地文件夹，建议先导出 ZIP 备份包。"
        confirmLabel="确认清空"
        destructive
        onCancel={() => setConfirmClearOpen(false)}
        onConfirm={() => {
          setConfirmClearOpen(false);
          onClearAll();
          onClose();
        }}
      />
    </>
  );
}
