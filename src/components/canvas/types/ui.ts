import type { CanvasNode } from '../types';

export interface ContextMenuProps {
  isDark: boolean;
  contextMenu: { x: number; y: number; nodeId: string } | null;
  nodes: CanvasNode[];
  selectedNodeIds: string[]; // For batch operations
  onClose: () => void;
  onUploadToEmptyNode: (file: File) => void;
  onDeleteNode: (nodeId: string) => void;
  onInpaint: (nodeId: string) => void;
  onGenerateVariation: (nodeId: string) => void;
  onGenerateMultiInputVariation: (nodeIds: [string, string]) => void;
  onGenerateAssets: (nodeId: string) => void;
  onDeepAnalyze: (nodeId: string) => void;
  onBatchDeepAnalyze?: (nodeIds: string[]) => void; // Batch analysis
  onAnalyzeMetadata: (nodeId: string) => void;
  onCopyNode?: (nodeId: string) => void;
  onDuplicateNode?: (nodeId: string) => void;
  // Collaboration props
  isAuthenticated?: boolean;
  onAddComment?: (nodeId: string) => void;
}

export interface GeneratedResult { id: string; base64: string; prompt: string }

export interface GenerationPanelProps {
  isDark: boolean;
  open: boolean;
  onClose: () => void;
  generationMode: 'text' | 'assets';
  setGenerationMode: (mode: 'text' | 'assets') => void;
  textPrompt: string;
  setTextPrompt: (val: string) => void;
  isEnhancingPrompt: boolean;
  onEnhancePrompt: () => void;
  genStyle: 'photorealistic' | 'artistic' | 'anime';
  setGenStyle: (s: 'photorealistic' | 'artistic' | 'anime') => void;
  genAspectRatio: '1:1' | '16:9' | '9:16';
  setGenAspectRatio: (r: '1:1' | '16:9' | '9:16') => void;
  genQuality: 'standard' | 'high';
  setGenQuality: (q: 'standard' | 'high') => void;
  genNumImages: 1 | 2 | 4;
  setGenNumImages: (n: 1 | 2 | 4) => void;
  isGeneratingInPanel: boolean;
  onGenerateFromText: () => void;
  referenceImageForAssets: string | null;
  onReferenceFileSelected: (file: File) => Promise<void>;
  assetObjects: string;
  setAssetObjects: (val: string) => void;
  onGenerateAssets: () => void;
  generatedResults: GeneratedResult[];
  onClearResults: () => void;
  onAddGeneratedToCanvas: (result: GeneratedResult) => void;
}

export interface GalleryItem { id: string; base64: string; prompt: string; createdAt: Date }

export interface GalleryPanelProps {
  isDark: boolean;
  open: boolean;
  onClose: () => void;
  images: GalleryItem[];
  onAddToCanvas: (item: { id: string; base64: string; prompt: string }) => void;
  onDeleteImage: (imageId: string) => void;
}

export type BackgroundPattern = 'dots' | 'plain';
export type Tool = 'select' | 'hand';

export interface ToolbarsProps {
  isDark: boolean;
  activeTool: Tool;
  setActiveTool: (t: Tool) => void;
  onAddEmptyNode: () => void;
  onUploadNode: (file: File) => void;
  showGenerationPanel: boolean;
  setShowGenerationPanel: (v: boolean) => void;
  showGalleryPanel: boolean;
  setShowGalleryPanel: (v: boolean) => void;
  historyIndex: number;
  historyLength: number;
  onUndo: () => void;
  onRedo: () => void;
  backgroundPattern: BackgroundPattern;
  setBackgroundPattern: (p: BackgroundPattern) => void;
  selectedCount: number;
  zoomPercent: number;
  onResetView: () => void;
  nodeCount: number;
  setViewport: (viewport: { x: number; y: number; zoom: number } | ((prev: { x: number; y: number; zoom: number }) => { x: number; y: number; zoom: number })) => void;
  onZoomToSelection: () => void;
  // Collaboration props
  isCollaborationEnabled?: boolean;
  isAuthenticated?: boolean;
  onShare?: () => void;
  onToggleComments?: () => void;
  onToggleVersionHistory?: () => void;
  onSaveVersion?: () => void;
  unresolvedCommentCount?: number;
  connectedUserCount?: number;
  remoteUsers?: Array<{ id: string; name: string; color: string }>;
}


