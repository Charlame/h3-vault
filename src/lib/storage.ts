import JSZip from 'jszip';
import type {
  AssetCategory,
  FaceAsset,
  FaceImage,
  PairingAsset,
  ScriptAsset,
  SkillAsset,
  VaultManifest,
} from '../types/vault';
import { DEFAULT_SKILL_CATEGORIES } from '../data/seedVault';

// Minimal ambient types for File System Access API
export interface FileSystemDirectoryHandleLike {
  name: string;
  kind: 'directory';
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileSystemFileHandleLike>;
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileSystemDirectoryHandleLike>;
  removeEntry: (name: string, options?: { recursive?: boolean }) => Promise<void>;
  entries: () => AsyncIterable<[string, FileSystemFileHandleLike | FileSystemDirectoryHandleLike]>;
}

export interface FileSystemFileHandleLike {
  name: string;
  kind: 'file';
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: Blob | BufferSource | string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

const DB_NAME = 'h3_vault_db';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_BLOBS = 'blobs';
const KEY_MANIFEST = 'manifest';
const KEY_DIR_HANDLE = 'dir_handle';

const IMAGE_EXT_RE = /\.(png|jpe?g|webp|gif|avif)$/i;
const TEXT_EXT_RE = /\.(md|markdown|txt)$/i;

export const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = {
  character: '角色',
  scene: '场景',
  other: '其他',
};

export const ASSET_CATEGORY_OPTIONS: { id: AssetCategory; label: string }[] = [
  { id: 'character', label: '角色' },
  { id: 'scene', label: '场景' },
  { id: 'other', label: '其他' },
];

export function getAssetCategory(face: Pick<FaceAsset, 'category'>): AssetCategory {
  if (face.category === 'scene' || face.category === 'other' || face.category === 'character') {
    return face.category;
  }
  return 'character';
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function sanitizeFileName(input: string, fallback = 'asset'): string {
  const cleaned = input
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/\.+$/g, '')
    .slice(0, 64);
  return cleaned || fallback;
}

export function getExtension(fileName: string, fallback = 'jpg'): string {
  const match = /\.([a-zA-Z0-9]+)$/.exec(fileName);
  return match ? match[1].toLowerCase() : fallback;
}

export function formatFileSize(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return '';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb >= 100 ? Math.round(mb) : mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function getTextByteSize(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function deriveScriptTitle(content: string, fileName: string): string {
  const lines = content.split(/\r?\n/);
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const heading = /^#+\s*(.+)$/.exec(trimmed);
    const candidate = (heading ? heading[1] : trimmed).trim();
    if (candidate) {
      return candidate.length > 48 ? `${candidate.slice(0, 48)}…` : candidate;
    }
  }
  return fileName.replace(TEXT_EXT_RE, '').replace(/[_-]+/g, ' ').trim() || '未命名文档';
}

export function detectFsCapabilities(): {
  fsApiSupported: boolean;
  inSandboxedIframe: boolean;
} {
  const hasApi =
    typeof window !== 'undefined' &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      'function';
  let inIframe = false;
  try {
    inIframe = typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    inIframe = true;
  }
  return { fsApiSupported: hasApi, inSandboxedIframe: inIframe };
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function guessImageMime(fileName: string): string {
  const ext = getExtension(fileName, 'jpg');
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'avif') return 'image/avif';
  return 'image/jpeg';
}

export function prepareImageDragOut(
  dataTransfer: DataTransfer,
  rawUrl: string | undefined,
  fileName: string
): void {
  if (!rawUrl) return;
  const baseName = fileName.replace(/\\/g, '/').split('/').pop() || 'portrait.jpg';
  const mime = guessImageMime(baseName);
  let absoluteUrl = rawUrl;
  try {
    if (!rawUrl.startsWith('blob:') && !rawUrl.startsWith('data:')) {
      absoluteUrl = new URL(rawUrl, window.location.href).href;
    }
  } catch {
    // keep rawUrl
  }
  dataTransfer.effectAllowed = 'copy';
  try {
    dataTransfer.setData('DownloadURL', `${mime}:${baseName}:${absoluteUrl}`);
  } catch {
    // ignore if browser disallows DownloadURL
  }
  try {
    dataTransfer.setData('text/uri-list', absoluteUrl);
    dataTransfer.setData('text/plain', absoluteUrl);
  } catch {
    // ignore
  }
}

async function blobToPngBlob(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob;
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image decode failed'));
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (out) => (out ? resolve(out) : reject(new Error('PNG conversion failed'))),
        'image/png'
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function copyImageBlobToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    const pngBlob = await blobToPngBlob(blob);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
    return true;
  } catch {
    return false;
  }
}

export function formatCombinedPrompt(face: FaceAsset, skills: SkillAsset[]): string {
  const lines: string[] = [];
  if (face.params.prompt.trim()) {
    lines.push(face.params.prompt.trim());
  }
  for (const skill of skills) {
    if (skill.content.trim()) {
      const filled = skill.content
        .trim()
        .replace(/\{subject\}/gi, face.name.split('·')[0].trim() || face.name);
      lines.push(`\n# Skill: ${skill.name}\n${filled}`);
    }
  }
  if (face.params.negativePrompt.trim()) {
    lines.push(`\nNegative: ${face.params.negativePrompt.trim()}`);
  }
  const paramBits: string[] = [];
  if (face.params.modelVersion || face.model) {
    paramBits.push(`Model: ${face.params.modelVersion || face.model}`);
  }
  if (face.params.seed) paramBits.push(`Seed: ${face.params.seed}`);
  if (face.params.cfg) paramBits.push(`CFG: ${face.params.cfg}`);
  if (face.params.steps) paramBits.push(`Steps: ${face.params.steps}`);
  if (face.params.width && face.params.height) {
    paramBits.push(`Size: ${face.params.width}x${face.params.height}`);
  }
  if (face.params.sampler) paramBits.push(`Sampler: ${face.params.sampler}`);
  if (paramBits.length > 0) {
    lines.push(`\nParams: ${paramBits.join(' | ')}`);
  }
  return lines.join('\n').trim();
}

export function formatSkillToMarkdown(skill: SkillAsset): string {
  const tagsLine = skill.tags.join(', ');
  return [
    '---',
    `id: ${skill.id}`,
    `name: ${skill.name}`,
    `category: ${skill.category}`,
    `model: ${skill.model}`,
    `tags: [${tagsLine}]`,
    `favorite: ${skill.favorite}`,
    `updatedAt: ${skill.updatedAt}`,
    '---',
    '',
    skill.content.trim(),
    ...(skill.notes.trim() ? ['', '<!-- notes -->', skill.notes.trim()] : []),
    '',
  ].join('\n');
}

export function parseSkillFromMarkdown(
  raw: string,
  fileName: string
): Partial<SkillAsset> & { name: string; content: string } {
  const fallbackName = fileName.replace(TEXT_EXT_RE, '').replace(/[_-]+/g, ' ').trim() || '未命名 Skill';
  const fmMatch = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!fmMatch) {
    return {
      name: fallbackName,
      content: raw.trim(),
    };
  }
  const metaText = fmMatch[1];
  let body = fmMatch[2].trim();
  let notes = '';
  const notesSplit = body.split(/\r?\n<!--\s*notes\s*-->\r?\n/);
  if (notesSplit.length > 1) {
    body = notesSplit[0].trim();
    notes = notesSplit.slice(1).join('\n').trim();
  }

  const getField = (key: string) => {
    const m = new RegExp(`^${key}:\\s*(.*)$`, 'm').exec(metaText);
    return m ? m[1].trim() : '';
  };

  const tagsRaw = getField('tags').replace(/^\[|\]$/g, '');
  const tags = tagsRaw
    ? tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const modelRaw = getField('model');
  const model =
    modelRaw === 'H3' || modelRaw === 'H3 Image' || modelRaw === '通用' ? modelRaw : '通用';

  return {
    id: getField('id') || undefined,
    name: getField('name') || fallbackName,
    category: getField('category') || '工作流模板',
    model,
    tags,
    favorite: getField('favorite') === 'true',
    updatedAt: getField('updatedAt') || undefined,
    content: body,
    notes,
  };
}

// ---------------- IndexedDB Helpers ----------------

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | undefined> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return undefined;
  }
}

async function idbSet<T>(storeName: string, key: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadManifestFromIdb(): Promise<VaultManifest | null> {
  const data = await idbGet<VaultManifest>(STORE_KV, KEY_MANIFEST);
  return data && Array.isArray(data.faces) ? data : null;
}

export async function saveManifestToIdb(manifest: VaultManifest): Promise<void> {
  await idbSet(STORE_KV, KEY_MANIFEST, manifest);
}

export async function saveBlobToIdb(imageId: string, blob: Blob): Promise<void> {
  await idbSet(STORE_BLOBS, imageId, blob);
}

export async function getBlobFromIdb(imageId: string): Promise<Blob | null> {
  const blob = await idbGet<Blob>(STORE_BLOBS, imageId);
  return blob instanceof Blob ? blob : null;
}

export async function deleteBlobFromIdb(imageId: string): Promise<void> {
  await idbDelete(STORE_BLOBS, imageId).catch(() => {});
}

export async function clearBlobsInIdb(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_BLOBS, 'readwrite');
      const req = tx.objectStore(STORE_BLOBS).clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore
  }
}

export async function saveDirHandleToIdb(
  handle: FileSystemDirectoryHandleLike | null
): Promise<void> {
  if (!handle) {
    await idbDelete(STORE_KV, KEY_DIR_HANDLE).catch(() => {});
    return;
  }
  await idbSet(STORE_KV, KEY_DIR_HANDLE, handle);
}

export async function loadDirHandleFromIdb(): Promise<FileSystemDirectoryHandleLike | null> {
  const h = await idbGet<FileSystemDirectoryHandleLike>(STORE_KV, KEY_DIR_HANDLE);
  return h && h.kind === 'directory' ? h : null;
}

// ---------------- File System Access API ----------------

export async function promptDirectoryPicker(): Promise<FileSystemDirectoryHandleLike> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  if (!picker) {
    throw new Error('当前浏览器不支持直连本地文件夹，请使用「导入文件夹」或「导出备份包」。');
  }
  return picker({ mode: 'readwrite' });
}

export async function verifyDirPermission(
  handle: FileSystemDirectoryHandleLike,
  requestIfNeeded: boolean
): Promise<boolean> {
  if (!handle.queryPermission) return true;
  const current = await handle.queryPermission({ mode: 'readwrite' });
  if (current === 'granted') return true;
  if (requestIfNeeded && handle.requestPermission) {
    const next = await handle.requestPermission({ mode: 'readwrite' });
    return next === 'granted';
  }
  return false;
}

async function readTextFromFileHandle(
  dir: FileSystemDirectoryHandleLike,
  fileName: string
): Promise<string | null> {
  try {
    const fh = await dir.getFileHandle(fileName);
    const file = await fh.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function writeFileInDir(
  dir: FileSystemDirectoryHandleLike,
  fileName: string,
  content: string | Blob
): Promise<void> {
  const fh = await dir.getFileHandle(fileName, { create: true });
  const writable = await fh.createWritable();
  await writable.write(content);
  await writable.close();
}

export async function readImageFromDirectory(
  dir: FileSystemDirectoryHandleLike,
  fileName: string
): Promise<Blob | null> {
  const parts = fileName.replace(/\\/g, '/').split('/').filter(Boolean);
  if (parts.length === 0) return null;

  const tryWalk = async (start: FileSystemDirectoryHandleLike): Promise<Blob | null> => {
    try {
      let current = start;
      for (let i = 0; i < parts.length - 1; i++) {
        current = await current.getDirectoryHandle(parts[i]);
      }
      const fh = await current.getFileHandle(parts[parts.length - 1]);
      return await fh.getFile();
    } catch {
      return null;
    }
  };

  try {
    const facesDir = await dir.getDirectoryHandle('faces');
    const found = await tryWalk(facesDir);
    if (found) return found;
  } catch {
    // fallback to root below
  }
  return tryWalk(dir);
}

export async function writeImageToDirectory(
  dir: FileSystemDirectoryHandleLike,
  fileName: string,
  blob: Blob
): Promise<void> {
  const parts = fileName.replace(/\\/g, '/').split('/').filter(Boolean);
  let current = await dir.getDirectoryHandle('faces', { create: true });
  for (let i = 0; i < parts.length - 1; i++) {
    current = await current.getDirectoryHandle(parts[i], { create: true });
  }
  await writeFileInDir(current, parts[parts.length - 1], blob);
}

export async function removeImageFromDirectory(
  dir: FileSystemDirectoryHandleLike,
  fileName: string
): Promise<void> {
  const parts = fileName.replace(/\\/g, '/').split('/').filter(Boolean);
  if (parts.length === 0) return;
  try {
    let current = await dir.getDirectoryHandle('faces');
    for (let i = 0; i < parts.length - 1; i++) {
      current = await current.getDirectoryHandle(parts[i]);
    }
    await current.removeEntry(parts[parts.length - 1]);
  } catch {
    // ignore missing file
  }
}

export function getSkillFileName(skill: Pick<SkillAsset, 'id' | 'fileName'>): string {
  if (skill.fileName && skill.fileName.trim()) {
    return skill.fileName.trim();
  }
  return `${sanitizeFileName(skill.id, 'skill')}.md`;
}

export function splitFilePath(fileName: string): { dir: string; stem: string; ext: string } {
  const normalized = fileName.replace(/\\/g, '/');
  const slashIdx = normalized.lastIndexOf('/');
  const dir = slashIdx >= 0 ? normalized.slice(0, slashIdx + 1) : '';
  const base = slashIdx >= 0 ? normalized.slice(slashIdx + 1) : normalized;
  const dotIdx = base.lastIndexOf('.');
  if (dotIdx > 0) {
    return {
      dir,
      stem: base.slice(0, dotIdx),
      ext: base.slice(dotIdx),
    };
  }
  return { dir, stem: base, ext: '' };
}

export async function writeSkillToDirectory(
  dir: FileSystemDirectoryHandleLike,
  skill: SkillAsset
): Promise<void> {
  const skillsDir = await dir.getDirectoryHandle('skills', { create: true });
  await writeFileInDir(skillsDir, getSkillFileName(skill), formatSkillToMarkdown(skill));
}

export async function removeSkillFromDirectory(
  dir: FileSystemDirectoryHandleLike,
  skillIdOrFileName: string
): Promise<void> {
  try {
    const skillsDir = await dir.getDirectoryHandle('skills');
    const targetName = /\.[a-zA-Z0-9]+$/.test(skillIdOrFileName)
      ? skillIdOrFileName
      : `${sanitizeFileName(skillIdOrFileName, 'skill')}.md`;
    await skillsDir.removeEntry(targetName);
  } catch {
    // ignore
  }
}

export function getScriptFileName(script: Pick<ScriptAsset, 'id' | 'fileName'>): string {
  if (script.fileName && script.fileName.trim()) {
    return script.fileName.trim();
  }
  return `${sanitizeFileName(script.id, 'script')}.md`;
}

export async function writeScriptToDirectory(
  dir: FileSystemDirectoryHandleLike,
  script: ScriptAsset
): Promise<void> {
  const scriptsDir = await dir.getDirectoryHandle('scripts', { create: true });
  await writeFileInDir(scriptsDir, getScriptFileName(script), script.content);
}

export async function removeScriptFromDirectory(
  dir: FileSystemDirectoryHandleLike,
  scriptIdOrFileName: string
): Promise<void> {
  try {
    const scriptsDir = await dir.getDirectoryHandle('scripts');
    const targetName = /\.[a-zA-Z0-9]+$/.test(scriptIdOrFileName)
      ? scriptIdOrFileName
      : `${sanitizeFileName(scriptIdOrFileName, 'script')}.md`;
    await scriptsDir.removeEntry(targetName);
  } catch {
    // ignore
  }
}

export async function writeManifestToDirectory(
  dir: FileSystemDirectoryHandleLike,
  manifest: VaultManifest
): Promise<void> {
  const clean: VaultManifest = {
    ...manifest,
    updatedAt: new Date().toISOString(),
    isSample: false,
  };
  await writeFileInDir(dir, 'vault.json', JSON.stringify(clean, null, 2));
}

export function normalizeManifest(raw: Partial<VaultManifest>): VaultManifest {
  const now = new Date().toISOString();
  const categories = Array.isArray(raw.skillCategories) && raw.skillCategories.length > 0
    ? raw.skillCategories
    : [...DEFAULT_SKILL_CATEGORIES];
  const faces = Array.isArray(raw.faces)
    ? raw.faces.map((f) => ({
        ...f,
        category: getAssetCategory(f),
      }))
    : [];
  return {
    schemaVersion: 1,
    updatedAt: raw.updatedAt || now,
    isSample: Boolean(raw.isSample),
    skillCategories: categories,
    faces,
    skills: Array.isArray(raw.skills) ? raw.skills : [],
    scripts: Array.isArray(raw.scripts) ? raw.scripts : [],
    pairings: Array.isArray(raw.pairings) ? raw.pairings : [],
  };
}

export function isImageFileName(name: string): boolean {
  return IMAGE_EXT_RE.test(name);
}

export function isSkillFileName(name: string): boolean {
  return TEXT_EXT_RE.test(name) && name.toLowerCase() !== 'readme.md';
}

export function createFaceFromImageFile(
  fileName: string,
  imgId: string,
  displayName?: string,
  source: 'fs' | 'blob' = 'fs',
  tag = '导入',
  sizeBytes?: number,
  category: AssetCategory = 'character'
): FaceAsset {
  const now = new Date().toISOString();
  const baseName = fileName.replace(/\\/g, '/').split('/').pop() || fileName;
  const label =
    displayName || baseName.replace(IMAGE_EXT_RE, '').replace(/[_-]+/g, ' ').trim() || baseName;
  return {
    id: uid('face'),
    name: label,
    category,
    model: 'H3 Image',
    tags: [tag],
    notes: '',
    favorite: false,
    images: [
      {
        id: imgId,
        fileName,
        label: '主图',
        isCover: true,
        ...(typeof sizeBytes === 'number' ? { sizeBytes } : {}),
        source,
        addedAt: now,
      },
    ],
    params: {
      prompt: '',
      negativePrompt: '',
      seed: '',
      cfg: 4.5,
      steps: 28,
      width: 1024,
      height: 1365,
      sampler: 'euler_ancestral',
      modelVersion: 'Minimax H3 Image',
    },
    createdAt: now,
    updatedAt: now,
  };
}

export interface DirectoryLoadResult {
  manifest: VaultManifest;
  discoveredBlobs: Map<string, Blob>;
  newFacesCount: number;
  newSkillsCount: number;
  newScriptsCount: number;
}

export async function loadVaultFromDirectory(
  dir: FileSystemDirectoryHandleLike
): Promise<DirectoryLoadResult> {
  const discoveredBlobs = new Map<string, Blob>();
  const now = new Date().toISOString();
  const jsonText = await readTextFromFileHandle(dir, 'vault.json');

  const manifest: VaultManifest = jsonText
    ? {
        ...normalizeManifest(JSON.parse(jsonText) as Partial<VaultManifest>),
        isSample: false,
      }
    : {
        schemaVersion: 1,
        updatedAt: now,
        isSample: false,
        skillCategories: [...DEFAULT_SKILL_CATEGORIES],
        faces: [],
        skills: [],
        scripts: [],
        pairings: [],
      };

  // Track already-indexed files so incremental scan only adds new ones
  const knownImagePaths = new Set<string>();
  if (jsonText) {
    for (const face of manifest.faces) {
      for (const img of face.images) {
        knownImagePaths.add(img.fileName.replace(/\\/g, '/').toLowerCase());
        const blob = await readImageFromDirectory(dir, img.fileName);
        if (blob) {
          discoveredBlobs.set(img.id, blob);
          img.source = 'fs';
          img.sizeBytes = blob.size;
        }
      }
    }
  }

  const knownSkillIds = new Set(manifest.skills.map((s) => sanitizeFileName(s.id, 'skill').toLowerCase()));
  const knownSkillFiles = new Set(
    manifest.skills.map((s) => getSkillFileName(s).toLowerCase())
  );
  const knownSkillNames = new Set(manifest.skills.map((s) => s.name.trim().toLowerCase()));
  const knownScriptFiles = new Set(
    manifest.scripts.map((s) => getScriptFileName(s).toLowerCase())
  );

  let newFacesCount = 0;
  let newSkillsCount = 0;
  let newScriptsCount = 0;

  const scanImagesDir = async (target: FileSystemDirectoryHandleLike, allowSubfolders: boolean) => {
    const newFaces: FaceAsset[] = [];
    for await (const [name, entry] of target.entries()) {
      if (name.startsWith('.')) continue;

      if (entry.kind === 'file' && IMAGE_EXT_RE.test(name)) {
        const key = name.toLowerCase();
        if (knownImagePaths.has(key)) continue;
        const file = await entry.getFile();
        const imgId = uid('img');
        discoveredBlobs.set(imgId, file);
        knownImagePaths.add(key);
        newFaces.push(createFaceFromImageFile(name, imgId, undefined, 'fs', '目录新增', file.size));
        newFacesCount++;
      } else if (
        allowSubfolders &&
        entry.kind === 'directory' &&
        name.toLowerCase() !== 'skills' &&
        name.toLowerCase() !== 'scripts'
      ) {
        // Support 1-level subfolder inside faces/: group images inside as one multi-ref FaceAsset
        const subImages: FaceImage[] = [];
        for await (const [subName, subEntry] of entry.entries()) {
          if (subName.startsWith('.') || subEntry.kind !== 'file' || !IMAGE_EXT_RE.test(subName)) {
            continue;
          }
          const relPath = `${name}/${subName}`;
          const key = relPath.toLowerCase();
          if (knownImagePaths.has(key)) continue;
          const file = await subEntry.getFile();
          const imgId = uid('img');
          discoveredBlobs.set(imgId, file);
          knownImagePaths.add(key);
          subImages.push({
            id: imgId,
            fileName: relPath,
            label: subName.replace(IMAGE_EXT_RE, '').replace(/[_-]+/g, ' ').trim() || subName,
            isCover: subImages.length === 0,
            sizeBytes: file.size,
            source: 'fs',
            addedAt: now,
          });
        }
        if (subImages.length > 0) {
          newFaces.push({
            id: uid('face'),
            name: name.replace(/[_-]+/g, ' ').trim() || name,
            category: 'character',
            model: 'H3 Image',
            tags: ['目录新增'],
            notes: '',
            favorite: false,
            images: subImages,
            params: {
              prompt: '',
              negativePrompt: '',
              seed: '',
              cfg: 4.5,
              steps: 28,
              width: 1024,
              height: 1365,
              sampler: 'euler_ancestral',
              modelVersion: 'Minimax H3 Image',
            },
            createdAt: now,
            updatedAt: now,
          });
          newFacesCount++;
        }
      }
    }
    if (newFaces.length > 0) {
      manifest.faces = [...newFaces, ...manifest.faces];
    }
  };

  const scanSkillsDir = async (target: FileSystemDirectoryHandleLike) => {
    const newSkills: SkillAsset[] = [];
    for await (const [name, entry] of target.entries()) {
      if (name.startsWith('.') || entry.kind !== 'file' || !isSkillFileName(name)) continue;
      if (knownSkillFiles.has(name.toLowerCase())) continue;
      const stem = name.replace(TEXT_EXT_RE, '').toLowerCase();
      if (knownSkillIds.has(stem)) continue;

      const file = await entry.getFile();
      const text = await file.text();
      const parsed = parseSkillFromMarkdown(text, name);
      const candidateId = parsed.id || uid('skill');
      if (
        knownSkillIds.has(sanitizeFileName(candidateId, 'skill').toLowerCase()) ||
        (parsed.id && knownSkillNames.has(parsed.name.trim().toLowerCase()))
      ) {
        continue;
      }

      newSkills.push({
        id: candidateId,
        fileName: name,
        name: parsed.name,
        category: parsed.category || '工作流模板',
        model: parsed.model || '通用',
        tags: parsed.tags || [],
        content: parsed.content,
        notes: parsed.notes || '',
        favorite: Boolean(parsed.favorite),
        createdAt: parsed.updatedAt || now,
        updatedAt: parsed.updatedAt || now,
      });
      knownSkillFiles.add(name.toLowerCase());
      knownSkillIds.add(sanitizeFileName(candidateId, 'skill').toLowerCase());
      knownSkillNames.add(parsed.name.trim().toLowerCase());
      newSkillsCount++;
    }
    if (newSkills.length > 0) {
      manifest.skills = [...newSkills, ...manifest.skills];
    }
  };

  const scanScriptsDir = async (target: FileSystemDirectoryHandleLike) => {
    const newScripts: ScriptAsset[] = [];
    for await (const [name, entry] of target.entries()) {
      if (name.startsWith('.') || entry.kind !== 'file' || !isSkillFileName(name)) continue;
      if (knownScriptFiles.has(name.toLowerCase())) continue;

      const file = await entry.getFile();
      const text = await file.text();
      const title = deriveScriptTitle(text, name);
      newScripts.push({
        id: uid('script'),
        fileName: name,
        title,
        content: text,
        favorite: false,
        createdAt: now,
        updatedAt: now,
      });
      knownScriptFiles.add(name.toLowerCase());
      newScriptsCount++;
    }
    if (newScripts.length > 0) {
      manifest.scripts = [...newScripts, ...manifest.scripts];
    }
  };

  // Always scan faces/ (and root if faces/ doesn't exist yet)
  try {
    const facesDir = await dir.getDirectoryHandle('faces');
    await scanImagesDir(facesDir, true);
  } catch {
    await scanImagesDir(dir, false);
  }

  // Always scan skills/ (and root only when bootstrapping without vault.json)
  try {
    const skillsDir = await dir.getDirectoryHandle('skills');
    await scanSkillsDir(skillsDir);
  } catch {
    if (!jsonText) {
      await scanSkillsDir(dir);
    }
  }

  // Always scan scripts/ folder for prompt/script markdown docs
  try {
    const scriptsDir = await dir.getDirectoryHandle('scripts');
    await scanScriptsDir(scriptsDir);
  } catch {
    // scripts/ folder is optional until created
  }

  return { manifest, discoveredBlobs, newFacesCount, newSkillsCount, newScriptsCount };
}

/** Recursively extract dropped files (supports dropping both individual files and folders) */
export async function extractDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const results: File[] = [];
  const items = dataTransfer.items ? Array.from(dataTransfer.items) : [];

  const walkEntry = async (entry: FileSystemEntry): Promise<void> => {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      await new Promise<void>((resolve) => {
        fileEntry.file(
          (f) => {
            results.push(f);
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();
      const readBatch = (): Promise<FileSystemEntry[]> =>
        new Promise((resolve) => {
          reader.readEntries(
            (entries) => resolve(entries),
            () => resolve([])
          );
        });
      let batch = await readBatch();
      while (batch.length > 0) {
        for (const child of batch) {
          await walkEntry(child);
        }
        batch = await readBatch();
      }
    }
  };

  if (items.length > 0 && typeof items[0].webkitGetAsEntry === 'function') {
    for (const item of items) {
      if (item.kind !== 'file') continue;
      const entry = item.webkitGetAsEntry();
      if (entry) {
        await walkEntry(entry);
      } else {
        const f = item.getAsFile();
        if (f) results.push(f);
      }
    }
    return results;
  }

  return Array.from(dataTransfer.files);
}

// ---------------- Folder Input Fallback (<input webkitdirectory>) ----------------

export async function importFromFileList(
  files: FileList | File[]
): Promise<{ manifest: VaultManifest; blobs: Map<string, Blob> }> {
  const list = Array.from(files);
  const blobs = new Map<string, Blob>();
  const now = new Date().toISOString();

  const jsonFile = list.find((f) => {
    const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
    return rel.endsWith('vault.json');
  });

  if (jsonFile) {
    const text = await jsonFile.text();
    const manifest = normalizeManifest(JSON.parse(text) as Partial<VaultManifest>);
    const byName = new Map<string, File>();
    for (const f of list) {
      byName.set(f.name, f);
    }
    for (const face of manifest.faces) {
      for (const img of face.images) {
        const matched = byName.get(img.fileName);
        if (matched) {
          blobs.set(img.id, matched);
          img.source = 'blob';
          img.sizeBytes = matched.size;
          delete img.staticUrl;
        }
      }
    }
    return { manifest: { ...manifest, isSample: false }, blobs };
  }

  const faces: FaceAsset[] = [];
  const skills: SkillAsset[] = [];
  const scripts: ScriptAsset[] = [];

  for (const file of list) {
    const rel = ((file as File & { webkitRelativePath?: string }).webkitRelativePath || '').toLowerCase();
    if (IMAGE_EXT_RE.test(file.name)) {
      const imgId = uid('img');
      blobs.set(imgId, file);
      const cleanName = file.name.replace(IMAGE_EXT_RE, '').replace(/[_-]+/g, ' ').trim();
      const image: FaceImage = {
        id: imgId,
        fileName: file.name,
        label: '主图',
        isCover: true,
        sizeBytes: file.size,
        source: 'blob',
        addedAt: now,
      };
      faces.push({
        id: uid('face'),
        name: cleanName || file.name,
        category: 'character',
        model: 'H3 Image',
        tags: ['本地导入'],
        notes: '',
        favorite: false,
        images: [image],
        params: {
          prompt: '',
          negativePrompt: '',
          seed: '',
          cfg: 4.5,
          steps: 28,
          width: 1024,
          height: 1365,
          sampler: 'euler_ancestral',
          modelVersion: 'Minimax H3 Image',
        },
        createdAt: now,
        updatedAt: now,
      });
    } else if (TEXT_EXT_RE.test(file.name) && file.name.toLowerCase() !== 'readme.md') {
      const text = await file.text();
      if (rel.includes('/scripts/') || rel.startsWith('scripts/')) {
        scripts.push({
          id: uid('script'),
          fileName: file.name,
          title: deriveScriptTitle(text, file.name),
          content: text,
          favorite: false,
          createdAt: now,
          updatedAt: now,
        });
      } else {
        const parsed = parseSkillFromMarkdown(text, file.name);
        skills.push({
          id: parsed.id || uid('skill'),
          fileName: file.name,
          name: parsed.name,
          category: parsed.category || '工作流模板',
          model: parsed.model || '通用',
          tags: parsed.tags || [],
          content: parsed.content,
          notes: parsed.notes || '',
          favorite: Boolean(parsed.favorite),
          createdAt: now,
          updatedAt: now,
        });
      }
    }
  }

  return {
    manifest: {
      schemaVersion: 1,
      updatedAt: now,
      isSample: false,
      skillCategories: [...DEFAULT_SKILL_CATEGORIES],
      faces,
      skills,
      scripts,
      pairings: [],
    },
    blobs,
  };
}

// ---------------- ZIP & JSON Export / Import ----------------

export async function exportVaultZip(
  manifest: VaultManifest,
  getBlobForImage: (img: FaceImage) => Promise<Blob | null>
): Promise<Blob> {
  const zip = new JSZip();
  const facesFolder = zip.folder('faces');
  const skillsFolder = zip.folder('skills');
  const scriptsFolder = zip.folder('scripts');

  const exportedFaces: FaceAsset[] = [];
  for (const face of manifest.faces) {
    const exportedImages: FaceImage[] = [];
    for (const img of face.images) {
      const blob = await getBlobForImage(img);
      if (blob && facesFolder) {
        facesFolder.file(img.fileName, blob);
        exportedImages.push({
          ...img,
          sizeBytes: blob.size,
          source: 'fs',
        });
      } else {
        exportedImages.push({ ...img });
      }
    }
    exportedFaces.push({ ...face, images: exportedImages });
  }

  for (const skill of manifest.skills) {
    if (skillsFolder) {
      skillsFolder.file(getSkillFileName(skill), formatSkillToMarkdown(skill));
    }
  }

  for (const script of manifest.scripts || []) {
    if (scriptsFolder) {
      scriptsFolder.file(getScriptFileName(script), script.content);
    }
  }

  const cleanManifest: VaultManifest = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    isSample: false,
    skillCategories: manifest.skillCategories,
    faces: exportedFaces,
    skills: manifest.skills,
    scripts: manifest.scripts || [],
    pairings: manifest.pairings,
  };

  zip.file('vault.json', JSON.stringify(cleanManifest, null, 2));
  zip.file(
    'README.md',
    [
      '# H3 Vault 本地资产目录',
      '',
      '解压后即可在 H3 Vault 网页端通过「连接本地文件夹」直接读写本目录：',
      '',
      '- `vault.json` — 角色/场景/其他参考参数、标签、Skills/剧本索引与配对关系',
      '- `faces/` — 全部角色、场景与其他参考图（支持建子文件夹归组）',
      '- `skills/` — 独立的 Markdown Skill 文件，可直接用任意编辑器打开',
      '- `scripts/` — 提示词与剧本 Markdown 文档',
      '',
      `导出时间：${new Date().toLocaleString('zh-CN')}`,
    ].join('\n')
  );

  return zip.generateAsync({ type: 'blob' });
}

export async function importVaultBackupFile(
  file: File
): Promise<{ manifest: VaultManifest; blobs: Map<string, Blob> }> {
  const blobs = new Map<string, Blob>();

  if (file.name.toLowerCase().endsWith('.json')) {
    const text = await file.text();
    const manifest = normalizeManifest(JSON.parse(text) as Partial<VaultManifest>);
    return { manifest: { ...manifest, isSample: false }, blobs };
  }

  const zip = await JSZip.loadAsync(file);
  const manifestEntry = zip.file('vault.json');
  if (!manifestEntry) {
    throw new Error('备份包中未找到 vault.json 索引文件。');
  }

  const manifestText = await manifestEntry.async('string');
  const manifest = normalizeManifest(JSON.parse(manifestText) as Partial<VaultManifest>);

  for (const face of manifest.faces) {
    for (const img of face.images) {
      const entry =
        zip.file(`faces/${img.fileName}`) || zip.file(img.fileName);
      if (entry) {
        const blob = await entry.async('blob');
        blobs.set(img.id, blob);
        img.source = 'blob';
        img.sizeBytes = blob.size;
        delete img.staticUrl;
      }
    }
  }

  return { manifest: { ...manifest, isSample: false }, blobs };
}

export function triggerDownloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function mergeVaults(base: VaultManifest, incoming: VaultManifest): VaultManifest {
  const faceMap = new Map<string, FaceAsset>();
  for (const f of base.faces) faceMap.set(f.id, f);
  for (const f of incoming.faces) faceMap.set(f.id, f);

  const skillMap = new Map<string, SkillAsset>();
  for (const s of base.skills) skillMap.set(s.id, s);
  for (const s of incoming.skills) skillMap.set(s.id, s);

  const scriptMap = new Map<string, ScriptAsset>();
  for (const sc of base.scripts || []) scriptMap.set(sc.id, sc);
  for (const sc of incoming.scripts || []) scriptMap.set(sc.id, sc);

  const pairMap = new Map<string, PairingAsset>();
  for (const p of base.pairings) pairMap.set(p.id, p);
  for (const p of incoming.pairings) pairMap.set(p.id, p);

  const categories = Array.from(
    new Set([...base.skillCategories, ...incoming.skillCategories])
  );

  return {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    isSample: false,
    skillCategories: categories,
    faces: Array.from(faceMap.values()),
    skills: Array.from(skillMap.values()),
    scripts: Array.from(scriptMap.values()),
    pairings: Array.from(pairMap.values()),
  };
}
