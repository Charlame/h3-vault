export type ModelTag = 'H3' | 'H3 Image' | '通用';

export type FaceModelTag = 'H3' | 'H3 Image';

export type ActiveTab = 'overview' | 'faces' | 'skills' | 'pairings';

export interface FaceImage {
  id: string;
  /** Relative filename inside faces/ folder, e.g. "lin_01.jpg" */
  fileName: string;
  label: string;
  isCover: boolean;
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

export interface FaceAsset {
  id: string;
  name: string;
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
