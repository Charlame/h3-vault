import { useEffect, useRef, useState } from 'react';
import { FileCode2, FileText, FolderOpen, ImagePlus, Link2, Upload, X } from 'lucide-react';
import type { ActiveTab, AssetCategory, FaceAsset } from './types/vault';
import { useVault } from './hooks/useVault';
import { extractDroppedFiles } from './lib/storage';
import { TopNav } from './components/TopNav';
import { OverviewView } from './components/OverviewView';
import { FacesGalleryView } from './components/FacesGalleryView';
import { SkillsView } from './components/SkillsView';
import { ScriptsView } from './components/ScriptsView';
import { PairingsView } from './components/PairingsView';
import { FaceDetailModal } from './components/FaceDetailModal';
import { FaceFormModal } from './components/FaceFormModal';
import { SyncDrawer } from './components/SyncDrawer';
import { OfflineIndicator } from './components/OfflineIndicator';

export default function App() {
  const vault = useVault();
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [galleryInitialCategory, setGalleryInitialCategory] = useState<AssetCategory | undefined>(
    undefined
  );
  const [selectedFaceId, setSelectedFaceId] = useState<string | null>(null);
  const [focusedSkillId, setFocusedSkillId] = useState<string | null>(null);
  const [scriptsCreateMode, setScriptsCreateMode] = useState<'paste' | null>(null);

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const [faceFormOpen, setFaceFormOpen] = useState(false);
  const [createDefaultCategory, setCreateDefaultCategory] = useState<AssetCategory>('character');
  const [editingFace, setEditingFace] = useState<FaceAsset | null>(null);
  const [syncDrawerOpen, setSyncDrawerOpen] = useState(false);
  const [windowDragActive, setWindowDragActive] = useState(false);
  const dragDepthRef = useRef(0);

  const selectedFace = selectedFaceId
    ? vault.manifest.faces.find((f) => f.id === selectedFaceId) || null
    : null;

  // Global window drag-and-drop for images, .md/.txt skills, folders, and .zip backups
  useEffect(() => {
    const hasFiles = (e: DragEvent) => {
      if (!e.dataTransfer) return false;
      const types = Array.from(e.dataTransfer.types);
      return types.includes('Files') && !types.includes('DownloadURL');
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      if (selectedFaceId || faceFormOpen) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setWindowDragActive(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      if (selectedFaceId || faceFormOpen) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      if (selectedFaceId || faceFormOpen) return;
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setWindowDragActive(false);
      }
    };

    const onDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) return;
      if (selectedFaceId || faceFormOpen) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setWindowDragActive(false);
      if (!e.dataTransfer) return;

      const files = await extractDroppedFiles(e.dataTransfer);
      if (files.length === 0) return;
      const result = await vault.quickImportDroppedFiles(files, activeTab === 'scripts');
      if (result.facesAdded > 0 && activeTab !== 'faces' && activeTab !== 'overview') {
        setActiveTab('faces');
      } else if (
        result.scriptsAdded > 0 &&
        result.facesAdded === 0 &&
        activeTab !== 'scripts'
      ) {
        setActiveTab('scripts');
      } else if (result.skillsAdded > 0 && result.facesAdded === 0 && activeTab !== 'skills') {
        setActiveTab('skills');
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [activeTab, faceFormOpen, selectedFaceId, vault]);

  const openCreateFace = (defaultCategory: AssetCategory = 'character') => {
    setCreateMenuOpen(false);
    setEditingFace(null);
    setCreateDefaultCategory(defaultCategory);
    setFaceFormOpen(true);
  };

  const openEditFace = (face: FaceAsset) => {
    setSelectedFaceId(null);
    setEditingFace(face);
    setFaceFormOpen(true);
  };

  const openSkill = (skillId: string) => {
    setSelectedFaceId(null);
    setFocusedSkillId(skillId);
    setActiveTab('skills');
  };

  const navigateToCategory = (category: AssetCategory) => {
    setGalleryInitialCategory(category);
    setActiveTab('faces');
  };

  const handleQuickCreatePairing = async (
    faceId: string,
    skillIds: string[],
    name: string
  ) => {
    await vault.savePairing({
      name,
      faceId,
      skillIds,
      notes: '',
      favorite: true,
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F6F3] text-[#233347]">
      <TopNav
        activeTab={activeTab}
        onTabChange={(tab) => setActiveTab(tab)}
        onOpenCreate={() => setCreateMenuOpen(true)}
      />

      <main>
        {!vault.ready ? (
          <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8">
            <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="animate-pulse">
                  <div className="aspect-[3/4] w-full rounded-[10px] bg-[#E8E6DF]" />
                  <div className="mt-3.5 h-4 w-28 rounded bg-[#E8E6DF]" />
                  <div className="mt-2 h-3 w-36 rounded bg-[#EFEEE9]" />
                </div>
              ))}
            </div>
          </div>
        ) : activeTab === 'overview' ? (
          <OverviewView
            faces={vault.manifest.faces}
            skills={vault.manifest.skills}
            scriptCount={(vault.manifest.scripts || []).length}
            pairings={vault.manifest.pairings}
            isSample={Boolean(vault.manifest.isSample)}
            syncState={vault.syncState}
            getImageUrl={vault.getImageUrl}
            getImageSize={vault.getImageSize}
            onNavigate={setActiveTab}
            onNavigateCategory={navigateToCategory}
            onOpenFace={(face) => setSelectedFaceId(face.id)}
            onOpenSkill={openSkill}
            onToggleFaceFavorite={vault.toggleFaceFavorite}
            onCopyText={vault.copyText}
            onOpenSyncDrawer={() => setSyncDrawerOpen(true)}
            onConnectDirectory={vault.connectDirectory}
            onRefreshDirectory={() => vault.refreshFromDirectory(false)}
            onOpenCreateFace={openCreateFace}
          />
        ) : activeTab === 'faces' ? (
          <FacesGalleryView
            faces={vault.manifest.faces}
            initialCategory={galleryInitialCategory}
            onConsumeInitialCategory={() => setGalleryInitialCategory(undefined)}
            getImageUrl={vault.getImageUrl}
            getImageSize={vault.getImageSize}
            onOpenFace={(face) => setSelectedFaceId(face.id)}
            onToggleFavorite={vault.toggleFaceFavorite}
            onCopyText={vault.copyText}
            onOpenCreate={openCreateFace}
            onOpenSyncDrawer={() => setSyncDrawerOpen(true)}
            onMergeFaces={vault.mergeFacesIntoFolder}
          />
        ) : activeTab === 'skills' ? (
          <SkillsView
            skills={vault.manifest.skills}
            categories={vault.manifest.skillCategories}
            faces={vault.manifest.faces}
            pairings={vault.manifest.pairings}
            initialSkillId={focusedSkillId}
            getImageUrl={vault.getImageUrl}
            onSaveSkill={vault.saveSkill}
            onRenameSkillFile={vault.renameSkillFile}
            onToggleFavorite={vault.toggleSkillFavorite}
            onDeleteSkill={vault.deleteSkill}
            onAddCategory={vault.addSkillCategory}
            onRemoveCategory={vault.removeSkillCategory}
            onCopyText={vault.copyText}
            onOpenFace={(face) => setSelectedFaceId(face.id)}
          />
        ) : activeTab === 'scripts' ? (
          <ScriptsView
            scripts={vault.manifest.scripts || []}
            initialCreateMode={scriptsCreateMode}
            onConsumeInitialCreate={() => setScriptsCreateMode(null)}
            onSaveScript={vault.saveScript}
            onRenameScriptFile={vault.renameScriptFile}
            onToggleFavorite={vault.toggleScriptFavorite}
            onDeleteScript={vault.deleteScript}
            onImportFiles={vault.importScriptFiles}
            onDownloadScript={vault.downloadScriptFile}
            onCopyText={vault.copyText}
          />
        ) : (
          <PairingsView
            pairings={vault.manifest.pairings}
            faces={vault.manifest.faces}
            skills={vault.manifest.skills}
            getImageUrl={vault.getImageUrl}
            onSavePairing={vault.savePairing}
            onToggleFavorite={vault.togglePairingFavorite}
            onDeletePairing={vault.deletePairing}
            onOpenFace={(face) => setSelectedFaceId(face.id)}
            onOpenSkill={openSkill}
            onCopyText={vault.copyText}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E3DC] bg-[#F7F6F3]">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-2 px-5 py-7 text-xs text-[#7A766E] sm:flex-row sm:items-center sm:px-8">
          <span>H3 Vault · 本地ai资产库</span>
          <button
            type="button"
            onClick={() => setSyncDrawerOpen(true)}
            className="transition-colors hover:text-[#244C7E]"
          >
            管理本地目录与备份
          </button>
        </div>
      </footer>

      {/* Quick Create Menu */}
      {createMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E2E42]/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="新建资产"
          onClick={() => setCreateMenuOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#E5E3DC] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5">
              <h2 className="text-sm font-semibold tracking-[-0.01em] text-[#233347]">
                新建或连接
              </h2>
              <button
                type="button"
                onClick={() => setCreateMenuOpen(false)}
                aria-label="关闭"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#7A766E] hover:bg-[#F0EFEA] hover:text-[#244C7E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => openCreateFace('character')}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E5E3DC] bg-white px-4 py-3 text-left transition-colors hover:border-[#244C7E]"
              >
                <ImagePlus className="h-4 w-4 shrink-0 text-[#233347]" strokeWidth={1.75} />
                <div>
                  <div className="text-[13.5px] font-medium text-[#233347]">添加角色参考</div>
                  <div className="text-xs text-[#7A766E]">上传正脸 / 三视图并记录参数</div>
                </div>
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => openCreateFace('scene')}
                  className="rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#244C7E]"
                >
                  <div className="text-xs font-medium text-[#233347]">添加场景参考</div>
                  <div className="mt-0.5 text-[11px] text-[#7A766E]">室内 / 外景底图</div>
                </button>
                <button
                  type="button"
                  onClick={() => openCreateFace('other')}
                  className="rounded-xl border border-[#E5E3DC] bg-white px-3.5 py-2.5 text-left transition-colors hover:border-[#244C7E]"
                >
                  <div className="text-xs font-medium text-[#233347]">添加其他参考</div>
                  <div className="mt-0.5 text-[11px] text-[#7A766E]">姿势 / 动作 / 道具</div>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  setActiveTab('skills');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E5E3DC] bg-white px-4 py-3 text-left transition-colors hover:border-[#244C7E]"
              >
                <FileCode2 className="h-4 w-4 shrink-0 text-[#233347]" strokeWidth={1.75} />
                <div>
                  <div className="text-[13.5px] font-medium text-[#233347]">管理 / 新建 Skill</div>
                  <div className="text-xs text-[#7A766E]">编写提示词模板与变量占位符</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  setScriptsCreateMode('paste');
                  setActiveTab('scripts');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E5E3DC] bg-white px-4 py-3 text-left transition-colors hover:border-[#244C7E]"
              >
                <FileText className="h-4 w-4 shrink-0 text-[#233347]" strokeWidth={1.75} />
                <div>
                  <div className="text-[13.5px] font-medium text-[#233347]">新建提示词 / 剧本 (.md)</div>
                  <div className="text-xs text-[#7A766E]">直接粘贴文本生成或导入 Markdown</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  setActiveTab('pairings');
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E5E3DC] bg-white px-4 py-3 text-left transition-colors hover:border-[#244C7E]"
              >
                <Link2 className="h-4 w-4 shrink-0 text-[#233347]" strokeWidth={1.75} />
                <div>
                  <div className="text-[13.5px] font-medium text-[#233347]">收藏角色 × Skill 组合</div>
                  <div className="text-xs text-[#7A766E]">绑定常用搭配并一键复制</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCreateMenuOpen(false);
                  setSyncDrawerOpen(true);
                }}
                className="flex w-full items-center gap-3 rounded-xl border border-[#E5E3DC] bg-[#F7F6F3] px-4 py-3 text-left transition-colors hover:border-[#244C7E]"
              >
                <FolderOpen className="h-4 w-4 shrink-0 text-[#595650]" strokeWidth={1.75} />
                <div>
                  <div className="text-[13.5px] font-medium text-[#233347]">连接本地文件夹 / 备份</div>
                  <div className="text-xs text-[#7A766E]">直连读写或导入导出 ZIP</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Lightbox */}
      <FaceDetailModal
        face={selectedFace}
        skills={vault.manifest.skills}
        pairings={vault.manifest.pairings}
        getImageUrl={vault.getImageUrl}
        getImageSize={vault.getImageSize}
        onClose={() => setSelectedFaceId(null)}
        onEdit={openEditFace}
        onDelete={vault.deleteFace}
        onToggleFavorite={vault.toggleFaceFavorite}
        onAddRefImages={vault.addRefImageToFace}
        onSetCover={vault.setFaceCoverImage}
        onRemoveImage={vault.removeFaceImage}
        onRenameImage={vault.renameFaceImageFile}
        onCopyImage={vault.copyFaceImage}
        onSplitImage={vault.splitImageOutOfFace}
        onCopyText={vault.copyText}
        onOpenSkill={openSkill}
        onCreatePairing={handleQuickCreatePairing}
        onDeletePairing={vault.deletePairing}
      />

      {/* Create / Edit Reference Asset Modal */}
      <FaceFormModal
        open={faceFormOpen}
        editingFace={editingFace}
        defaultCategory={createDefaultCategory}
        getImageUrl={vault.getImageUrl}
        onClose={() => {
          setFaceFormOpen(false);
          setEditingFace(null);
        }}
        onSave={vault.saveFace}
      />

      {/* Local Directory & Backup Drawer */}
      <SyncDrawer
        open={syncDrawerOpen}
        syncState={vault.syncState}
        faceCount={vault.manifest.faces.length}
        skillCount={vault.manifest.skills.length}
        scriptCount={(vault.manifest.scripts || []).length}
        pairingCount={vault.manifest.pairings.length}
        isSample={Boolean(vault.manifest.isSample)}
        onClose={() => setSyncDrawerOpen(false)}
        onConnectDirectory={vault.connectDirectory}
        onReconnectDirectory={vault.reconnectDirectory}
        onRefreshDirectory={() => vault.refreshFromDirectory(false)}
        onPushToDirectory={vault.pushCurrentToDirectory}
        onDisconnectDirectory={vault.disconnectDirectory}
        onImportFolderFiles={vault.importFolderFiles}
        onImportBackupFile={vault.importBackupFile}
        onExportZip={vault.exportZipBackup}
        onExportJson={vault.exportJsonIndex}
        onLoadSample={vault.loadSampleVault}
        onClearAll={vault.clearAllAssets}
      />

      {/* Full-window drag-and-drop overlay */}
      {windowDragActive && (
        <div
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#F7F6F3]/85 p-6 backdrop-blur-xs"
          aria-hidden="true"
        >
          <div className="flex w-full max-w-lg flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#244C7E] bg-white px-8 py-14 text-center shadow-lg">
            <Upload className="mb-3 h-7 w-7 text-[#233347]" strokeWidth={1.75} />
            <div className="text-base font-semibold text-[#233347]">
              松开即可导入到资产库
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#7A766E]">
              支持直接拖入图片、文件夹、Skill（.md / .txt）或备份包（.zip / .json）
              {vault.syncState.mode === 'directory' && vault.syncState.directoryName
                ? ` · 将自动写入「${vault.syncState.directoryName}」`
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* Offline Status */}
      <OfflineIndicator />

      {/* Quiet Toast Feedback */}
      {vault.toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-medium text-[#F7F6F3] shadow-lg transition-opacity ${
            vault.toast.tone === 'error' ? 'bg-[#B42318]' : 'bg-[#244C7E]'
          }`}
        >
          {vault.toast.text}
        </div>
      )}
    </div>
  );
}
