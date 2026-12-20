export type ModelTag = 'H3' | 'H3 Image' | '通用';

export type FaceModelTag = 'H3' | 'H3 Image';

export type ActiveTab = 'overview' | 'faces' | 'skills' | 'scripts' | 'pairings';

export interface FaceImage {
  id: string;
  /** Relative filename inside faces/ folder, e.g. "lin_01.jpg" */
  fileName: string;
  label: string;
  isCover: boolean;
  /** Actual image file size in bytes (when known) */
  sizeBytes?: number;
  /** Static bundled asset URL for sample items or external fallback */
  staticUrl?: string;
  /** 'blob' when stored in IndexedDB, 'fs' when read from connected folder, 'static' when bundled */
  source: 'static' | 'blob' | 'fs';
  addedAt: string;
}

export interface GenerationParams {
  prompt: string;
  negativePrompt: string;
  seed: string;
  cfg: number;
  steps: number;
  width: number;
  height: number;
  sampler: string;
  modelVersion: string;
}

export type AssetCategory = 'character' | 'scene' | 'other';

export interface FaceAsset {
  id: string;
  name: string;
  /** Visual asset category: character (角色), scene (场景), other (其他). Defaults to 'character'. */
  category?: AssetCategory;
  model: FaceModelTag;
  tags: string[];
  notes: string;
  favorite: boolean;
  images: FaceImage[];
  params: GenerationParams;
  createdAt: string;
  updatedAt: string;
}

export interface SkillAsset {
  id: string;
  /** Optional filename inside skills/ directory, e.g. "north-window.md" */
  fileName?: string;
  name: string;
  category: string;
  model: ModelTag;
  tags: string[];
  content: string;
  notes: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScriptAsset {
  id: string;
  /** Filename inside scripts/ directory, e.g. "scene_01.md" */
  fileName: string;
  title: string;
  content: string;
  /** Optional description/note shown in UI only; excluded from copy-all and raw .md file */
  notes?: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PairingAsset {
  id: string;
  name: string;
  faceId: string;
  skillIds: string[];
  notes: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VaultManifest {
  schemaVersion: number;
  updatedAt: string;
  isSample?: boolean;
  skillCategories: string[];
  faces: FaceAsset[];
  skills: SkillAsset[];
  scripts: ScriptAsset[];
  pairings: PairingAsset[];
}

export type SyncMode = 'sample' | 'browser' | 'directory';

export interface SyncState {
  mode: SyncMode;
  directoryName: string | null;
  lastSyncedAt: string | null;
  permissionNeeded: boolean;
  fsApiSupported: boolean;
  inSandboxedIframe: boolean;
  error: string | null;
  busy: boolean;
}
