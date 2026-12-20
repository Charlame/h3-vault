import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AssetCategory,
  FaceAsset,
  FaceImage,
  PairingAsset,
  ScriptAsset,
  SkillAsset,
  SyncState,
  VaultManifest,
} from '../types/vault';
import { createSeedVault, DEFAULT_SKILL_CATEGORIES } from '../data/seedVault';
import {
  clearBlobsInIdb,
  copyImageBlobToClipboard,
  copyToClipboard,
  createFaceFromImageFile,
  deleteBlobFromIdb,
  deriveScriptTitle,
  detectFsCapabilities,
  exportVaultZip,
  getBlobFromIdb,
  getExtension,
  getScriptFileName,
  getSkillFileName,
  importFromFileList,
  importVaultBackupFile,
  isImageFileName,
  isSkillFileName,
  loadDirHandleFromIdb,
  loadManifestFromIdb,
  loadVaultFromDirectory,
  mergeVaults,
  normalizeManifest,
  parseSkillFromMarkdown,
  promptDirectoryPicker,
  readImageFromDirectory,
  removeImageFromDirectory,
  removeScriptFromDirectory,
  removeSkillFromDirectory,
  sanitizeFileName,
  saveBlobToIdb,
  saveDirHandleToIdb,
  saveManifestToIdb,
  splitFilePath,
  triggerDownloadBlob,
  uid,
  verifyDirPermission,
  writeImageToDirectory,
  writeManifestToDirectory,
  writeScriptToDirectory,
  writeSkillToDirectory,
  type FileSystemDirectoryHandleLike,
} from '../lib/storage';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'error';
}

export interface SaveFaceInput {
  id?: string;
  name: string;
  category: AssetCategory;
  model: FaceAsset['model'];
  tags: string[];
  notes: string;
  favorite: boolean;
  params: FaceAsset['params'];
  existingImages: FaceImage[];
  newFiles: { file: File; label: string; isCover: boolean }[];
  removedImages?: FaceImage[];
}

export function useVault() {
  const [manifest, setManifest] = useState<VaultManifest>(() => createSeedVault());
  const [ready, setReady] = useState(false);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});
  const [imageSizes, setImageSizes] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const dirHandleRef = useRef<FileSystemDirectoryHandleLike | null>(null);
  const objectUrlsRef = useRef<Map<string, string>>(new Map());
  const toastTimerRef = useRef<number | null>(null);

  const capabilities = useMemo(() => detectFsCapabilities(), []);

  const [syncState, setSyncState] = useState<SyncState>({
    mode: 'sample',
    directoryName: null,
    lastSyncedAt: null,
    permissionNeeded: false,
    fsApiSupported: capabilities.fsApiSupported,
    inSandboxedIframe: capabilities.inSandboxedIframe,
    error: null,
    busy: false,
  });

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  const registerBlobUrl = useCallback((imageId: string, blob: Blob) => {
    const prev = objectUrlsRef.current.get(imageId);
    if (prev) {
      URL.revokeObjectURL(prev);
    }
    const url = URL.createObjectURL(blob);
    objectUrlsRef.current.set(imageId, url);
    setImageUrls((curr) => ({ ...curr, [imageId]: url }));
    setImageSizes((curr) => ({ ...curr, [imageId]: blob.size }));
    return url;
  }, []);

  const revokeBlobUrl = useCallback((imageId: string) => {
    const prev = objectUrlsRef.current.get(imageId);
    if (prev) {
      URL.revokeObjectURL(prev);
      objectUrlsRef.current.delete(imageId);
      setImageUrls((curr) => {
        const next = { ...curr };
        delete next[imageId];
        return next;
      });
    }
  }, []);

  // Hydrate image URLs and actual byte sizes for a manifest from IndexedDB, blobs, or staticUrl
  const hydrateImageUrls = useCallback(
    async (m: VaultManifest, blobsMap?: Map<string, Blob>) => {
      const nextMap: Record<string, string> = {};
      const nextSizes: Record<string, number> = {};
      const staticToProbe: { id: string; url: string }[] = [];

      for (const face of m.faces) {
        for (const img of face.images) {
          if (typeof img.sizeBytes === 'number') {
            nextSizes[img.id] = img.sizeBytes;
          }
          if (blobsMap?.has(img.id)) {
            const blob = blobsMap.get(img.id)!;
            const prev = objectUrlsRef.current.get(img.id);
            if (prev) URL.revokeObjectURL(prev);
            const url = URL.createObjectURL(blob);
            objectUrlsRef.current.set(img.id, url);
            nextMap[img.id] = url;
            nextSizes[img.id] = blob.size;
          } else if (img.staticUrl && img.source === 'static') {
            nextMap[img.id] = img.staticUrl;
            if (typeof img.sizeBytes !== 'number') {
              staticToProbe.push({ id: img.id, url: img.staticUrl });
            }
          } else {
            const blob = await getBlobFromIdb(img.id);
            if (blob) {
              const prev = objectUrlsRef.current.get(img.id);
              if (prev) URL.revokeObjectURL(prev);
              const url = URL.createObjectURL(blob);
              objectUrlsRef.current.set(img.id, url);
              nextMap[img.id] = url;
              nextSizes[img.id] = blob.size;
            }
          }
        }
      }
      setImageUrls((curr) => ({ ...curr, ...nextMap }));
      if (Object.keys(nextSizes).length > 0) {
        setImageSizes((curr) => ({ ...curr, ...nextSizes }));
      }

      // Resolve actual byte size for bundled static images without blocking UI render
      if (staticToProbe.length > 0) {
        void Promise.all(
          staticToProbe.map(async ({ id, url }) => {
            try {
              const head = await fetch(url, { method: 'HEAD' });
              const len = head.headers.get('content-length');
              if (len && Number(len) > 0) {
                return [id, Number(len)] as const;
              }
              const res = await fetch(url);
              if (res.ok) {
                const b = await res.blob();
                return [id, b.size] as const;
              }
            } catch {
              // ignore offline/probe error
            }
            return null;
          })
        ).then((results) => {
          const resolved: Record<string, number> = {};
          for (const item of results) {
            if (item) resolved[item[0]] = item[1];
          }
          if (Object.keys(resolved).length > 0) {
            setImageSizes((curr) => ({ ...curr, ...resolved }));
          }
        });
      }
    },
    []
  );

  // Initial load from IndexedDB + check saved DirectoryHandle
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const savedManifest = await loadManifestFromIdb();
        const savedHandle = await loadDirHandleFromIdb();
        if (cancelled) return;

        if (savedHandle) {
          dirHandleRef.current = savedHandle;
          const granted = await verifyDirPermission(savedHandle, false).catch(() => false);
          if (granted) {
            const { manifest: dirManifest, discoveredBlobs } =
              await loadVaultFromDirectory(savedHandle);
            if (cancelled) return;
            setManifest(dirManifest);
            await saveManifestToIdb(dirManifest);
            await hydrateImageUrls(dirManifest, discoveredBlobs);
            setSyncState((s) => ({
              ...s,
              mode: 'directory',
              directoryName: savedHandle.name,
              lastSyncedAt: new Date().toISOString(),
              permissionNeeded: false,
              error: null,
            }));
            setReady(true);
            return;
          }
          // Saved handle exists but needs user gesture to re-authorize
          if (savedManifest) {
            const normalized = normalizeManifest(savedManifest);
            setManifest(normalized);
            await hydrateImageUrls(normalized);
          }
          setSyncState((s) => ({
            ...s,
            mode: savedManifest?.isSample ? 'sample' : 'browser',
            directoryName: savedHandle.name,
            permissionNeeded: true,
            lastSyncedAt: savedManifest?.updatedAt || null,
          }));
          setReady(true);
          return;
        }

        if (savedManifest) {
          const normalized = normalizeManifest(savedManifest);
          setManifest(normalized);
          await hydrateImageUrls(normalized);
          setSyncState((s) => ({
            ...s,
            mode: normalized.isSample ? 'sample' : 'browser',
            lastSyncedAt: normalized.updatedAt,
          }));
        } else {
          const seed = createSeedVault();
          setManifest(seed);
          await hydrateImageUrls(seed);
        }
      } catch {
        const seed = createSeedVault();
        setManifest(seed);
        await hydrateImageUrls(seed);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
      for (const url of objectUrlsRef.current.values()) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current.clear();
    };
  }, [hydrateImageUrls]);

  // Persist manifest changes to IDB and (if active) to connected local folder
  const persistManifest = useCallback(async (next: VaultManifest) => {
    const stamped: VaultManifest = {
      ...next,
      updatedAt: new Date().toISOString(),
    };
    setManifest(stamped);
    await saveManifestToIdb(stamped).catch(() => {});

    const dir = dirHandleRef.current;
    if (dir) {
      try {
        const granted = await verifyDirPermission(dir, false);
        if (granted) {
          await writeManifestToDirectory(dir, stamped);
          setSyncState((s) => ({
            ...s,
            mode: 'directory',
            lastSyncedAt: new Date().toISOString(),
            permissionNeeded: false,
            error: null,
          }));
          return;
        }
        setSyncState((s) => ({ ...s, permissionNeeded: true }));
      } catch {
        setSyncState((s) => ({
          ...s,
          error: '写入本地目录失败，已暂存到浏览器本地。',
        }));
      }
    } else if (!stamped.isSample) {
      setSyncState((s) => ({
        ...s,
        mode: 'browser',
        lastSyncedAt: stamped.updatedAt,
      }));
    }
  }, []);

  const getImageUrl = useCallback(
    (img: FaceImage | undefined | null): string | undefined => {
      if (!img) return undefined;
      return imageUrls[img.id] || img.staticUrl;
    },
    [imageUrls]
  );

  const getImageSize = useCallback(
    (img: FaceImage | undefined | null): number | undefined => {
      if (!img) return undefined;
      return typeof img.sizeBytes === 'number' ? img.sizeBytes : imageSizes[img.id];
    },
    [imageSizes]
  );

  const getBlobForImage = useCallback(async (img: FaceImage): Promise<Blob | null> => {
    const dir = dirHandleRef.current;
    if (dir && img.source === 'fs') {
      const fsBlob = await readImageFromDirectory(dir, img.fileName);
      if (fsBlob) return fsBlob;
    }
    const idbBlob = await getBlobFromIdb(img.id);
    if (idbBlob) return idbBlob;
    if (img.staticUrl) {
      try {
        const res = await fetch(img.staticUrl);
        if (res.ok) return await res.blob();
      } catch {
        return null;
      }
    }
    return null;
  }, []);

  // ---------------- Directory Sync Actions ----------------

  const connectDirectory = useCallback(async () => {
    setSyncState((s) => ({ ...s, busy: true, error: null }));
    try {
      const handle = await promptDirectoryPicker();
      const granted = await verifyDirPermission(handle, true);
      if (!granted) {
        throw new Error('未获得文件夹读写权限，请在浏览器提示中选择允许。');
      }
      dirHandleRef.current = handle;
      await saveDirHandleToIdb(handle);

      const {
        manifest: dirManifest,
        discoveredBlobs,
        newFacesCount,
        newSkillsCount,
        newScriptsCount,
      } = await loadVaultFromDirectory(handle);

      // Persist discovered blobs in IDB cache too for quick reload
      for (const [id, blob] of discoveredBlobs.entries()) {
        await saveBlobToIdb(id, blob).catch(() => {});
      }

      setManifest(dirManifest);
      await saveManifestToIdb(dirManifest);
      await hydrateImageUrls(dirManifest, discoveredBlobs);
      await writeManifestToDirectory(handle, dirManifest);

      setSyncState((s) => ({
        ...s,
        mode: 'directory',
        directoryName: handle.name,
        lastSyncedAt: new Date().toISOString(),
        permissionNeeded: false,
        error: null,
        busy: false,
      }));
      const extra: string[] = [];
      if (newFacesCount > 0) extra.push(`新增 ${newFacesCount} 项参考图`);
      if (newSkillsCount > 0) extra.push(`新增 ${newSkillsCount} 条 Skill`);
      if (newScriptsCount > 0) extra.push(`新增 ${newScriptsCount} 篇剧本`);
      showToast(
        extra.length > 0
          ? `已连接「${handle.name}」，${extra.join('、')}`
          : `已连接目录「${handle.name}」`
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === 'AbortError'
            ? ''
            : err.name === 'SecurityError'
              ? '当前预览窗口限制了直连本地目录，请使用「导入文件夹」或「导出备份包」。'
              : err.message
          : '连接本地目录失败。';
      setSyncState((s) => ({
        ...s,
        busy: false,
        error: message || null,
      }));
      if (message) showToast(message, 'error');
    }
  }, [hydrateImageUrls, showToast]);

  const reconnectDirectory = useCallback(async () => {
    const handle = dirHandleRef.current;
    if (!handle) {
      return connectDirectory();
    }
    setSyncState((s) => ({ ...s, busy: true, error: null }));
    try {
      const granted = await verifyDirPermission(handle, true);
      if (!granted) throw new Error('授权未通过，请重新选择目录。');
      const {
        manifest: dirManifest,
        discoveredBlobs,
        newFacesCount,
        newSkillsCount,
        newScriptsCount,
      } = await loadVaultFromDirectory(handle);
      for (const [id, blob] of discoveredBlobs.entries()) {
        await saveBlobToIdb(id, blob).catch(() => {});
      }
      setManifest(dirManifest);
      await saveManifestToIdb(dirManifest);
      await hydrateImageUrls(dirManifest, discoveredBlobs);
      if (newFacesCount > 0 || newSkillsCount > 0 || newScriptsCount > 0) {
        await writeManifestToDirectory(handle, dirManifest);
      }
      setSyncState((s) => ({
        ...s,
        mode: 'directory',
        directoryName: handle.name,
        lastSyncedAt: new Date().toISOString(),
        permissionNeeded: false,
        busy: false,
        error: null,
      }));
      showToast(`已重新连接「${handle.name}」`);
    } catch (err) {
      setSyncState((s) => ({
        ...s,
        busy: false,
        error: err instanceof Error ? err.message : '重新授权失败。',
      }));
    }
  }, [connectDirectory, hydrateImageUrls, showToast]);

  const refreshFromDirectory = useCallback(
    async (silent = false) => {
      const handle = dirHandleRef.current;
      if (!handle) return;
      if (!silent) {
        setSyncState((s) => ({ ...s, busy: true, error: null }));
      }
      try {
        const granted = await verifyDirPermission(handle, !silent);
        if (!granted) {
          if (!silent) {
            setSyncState((s) => ({ ...s, busy: false, permissionNeeded: true }));
          }
          return;
        }
        const {
          manifest: dirManifest,
          discoveredBlobs,
          newFacesCount,
          newSkillsCount,
          newScriptsCount,
        } = await loadVaultFromDirectory(handle);

        // In silent focus-sync, only update state if new files were actually discovered
        if (silent && newFacesCount === 0 && newSkillsCount === 0 && newScriptsCount === 0) {
          return;
        }

        for (const [id, blob] of discoveredBlobs.entries()) {
          await saveBlobToIdb(id, blob).catch(() => {});
        }
        setManifest(dirManifest);
        await saveManifestToIdb(dirManifest);
        await hydrateImageUrls(dirManifest, discoveredBlobs);
        if (newFacesCount > 0 || newSkillsCount > 0 || newScriptsCount > 0) {
          await writeManifestToDirectory(handle, dirManifest);
        }
        setSyncState((s) => ({
          ...s,
          lastSyncedAt: new Date().toISOString(),
          busy: false,
          permissionNeeded: false,
        }));

        if (newFacesCount > 0 || newSkillsCount > 0 || newScriptsCount > 0) {
          const parts: string[] = [];
          if (newFacesCount > 0) parts.push(`${newFacesCount} 项新参考`);
          if (newSkillsCount > 0) parts.push(`${newSkillsCount} 条新 Skill`);
          if (newScriptsCount > 0) parts.push(`${newScriptsCount} 篇新剧本`);
          showToast(`已自动识别 ${parts.join('、')}`);
        } else if (!silent) {
          showToast('目录已是最新，未发现新文件');
        }
      } catch (err) {
        if (!silent) {
          setSyncState((s) => ({
            ...s,
            busy: false,
            error: err instanceof Error ? err.message : '刷新失败',
          }));
        }
      }
    },
    [hydrateImageUrls, showToast]
  );

  // Auto-scan connected local directory whenever the user switches back from Explorer
  useEffect(() => {
    let timer: number | null = null;
    const onFocus = () => {
      if (!dirHandleRef.current) return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        refreshFromDirectory(true);
      }, 600);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('focus', onFocus);
      if (timer) window.clearTimeout(timer);
    };
  }, [refreshFromDirectory]);

  const pushCurrentToDirectory = useCallback(async () => {
    const handle = dirHandleRef.current;
    if (!handle) {
      showToast('请先连接本地文件夹', 'error');
      return;
    }
    setSyncState((s) => ({ ...s, busy: true, error: null }));
    try {
      const granted = await verifyDirPermission(handle, true);
      if (!granted) throw new Error('未获得写入权限');
      for (const face of manifest.faces) {
        for (const img of face.images) {
          const blob = await getBlobForImage(img);
          if (blob) {
            await writeImageToDirectory(handle, img.fileName, blob);
          }
        }
      }
      for (const skill of manifest.skills) {
        await writeSkillToDirectory(handle, skill);
      }
      for (const script of manifest.scripts || []) {
        await writeScriptToDirectory(handle, script);
      }
      await writeManifestToDirectory(handle, manifest);
      setSyncState((s) => ({
        ...s,
        mode: 'directory',
        lastSyncedAt: new Date().toISOString(),
        busy: false,
        permissionNeeded: false,
      }));
      showToast('已全部同步写入本地文件夹');
    } catch (err) {
      setSyncState((s) => ({
        ...s,
        busy: false,
        error: err instanceof Error ? err.message : '写入失败',
      }));
    }
  }, [getBlobForImage, manifest, showToast]);

  const disconnectDirectory = useCallback(async () => {
    dirHandleRef.current = null;
    await saveDirHandleToIdb(null);
    setSyncState((s) => ({
      ...s,
      mode: manifest.isSample ? 'sample' : 'browser',
      directoryName: null,
      permissionNeeded: false,
      error: null,
    }));
    showToast('已断开本地文件夹连接');
  }, [manifest.isSample, showToast]);

  const importFolderFiles = useCallback(
    async (files: FileList | File[], mode: 'merge' | 'replace' = 'merge') => {
      setSyncState((s) => ({ ...s, busy: true, error: null }));
      try {
        const { manifest: incoming, blobs } = await importFromFileList(files);
        for (const [id, blob] of blobs.entries()) {
          await saveBlobToIdb(id, blob);
          registerBlobUrl(id, blob);
        }
        const next =
          mode === 'replace'
            ? incoming
            : mergeVaults(
                manifest.isSample
                  ? { ...incoming, faces: [], skills: [], scripts: [], pairings: [] }
                  : manifest,
                incoming
              );
        await persistManifest({ ...next, isSample: false });
        setSyncState((s) => ({
          ...s,
          mode: dirHandleRef.current ? 'directory' : 'browser',
          busy: false,
          lastSyncedAt: new Date().toISOString(),
        }));
        showToast(`已导入 ${incoming.faces.length} 项参考资产与 ${incoming.skills.length} 条 Skills`);
      } catch (err) {
        setSyncState((s) => ({
          ...s,
          busy: false,
          error: err instanceof Error ? err.message : '导入文件夹失败',
        }));
        showToast('导入文件夹失败', 'error');
      }
    },
    [manifest, persistManifest, registerBlobUrl, showToast]
  );

  const exportZipBackup = useCallback(async () => {
    setSyncState((s) => ({ ...s, busy: true, error: null }));
    try {
      const zipBlob = await exportVaultZip(manifest, getBlobForImage);
      const stamp = new Date().toISOString().slice(0, 10);
      triggerDownloadBlob(zipBlob, `h3-vault-backup-${stamp}.zip`);
      showToast('已导出完整 ZIP 备份包');
    } catch (err) {
      showToast(err instanceof Error ? err.message : '导出备份失败', 'error');
    } finally {
      setSyncState((s) => ({ ...s, busy: false }));
    }
  }, [getBlobForImage, manifest, showToast]);

  const exportJsonIndex = useCallback(() => {
    const clean: VaultManifest = {
      ...manifest,
      updatedAt: new Date().toISOString(),
      isSample: false,
    };
    const blob = new Blob([JSON.stringify(clean, null, 2)], { type: 'application/json' });
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownloadBlob(blob, `vault-${stamp}.json`);
    showToast('已导出 vault.json 索引');
  }, [manifest, showToast]);

  const importBackupFile = useCallback(
    async (file: File, mode: 'merge' | 'replace' = 'merge') => {
      setSyncState((s) => ({ ...s, busy: true, error: null }));
      try {
        const { manifest: incoming, blobs } = await importVaultBackupFile(file);
        for (const [id, blob] of blobs.entries()) {
          await saveBlobToIdb(id, blob);
          registerBlobUrl(id, blob);
        }
        const next =
          mode === 'replace'
            ? incoming
            : mergeVaults(
                manifest.isSample
                  ? { ...incoming, faces: [], skills: [], scripts: [], pairings: [] }
                  : manifest,
                incoming
              );
        await persistManifest({ ...next, isSample: false });
        setSyncState((s) => ({
          ...s,
          mode: dirHandleRef.current ? 'directory' : 'browser',
          busy: false,
          lastSyncedAt: new Date().toISOString(),
        }));
        showToast('备份已恢复到当前画廊');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '导入备份失败';
        setSyncState((s) => ({ ...s, busy: false, error: msg }));
        showToast(msg, 'error');
      }
    },
    [manifest, persistManifest, registerBlobUrl, showToast]
  );

  const loadSampleVault = useCallback(async () => {
    const seed = createSeedVault();
    await persistManifest(seed);
    await hydrateImageUrls(seed);
    setSyncState((s) => ({
      ...s,
      mode: dirHandleRef.current ? 'directory' : 'sample',
      lastSyncedAt: seed.updatedAt,
    }));
    showToast('已载入示例资产');
  }, [hydrateImageUrls, persistManifest, showToast]);

  const clearAllAssets = useCallback(async () => {
    await clearBlobsInIdb();
    for (const url of objectUrlsRef.current.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current.clear();
    setImageUrls({});
    setImageSizes({});
    const empty: VaultManifest = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      isSample: false,
      skillCategories: [...DEFAULT_SKILL_CATEGORIES],
      faces: [],
      skills: [],
      scripts: [],
      pairings: [],
    };
    await persistManifest(empty);
    setSyncState((s) => ({
      ...s,
      mode: dirHandleRef.current ? 'directory' : 'browser',
      lastSyncedAt: empty.updatedAt,
    }));
    showToast('已清空当前画廊');
  }, [persistManifest, showToast]);

  // ---------------- Faces CRUD ----------------

  // Helper: pick existing subfolder if any, otherwise derive clean folder slug from asset name
  const resolveFolderSlug = useCallback((images: FaceImage[], name: string): string => {
    for (const img of images) {
      const { dir: subDir } = splitFilePath(img.fileName);
      if (subDir) {
        return subDir.replace(/\/+$/, '');
      }
    }
    return sanitizeFileName(name, `group_${Date.now().toString(36)}`);
  }, []);

  // Helper: move any root-level images of a multi-image card into faces/<folderSlug>/
  const moveImagesIntoFolder = useCallback(
    async (
      images: FaceImage[],
      folderSlug: string,
      excludeFaceId: string,
      dir: FileSystemDirectoryHandleLike | null,
      canWriteDir: boolean
    ): Promise<{ movedImages: FaceImage[]; takenPaths: Set<string>; movedAny: boolean }> => {
      const takenPaths = new Set<string>();
      for (const f of manifest.faces) {
        if (f.id === excludeFaceId) continue;
        for (const other of f.images) {
          takenPaths.add(other.fileName.replace(/\\/g, '/').toLowerCase());
        }
      }

      let movedAny = false;
      const movedImages: FaceImage[] = [];
      for (const img of images) {
        const { dir: existingDir, stem, ext } = splitFilePath(img.fileName);
        const normalizedOld = img.fileName.replace(/\\/g, '/');
        const targetPrefix = `${folderSlug}/`;
        if (existingDir === targetPrefix) {
          takenPaths.add(normalizedOld.toLowerCase());
          movedImages.push(img);
          continue;
        }

        let nextFileName = `${folderSlug}/${stem}${ext}`;
        let counter = 2;
        while (takenPaths.has(nextFileName.toLowerCase())) {
          nextFileName = `${folderSlug}/${stem}_${counter}${ext}`;
          counter += 1;
        }

        if (canWriteDir && dir && normalizedOld !== nextFileName) {
          try {
            const blob = await getBlobForImage(img);
            if (blob) {
              await writeImageToDirectory(dir, nextFileName, blob);
              await removeImageFromDirectory(dir, img.fileName);
              takenPaths.add(nextFileName.toLowerCase());
              movedAny = true;
              movedImages.push({
                ...img,
                fileName: nextFileName,
                source: 'fs',
              });
              continue;
            }
            // Could not read original blob — keep existing path untouched
            takenPaths.add(normalizedOld.toLowerCase());
            movedImages.push(img);
            continue;
          } catch {
            takenPaths.add(normalizedOld.toLowerCase());
            movedImages.push(img);
            continue;
          }
        }

        takenPaths.add(nextFileName.toLowerCase());
        movedAny = true;
        movedImages.push({
          ...img,
          fileName: nextFileName,
        });
      }

      return { movedImages, takenPaths, movedAny };
    },
    [getBlobForImage, manifest.faces]
  );

  const saveFace = useCallback(
    async (input: SaveFaceInput): Promise<FaceAsset> => {
      const now = new Date().toISOString();
      const faceId = input.id || uid('face');
      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;

      // Remove deleted images
      if (input.removedImages?.length) {
        for (const rem of input.removedImages) {
          await deleteBlobFromIdb(rem.id);
          revokeBlobUrl(rem.id);
          if (canWriteDir && dir) {
            await removeImageFromDirectory(dir, rem.fileName);
          }
        }
      }

      const totalCount = input.existingImages.length + input.newFiles.length;
      const hasExistingFolder = input.existingImages.some((i) => Boolean(splitFilePath(i.fileName).dir));
      const shouldUseFolder = totalCount >= 2 || hasExistingFolder;
      const folderSlug = shouldUseFolder
        ? resolveFolderSlug(input.existingImages, input.name)
        : '';

      let preparedExisting = input.existingImages;
      const takenPaths = new Set<string>();
      for (const f of manifest.faces) {
        if (f.id === faceId) continue;
        for (const other of f.images) {
          takenPaths.add(other.fileName.replace(/\\/g, '/').toLowerCase());
        }
      }

      if (shouldUseFolder && input.existingImages.length > 0) {
        const res = await moveImagesIntoFolder(
          input.existingImages,
          folderSlug,
          faceId,
          dir,
          canWriteDir
        );
        preparedExisting = res.movedImages;
        for (const p of res.takenPaths) takenPaths.add(p);
      }

      const uploadedImages: FaceImage[] = [];
      const baseSlug = sanitizeFileName(input.name, 'ref');
      for (let i = 0; i < input.newFiles.length; i++) {
        const { file, label, isCover } = input.newFiles[i];
        const imgId = uid('img');
        const ext = getExtension(file.name, 'jpg');
        const fileStem = `${baseSlug}_${Date.now().toString(36)}_${i + 1}`;
        let fileName = shouldUseFolder
          ? `${folderSlug}/${fileStem}.${ext}`
          : `${fileStem}.${ext}`;
        let counter = 2;
        while (takenPaths.has(fileName.toLowerCase())) {
          fileName = shouldUseFolder
            ? `${folderSlug}/${fileStem}_${counter}.${ext}`
            : `${fileStem}_${counter}.${ext}`;
          counter += 1;
        }
        takenPaths.add(fileName.toLowerCase());

        await saveBlobToIdb(imgId, file);
        registerBlobUrl(imgId, file);
        if (canWriteDir && dir) {
          await writeImageToDirectory(dir, fileName, file);
        }
        uploadedImages.push({
          id: imgId,
          fileName,
          label: label.trim() || `参考图 ${preparedExisting.length + i + 1}`,
          isCover,
          sizeBytes: file.size,
          source: canWriteDir ? 'fs' : 'blob',
          addedAt: now,
        });
      }

      const combinedImages = [...preparedExisting, ...uploadedImages];
      // Ensure exactly one cover if images exist
      if (combinedImages.length > 0 && !combinedImages.some((img) => img.isCover)) {
        combinedImages[0] = { ...combinedImages[0], isCover: true };
      }

      const existing = manifest.faces.find((f) => f.id === faceId);
      const nextFace: FaceAsset = {
        id: faceId,
        name: input.name.trim(),
        category: input.category || existing?.category || 'character',
        model: input.model,
        tags: input.tags,
        notes: input.notes.trim(),
        favorite: input.favorite,
        images: combinedImages,
        params: input.params,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const nextFaces = existing
        ? manifest.faces.map((f) => (f.id === faceId ? nextFace : f))
        : [nextFace, ...manifest.faces];

      await persistManifest({
        ...manifest,
        isSample: false,
        faces: nextFaces,
      });

      showToast(existing ? `已更新「${nextFace.name}」` : `已添加「${nextFace.name}」`);
      return nextFace;
    },
    [manifest, moveImagesIntoFolder, persistManifest, registerBlobUrl, resolveFolderSlug, revokeBlobUrl, showToast]
  );

  const addRefImageToFace = useCallback(
    async (faceId: string, files: File[]) => {
      const target = manifest.faces.find((f) => f.id === faceId);
      if (!target || files.length === 0) return;
      const now = new Date().toISOString();
      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;

      const totalCount = target.images.length + files.length;
      const hasExistingFolder = target.images.some((i) => Boolean(splitFilePath(i.fileName).dir));
      const shouldUseFolder = totalCount >= 2 || hasExistingFolder;
      const folderSlug = shouldUseFolder ? resolveFolderSlug(target.images, target.name) : '';

      let preparedExisting = target.images;
      const takenPaths = new Set<string>();
      for (const f of manifest.faces) {
        if (f.id === faceId) continue;
        for (const other of f.images) {
          takenPaths.add(other.fileName.replace(/\\/g, '/').toLowerCase());
        }
      }

      if (shouldUseFolder && target.images.length > 0) {
        const res = await moveImagesIntoFolder(
          target.images,
          folderSlug,
          faceId,
          dir,
          canWriteDir
        );
        preparedExisting = res.movedImages;
        for (const p of res.takenPaths) takenPaths.add(p);
      }

      const added: FaceImage[] = [];
      const baseSlug = sanitizeFileName(target.name, 'ref');
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const imgId = uid('img');
        const ext = getExtension(file.name, 'jpg');
        const origStem = sanitizeFileName(file.name.replace(/\.[^.]+$/, ''), '');
        const fileStem = origStem && origStem.length >= 2 ? origStem : `${baseSlug}_${Date.now().toString(36)}_${i + 1}`;
        let fileName = shouldUseFolder
          ? `${folderSlug}/${fileStem}.${ext}`
          : `${fileStem}.${ext}`;
        let counter = 2;
        while (takenPaths.has(fileName.toLowerCase())) {
          fileName = shouldUseFolder
            ? `${folderSlug}/${fileStem}_${counter}.${ext}`
            : `${fileStem}_${counter}.${ext}`;
          counter += 1;
        }
        takenPaths.add(fileName.toLowerCase());

        await saveBlobToIdb(imgId, file);
        registerBlobUrl(imgId, file);
        if (canWriteDir && dir) {
          await writeImageToDirectory(dir, fileName, file);
        }
        added.push({
          id: imgId,
          fileName,
          label: file.name.replace(/\.[^.]+$/, '') || `参考图 ${preparedExisting.length + i + 1}`,
          isCover: preparedExisting.length === 0 && i === 0,
          sizeBytes: file.size,
          source: canWriteDir ? 'fs' : 'blob',
          addedAt: now,
        });
      }

      const nextFaces = manifest.faces.map((f) =>
        f.id === faceId
          ? { ...f, images: [...preparedExisting, ...added], updatedAt: now }
          : f
      );
      await persistManifest({ ...manifest, isSample: false, faces: nextFaces });
      showToast(
        shouldUseFolder && canWriteDir
          ? `已新增 ${added.length} 张参考图并归入「faces/${folderSlug}/」`
          : shouldUseFolder
            ? `已新增 ${added.length} 张参考图（归组于「${folderSlug}/」）`
            : `已新增 ${added.length} 张参考图`
      );
    },
    [manifest, moveImagesIntoFolder, persistManifest, registerBlobUrl, resolveFolderSlug, showToast]
  );

  const setFaceCoverImage = useCallback(
    async (faceId: string, imageId: string) => {
      const now = new Date().toISOString();
      const nextFaces = manifest.faces.map((f) =>
        f.id === faceId
          ? {
              ...f,
              images: f.images.map((img) => ({ ...img, isCover: img.id === imageId })),
              updatedAt: now,
            }
          : f
      );
      await persistManifest({ ...manifest, isSample: false, faces: nextFaces });
      showToast('已设为封面图');
    },
    [manifest, persistManifest, showToast]
  );

  const removeFaceImage = useCallback(
    async (faceId: string, imageId: string) => {
      const target = manifest.faces.find((f) => f.id === faceId);
      const rem = target?.images.find((i) => i.id === imageId);
      if (!target || !rem) return;
      await deleteBlobFromIdb(rem.id);
      revokeBlobUrl(rem.id);
      const dir = dirHandleRef.current;
      if (dir && (await verifyDirPermission(dir, false).catch(() => false))) {
        await removeImageFromDirectory(dir, rem.fileName);
      }
      let nextImages = target.images.filter((i) => i.id !== imageId);
      if (nextImages.length > 0 && !nextImages.some((i) => i.isCover)) {
        nextImages = [{ ...nextImages[0], isCover: true }, ...nextImages.slice(1)];
      }
      const nextFaces = manifest.faces.map((f) =>
        f.id === faceId ? { ...f, images: nextImages, updatedAt: new Date().toISOString() } : f
      );
      await persistManifest({ ...manifest, isSample: false, faces: nextFaces });
      showToast('已移除参考图');
    },
    [manifest, persistManifest, revokeBlobUrl, showToast]
  );

  const toggleFaceFavorite = useCallback(
    async (faceId: string) => {
      const nextFaces = manifest.faces.map((f) =>
        f.id === faceId ? { ...f, favorite: !f.favorite, updatedAt: new Date().toISOString() } : f
      );
      await persistManifest({ ...manifest, faces: nextFaces });
    },
    [manifest, persistManifest]
  );

  const deleteFace = useCallback(
    async (faceId: string) => {
      const target = manifest.faces.find((f) => f.id === faceId);
      if (!target) return;
      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;
      for (const img of target.images) {
        await deleteBlobFromIdb(img.id);
        revokeBlobUrl(img.id);
        if (canWriteDir && dir) {
          await removeImageFromDirectory(dir, img.fileName);
        }
      }
      const nextFaces = manifest.faces.filter((f) => f.id !== faceId);
      const nextPairings = manifest.pairings.filter((p) => p.faceId !== faceId);
      await persistManifest({
        ...manifest,
        isSample: false,
        faces: nextFaces,
        pairings: nextPairings,
      });
      showToast(`已删除「${target.name}」`);
    },
    [manifest, persistManifest, revokeBlobUrl, showToast]
  );

  const mergeFacesIntoFolder = useCallback(
    async (faceIds: string[], rawFolderName: string): Promise<FaceAsset | null> => {
      const uniqueIds = Array.from(new Set(faceIds));
      const targets = uniqueIds
        .map((id) => manifest.faces.find((f) => f.id === id))
        .filter((f): f is FaceAsset => Boolean(f));
      if (targets.length < 2) {
        showToast('请至少选择 2 张资产卡片进行合并', 'error');
        return null;
      }

      const displayName = rawFolderName.trim() || targets[0].name;
      const folderSlug = sanitizeFileName(displayName, `group_${Date.now().toString(36)}`);
      const primary = targets.find((f) => f.favorite) || targets[0];
      const now = new Date().toISOString();

      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;

      // Track existing paths across OTHER faces to avoid accidental collision
      const selectedSet = new Set(targets.map((t) => t.id));
      const takenPaths = new Set<string>();
      for (const f of manifest.faces) {
        if (selectedSet.has(f.id)) continue;
        for (const img of f.images) {
          takenPaths.add(img.fileName.replace(/\\/g, '/').toLowerCase());
        }
      }

      const mergedImages: FaceImage[] = [];
      for (const face of targets) {
        for (const img of face.images) {
          const { stem, ext } = splitFilePath(img.fileName);
          let nextFileName = `${folderSlug}/${stem}${ext}`;
          let counter = 2;
          while (takenPaths.has(nextFileName.toLowerCase())) {
            nextFileName = `${folderSlug}/${stem}_${counter}${ext}`;
            counter += 1;
          }
          takenPaths.add(nextFileName.toLowerCase());

          const oldNormalized = img.fileName.replace(/\\/g, '/');
          if (canWriteDir && dir && oldNormalized !== nextFileName) {
            try {
              const blob = await getBlobForImage(img);
              if (blob) {
                await writeImageToDirectory(dir, nextFileName, blob);
                await removeImageFromDirectory(dir, img.fileName);
              }
            } catch {
              // keep original path if disk move fails
              nextFileName = img.fileName;
            }
          }

          mergedImages.push({
            ...img,
            fileName: nextFileName,
            label: img.label || face.name,
            isCover: mergedImages.length === 0,
            source: canWriteDir ? 'fs' : img.source,
          });
        }
      }

      const mergedTags = Array.from(
        new Set(targets.flatMap((t) => t.tags).filter(Boolean))
      );
      const mergedNotes = Array.from(
        new Set(targets.map((t) => t.notes.trim()).filter(Boolean))
      ).join('\n');

      const mergedFace: FaceAsset = {
        ...primary,
        name: displayName,
        tags: mergedTags,
        notes: mergedNotes,
        favorite: targets.some((t) => t.favorite),
        images: mergedImages,
        updatedAt: now,
      };

      const nextFaces = [
        mergedFace,
        ...manifest.faces.filter((f) => !selectedSet.has(f.id)),
      ];

      // Redirect any pairings from merged secondary faces to primary.id
      const nextPairings = manifest.pairings.map((p) =>
        selectedSet.has(p.faceId) && p.faceId !== primary.id
          ? { ...p, faceId: primary.id, updatedAt: now }
          : p
      );

      await persistManifest({
        ...manifest,
        isSample: false,
        faces: nextFaces,
        pairings: nextPairings,
      });

      showToast(
        canWriteDir
          ? `已合并 ${targets.length} 项到「faces/${folderSlug}/」（共 ${mergedImages.length} 张）`
          : `已合并为一个分组「${displayName}」（共 ${mergedImages.length} 张）`
      );
      return mergedFace;
    },
    [getBlobForImage, manifest, persistManifest, showToast]
  );

  const splitImageOutOfFace = useCallback(
    async (faceId: string, imageId: string): Promise<FaceAsset | null> => {
      const target = manifest.faces.find((f) => f.id === faceId);
      const img = target?.images.find((i) => i.id === imageId);
      if (!target || !img || target.images.length <= 1) return null;

      const now = new Date().toISOString();
      const { dir: oldDir, stem, ext } = splitFilePath(img.fileName);
      const takenPaths = new Set<string>();
      for (const f of manifest.faces) {
        for (const other of f.images) {
          if (other.id !== img.id) {
            takenPaths.add(other.fileName.replace(/\\/g, '/').toLowerCase());
          }
        }
      }

      let nextFileName = oldDir ? `${stem}${ext}` : img.fileName;
      if (oldDir) {
        let counter = 2;
        while (takenPaths.has(nextFileName.toLowerCase())) {
          nextFileName = `${stem}_${counter}${ext}`;
          counter += 1;
        }
      }

      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;
      if (canWriteDir && dir && nextFileName !== img.fileName) {
        try {
          const blob = await getBlobForImage(img);
          if (blob) {
            await writeImageToDirectory(dir, nextFileName, blob);
            await removeImageFromDirectory(dir, img.fileName);
          }
        } catch {
          nextFileName = img.fileName;
        }
      }

      const standaloneFace: FaceAsset = {
        id: uid('face'),
        name: img.label || stem.replace(/[_-]+/g, ' ').trim() || target.name,
        category: target.category || 'character',
        model: target.model,
        tags: [...target.tags],
        notes: '',
        favorite: false,
        images: [
          {
            ...img,
            fileName: nextFileName,
            isCover: true,
            source: canWriteDir ? 'fs' : img.source,
          },
        ],
        params: { ...target.params },
        createdAt: now,
        updatedAt: now,
      };

      let remaining = target.images.filter((i) => i.id !== imageId);
      if (!remaining.some((i) => i.isCover)) {
        remaining = [{ ...remaining[0], isCover: true }, ...remaining.slice(1)];
      }

      const nextFaces = [
        standaloneFace,
        ...manifest.faces.map((f) =>
          f.id === faceId ? { ...f, images: remaining, updatedAt: now } : f
        ),
      ];

      await persistManifest({ ...manifest, isSample: false, faces: nextFaces });
      showToast(`已拆分出独立卡片「${standaloneFace.name}」`);
      return standaloneFace;
    },
    [getBlobForImage, manifest, persistManifest, showToast]
  );

  const copyFaceImage = useCallback(
    async (img: FaceImage): Promise<boolean> => {
      const blob = await getBlobForImage(img);
      if (!blob) {
        showToast('未读取到图片文件', 'error');
        return false;
      }
      const ok = await copyImageBlobToClipboard(blob);
      if (ok) {
        showToast('已复制图片，可直接 Ctrl+V 粘贴到其他应用');
      } else {
        showToast('当前浏览器不支持直接复制图片，请直接拖拽或保存文件', 'error');
      }
      return ok;
    },
    [getBlobForImage, showToast]
  );

  // ---------------- Skills CRUD ----------------

  const saveSkill = useCallback(
    async (
      input: Omit<SkillAsset, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<SkillAsset> => {
      const now = new Date().toISOString();
      const skillId = input.id || uid('skill');
      const existing = manifest.skills.find((s) => s.id === skillId);
      const nextSkill: SkillAsset = {
        id: skillId,
        fileName: input.fileName || existing?.fileName,
        name: input.name.trim(),
        category: input.category.trim() || '工作流模板',
        model: input.model,
        tags: input.tags,
        content: input.content,
        notes: input.notes.trim(),
        favorite: input.favorite,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const nextSkills = existing
        ? manifest.skills.map((s) => (s.id === skillId ? nextSkill : s))
        : [nextSkill, ...manifest.skills];
      const nextCategories = manifest.skillCategories.includes(nextSkill.category)
        ? manifest.skillCategories
        : [...manifest.skillCategories, nextSkill.category];

      const dir = dirHandleRef.current;
      if (dir && (await verifyDirPermission(dir, false).catch(() => false))) {
        await writeSkillToDirectory(dir, nextSkill).catch(() => {});
      }

      await persistManifest({
        ...manifest,
        isSample: false,
        skillCategories: nextCategories,
        skills: nextSkills,
      });
      showToast(existing ? `已保存「${nextSkill.name}」` : `已创建「${nextSkill.name}」`);
      return nextSkill;
    },
    [manifest, persistManifest, showToast]
  );

  const toggleSkillFavorite = useCallback(
    async (skillId: string) => {
      const nextSkills = manifest.skills.map((s) =>
        s.id === skillId ? { ...s, favorite: !s.favorite, updatedAt: new Date().toISOString() } : s
      );
      await persistManifest({ ...manifest, skills: nextSkills });
    },
    [manifest, persistManifest]
  );

  const deleteSkill = useCallback(
    async (skillId: string) => {
      const target = manifest.skills.find((s) => s.id === skillId);
      if (!target) return;
      const dir = dirHandleRef.current;
      if (dir && (await verifyDirPermission(dir, false).catch(() => false))) {
        await removeSkillFromDirectory(dir, getSkillFileName(target)).catch(() => {});
      }
      const nextSkills = manifest.skills.filter((s) => s.id !== skillId);
      const nextPairings = manifest.pairings
        .map((p) => ({
          ...p,
          skillIds: p.skillIds.filter((id) => id !== skillId),
        }))
        .filter((p) => p.skillIds.length > 0);
      await persistManifest({
        ...manifest,
        isSample: false,
        skills: nextSkills,
        pairings: nextPairings,
      });
      showToast(`已删除「${target.name}」`);
    },
    [manifest, persistManifest, showToast]
  );

  const renameFaceImageFile = useCallback(
    async (faceId: string, imageId: string, rawNewStem: string): Promise<boolean> => {
      const face = manifest.faces.find((f) => f.id === faceId);
      const img = face?.images.find((i) => i.id === imageId);
      if (!face || !img) return false;

      const { dir: subDir, stem: oldStem, ext } = splitFilePath(img.fileName);
      const cleanedStem = sanitizeFileName(rawNewStem, '');
      if (!cleanedStem) {
        showToast('文件名不能为空或仅包含非法字符', 'error');
        return false;
      }
      if (cleanedStem === oldStem) {
        return true;
      }

      const nextFileName = `${subDir}${cleanedStem}${ext}`;
      const conflict = manifest.faces.some((f) =>
        f.images.some(
          (other) =>
            other.id !== img.id &&
            other.fileName.replace(/\\/g, '/').toLowerCase() === nextFileName.toLowerCase()
        )
      );
      if (conflict) {
        showToast(`已存在同名文件「${nextFileName}」`, 'error');
        return false;
      }

      const dirHandle = dirHandleRef.current;
      const canWriteDir = dirHandle
        ? await verifyDirPermission(dirHandle, false).catch(() => false)
        : false;

      if (canWriteDir && dirHandle) {
        try {
          const blob = await getBlobForImage(img);
          if (!blob) {
            showToast('未读取到原图片文件，重命名已取消', 'error');
            return false;
          }
          await writeImageToDirectory(dirHandle, nextFileName, blob);
          await removeImageFromDirectory(dirHandle, img.fileName);
        } catch {
          showToast('修改本地图片文件名失败', 'error');
          return false;
        }
      }

      const now = new Date().toISOString();
      const nextFaces = manifest.faces.map((f) =>
        f.id === faceId
          ? {
              ...f,
              images: f.images.map((i) =>
                i.id === imageId ? { ...i, fileName: nextFileName } : i
              ),
              updatedAt: now,
            }
          : f
      );

      await persistManifest({ ...manifest, isSample: false, faces: nextFaces });
      showToast(
        canWriteDir
          ? `已重命名本地文件为「${nextFileName}」`
          : `已修改文件名为「${nextFileName}」`
      );
      return true;
    },
    [getBlobForImage, manifest, persistManifest, showToast]
  );

  const renameSkillFile = useCallback(
    async (skillId: string, rawNewStem: string): Promise<boolean> => {
      const skill = manifest.skills.find((s) => s.id === skillId);
      if (!skill) return false;

      const oldFileName = getSkillFileName(skill);
      const { stem: oldStem, ext } = splitFilePath(oldFileName);
      const safeExt = ext || '.md';
      const cleanedStem = sanitizeFileName(rawNewStem, '');
      if (!cleanedStem) {
        showToast('文件名不能为空或仅包含非法字符', 'error');
        return false;
      }
      if (cleanedStem === oldStem) {
        return true;
      }

      const nextFileName = `${cleanedStem}${safeExt}`;
      const conflict = manifest.skills.some(
        (other) =>
          other.id !== skill.id &&
          getSkillFileName(other).toLowerCase() === nextFileName.toLowerCase()
      );
      if (conflict) {
        showToast(`已存在同名 Skill 文件「${nextFileName}」`, 'error');
        return false;
      }

      const nextSkill: SkillAsset = {
        ...skill,
        fileName: nextFileName,
        updatedAt: new Date().toISOString(),
      };

      const dirHandle = dirHandleRef.current;
      const canWriteDir = dirHandle
        ? await verifyDirPermission(dirHandle, false).catch(() => false)
        : false;

      if (canWriteDir && dirHandle) {
        try {
          await writeSkillToDirectory(dirHandle, nextSkill);
          await removeSkillFromDirectory(dirHandle, oldFileName);
        } catch {
          showToast('修改本地 Skill 文件名失败', 'error');
          return false;
        }
      }

      const nextSkills = manifest.skills.map((s) => (s.id === skillId ? nextSkill : s));
      await persistManifest({ ...manifest, isSample: false, skills: nextSkills });
      showToast(
        canWriteDir
          ? `已重命名本地文件为「${nextFileName}」`
          : `已修改文件名为「${nextFileName}」`
      );
      return true;
    },
    [manifest, persistManifest, showToast]
  );

  const addSkillCategory = useCallback(
    async (categoryName: string) => {
      const clean = categoryName.trim();
      if (!clean) return;
      if (manifest.skillCategories.includes(clean)) {
        showToast('该分类已存在');
        return;
      }
      await persistManifest({
        ...manifest,
        skillCategories: [...manifest.skillCategories, clean],
      });
      showToast(`已新增分类「${clean}」`);
    },
    [manifest, persistManifest, showToast]
  );

  const removeSkillCategory = useCallback(
    async (categoryName: string) => {
      const usedCount = manifest.skills.filter((s) => s.category === categoryName).length;
      if (usedCount > 0) {
        showToast(`还有 ${usedCount} 条 Skill 使用该分类，请先调整归类`, 'error');
        return;
      }
      await persistManifest({
        ...manifest,
        skillCategories: manifest.skillCategories.filter((c) => c !== categoryName),
      });
      showToast(`已移除分类「${categoryName}」`);
    },
    [manifest, persistManifest, showToast]
  );

  // ---------------- Scripts (Prompt / Storyboard MD) CRUD ----------------

  const saveScript = useCallback(
    async (input: {
      id?: string;
      fileName?: string;
      title?: string;
      content: string;
      notes?: string;
      favorite?: boolean;
    }): Promise<ScriptAsset> => {
      const now = new Date().toISOString();
      const existingList = manifest.scripts || [];
      const scriptId = input.id || uid('script');
      const existing = existingList.find((s) => s.id === scriptId);

      // Ensure unique .md/.txt filename when creating
      let targetFileName = existing ? getScriptFileName(existing) : '';
      if (input.fileName && input.fileName.trim()) {
        const { stem, ext } = splitFilePath(input.fileName.trim());
        const cleanStem = sanitizeFileName(stem, 'script');
        const safeExt = /\.(md|markdown|txt)$/i.test(ext) ? ext.toLowerCase() : '.md';
        targetFileName = `${cleanStem}${safeExt}`;
      } else if (!targetFileName) {
        const autoStem = sanitizeFileName(
          input.title?.trim() || deriveScriptTitle(input.content, 'script'),
          `script_${Date.now().toString(36)}`
        );
        targetFileName = `${autoStem}.md`;
      }

      if (!existing) {
        const taken = new Set(existingList.map((s) => getScriptFileName(s).toLowerCase()));
        if (taken.has(targetFileName.toLowerCase())) {
          const { stem, ext } = splitFilePath(targetFileName);
          let n = 2;
          while (taken.has(`${stem}_${n}${ext || '.md'}`.toLowerCase())) {
            n += 1;
          }
          targetFileName = `${stem}_${n}${ext || '.md'}`;
        }
      }

      const nextTitle =
        input.title?.trim() || deriveScriptTitle(input.content, targetFileName);
      const nextNotes =
        input.notes !== undefined ? input.notes.trim() : existing?.notes || '';

      const nextScript: ScriptAsset = {
        id: scriptId,
        fileName: targetFileName,
        title: nextTitle,
        content: input.content,
        ...(nextNotes ? { notes: nextNotes } : {}),
        favorite: input.favorite ?? existing?.favorite ?? false,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };

      const oldFileName = existing ? getScriptFileName(existing) : null;
      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;
      if (canWriteDir && dir) {
        await writeScriptToDirectory(dir, nextScript).catch(() => {});
        if (oldFileName && oldFileName.toLowerCase() !== nextScript.fileName.toLowerCase()) {
          await removeScriptFromDirectory(dir, oldFileName).catch(() => {});
        }
      }

      const nextScripts = existing
        ? existingList.map((s) => (s.id === scriptId ? nextScript : s))
        : [nextScript, ...existingList];

      await persistManifest({
        ...manifest,
        isSample: false,
        scripts: nextScripts,
      });
      showToast(
        existing
          ? `已保存「${nextScript.fileName}」`
          : canWriteDir
            ? `已新建本地文件「scripts/${nextScript.fileName}」`
            : `已新建「${nextScript.fileName}」`
      );
      return nextScript;
    },
    [manifest, persistManifest, showToast]
  );

  const renameScriptFile = useCallback(
    async (scriptId: string, rawNewStem: string): Promise<boolean> => {
      const existingList = manifest.scripts || [];
      const script = existingList.find((s) => s.id === scriptId);
      if (!script) return false;

      const oldFileName = getScriptFileName(script);
      const { stem: oldStem, ext } = splitFilePath(oldFileName);
      const safeExt = ext || '.md';
      const cleanedStem = sanitizeFileName(rawNewStem, '');
      if (!cleanedStem) {
        showToast('文件名不能为空或仅包含非法字符', 'error');
        return false;
      }
      if (cleanedStem === oldStem) {
        return true;
      }

      const nextFileName = `${cleanedStem}${safeExt}`;
      const conflict = existingList.some(
        (other) =>
          other.id !== script.id &&
          getScriptFileName(other).toLowerCase() === nextFileName.toLowerCase()
      );
      if (conflict) {
        showToast(`已存在同名文档「${nextFileName}」`, 'error');
        return false;
      }

      const nextScript: ScriptAsset = {
        ...script,
        fileName: nextFileName,
        updatedAt: new Date().toISOString(),
      };

      const dirHandle = dirHandleRef.current;
      const canWriteDir = dirHandle
        ? await verifyDirPermission(dirHandle, false).catch(() => false)
        : false;
      if (canWriteDir && dirHandle) {
        try {
          await writeScriptToDirectory(dirHandle, nextScript);
          await removeScriptFromDirectory(dirHandle, oldFileName);
        } catch {
          showToast('修改本地文档文件名失败', 'error');
          return false;
        }
      }

      const nextScripts = existingList.map((s) => (s.id === scriptId ? nextScript : s));
      await persistManifest({ ...manifest, isSample: false, scripts: nextScripts });
      showToast(
        canWriteDir
          ? `已重命名本地文件为「${nextFileName}」`
          : `已修改文件名为「${nextFileName}」`
      );
      return true;
    },
    [manifest, persistManifest, showToast]
  );

  const toggleScriptFavorite = useCallback(
    async (scriptId: string) => {
      const existingList = manifest.scripts || [];
      const nextScripts = existingList.map((s) =>
        s.id === scriptId
          ? { ...s, favorite: !s.favorite, updatedAt: new Date().toISOString() }
          : s
      );
      await persistManifest({ ...manifest, scripts: nextScripts });
    },
    [manifest, persistManifest]
  );

  const deleteScript = useCallback(
    async (scriptId: string) => {
      const existingList = manifest.scripts || [];
      const target = existingList.find((s) => s.id === scriptId);
      if (!target) return;
      const dir = dirHandleRef.current;
      if (dir && (await verifyDirPermission(dir, false).catch(() => false))) {
        await removeScriptFromDirectory(dir, getScriptFileName(target)).catch(() => {});
      }
      const nextScripts = existingList.filter((s) => s.id !== scriptId);
      await persistManifest({ ...manifest, isSample: false, scripts: nextScripts });
      showToast(`已删除「${target.fileName}」`);
    },
    [manifest, persistManifest, showToast]
  );

  const importScriptFiles = useCallback(
    async (files: File[]): Promise<number> => {
      const valid = files.filter((f) => isSkillFileName(f.name) || f.name.toLowerCase().endsWith('.md') || f.name.toLowerCase().endsWith('.txt'));
      if (valid.length === 0) {
        showToast('请选择 .md 或 .txt 文档', 'error');
        return 0;
      }

      const now = new Date().toISOString();
      const existingList = manifest.isSample ? [] : manifest.scripts || [];
      const taken = new Set(existingList.map((s) => getScriptFileName(s).toLowerCase()));
      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;

      const added: ScriptAsset[] = [];
      for (const file of valid) {
        const text = await file.text();
        let fileName = file.name;
        if (taken.has(fileName.toLowerCase())) {
          const { stem, ext } = splitFilePath(fileName);
          let n = 2;
          while (taken.has(`${stem}_${n}${ext || '.md'}`.toLowerCase())) {
            n += 1;
          }
          fileName = `${stem}_${n}${ext || '.md'}`;
        }
        taken.add(fileName.toLowerCase());

        const script: ScriptAsset = {
          id: uid('script'),
          fileName,
          title: deriveScriptTitle(text, fileName),
          content: text,
          favorite: false,
          createdAt: now,
          updatedAt: now,
        };
        if (canWriteDir && dir) {
          await writeScriptToDirectory(dir, script).catch(() => {});
        }
        added.push(script);
      }

      const nextBase = manifest.isSample
        ? { ...manifest, isSample: false, faces: [], skills: [], scripts: [], pairings: [] }
        : manifest;

      await persistManifest({
        ...nextBase,
        isSample: false,
        scripts: [...added, ...(nextBase.scripts || [])],
      });
      showToast(
        canWriteDir
          ? `已导入 ${added.length} 篇文档到 scripts/ 目录`
          : `已导入 ${added.length} 篇文档`
      );
      return added.length;
    },
    [manifest, persistManifest, showToast]
  );

  const downloadScriptFile = useCallback(
    (script: ScriptAsset) => {
      const fileName = getScriptFileName(script);
      const blob = new Blob([script.content], { type: 'text/markdown;charset=utf-8' });
      triggerDownloadBlob(blob, fileName);
      showToast(`已下载「${fileName}」`);
    },
    [showToast]
  );

  // ---------------- Pairings CRUD ----------------

  const savePairing = useCallback(
    async (
      input: Omit<PairingAsset, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
    ): Promise<PairingAsset> => {
      const now = new Date().toISOString();
      const pairId = input.id || uid('pair');
      const existing = manifest.pairings.find((p) => p.id === pairId);
      const nextPair: PairingAsset = {
        id: pairId,
        name: input.name.trim(),
        faceId: input.faceId,
        skillIds: Array.from(new Set(input.skillIds)),
        notes: input.notes.trim(),
        favorite: input.favorite,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const nextPairings = existing
        ? manifest.pairings.map((p) => (p.id === pairId ? nextPair : p))
        : [nextPair, ...manifest.pairings];
      await persistManifest({
        ...manifest,
        isSample: false,
        pairings: nextPairings,
      });
      showToast(existing ? '已更新配对组合' : '已收藏配对组合');
      return nextPair;
    },
    [manifest, persistManifest, showToast]
  );

  const togglePairingFavorite = useCallback(
    async (pairId: string) => {
      const nextPairings = manifest.pairings.map((p) =>
        p.id === pairId ? { ...p, favorite: !p.favorite, updatedAt: new Date().toISOString() } : p
      );
      await persistManifest({ ...manifest, pairings: nextPairings });
    },
    [manifest, persistManifest]
  );

  const deletePairing = useCallback(
    async (pairId: string) => {
      const nextPairings = manifest.pairings.filter((p) => p.id !== pairId);
      await persistManifest({ ...manifest, isSample: false, pairings: nextPairings });
      showToast('已删除配对组合');
    },
    [manifest, persistManifest, showToast]
  );

  const copyText = useCallback(
    async (text: string, label = '已复制到剪贴板') => {
      if (!text.trim()) {
        showToast('暂无可复制内容', 'error');
        return false;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        showToast(label);
      } else {
        showToast('复制失败，请手动选中复制', 'error');
      }
      return ok;
    },
    [showToast]
  );

  const quickImportDroppedFiles = useCallback(
    async (files: File[], preferScripts = false, defaultCategory: AssetCategory = 'character') => {
      if (files.length === 0) return { facesAdded: 0, skillsAdded: 0, scriptsAdded: 0 };

      // If user dropped a single .zip or vault.json backup, restore it cleanly
      const backupFile = files.find(
        (f) => f.name.toLowerCase().endsWith('.zip') || f.name.toLowerCase().endsWith('.json')
      );
      if (backupFile && files.length === 1) {
        await importBackupFile(backupFile, 'merge');
        return { facesAdded: 0, skillsAdded: 0, scriptsAdded: 0 };
      }

      const dir = dirHandleRef.current;
      const canWriteDir = dir ? await verifyDirPermission(dir, false).catch(() => false) : false;
      const now = new Date().toISOString();

      const addedFaces: FaceAsset[] = [];
      const addedSkills: SkillAsset[] = [];
      const addedScripts: ScriptAsset[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (isImageFileName(file.name) || file.type.startsWith('image/')) {
          const imgId = uid('img');
          const ext = getExtension(file.name, 'jpg');
          const stem = sanitizeFileName(file.name.replace(/\.[^.]+$/, ''), 'ref');
          const displayName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || file.name;
          const fileName = `${stem}_${Date.now().toString(36)}_${i + 1}.${ext}`;

          await saveBlobToIdb(imgId, file);
          registerBlobUrl(imgId, file);
          if (canWriteDir && dir) {
            await writeImageToDirectory(dir, fileName, file);
          }
          addedFaces.push(
            createFaceFromImageFile(
              fileName,
              imgId,
              displayName,
              canWriteDir ? 'fs' : 'blob',
              '拖入导入',
              file.size,
              defaultCategory
            )
          );
        } else if (isSkillFileName(file.name)) {
          const text = await file.text();
          if (preferScripts) {
            const script: ScriptAsset = {
              id: uid('script'),
              fileName: file.name,
              title: deriveScriptTitle(text, file.name),
              content: text,
              favorite: false,
              createdAt: now,
              updatedAt: now,
            };
            if (canWriteDir && dir) {
              await writeScriptToDirectory(dir, script).catch(() => {});
            }
            addedScripts.push(script);
          } else {
            const parsed = parseSkillFromMarkdown(text, file.name);
            const skill: SkillAsset = {
              id: parsed.id || uid('skill'),
              fileName: file.name,
              name: parsed.name,
              category: parsed.category || '工作流模板',
              model: parsed.model || '通用',
              tags: parsed.tags || [],
              content: parsed.content,
              notes: parsed.notes || '',
              favorite: Boolean(parsed.favorite),
              createdAt: parsed.updatedAt || now,
              updatedAt: parsed.updatedAt || now,
            };
            if (canWriteDir && dir) {
              await writeSkillToDirectory(dir, skill).catch(() => {});
            }
            addedSkills.push(skill);
          }
        }
      }

      if (addedFaces.length === 0 && addedSkills.length === 0 && addedScripts.length === 0) {
        showToast('未识别到可导入的图片、Markdown (.md/.txt) 或备份包', 'error');
        return { facesAdded: 0, skillsAdded: 0, scriptsAdded: 0 };
      }

      const nextBase = manifest.isSample
        ? { ...manifest, isSample: false, faces: [], skills: [], scripts: [], pairings: [] }
        : manifest;

      await persistManifest({
        ...nextBase,
        isSample: false,
        faces: [...addedFaces, ...nextBase.faces],
        skills: [...addedSkills, ...nextBase.skills],
        scripts: [...addedScripts, ...(nextBase.scripts || [])],
      });

      const parts: string[] = [];
      if (addedFaces.length > 0) parts.push(`${addedFaces.length} 张参考图`);
      if (addedSkills.length > 0) parts.push(`${addedSkills.length} 条 Skill`);
      if (addedScripts.length > 0) parts.push(`${addedScripts.length} 篇剧本`);
      showToast(
        canWriteDir
          ? `已导入并写入本地目录：${parts.join('、')}`
          : `已导入 ${parts.join('、')}`
      );
      return {
        facesAdded: addedFaces.length,
        skillsAdded: addedSkills.length,
        scriptsAdded: addedScripts.length,
      };
    },
    [importBackupFile, manifest, persistManifest, registerBlobUrl, showToast]
  );

  return {
    ready,
    manifest,
    syncState,
    toast,
    getImageUrl,
    getImageSize,
    copyText,
    showToast,
    connectDirectory,
    reconnectDirectory,
    refreshFromDirectory,
    pushCurrentToDirectory,
    disconnectDirectory,
    importFolderFiles,
    quickImportDroppedFiles,
    exportZipBackup,
    exportJsonIndex,
    importBackupFile,
    loadSampleVault,
    clearAllAssets,
    saveFace,
    addRefImageToFace,
    setFaceCoverImage,
    removeFaceImage,
    renameFaceImageFile,
    mergeFacesIntoFolder,
    splitImageOutOfFace,
    copyFaceImage,
    toggleFaceFavorite,
    deleteFace,
    saveSkill,
    renameSkillFile,
    toggleSkillFavorite,
    deleteSkill,
    addSkillCategory,
    removeSkillCategory,
    saveScript,
    renameScriptFile,
    toggleScriptFavorite,
    deleteScript,
    importScriptFiles,
    downloadScriptFile,
    savePairing,
    togglePairingFavorite,
    deletePairing,
  };
}
