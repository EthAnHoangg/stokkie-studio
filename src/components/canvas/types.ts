export interface NodePort {
  id: string;
  type: 'input' | 'output';
  x: number;
  y: number;
}

export interface CanvasNode {
  id: string;
  type: 'image' | 'generate' | 'inpaint' | 'upload' | 'empty' | 'analysis' | 'multi-input-variation';
  x: number;
  y: number;
  width: number;
  height: number;
  imageData?: string;
  mimeType?: string;
  prompt?: string;
  status: 'idle' | 'processing' | 'complete' | 'error';
  selected: boolean;
  parentId?: string;
  outputPorts: NodePort[];
  inputPorts: NodePort[];
  // Present only when type === 'analysis'
  analysis?: {
    feedback?: string | null;
    metadata?: import('../../types').ImageMetadata | null;
    editorialInfo?: import('../../types').EditorialInfo | null;
    enhancementPrompt?: string | null;
    error?: string | null;
  };
  // Generation metadata
  generationMetadata?: {
    // For 'generate' nodes
    aspectRatio?: '1:1' | '16:9' | '9:16';
    style?: 'photorealistic' | 'artistic' | 'anime';
    quality?: 'standard' | 'high';
    // For 'multi-input-variation' nodes
    templateType?: 'blend' | 'style-transfer' | 'combine';
    // Tracking
    generatedAt?: Date;
  };
  // Collaboration fields
  createdBy?: string;
  createdAt?: Date;
  updatedBy?: string;
  updatedAt?: Date;
  comments?: NodeComment[];
}

export interface NodeComment {
  id: string;
  userId: string;
  userName: string;
  content: string;
  resolved: boolean;
  createdAt: Date;
}

export interface RemoteUser {
  id: string;
  name: string;
  color: string;
  cursor?: { x: number; y: number };
  selectedNodeIds?: string[];
}

export interface Connection {
  id: string;
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
}

export type Tool = 'select' | 'hand';

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

