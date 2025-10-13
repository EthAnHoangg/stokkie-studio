export interface NodePort {
  id: string;
  type: 'input' | 'output';
  x: number;
  y: number;
}

export interface CanvasNode {
  id: string;
  type: 'image' | 'generate' | 'enhance' | 'inpaint' | 'upload' | 'empty' | 'analysis';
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

