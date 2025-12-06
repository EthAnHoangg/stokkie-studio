import type { CanvasNode, NodePort } from '../types';

export const createImageNode = (
  x: number,
  y: number,
  imageData: string,
  mimeType: string,
  parentId?: string
): CanvasNode => {
  const nodeWidth = 200;
  const nodeHeight = 240;

  return {
    id: `node-${Date.now()}-${Math.random()}`,
    type: 'image',
    x: x - nodeWidth / 2,
    y: y - nodeHeight / 2,
    width: nodeWidth,
    height: nodeHeight,
    imageData,
    mimeType,
    status: 'complete',
    selected: false,
    parentId,
    inputPorts: [{ id: 'input', type: 'input', x: 0, y: nodeHeight / 2 }],
    outputPorts: [{ id: 'output', type: 'output', x: nodeWidth, y: nodeHeight / 2 }],
    createdAt: new Date()
  };
};

/**
 * Create a multi-input variation node with 2 input ports
 * Used for combining/blending 2 source images into a new image
 */
export const createMultiInputNode = (
  x: number,
  y: number,
  parentIds: [string, string]
): CanvasNode => {
  const nodeWidth = 200;
  const nodeHeight = 240;

  // Create 2 input ports positioned vertically at 33% and 67% height
  const inputPorts: NodePort[] = [
    { id: 'input-0', type: 'input', x: 0, y: nodeHeight * 0.33 },
    { id: 'input-1', type: 'input', x: 0, y: nodeHeight * 0.67 }
  ];

  return {
    id: `node-${Date.now()}-${Math.random()}`,
    type: 'multi-input-variation',
    x: x - nodeWidth / 2,
    y: y - nodeHeight / 2,
    width: nodeWidth,
    height: nodeHeight,
    imageData: '', // Initially empty, filled after generation
    mimeType: 'image/png',
    status: 'processing',
    selected: false,
    parentId: undefined, // Multi-input nodes don't have single parent
    inputPorts,
    outputPorts: [{ id: 'output', type: 'output', x: nodeWidth, y: nodeHeight / 2 }],
    createdAt: new Date()
  };
};

export const getNodeAtPosition = (
  nodes: CanvasNode[],
  x: number,
  y: number
): CanvasNode | null => {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    if (x >= node.x && x <= node.x + node.width &&
      y >= node.y && y <= node.y + node.height) {
      return node;
    }
  }
  return null;
};

export const getAddButtonAtPosition = (
  nodes: CanvasNode[],
  x: number,
  y: number,
  zoom: number
): CanvasNode | null => {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];

    if (!node.imageData || node.outputPorts.length === 0) continue;

    const port = node.outputPorts[0];
    const buttonSize = 20 / zoom;
    const buttonX = node.x + port.x;
    const buttonY = node.y + port.y;

    const distance = Math.sqrt(
      Math.pow(x - buttonX, 2) +
      Math.pow(y - buttonY, 2)
    );

    if (distance < buttonSize / 2) {
      return node;
    }
  }
  return null;
};

export const getPortAtPosition = (
  nodes: CanvasNode[],
  x: number,
  y: number,
  zoom: number,
  portType: 'input' | 'output'
): { node: CanvasNode; port: NodePort } | null => {
  for (const node of nodes) {
    const ports = portType === 'input' ? node.inputPorts : node.outputPorts;
    for (const port of ports) {
      const portX = node.x + port.x;
      const portY = node.y + port.y;
      const distance = Math.sqrt(Math.pow(x - portX, 2) + Math.pow(y - portY, 2));
      if (distance < 10 / zoom) {
        return { node, port };
      }
    }
  }
  return null;
};

export const getChatIconAtPosition = (
  nodes: CanvasNode[],
  x: number,
  y: number,
  zoom: number
): CanvasNode | null => {
  const headerHeight = 32;
  const iconSize = 16;
  const iconPadding = 12;

  for (let i = nodes.length - 1; i >= 0; i--) {
    const node = nodes[i];
    
    // Only nodes with prompts have chat icons
    if (!node.prompt) continue;

    // Check if click is within header area
    if (y < node.y || y > node.y + headerHeight) continue;

    // Chat icon is positioned at right side of header
    const iconX = node.x + node.width - iconSize - iconPadding;
    const iconY = node.y + headerHeight / 2;
    const iconHitArea = iconSize + 8; // Slightly larger hit area for easier clicking

    if (
      x >= iconX - iconHitArea / 2 &&
      x <= iconX + iconHitArea / 2 &&
      y >= iconY - iconHitArea / 2 &&
      y <= iconY + iconHitArea / 2
    ) {
      return node;
    }
  }
  return null;
};

export const calculateNodeDimensions = (
  aspectRatio: '1:1' | '16:9' | '9:16'
): { width: number; height: number } => {
  let nodeWidth, nodeHeight;

  if (aspectRatio === '1:1') {
    nodeWidth = nodeHeight = 240;
  } else if (aspectRatio === '16:9') {
    nodeWidth = 320;
    nodeHeight = 180;
  } else {
    nodeWidth = 180;
    nodeHeight = 320;
  }

  return {
    width: nodeWidth,
    height: nodeHeight + 60 // Add padding for header and ports
  };
};

export const calculateNodeDimensionsFromImage = (
  base64Image: string,
  mimeType: string = 'image/png',
  maxWidth: number = 300,
  maxHeight: number = 300
): Promise<{ width: number; height: number }> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const imgWidth = img.naturalWidth;
      const imgHeight = img.naturalHeight;
      const aspectRatio = imgWidth / imgHeight;

      // Calculate the content area (excluding header)
      const headerHeight = 40;
      const padding = 24; // 12px on each side

      let contentWidth: number;
      let contentHeight: number;

      // Fit image within max dimensions while maintaining aspect ratio
      if (aspectRatio > 1) {
        // Landscape
        contentWidth = Math.min(maxWidth - padding, imgWidth);
        contentHeight = contentWidth / aspectRatio;
        if (contentHeight > maxHeight - headerHeight - padding) {
          contentHeight = maxHeight - headerHeight - padding;
          contentWidth = contentHeight * aspectRatio;
        }
      } else {
        // Portrait or square
        contentHeight = Math.min(maxHeight - headerHeight - padding, imgHeight);
        contentWidth = contentHeight * aspectRatio;
        if (contentWidth > maxWidth - padding) {
          contentWidth = maxWidth - padding;
          contentHeight = contentWidth / aspectRatio;
        }
      }

      // Add header and padding to get total node dimensions
      resolve({
        width: Math.round(contentWidth + padding),
        height: Math.round(contentHeight + headerHeight + padding)
      });
    };

    img.onerror = () => {
      // Fallback to default size on error
      resolve({ width: 200, height: 240 });
    };

    img.src = `data:${mimeType};base64,${base64Image}`;
  });
};

export const createAnalysisNode = (
  x: number,
  y: number,
  parentId?: string
): CanvasNode => {
  const nodeWidth = 240;
  const nodeHeight = 160;
  return {
    id: `node-${Date.now()}-${Math.random()}`,
    type: 'analysis',
    x: x - nodeWidth / 2,
    y: y - nodeHeight / 2,
    width: nodeWidth,
    height: nodeHeight,
    status: 'idle',
    selected: false,
    parentId,
    imageData: undefined,
    mimeType: undefined,
    prompt: undefined,
    analysis: {
      feedback: null,
      metadata: null,
      editorialInfo: null,
      enhancementPrompt: null,
      error: null
    },
    // analysis nodes receive input (from parent image) but have no output
    inputPorts: [{ id: 'input', type: 'input', x: 0, y: nodeHeight / 2 }],
    outputPorts: [],
    createdAt: new Date()
  };
};

