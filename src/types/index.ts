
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
  // New compliance and suitability fields to align with stock-contributor-guide
  commercialSuitability?: {
    isCommerciallySuitable: boolean;
    recommendedSubmissionType: 'commercial' | 'editorial';
    reasons: string[];
  };
  intellectualProperty?: {
    trademarkOrLogoPresent: boolean;
    copyrightedArtPresent: boolean;
    identifiableProductsPrimarySubject: boolean;
    governmentSymbolsOrDocuments: boolean;
    currencyOrFinancialInstruments: boolean;
    restrictedLocations: string[];
    notes: string;
  };
  namesAndCharacters?: {
    realPersonNamesDetected: string[];
    celebrityOrPublicFigureReferences: string[];
    fictionalCharacterReferences: string[];
    artistNamesOrStyles: string[];
    requiresEditorialOnly: boolean;
  };
  aiDisclosure?: {
    likelyAIGenerated: boolean;
    disclosureRecommended: boolean;
    suggestedCategory: 'Photo' | 'Illustration';
  };
  technicalFlags?: {
    focusIssues: boolean;
    exposureIssues: boolean;
    compositionIssues: boolean;
    artifactsOrNoise: boolean;
    colorProfileIssues: boolean;
    explanation: string;
  };
  recommendations?: {
    mustFixBeforeSubmission: string[];
    niceToImprove: string[];
    suggestedCategories: string[];
    keywordHints: string[];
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

export interface Project {
    id: string;
    name: string;
    createdAt: Date;
    updatedAt: Date;
    batch: BatchImage[];
    color?: string;
}

export interface GeneratedImage {
    id: string;
    prompt: string;
    base64: string;
    timestamp: Date;
    status: ProcessingStatus;
    error: string | null;
    // New optional fields for asset generation
    object?: string; // e.g. "a treasure chest"
    styleReference?: string; // base64 of the reference image
    // New optional field for image-to-image generation
    sourceImage?: string; // base64 of the source image
}

export interface GenerationParams {
    prompt: string;
    style?: string;
    aspectRatio?: string;
    quality?: string;
    numberOfImages?: number;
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
  // Optional retrieved knowledge snippets (RAG) shown for assistant replies
  retrievedContext?: string[];
}

export interface QASession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

// Asset Generator interfaces
export interface StyleAnalysis {
  description: string;
  masterPrompt: string;
  suggestions?: string[];
}

export type AppMode = 'dashboard' | 'canvas' | 'workspace' | 'qa';