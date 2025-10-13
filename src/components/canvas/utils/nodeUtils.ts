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
    outputPorts: [{ id: 'output', type: 'output', x: nodeWidth, y: nodeHeight / 2 }]
  };
};

export const createEmptyNode = (x: number, y: number): CanvasNode => {
  return {
    id: `node-${Date.now()}`,
    type: 'empty',
    x: x - 100,
    y: y - 100,
    width: 200,
    height: 200,
    status: 'idle',
    selected: false,
    outputPorts: [],
    inputPorts: []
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

export const getNodesWithinRect = (
  nodes: CanvasNode[],
  rect: { x: number; y: number; width: number; height: number }
): Set<string> => {
  const selectedIds = new Set<string>();
  
  nodes.forEach(node => {
    const nodeLeft = node.x;
    const nodeRight = node.x + node.width;
    const nodeTop = node.y;
    const nodeBottom = node.y + node.height;
    
    if (nodeLeft < rect.x + rect.width &&
        nodeRight > rect.x &&
        nodeTop < rect.y + rect.height &&
        nodeBottom > rect.y) {
      selectedIds.add(node.id);
    }
  });
  
  return selectedIds;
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
    outputPorts: []
  };
};

