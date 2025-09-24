
export interface ImageFile {
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

export interface ImageMetadata {
  title: string;
  description: string;
  keywords: string[];
}

export interface EnhancedImageData {
  base64: string;
  text: string;
  adjustments: ColorAdjustments;
}

export interface EditorialInfo {
  categories: string[];
  modelReleaseRequired: boolean;
  modelReleaseReason: string;
  propertyReleaseRequired: boolean;
  propertyReleaseReason: string;
  contentSafety: {
    contentConcerns: string[];
    riskLevel: 'low' | 'medium' | 'high';
    explanation: string;
  };
}

export interface ColorAdjustments {
    brightness: number;
    contrast: number;
    saturation: number;
    hue: number;
}

export interface Preset {
  name: string;
  adjustments: ColorAdjustments;
}

export type ProcessingStatus = 'idle' | 'processing' | 'complete' | 'error';

export interface BatchImage {
    id: string;
    file: ImageFile;
    status: ProcessingStatus;
    feedback: string | null;
    metadata: ImageMetadata | null;
    editorialInfo: EditorialInfo | null;
    history: EnhancedImageData[];
    historyIndex: number;
    enhancementPrompt: string;
    error: string | null;
}

export interface GeneratedImage {
    id: string;
    prompt: string;
    base64: string;
    timestamp: Date;
    status: ProcessingStatus;
    error: string | null;
}

export interface GenerationParams {
    prompt: string;
    style?: string;
    aspectRatio?: string;
    quality?: string;
}

// Q&A related interfaces
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  imageContext?: {
    base64: string;
    mimeType: string;
    fileName: string;
  };
}

export interface QASession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export type AppMode = 'upload' | 'generate' | 'qa';
