import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { GeneratedImage } from '../../types';
import { 
  SparklesIcon, PaintBrushIcon, PhotoIcon, DownloadIcon,
  EraserIcon, UndoIcon, RedoIcon, UploadIcon
} from '../common/icons';
import { generateImageFromText, enhanceImage, inpaintImage, enhancePrompt, analyzeImageStyle, createMasterPromptForAssetGeneration, suggestRelatedObjects, generateImageVariation } from '../../services/geminiService';
import { fileToBase64 } from '../../utils';
import { InpaintingCanvas, InpaintingCanvasHandles } from '../image-processing/InpaintingCanvas';
import { ImageVariationModal } from './modals/ImageVariationModal';
import { useTheme } from '../../contexts/ThemeContext';
import { getComponentStyles } from '../../constants/design-system';

// Icons
const HandIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M18 11V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v0"/>
    <path d="M14 10V4a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v2"/>
    <path d="M10 10.5V6a2 2 0 0 0-2-2v0a2 2 0 0 0-2 2v8"/>
    <path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>
  </svg>
);

const MousePointerIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z"/>
    <path d="M13 13l6 6"/>
  </svg>
);

const PlayIcon: React.FC<{className?: string}> = ({className}) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <polygon points="5 3 19 12 5 21 5 3"/>
  </svg>
);

interface NodePort {
  id: string;
  type: 'input' | 'output';
  x: number;
  y: number;
}

interface CanvasNode {
  id: string;
  type: 'image' | 'generate' | 'enhance' | 'inpaint' | 'upload' | 'empty';
  x: number;
  y: number;
  width: number;
  height: number;
  imageData?: string; // base64
  mimeType?: string;
  prompt?: string;
  status: 'idle' | 'processing' | 'complete' | 'error';
  selected: boolean;
  parentId?: string;
  outputPorts: NodePort[];
  inputPorts: NodePort[];
}

interface Connection {
  id: string;
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
}

type Tool = 'select' | 'hand';
type BackgroundPattern = 'grid' | 'dots' | 'plain';

interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

interface CreativeCanvasProps {
  onError: (error: string | null) => void;
}

export const CreativeCanvas: React.FC<CreativeCanvasProps> = ({ onError }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const styles = getComponentStyles(theme);
  
  // Canvas state with localStorage initialization
  const [nodes, setNodes] = useState<CanvasNode[]>(() => {
    try {
      const saved = localStorage.getItem('canvas-nodes');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Note: imageData is not persisted to avoid localStorage quota issues
        // Images only exist during the current session
        // Reset any 'processing' nodes to 'idle' since there are no active operations on mount
        return parsed.map((node: CanvasNode) => {
          if (node.status === 'processing') {
            return {
              ...node,
              status: 'idle'
            };
          }
          return node;
        });
      }
      return [];
    } catch {
      return [];
    }
  });
  const [connections, setConnections] = useState<Connection[]>(() => {
    try {
      const saved = localStorage.getItem('canvas-connections');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [viewport, setViewport] = useState<Viewport>(() => {
    try {
      const saved = localStorage.getItem('canvas-viewport');
      return saved ? JSON.parse(saved) : { x: 400, y: 300, zoom: 1 };
    } catch {
      return { x: 400, y: 300, zoom: 1 };
    }
  });
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Tool state
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [backgroundPattern, setBackgroundPattern] = useState<BackgroundPattern>(() => {
    try {
      const saved = localStorage.getItem('canvas-background-pattern');
      return (saved as BackgroundPattern) || 'grid';
    } catch {
      return 'grid';
    }
  });
  
  // Interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const lastClickRef = useRef<{ nodeId: string; time: number } | null>(null);
  const [assetGenModal, setAssetGenModal] = useState<{
    isOpen: boolean;
    stage: 'analyzing' | 'selecting';
    nodeId: string | null;
    suggestions: string[];
    selected: Set<string>;
    customAsset: string;
  }>({
    isOpen: false,
    stage: 'analyzing',
    nodeId: null,
    suggestions: [],
    selected: new Set(),
    customAsset: ''
  });
  const [emptyNodeModal, setEmptyNodeModal] = useState<{
    isOpen: boolean;
    nodeId: string | null;
  }>({
    isOpen: false,
    nodeId: null
  });
  
  // Inpainting modal state
  const [inpaintingModal, setInpaintingModal] = useState<{
    isOpen: boolean;
    nodeId: string | null;
  }>({
    isOpen: false,
    nodeId: null
  });

  // Image variation modal state
  const [variationModal, setVariationModal] = useState<{
    isOpen: boolean;
    nodeId: string | null;
  }>({
    isOpen: false,
    nodeId: null
  });
  const [inpaintBrushSize, setInpaintBrushSize] = useState(40);
  const [inpaintInstruction, setInpaintInstruction] = useState('');
  const inpaintCanvasRef = useRef<InpaintingCanvasHandles>(null);
  
  // Generation panel state
  const [showGenerationPanel, setShowGenerationPanel] = useState(false);
  const [generationMode, setGenerationMode] = useState<'text' | 'assets'>('text');
  const [textPrompt, setTextPrompt] = useState('');
  const [assetObjects, setAssetObjects] = useState('');
  const [referenceImageForAssets, setReferenceImageForAssets] = useState<string | null>(null);
  const [isGeneratingInPanel, setIsGeneratingInPanel] = useState(false);
  const [isEnhancingPrompt, setIsEnhancingPrompt] = useState(false);
  const [generatedResults, setGeneratedResults] = useState<Array<{ id: string; base64: string; prompt: string }>>([]);
  const [genStyle, setGenStyle] = useState<'photorealistic' | 'artistic' | 'anime'>('photorealistic');
  const [genAspectRatio, setGenAspectRatio] = useState<'1:1' | '16:9' | '9:16'>('1:1');
  const [genQuality, setGenQuality] = useState<'standard' | 'high'>('high');
  const [genNumImages, setGenNumImages] = useState<1 | 2 | 4>(4);
  
  // Gallery panel state
  const [showGalleryPanel, setShowGalleryPanel] = useState(false);
  const [galleryImages, setGalleryImages] = useState<Array<{ id: string; base64: string; prompt: string; createdAt: Date }>>(() => {
    try {
      const saved = localStorage.getItem('canvas-gallery');
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.map((img: any) => ({
          ...img,
          createdAt: new Date(img.createdAt)
        }));
      }
      return [];
    } catch {
      return [];
    }
  });
  
  // Empty node generation state
  const [emptyNodeGenModal, setEmptyNodeGenModal] = useState<{
    isOpen: boolean;
    nodeId: string | null;
    prompt: string;
    style: 'photorealistic' | 'artistic' | 'anime';
    aspectRatio: '1:1' | '16:9' | '9:16';
    quality: 'standard' | 'high';
    isGenerating: boolean;
  }>({
    isOpen: false,
    nodeId: null,
    prompt: '',
    style: 'photorealistic',
    aspectRatio: '1:1',
    quality: 'high',
    isGenerating: false
  });
  
  // Connection drawing
  const [isDrawingConnection, setIsDrawingConnection] = useState(false);
  const [connectionStart, setConnectionStart] = useState<{ nodeId: string; portId: string } | null>(null);
  const [connectionEnd, setConnectionEnd] = useState<{ x: number; y: number } | null>(null);

  // History for undo/redo
  const [history, setHistory] = useState<{ nodes: CanvasNode[]; connections: Connection[] }[]>([{ nodes: [], connections: [] }]);
  const [historyIndex, setHistoryIndex] = useState(0);

  // Image cache
  const imageCache = useRef<Map<string, HTMLImageElement>>(new Map());

  const selectedNode = nodes.find(n => n.id === selectedNodeId);

  // Helper function to save nodes without imageData to avoid localStorage quota issues
  const saveNodesToLocalStorage = useCallback((nodesToSave: CanvasNode[]) => {
    try {
      const nodesWithoutImages = nodesToSave.map(node => ({
        ...node,
        imageData: undefined // Don't persist large base64 data
      }));
      localStorage.setItem('canvas-nodes', JSON.stringify(nodesWithoutImages));
    } catch (err) {
      console.error('Failed to save nodes:', err);
    }
  }, []);

  // Persist canvas state to localStorage (excluding imageData to avoid quota issues)
  useEffect(() => {
    saveNodesToLocalStorage(nodes);
  }, [nodes, saveNodesToLocalStorage]);

  useEffect(() => {
    try {
      localStorage.setItem('canvas-connections', JSON.stringify(connections));
    } catch (err) {
      console.error('Failed to save connections:', err);
    }
  }, [connections]);

  useEffect(() => {
    try {
      localStorage.setItem('canvas-viewport', JSON.stringify(viewport));
    } catch (err) {
      console.error('Failed to save viewport:', err);
    }
  }, [viewport]);

  // Persist background pattern preference
  useEffect(() => {
    try {
      localStorage.setItem('canvas-background-pattern', backgroundPattern);
    } catch (err) {
      console.error('Failed to save background pattern:', err);
    }
  }, [backgroundPattern]);

  // Persist gallery images
  useEffect(() => {
    try {
      const galleryToSave = galleryImages.map(img => ({
        ...img,
        createdAt: img.createdAt.toISOString()
      }));
      localStorage.setItem('canvas-gallery', JSON.stringify(galleryToSave));
    } catch (err) {
      console.error('Failed to save gallery:', err);
    }
  }, [galleryImages]);

  // Convert screen coordinates to canvas coordinates
  const screenToCanvas = useCallback((screenX: number, screenY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    
    const rect = canvas.getBoundingClientRect();
    const x = (screenX - rect.left - viewport.x) / viewport.zoom;
    const y = (screenY - rect.top - viewport.y) / viewport.zoom;
    return { x, y };
  }, [viewport]);

  // Save to history
  const saveToHistory = useCallback(() => {
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push({ 
      nodes: JSON.parse(JSON.stringify(nodes)),
      connections: JSON.parse(JSON.stringify(connections))
    });
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  }, [history, historyIndex, nodes, connections]);

  // Undo/Redo
  const handleUndo = useCallback(() => {
    if (historyIndex > 0) {
      const prevState = history[historyIndex - 1];
      setNodes(JSON.parse(JSON.stringify(prevState.nodes)));
      setConnections(JSON.parse(JSON.stringify(prevState.connections)));
      setHistoryIndex(historyIndex - 1);
    }
  }, [historyIndex, history]);

  const handleRedo = useCallback(() => {
    if (historyIndex < history.length - 1) {
      const nextState = history[historyIndex + 1];
      setNodes(JSON.parse(JSON.stringify(nextState.nodes)));
      setConnections(JSON.parse(JSON.stringify(nextState.connections)));
      setHistoryIndex(historyIndex + 1);
    }
  }, [historyIndex, history]);

  // Create a new image node
  const createImageNode = (x: number, y: number, imageData: string, mimeType: string, parentId?: string): CanvasNode => {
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

  // Render canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Theme-aware colors with neumorphic design
    const canvasColors = isDark ? {
      background: '#0f172a',
      grid: '#1e293b',
      connection: '#3b82f6',
      connectionActive: '#60a5fa',
      nodeBackground: '#1a2332',
      nodeBackgroundHover: '#1f2937',
      nodeBackgroundSelected: '#1e3a5f',
      nodeBorder: 'rgba(255, 255, 255, 0.05)',
      nodeBorderHover: 'rgba(255, 255, 255, 0.1)',
      nodeBorderSelected: 'rgba(59, 130, 246, 0.4)',
      nodeShadowLight: 'rgba(255, 255, 255, 0.05)',
      nodeShadowDark: 'rgba(0, 0, 0, 0.6)',
      nodeHeaderBackground: 'rgba(30, 41, 59, 0.5)',
      nodeHeaderText: '#e2e8f0',
      nodePlaceholder: '#1e293b',
      nodePlaceholderText: '#475569',
      processingOverlay: 'rgba(0, 0, 0, 0.7)',
      processingText: '#3b82f6',
      inputPort: '#3b82f6',
      inputPortBorder: '#1e40af',
      outputPort: '#10b981',
      outputPortBorder: '#059669',
      addButton: '#3b82f6',
      addButtonIcon: '#ffffff',
      selection: '#3b82f6',
      selectionFill: 'rgba(59, 130, 246, 0.1)',
    } : {
      background: '#e8ecf0',
      grid: '#d1d9e2',
      connection: '#3b82f6',
      connectionActive: '#60a5fa',
      nodeBackground: '#e8ecf0',
      nodeBackgroundHover: '#ecf0f4',
      nodeBackgroundSelected: '#dbeafe',
      nodeBorder: 'rgba(0, 0, 0, 0.05)',
      nodeBorderHover: 'rgba(0, 0, 0, 0.08)',
      nodeBorderSelected: 'rgba(59, 130, 246, 0.3)',
      nodeShadowLight: 'rgba(255, 255, 255, 0.9)',
      nodeShadowDark: 'rgba(163, 177, 198, 0.6)',
      nodeHeaderBackground: 'rgba(226, 232, 240, 0.5)',
      nodeHeaderText: '#475569',
      nodePlaceholder: '#d1d9e2',
      nodePlaceholderText: '#94a3b8',
      processingOverlay: 'rgba(255, 255, 255, 0.9)',
      processingText: '#3b82f6',
      inputPort: '#3b82f6',
      inputPortBorder: '#1e40af',
      outputPort: '#10b981',
      outputPortBorder: '#059669',
      addButton: '#3b82f6',
      addButtonIcon: '#ffffff',
      selection: '#3b82f6',
      selectionFill: 'rgba(59, 130, 246, 0.15)',
    };

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Fill background
    ctx.fillStyle = canvasColors.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    ctx.save();
    ctx.translate(viewport.x, viewport.y);
    ctx.scale(viewport.zoom, viewport.zoom);
    
    // Draw background pattern based on user preference
    // Skip pattern rendering when zoomed out too far to improve performance
    if (backgroundPattern === 'grid' && viewport.zoom >= 0.4) {
      // Draw grid lines
      const gridSize = 50;
      const startX = Math.floor(-viewport.x / viewport.zoom / gridSize) * gridSize;
      const startY = Math.floor(-viewport.y / viewport.zoom / gridSize) * gridSize;
      const endX = startX + canvas.width / viewport.zoom + gridSize;
      const endY = startY + canvas.height / viewport.zoom + gridSize;
      
      ctx.strokeStyle = canvasColors.grid;
      ctx.lineWidth = 1 / viewport.zoom;
      
      // Limit the number of grid lines to prevent performance issues
      const maxLines = 200;
      const xStep = Math.max(gridSize, Math.ceil((endX - startX) / gridSize / maxLines) * gridSize);
      const yStep = Math.max(gridSize, Math.ceil((endY - startY) / gridSize / maxLines) * gridSize);
      
      for (let x = startX; x < endX; x += xStep) {
        ctx.beginPath();
        ctx.moveTo(x, startY);
        ctx.lineTo(x, endY);
        ctx.stroke();
      }
      
      for (let y = startY; y < endY; y += yStep) {
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(endX, y);
        ctx.stroke();
      }
    } else if (backgroundPattern === 'dots' && viewport.zoom >= 0.4) {
      // Draw dot pattern
      const dotSpacing = 25;
      const dotSize = 1.5 / viewport.zoom;
      const startX = Math.floor(-viewport.x / viewport.zoom / dotSpacing) * dotSpacing;
      const startY = Math.floor(-viewport.y / viewport.zoom / dotSpacing) * dotSpacing;
      const endX = startX + canvas.width / viewport.zoom + dotSpacing;
      const endY = startY + canvas.height / viewport.zoom + dotSpacing;
      
      ctx.fillStyle = canvasColors.grid;
      
      // Limit the number of dots to prevent performance issues
      const maxDotsPerAxis = 150;
      const xStep = Math.max(dotSpacing, Math.ceil((endX - startX) / dotSpacing / maxDotsPerAxis) * dotSpacing);
      const yStep = Math.max(dotSpacing, Math.ceil((endY - startY) / dotSpacing / maxDotsPerAxis) * dotSpacing);
      
      for (let x = startX; x < endX; x += xStep) {
        for (let y = startY; y < endY; y += yStep) {
          ctx.beginPath();
          ctx.arc(x, y, dotSize, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // If backgroundPattern === 'plain' or zoomed out too far, draw nothing (just the background color)
    
    // Draw connections with modern styling
    connections.forEach(conn => {
      const sourceNode = nodes.find(n => n.id === conn.sourceNodeId);
      const targetNode = nodes.find(n => n.id === conn.targetNodeId);
      const sourcePort = sourceNode?.outputPorts.find(p => p.id === conn.sourcePortId);
      const targetPort = targetNode?.inputPorts.find(p => p.id === conn.targetPortId);
      
      if (sourceNode && targetNode && sourcePort && targetPort) {
        const startX = sourceNode.x + sourcePort.x;
        const startY = sourceNode.y + sourcePort.y;
        const endX = targetNode.x + targetPort.x;
        const endY = targetNode.y + targetPort.y;
        
        // Smooth bezier curve
        const controlOffset = Math.abs(endX - startX) * 0.5;
        
        // Gradient stroke
        const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
        gradient.addColorStop(0, '#10b981');
        gradient.addColorStop(1, '#3b82f6');
        ctx.strokeStyle = gradient;
        ctx.lineWidth = 2.5 / viewport.zoom;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          startX + controlOffset, startY,
          endX - controlOffset, endY,
          endX, endY
        );
        ctx.stroke();
      }
    });
    
    // Draw connection being created with animated style
    if (isDrawingConnection && connectionStart && connectionEnd) {
      const sourceNode = nodes.find(n => n.id === connectionStart.nodeId);
      const sourcePort = sourceNode?.outputPorts.find(p => p.id === connectionStart.portId);
      
      if (sourceNode && sourcePort) {
        const startX = sourceNode.x + sourcePort.x;
        const startY = sourceNode.y + sourcePort.y;
        const endX = connectionEnd.x;
        const endY = connectionEnd.y;
        
        const controlOffset = Math.abs(endX - startX) * 0.5;
        
        ctx.strokeStyle = canvasColors.connectionActive;
        ctx.lineWidth = 2.5 / viewport.zoom;
        ctx.lineCap = 'round';
        ctx.setLineDash([8 / viewport.zoom, 4 / viewport.zoom]);
        
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.bezierCurveTo(
          startX + controlOffset, startY,
          endX - controlOffset, endY,
          endX, endY
        );
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    
    // Draw nodes
    nodes.forEach(node => {
      ctx.save();
      
      // Node background
      const isHovered = hoveredNodeId === node.id;
      const isSelected = node.selected;
      
      // Neumorphic rounded corners (softer, larger radius)
      const radius = 20;
      
      // Helper function to draw rounded rect path
      const drawRoundedRect = (x: number, y: number, width: number, height: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + width - r, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + r);
        ctx.lineTo(x + width, y + height - r);
        ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
        ctx.lineTo(x + r, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
      };
      
      // Neumorphic shadow effect - dark shadow (bottom-right)
      const shadowOffset = 8 / viewport.zoom;
      const shadowBlur = 16 / viewport.zoom;
      
      ctx.save();
      ctx.shadowColor = canvasColors.nodeShadowDark;
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetX = shadowOffset;
      ctx.shadowOffsetY = shadowOffset;
      
      ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
      drawRoundedRect(node.x, node.y, node.width, node.height, radius);
      ctx.fill();
      ctx.restore();
      
      // Neumorphic shadow effect - light shadow (top-left) 
      ctx.save();
      ctx.shadowColor = canvasColors.nodeShadowLight;
      ctx.shadowBlur = shadowBlur;
      ctx.shadowOffsetX = -shadowOffset / 2;
      ctx.shadowOffsetY = -shadowOffset / 2;
      
      ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
      drawRoundedRect(node.x, node.y, node.width, node.height, radius);
      ctx.fill();
      ctx.restore();
      
      // Main node body fill (no shadow)
      ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
      drawRoundedRect(node.x, node.y, node.width, node.height, radius);
      ctx.fill();
      
      // Subtle border
      ctx.strokeStyle = isSelected ? canvasColors.nodeBorderSelected : isHovered ? canvasColors.nodeBorderHover : canvasColors.nodeBorder;
      ctx.lineWidth = isSelected ? 2 / viewport.zoom : 1 / viewport.zoom;
      ctx.stroke();
      
      // Neumorphic header - subtle, integrated design
      const headerHeight = 40;
      
      ctx.fillStyle = canvasColors.nodeHeaderBackground;
      ctx.beginPath();
      ctx.moveTo(node.x + radius, node.y);
      ctx.lineTo(node.x + node.width - radius, node.y);
      ctx.quadraticCurveTo(node.x + node.width, node.y, node.x + node.width, node.y + radius);
      ctx.lineTo(node.x + node.width, node.y + headerHeight);
      ctx.lineTo(node.x, node.y + headerHeight);
      ctx.lineTo(node.x, node.y + radius);
      ctx.quadraticCurveTo(node.x, node.y, node.x + radius, node.y);
      ctx.closePath();
      ctx.fill();
      
      // Subtle separator line below header
      ctx.strokeStyle = canvasColors.nodeBorder;
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.beginPath();
      ctx.moveTo(node.x + 12, node.y + headerHeight);
      ctx.lineTo(node.x + node.width - 12, node.y + headerHeight);
      ctx.stroke();
      
      // Node title with modern typography
      ctx.fillStyle = canvasColors.nodeHeaderText;
      ctx.font = `600 ${11 / viewport.zoom}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'left';
      ctx.letterSpacing = '0.5px';
      // Display "IMAGE" for empty nodes to make them look identical
      const displayType = node.type === 'empty' ? 'IMAGE' : node.type.toUpperCase();
      ctx.fillText(displayType, node.x + 16, node.y + 25);
      
      // Image preview or placeholder with better spacing
      if (node.imageData) {
        let img = imageCache.current.get(node.id);
        
        if (!img) {
          img = new Image();
          const mimeType = node.mimeType || 'image/png';
          img.src = `data:${mimeType};base64,${node.imageData}`;
          imageCache.current.set(node.id, img);
          
          img.onload = () => {
            requestAnimationFrame(() => renderCanvas());
          };
        }
        
        if (img.complete && img.naturalHeight !== 0) {
          const imgPadding = 12;
          const imgY = node.y + headerHeight + imgPadding;
          const imgHeight = node.height - headerHeight - imgPadding * 2;
          const imgWidth = node.width - imgPadding * 2;
          const imgRadius = 12;
          
          ctx.save();
          // Rounded image container with neumorphic feel
          ctx.beginPath();
          ctx.moveTo(node.x + imgPadding + imgRadius, imgY);
          ctx.lineTo(node.x + imgPadding + imgWidth - imgRadius, imgY);
          ctx.quadraticCurveTo(node.x + imgPadding + imgWidth, imgY, node.x + imgPadding + imgWidth, imgY + imgRadius);
          ctx.lineTo(node.x + imgPadding + imgWidth, imgY + imgHeight - imgRadius);
          ctx.quadraticCurveTo(node.x + imgPadding + imgWidth, imgY + imgHeight, node.x + imgPadding + imgWidth - imgRadius, imgY + imgHeight);
          ctx.lineTo(node.x + imgPadding + imgRadius, imgY + imgHeight);
          ctx.quadraticCurveTo(node.x + imgPadding, imgY + imgHeight, node.x + imgPadding, imgY + imgHeight - imgRadius);
          ctx.lineTo(node.x + imgPadding, imgY + imgRadius);
          ctx.quadraticCurveTo(node.x + imgPadding, imgY, node.x + imgPadding + imgRadius, imgY);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(img, node.x + imgPadding, imgY, imgWidth, imgHeight);
          ctx.restore();
        }
      } else {
        // Draw placeholder for empty nodes with neumorphic design
        const imgPadding = 12;
        const imgY = node.y + headerHeight + imgPadding;
        const imgHeight = node.height - headerHeight - imgPadding * 2;
        const imgWidth = node.width - imgPadding * 2;
        const imgRadius = 12;
        
        // Inner shadow effect for inset appearance
        ctx.save();
        ctx.fillStyle = canvasColors.nodePlaceholder;
        ctx.beginPath();
        ctx.moveTo(node.x + imgPadding + imgRadius, imgY);
        ctx.lineTo(node.x + imgPadding + imgWidth - imgRadius, imgY);
        ctx.quadraticCurveTo(node.x + imgPadding + imgWidth, imgY, node.x + imgPadding + imgWidth, imgY + imgRadius);
        ctx.lineTo(node.x + imgPadding + imgWidth, imgY + imgHeight - imgRadius);
        ctx.quadraticCurveTo(node.x + imgPadding + imgWidth, imgY + imgHeight, node.x + imgPadding + imgWidth - imgRadius, imgY + imgHeight);
        ctx.lineTo(node.x + imgPadding + imgRadius, imgY + imgHeight);
        ctx.quadraticCurveTo(node.x + imgPadding, imgY + imgHeight, node.x + imgPadding, imgY + imgHeight - imgRadius);
        ctx.lineTo(node.x + imgPadding, imgY + imgRadius);
        ctx.quadraticCurveTo(node.x + imgPadding, imgY, node.x + imgPadding + imgRadius, imgY);
        ctx.closePath();
        ctx.fill();
        
        // Subtle inset border
        ctx.strokeStyle = canvasColors.nodeBorder;
        ctx.lineWidth = 1 / viewport.zoom;
        ctx.stroke();
        ctx.restore();
        
        // Draw icon or text for empty state
        if (node.status !== 'processing') {
          ctx.fillStyle = canvasColors.nodePlaceholderText;
          ctx.font = `500 ${12 / viewport.zoom}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('Empty', node.x + node.width / 2, node.y + node.height / 2 + 4);
        }
      }
      
      // Processing overlay with neumorphic design
      if (node.status === 'processing') {
        const imgPadding = 12;
        const overlayY = node.y + headerHeight + imgPadding;
        const overlayHeight = node.height - headerHeight - imgPadding * 2;
        const overlayWidth = node.width - imgPadding * 2;
        const overlayRadius = 12;
        
        ctx.fillStyle = canvasColors.processingOverlay;
        ctx.beginPath();
        ctx.moveTo(node.x + imgPadding + overlayRadius, overlayY);
        ctx.lineTo(node.x + imgPadding + overlayWidth - overlayRadius, overlayY);
        ctx.quadraticCurveTo(node.x + imgPadding + overlayWidth, overlayY, node.x + imgPadding + overlayWidth, overlayY + overlayRadius);
        ctx.lineTo(node.x + imgPadding + overlayWidth, overlayY + overlayHeight - overlayRadius);
        ctx.quadraticCurveTo(node.x + imgPadding + overlayWidth, overlayY + overlayHeight, node.x + imgPadding + overlayWidth - overlayRadius, overlayY + overlayHeight);
        ctx.lineTo(node.x + imgPadding + overlayRadius, overlayY + overlayHeight);
        ctx.quadraticCurveTo(node.x + imgPadding, overlayY + overlayHeight, node.x + imgPadding, overlayY + overlayHeight - overlayRadius);
        ctx.lineTo(node.x + imgPadding, overlayY + overlayRadius);
        ctx.quadraticCurveTo(node.x + imgPadding, overlayY, node.x + imgPadding + overlayRadius, overlayY);
        ctx.closePath();
        ctx.fill();
        
        ctx.fillStyle = canvasColors.processingText;
        ctx.font = `600 ${11 / viewport.zoom}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('Processing...', node.x + node.width / 2, node.y + node.height / 2);
      }
      
      // Draw neumorphic ports with soft shadows
      node.inputPorts.forEach(port => {
        const portSize = 8 / viewport.zoom;
        const portX = node.x + port.x;
        const portY = node.y + port.y;
        
        // Soft outer glow
        const glowGradient = ctx.createRadialGradient(portX, portY, 0, portX, portY, portSize + 4 / viewport.zoom);
        glowGradient.addColorStop(0, isDark ? 'rgba(59, 130, 246, 0.5)' : 'rgba(59, 130, 246, 0.6)');
        glowGradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(portX, portY, portSize + 4 / viewport.zoom, 0, Math.PI * 2);
        ctx.fill();
        
        // Port body with gradient
        const portGradient = ctx.createRadialGradient(
          portX - portSize * 0.3, portY - portSize * 0.3, 0,
          portX, portY, portSize
        );
        portGradient.addColorStop(0, isDark ? '#60a5fa' : '#93c5fd');
        portGradient.addColorStop(1, canvasColors.inputPort);
        ctx.fillStyle = portGradient;
        ctx.beginPath();
        ctx.arc(portX, portY, portSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Subtle border
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.5 / viewport.zoom;
        ctx.stroke();
      });
      
      node.outputPorts.forEach(port => {
        const portSize = 8 / viewport.zoom;
        const portX = node.x + port.x;
        const portY = node.y + port.y;
        
        // Soft outer glow
        const glowGradient = ctx.createRadialGradient(portX, portY, 0, portX, portY, portSize + 4 / viewport.zoom);
        glowGradient.addColorStop(0, isDark ? 'rgba(16, 185, 129, 0.5)' : 'rgba(16, 185, 129, 0.6)');
        glowGradient.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = glowGradient;
        ctx.beginPath();
        ctx.arc(portX, portY, portSize + 4 / viewport.zoom, 0, Math.PI * 2);
        ctx.fill();
        
        // Port body with gradient
        const portGradient = ctx.createRadialGradient(
          portX - portSize * 0.3, portY - portSize * 0.3, 0,
          portX, portY, portSize
        );
        portGradient.addColorStop(0, isDark ? '#34d399' : '#6ee7b7');
        portGradient.addColorStop(1, canvasColors.outputPort);
        ctx.fillStyle = portGradient;
        ctx.beginPath();
        ctx.arc(portX, portY, portSize, 0, Math.PI * 2);
        ctx.fill();
        
        // Subtle border
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.5 / viewport.zoom;
        ctx.stroke();
      });
      
      // Add neumorphic (+) button at output port position (only visible on hover and only for nodes with images)
      if (isHovered && node.imageData && node.outputPorts.length > 0) {
        const port = node.outputPorts[0];
        const buttonSize = 26 / viewport.zoom;
        const buttonX = node.x + port.x;
        const buttonY = node.y + port.y;
        
        // Neumorphic shadow for button
        ctx.save();
        ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(163, 177, 198, 0.5)';
        ctx.shadowBlur = 8 / viewport.zoom;
        ctx.shadowOffsetX = 3 / viewport.zoom;
        ctx.shadowOffsetY = 3 / viewport.zoom;
        
        // Button gradient background
        const buttonGradient = ctx.createRadialGradient(
          buttonX - buttonSize * 0.15, buttonY - buttonSize * 0.15, 0, 
          buttonX, buttonY, buttonSize / 2
        );
        buttonGradient.addColorStop(0, isDark ? '#6366f1' : '#818cf8');
        buttonGradient.addColorStop(1, isDark ? '#4f46e5' : '#6366f1');
        ctx.fillStyle = buttonGradient;
        ctx.beginPath();
        ctx.arc(buttonX, buttonY, buttonSize / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        
        // Button border with subtle highlight
        ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2 / viewport.zoom;
        ctx.beginPath();
        ctx.arc(buttonX, buttonY, buttonSize / 2, 0, Math.PI * 2);
        ctx.stroke();
        
        // Plus icon with softer appearance
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5 / viewport.zoom;
        ctx.lineCap = 'round';
        const iconSize = 6 / viewport.zoom;
        ctx.beginPath();
        ctx.moveTo(buttonX, buttonY - iconSize);
        ctx.lineTo(buttonX, buttonY + iconSize);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(buttonX - iconSize, buttonY);
        ctx.lineTo(buttonX + iconSize, buttonY);
        ctx.stroke();
      }
      
      ctx.restore();
    });
    
    // Draw selection rectangle
    if (isSelecting && selectionRect) {
      ctx.save();
      ctx.strokeStyle = canvasColors.selection;
      ctx.fillStyle = canvasColors.selectionFill;
      ctx.lineWidth = 2 / viewport.zoom;
      ctx.setLineDash([5 / viewport.zoom, 5 / viewport.zoom]);
      
      const rect = {
        x: Math.min(selectionRect.x, selectionRect.x + selectionRect.width),
        y: Math.min(selectionRect.y, selectionRect.y + selectionRect.height),
        width: Math.abs(selectionRect.width),
        height: Math.abs(selectionRect.height)
      };
      
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
      ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
      
      ctx.setLineDash([]);
    ctx.restore();
    }
    
    ctx.restore();
  }, [nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern]);

  // Render on changes
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Handle mouse wheel for zoom
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    // Limit zoom between 0.3 (zoom out) and 3 (zoom in) to prevent performance issues
    const newZoom = Math.max(0.3, Math.min(3, viewport.zoom * zoomFactor));
    
    const zoomRatio = newZoom / viewport.zoom;
    const newX = mouseX - (mouseX - viewport.x) * zoomRatio;
    const newY = mouseY - (mouseY - viewport.y) * zoomRatio;
    
    setViewport({ x: newX, y: newY, zoom: newZoom });
  }, [viewport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // Check if point is inside node
  const getNodeAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      if (x >= node.x && x <= node.x + node.width &&
          y >= node.y && y <= node.y + node.height) {
        return node;
      }
    }
    return null;
  }, [nodes]);

  // Check if clicking on the (+) button (at output port position)
  const getAddButtonAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    for (let i = nodes.length - 1; i >= 0; i--) {
      const node = nodes[i];
      
      // Only nodes with images have the (+) button
      if (!node.imageData || node.outputPorts.length === 0) continue;
      
      const port = node.outputPorts[0];
      const buttonSize = 20 / viewport.zoom;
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
  }, [nodes, viewport]);

  // Check if clicking on output port
  const getOutputPortAt = useCallback((x: number, y: number): { node: CanvasNode; port: NodePort } | null => {
    for (const node of nodes) {
      for (const port of node.outputPorts) {
        const portX = node.x + port.x;
        const portY = node.y + port.y;
        const distance = Math.sqrt(Math.pow(x - portX, 2) + Math.pow(y - portY, 2));
        if (distance < 10 / viewport.zoom) {
          return { node, port };
        }
      }
    }
    return null;
  }, [nodes, viewport]);

  // Check if clicking on input port
  const getInputPortAt = useCallback((x: number, y: number): { node: CanvasNode; port: NodePort } | null => {
    for (const node of nodes) {
      for (const port of node.inputPorts) {
        const portX = node.x + port.x;
        const portY = node.y + port.y;
        const distance = Math.sqrt(Math.pow(x - portX, 2) + Math.pow(y - portY, 2));
        if (distance < 10 / viewport.zoom) {
          return { node, port };
        }
      }
    }
    return null;
  }, [nodes, viewport]);

  // Handle click on empty node
  const handleEmptyNodeClick = useCallback((nodeId: string) => {
    setEmptyNodeModal({ isOpen: true, nodeId });
  }, []);

  // Handle mouse down
  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    
    // Check if clicking on (+) button first
    const addButtonNode = getAddButtonAtPosition(canvasPos.x, canvasPos.y);
    if (addButtonNode) {
      setContextMenu({ x: e.clientX, y: e.clientY, nodeId: addButtonNode.id });
      return;
    }
    
    // Right click for context menu
    if (e.button === 2) {
      const node = getNodeAtPosition(canvasPos.x, canvasPos.y);
      if (node) {
        setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
      }
      return;
    }
    
    // Middle mouse or hand tool for panning
    if (e.button === 1 || activeTool === 'hand') {
      setIsPanning(true);
      setDragStart({ x: mouseX, y: mouseY });
      return;
    }
    
    // Check if clicking on output port to start connection
    const outputPort = getOutputPortAt(canvasPos.x, canvasPos.y);
    if (outputPort) {
      setIsDrawingConnection(true);
      setConnectionStart({ nodeId: outputPort.node.id, portId: outputPort.port.id });
      setConnectionEnd({ x: canvasPos.x, y: canvasPos.y });
      return;
    }
    
    // Check if clicking on node
    const clickedNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    if (clickedNode) {
      // Open modal if it's an empty node
      if (clickedNode.type === 'empty') {
        handleEmptyNodeClick(clickedNode.id);
        return;
      }
      
      // Check for double-click (within 300ms on same node with image)
      const now = Date.now();
      const lastClick = lastClickRef.current;
      
      if (lastClick && 
          lastClick.nodeId === clickedNode.id && 
          now - lastClick.time < 300 &&
          clickedNode.imageData) {
        // Double-click detected - show context menu
        setContextMenu({ x: e.clientX, y: e.clientY, nodeId: clickedNode.id });
        lastClickRef.current = null; // Reset to prevent triple-click
        return;
      }
      
      // Store this click for double-click detection
      lastClickRef.current = { nodeId: clickedNode.id, time: now };
      
      // Handle multi-selection with Ctrl/Cmd key
      if (e.ctrlKey || e.metaKey) {
        const newSelectedIds = new Set(selectedNodeIds);
        if (newSelectedIds.has(clickedNode.id)) {
          newSelectedIds.delete(clickedNode.id);
        } else {
          newSelectedIds.add(clickedNode.id);
        }
        setSelectedNodeIds(newSelectedIds);
        setSelectedNodeId(newSelectedIds.size === 1 ? Array.from(newSelectedIds)[0] : null);
        setNodes(nodes.map(n => ({ ...n, selected: newSelectedIds.has(n.id) })));
      } else {
        // Single selection
      setSelectedNodeId(clickedNode.id);
        setSelectedNodeIds(new Set([clickedNode.id]));
      setNodes(nodes.map(n => ({ ...n, selected: n.id === clickedNode.id })));
      }
      
      setIsDragging(true);
      setDragStart({ x: canvasPos.x, y: canvasPos.y });
    } else {
      // Clicking on empty space - start selection rectangle
      if (activeTool === 'select' && !e.ctrlKey && !e.metaKey) {
        setIsSelecting(true);
        setSelectionRect({ x: canvasPos.x, y: canvasPos.y, width: 0, height: 0 });
      setSelectedNodeId(null);
        setSelectedNodeIds(new Set());
        setNodes(nodes.map(n => ({ ...n, selected: false })));
      } else {
        setSelectedNodeId(null);
        setSelectedNodeIds(new Set());
      setNodes(nodes.map(n => ({ ...n, selected: false })));
    }
    }
  }, [activeTool, nodes, screenToCanvas, getNodeAtPosition, getOutputPortAt, getAddButtonAtPosition, handleEmptyNodeClick, selectedNodeIds]);

  // Handle mouse move
  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    
    // Update hovered node
    const hoveredNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    setHoveredNodeId(hoveredNode?.id || null);
    
    // Update cursor based on hover state
    const canvas = canvasRef.current;
    if (canvas) {
      const addButton = getAddButtonAtPosition(canvasPos.x, canvasPos.y);
      if (addButton) {
        canvas.style.cursor = 'pointer';
      } else if (hoveredNode) {
        // Show pointer cursor for empty nodes (clickable), move for others (draggable)
        canvas.style.cursor = hoveredNode.type === 'empty' ? 'pointer' : 'move';
      } else if (activeTool === 'hand' || isPanning) {
        canvas.style.cursor = 'grab';
      } else {
        canvas.style.cursor = 'default';
      }
    }
    
    if (isPanning) {
      const dx = mouseX - dragStart.x;
      const dy = mouseY - dragStart.y;
      setViewport(prev => ({ ...prev, x: prev.x + dx, y: prev.y + dy }));
      setDragStart({ x: mouseX, y: mouseY });
      return;
    }
    
    if (isDrawingConnection) {
      setConnectionEnd({ x: canvasPos.x, y: canvasPos.y });
      return;
    }
    
    if (isSelecting && selectionRect) {
      // Update selection rectangle
      const width = canvasPos.x - selectionRect.x;
      const height = canvasPos.y - selectionRect.y;
      setSelectionRect({ ...selectionRect, width, height });
      return;
    }
    
    if (isDragging && selectedNodeIds.size > 0) {
      const dx = canvasPos.x - dragStart.x;
      const dy = canvasPos.y - dragStart.y;
      
      setNodes(nodes.map(n => 
        selectedNodeIds.has(n.id)
          ? { ...n, x: n.x + dx, y: n.y + dy }
          : n
      ));
      
      setDragStart({ x: canvasPos.x, y: canvasPos.y });
    }
  }, [isPanning, isDragging, isDrawingConnection, isSelecting, selectionRect, dragStart, selectedNodeIds, nodes, screenToCanvas, getNodeAtPosition, getAddButtonAtPosition, activeTool, viewport]);

  // Handle mouse up
  const handleMouseUp = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvasPos = screenToCanvas(e.clientX, e.clientY);
    
    if (isDrawingConnection && connectionStart) {
      // Check if released over an input port
      const inputPort = getInputPortAt(canvasPos.x, canvasPos.y);
      
      if (inputPort && inputPort.node.id !== connectionStart.nodeId) {
        // Create connection
        const newConnection: Connection = {
          id: `conn-${Date.now()}`,
          sourceNodeId: connectionStart.nodeId,
          sourcePortId: connectionStart.portId,
          targetNodeId: inputPort.node.id,
          targetPortId: inputPort.port.id
        };
        setConnections(prev => [...prev, newConnection]);
        saveToHistory();
      }
      
      setIsDrawingConnection(false);
      setConnectionStart(null);
      setConnectionEnd(null);
    }
    
    if (isSelecting && selectionRect) {
      // Complete selection rectangle - find nodes within the rectangle
      const rect = {
        x: Math.min(selectionRect.x, selectionRect.x + selectionRect.width),
        y: Math.min(selectionRect.y, selectionRect.y + selectionRect.height),
        width: Math.abs(selectionRect.width),
        height: Math.abs(selectionRect.height)
      };
      
      const selectedIds = new Set<string>();
      nodes.forEach(node => {
        const nodeLeft = node.x;
        const nodeRight = node.x + node.width;
        const nodeTop = node.y;
        const nodeBottom = node.y + node.height;
        
        // Check if node intersects with selection rectangle
        if (nodeLeft < rect.x + rect.width &&
            nodeRight > rect.x &&
            nodeTop < rect.y + rect.height &&
            nodeBottom > rect.y) {
          selectedIds.add(node.id);
        }
      });
      
      setSelectedNodeIds(selectedIds);
      setSelectedNodeId(selectedIds.size === 1 ? Array.from(selectedIds)[0] : null);
      setNodes(nodes.map(n => ({ ...n, selected: selectedIds.has(n.id) })));
      
      setIsSelecting(false);
      setSelectionRect(null);
    }
    
    if (isDragging) {
      saveToHistory();
    }
    
    setIsPanning(false);
    setIsDragging(false);
  }, [isDrawingConnection, isDragging, isSelecting, selectionRect, connectionStart, screenToCanvas, getInputPortAt, saveToHistory, nodes, selectedNodeIds]);

  // Handle upload image
  const handleUploadImage = async (file: File) => {
    try {
      const base64 = await fileToBase64(file);
      
      const newNode = createImageNode(0, 0, base64, file.type);
      setNodes(prev => [...prev.map(n => ({ ...n, selected: false })), newNode]);
      setSelectedNodeId(newNode.id);
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Failed to upload image');
    }
  };

  // Handle context menu actions
  const handleApplyEnhance = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    
    const newNode = createImageNode(node.x + 300, node.y, '', 'image/png', nodeId);
    newNode.status = 'processing';
    newNode.type = 'enhance';
    setNodes(prev => [...prev, newNode]);
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId: nodeId,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await enhanceImage(node.imageData, node.mimeType || 'image/png', 'Enhance image quality and details');
      
      const updatedNodes = nodes.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: result.base64, status: 'complete' as const }
          : n
      );
      setNodes(updatedNodes);
      
      // Immediately save to localStorage
      saveNodesToLocalStorage(updatedNodes);
      
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Enhancement failed');
      const errorNodes = nodes.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      );
      setNodes(errorNodes);
      
      saveNodesToLocalStorage(errorNodes);
    }
  };

  const handleApplyInpaint = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    setInpaintingModal({ isOpen: true, nodeId });
  };
  
  const handleConfirmInpaint = async () => {
    if (!inpaintingModal.nodeId) return;
    
    const maskBase64 = inpaintCanvasRef.current?.getMaskAsBase64();
    if (!maskBase64) {
      onError('Please draw a mask on the area you want to inpaint');
      return;
    }
    
    if (!inpaintInstruction.trim()) {
      onError('Please provide instructions for what to generate in the masked area');
      return;
    }
    
    const node = nodes.find(n => n.id === inpaintingModal.nodeId);
    if (!node || !node.imageData) return;
    
    setInpaintingModal({ isOpen: false, nodeId: null });
    setInpaintInstruction('');
    
    const newNode = createImageNode(node.x + 300, node.y, '', 'image/png', inpaintingModal.nodeId);
    newNode.status = 'processing';
    newNode.type = 'inpaint';
    
    const updatedNodesWithProcessing = [...nodes, newNode];
    setNodes(updatedNodesWithProcessing);
    
    // Save processing node immediately to localStorage
    saveNodesToLocalStorage(updatedNodesWithProcessing);
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId: inpaintingModal.nodeId,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await inpaintImage(node.imageData, node.mimeType || 'image/png', maskBase64, inpaintInstruction.trim());
      
      // Update nodes with result - use functional update to get latest state
      setNodes(prevNodes => {
        const updatedNodes = prevNodes.map(n => 
          n.id === newNode.id 
            ? { ...n, imageData: result.base64, status: 'complete' as const }
            : n
        );
        
        // Immediately save to localStorage
        saveNodesToLocalStorage(updatedNodes);
        
        return updatedNodes;
      });
      
      // Add to gallery
      const galleryItem = {
        id: `gallery-${Date.now()}-inpaint`,
        base64: result.base64,
        prompt: `Inpaint: ${inpaintInstruction.trim()}`,
        createdAt: new Date()
      };
      setGalleryImages(prev => [galleryItem, ...prev]);
      
      // Save to history after a delay to ensure state is updated
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Inpainting failed');
      
      // Update error state with functional update
      setNodes(prevNodes => {
        const errorNodes = prevNodes.map(n => 
          n.id === newNode.id 
            ? { ...n, status: 'error' as const }
            : n
        );
        
        // Save error state immediately
        saveNodesToLocalStorage(errorNodes);
        
        return errorNodes;
      });
    }
  };

  const handleGenerateVariation = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    setVariationModal({ isOpen: true, nodeId });
  };

  const handleConfirmVariation = async (variationPrompt: string) => {
    const node = nodes.find(n => n.id === variationModal.nodeId);
    if (!node || !node.imageData) return;
    
    setVariationModal({ isOpen: false, nodeId: null });
    
    const newNode = createImageNode(node.x + 300, node.y, '', 'image/png', variationModal.nodeId);
    newNode.status = 'processing';
    newNode.type = 'generate';
    newNode.prompt = variationPrompt.trim();
    setNodes(prev => [...prev, newNode]);
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId: variationModal.nodeId!,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    setConnections(prev => [...prev, newConnection]);
    
    try {
      // Use generateImageVariation instead of generateImageFromText
      const mimeType = node.mimeType || 'image/png';
      const results = await generateImageVariation(
        node.imageData,
        mimeType,
        variationPrompt.trim(),
        1
      );
      
      // Check if result is an error
      if (results[0] instanceof Error) {
        throw results[0];
      }
      
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: results[0] as string, status: 'complete' as const }
          : n
      ));
      
      // Add to gallery
      const galleryItem = {
        id: `gallery-${Date.now()}-variation`,
        base64: results[0] as string,
        prompt: variationPrompt.trim(),
        createdAt: new Date()
      };
      setGalleryImages(prev => [galleryItem, ...prev]);
      
      saveToHistory();
    } catch (err) {
      const errorMessage = err instanceof Error 
        ? (err.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') 
            ? 'Variation blocked by safety filters' 
            : err.message)
        : 'Generation failed';
      onError(errorMessage);
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  const handleGenerateAssets = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    
    // Open modal in analyzing stage
      setAssetGenModal({
        isOpen: true,
        stage: 'analyzing',
        nodeId,
        suggestions: [],
        selected: new Set(),
        customAsset: ''
      });
    
    // Analyze image and get AI suggestions
    try {
      const suggestedAssets = await generateAssetSuggestions(nodeId);
      
      // Move to selection stage
      setAssetGenModal(prev => ({
        ...prev,
        stage: 'selecting',
        suggestions: suggestedAssets,
        selected: new Set(suggestedAssets) // All selected by default
      }));
    } catch (err) {
      onError('Style analysis failed');
      setAssetGenModal({ isOpen: false, stage: 'analyzing', nodeId: null, suggestions: [], selected: new Set(), customAsset: '' });
    }
  };

  // Generate AI-suggested assets based on the image
  const generateAssetSuggestions = async (nodeId: string): Promise<string[]> => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    
    try {
      const suggestions = await suggestRelatedObjects(node.imageData, node.mimeType || 'image/png');
      return suggestions.length > 0 ? suggestions : ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    } catch (err) {
      return ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    }
  };

  // Handle generating image for empty node with professional interface
  const handleGenerateForEmptyNodeProfessional = async () => {
    if (!emptyNodeGenModal.nodeId || !emptyNodeGenModal.prompt.trim()) return;
    
    setEmptyNodeGenModal(prev => ({ ...prev, isGenerating: true }));
    
    // Close both modals
    setEmptyNodeModal({ isOpen: false, nodeId: null });
    setEmptyNodeGenModal({ isOpen: false, nodeId: null, prompt: '', style: 'photorealistic', aspectRatio: '1:1', quality: 'high', isGenerating: false });
    
    // Set node to processing
    setNodes(prev => prev.map(n => 
      n.id === emptyNodeGenModal.nodeId
        ? { ...n, status: 'processing' as const, type: 'generate' as const, prompt: emptyNodeGenModal.prompt }
        : n
    ));
    
    try {
      const result = await generateImageFromText({
        prompt: emptyNodeGenModal.prompt.trim(),
        numberOfImages: 1,
        aspectRatio: emptyNodeGenModal.aspectRatio,
        style: emptyNodeGenModal.style,
        quality: emptyNodeGenModal.quality
      });
      
      // Calculate dimensions based on aspect ratio
      let nodeWidth, nodeHeight;
      if (emptyNodeGenModal.aspectRatio === '1:1') {
        nodeWidth = nodeHeight = 240;
      } else if (emptyNodeGenModal.aspectRatio === '16:9') {
        nodeWidth = 320;
        nodeHeight = 180;
      } else { // 9:16
        nodeWidth = 180;
        nodeHeight = 320;
      }
      
      // Add padding for header and ports
      const finalHeight = nodeHeight + 60;
      
      setNodes(prev => prev.map(n => 
        n.id === emptyNodeGenModal.nodeId
          ? {
              ...n,
              width: nodeWidth,
              height: finalHeight,
              imageData: result[0],
              mimeType: 'image/png',
              status: 'complete' as const,
              type: 'image' as const,
              inputPorts: [{ id: 'input', type: 'input' as const, x: 0, y: finalHeight / 2 }],
              outputPorts: [{
                id: 'output',
                type: 'output' as const,
                x: nodeWidth,
                y: finalHeight / 2
              }]
            }
          : n
      ));
      
      // Add to gallery
      const galleryItem = {
        id: `gallery-${Date.now()}-empty-node`,
        base64: result[0],
        prompt: emptyNodeGenModal.prompt.trim(),
        createdAt: new Date()
      };
      setGalleryImages(prev => [galleryItem, ...prev]);
      
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Failed to generate image');
      setNodes(prev => prev.map(n => 
        n.id === emptyNodeGenModal.nodeId
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  // Handle adding custom asset
  const handleAddCustomAsset = () => {
    if (!assetGenModal.customAsset.trim()) return;
    
    const customAsset = assetGenModal.customAsset.trim();
    setAssetGenModal(prev => ({
      ...prev,
      suggestions: [...prev.suggestions, customAsset],
      selected: new Set([...prev.selected, customAsset]),
      customAsset: ''
    }));
  };

  // Generate selected assets after user confirms
  const handleConfirmAssetGeneration = async () => {
    const { nodeId, selected } = assetGenModal;
    if (!nodeId || selected.size === 0) return;
    
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setAssetGenModal({ isOpen: false, stage: 'analyzing', nodeId: null, suggestions: [], selected: new Set(), customAsset: '' });
    
    const objects = Array.from(selected);
    const startX = node.x + 300;
    const startY = node.y - (objects.length * 150) / 2;
    
    // Create all child nodes immediately with processing status
    const newNodes: CanvasNode[] = [];
    const newConnections: Connection[] = [];
    
    objects.forEach((object, index) => {
      const newNode = createImageNode(startX, startY + (index * 150), '', 'image/png', nodeId);
      newNode.status = 'processing';
      newNode.type = 'generate';
      newNode.prompt = object;
      newNodes.push(newNode);
      
      const newConnection: Connection = {
        id: `conn-${Date.now()}-${index}`,
        sourceNodeId: nodeId,
        sourcePortId: 'output',
        targetNodeId: newNode.id,
        targetPortId: 'input'
      };
      newConnections.push(newConnection);
    });
    
    // Add all nodes and connections immediately
    setNodes(prev => [...prev, ...newNodes]);
    setConnections(prev => [...prev, ...newConnections]);
    
    // Save to history immediately
    setTimeout(() => saveToHistory(), 100);
    
    // Now generate each asset asynchronously
    try {
      const description = await analyzeImageStyle(node.imageData, node.mimeType || 'image/png');
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      
      objects.forEach((object, index) => {
        const newNode = newNodes[index];
        
        // Generate each asset
        (async () => {
          try {
            const prompt = masterPrompt.replace('[OBJECT]', object);
            const result = await generateImageFromText({
              prompt,
              numberOfImages: 1,
              aspectRatio: '1:1'
            });
            
            setNodes(prev => prev.map(n => 
              n.id === newNode.id 
                ? { ...n, imageData: result[0], status: 'complete' as const }
                : n
            ));
            
            // Add to gallery
            const galleryItem = {
              id: `gallery-${Date.now()}-asset-${object}`,
              base64: result[0],
              prompt: object,
              createdAt: new Date()
            };
            setGalleryImages(prev => [galleryItem, ...prev]);
          } catch (err) {
            setNodes(prev => prev.map(n => 
              n.id === newNode.id 
                ? { ...n, status: 'error' as const }
                : n
            ));
          }
        })();
      });
    } catch (err) {
      onError('Asset generation failed');
      // Mark all nodes as error
      setNodes(prev => prev.map(n => 
        newNodes.some(newNode => newNode.id === n.id)
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  const handleColorAdjust = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    
    const instruction = window.prompt(
      'Describe color adjustment:\nExample: Make more vibrant, Increase saturation, Warmer tones',
      'Make colors more vibrant'
    );
    
    if (!instruction) return;
    
    const newNode = createImageNode(node.x + 300, node.y, '', 'image/png', nodeId);
    newNode.status = 'processing';
    newNode.type = 'enhance';
    setNodes(prev => [...prev, newNode]);
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId: nodeId,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await enhanceImage(node.imageData, node.mimeType || 'image/png', instruction);
      
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: result.base64, status: 'complete' as const }
          : n
      ));
      saveToHistory();
    } catch (err) {
      onError('Color adjustment failed');
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  const handleRemoveBackground = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    
    const newNode = createImageNode(node.x + 300, node.y, '', 'image/png', nodeId);
    newNode.status = 'processing';
    newNode.type = 'enhance';
    setNodes(prev => [...prev, newNode]);
    
    const newConnection: Connection = {
      id: `conn-${Date.now()}`,
      sourceNodeId: nodeId,
      sourcePortId: 'output',
      targetNodeId: newNode.id,
      targetPortId: 'input'
    };
    setConnections(prev => [...prev, newConnection]);
    
    try {
      const result = await enhanceImage(node.imageData, node.mimeType || 'image/png', 'Remove background, make it transparent');
      
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, imageData: result.base64, status: 'complete' as const }
          : n
      ));
      saveToHistory();
    } catch (err) {
      onError('Background removal failed');
      setNodes(prev => prev.map(n => 
        n.id === newNode.id 
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  const handleDeleteNode = (nodeId: string) => {
    setContextMenu(null);
    
    // Remove connections related to this node
    const updatedConnections = connections.filter(
      conn => conn.sourceNodeId !== nodeId && conn.targetNodeId !== nodeId
    );
    
    // Remove the node
    const updatedNodes = nodes.filter(n => n.id !== nodeId);
    
    setConnections(updatedConnections);
    setNodes(updatedNodes);
    
    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }
    
    setTimeout(() => saveToHistory(), 100);
  };

  const handleDeleteMultipleNodes = (nodeIds: string[]) => {
    setContextMenu(null);
    
    // Remove connections related to any of these nodes
    const updatedConnections = connections.filter(
      conn => !nodeIds.includes(conn.sourceNodeId) && !nodeIds.includes(conn.targetNodeId)
    );
    
    // Remove the nodes
    const updatedNodes = nodes.filter(n => !nodeIds.includes(n.id));
    
    setConnections(updatedConnections);
    setNodes(updatedNodes);
    
    // Clear selection
    setSelectedNodeIds(new Set());
    setSelectedNodeId(null);
    
    setTimeout(() => saveToHistory(), 100);
  };

  // Add empty node to canvas
  const handleAddEmptyNode = () => {
    const canvasCenter = screenToCanvas(
      window.innerWidth / 2,
      window.innerHeight / 2
    );
    
    const newNode: CanvasNode = {
      id: `node-${Date.now()}`,
      type: 'empty',
      x: canvasCenter.x - 100,
      y: canvasCenter.y - 100,
      width: 200,
      height: 200,
      status: 'idle',
      selected: false,
      outputPorts: [],
      inputPorts: []
    };
    
    setNodes(prev => [...prev, newNode]);
    setTimeout(() => saveToHistory(), 100);
  };

  // Upload image to empty node
  const handleUploadToEmptyNode = async (file: File) => {
    if (!emptyNodeModal.nodeId) return;
    
    try {
      const base64 = await fileToBase64(file);
      const mimeType = file.type;
      
      // Load image to get dimensions
      const img = new Image();
      img.src = `data:${mimeType};base64,${base64}`;
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });
      
      // Calculate dimensions maintaining aspect ratio
      const maxWidth = 300;
      const maxHeight = 300;
      let width = img.naturalWidth;
      let height = img.naturalHeight;
      
      const aspectRatio = width / height;
      
      if (width > maxWidth || height > maxHeight) {
        if (aspectRatio > 1) {
          width = maxWidth;
          height = maxWidth / aspectRatio;
        } else {
          height = maxHeight;
          width = maxHeight * aspectRatio;
        }
      }
      
      // Add padding for header and ports
      const nodeWidth = width;
      const nodeHeight = height + 60; // 40px for header, 20px for bottom padding
      
      setNodes(prev => prev.map(n => 
        n.id === emptyNodeModal.nodeId
          ? {
              ...n,
              type: 'image' as const,
              width: nodeWidth,
              height: nodeHeight,
              imageData: base64,
              mimeType,
              status: 'complete' as const,
              inputPorts: [{ id: 'input', type: 'input' as const, x: 0, y: nodeHeight / 2 }],
              outputPorts: [{
                id: 'output',
                type: 'output' as const,
                x: nodeWidth,
                y: nodeHeight / 2
              }]
            }
          : n
      ));
      
      setEmptyNodeModal({ isOpen: false, nodeId: null });
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Failed to upload image');
    }
  };

  // Generate image from text for empty node
  const handleGenerateForEmptyNode = async (prompt: string) => {
    if (!emptyNodeModal.nodeId) return;
    
    setEmptyNodeModal({ isOpen: false, nodeId: null });
    
    // Set node to processing
    setNodes(prev => prev.map(n => 
      n.id === emptyNodeModal.nodeId
        ? { ...n, status: 'processing' as const, type: 'generate' as const, prompt }
        : n
    ));
    
    try {
      const enhancedPrompt = await enhancePrompt(prompt);
      const result = await generateImageFromText({
        prompt: enhancedPrompt,
        numberOfImages: 1,
        aspectRatio: '1:1'
      });
      
      // Generated images are 1:1 ratio, resize node accordingly
      const imageSize = 240; // Standard size for 1:1 generated images
      const nodeWidth = imageSize;
      const nodeHeight = imageSize + 60; // 40px for header, 20px for bottom padding
      
      setNodes(prev => prev.map(n => 
        n.id === emptyNodeModal.nodeId
          ? {
              ...n,
              width: nodeWidth,
              height: nodeHeight,
              imageData: result[0],
              mimeType: 'image/png',
              status: 'complete' as const,
              type: 'image' as const,
              inputPorts: [{ id: 'input', type: 'input' as const, x: 0, y: nodeHeight / 2 }],
              outputPorts: [{
                id: 'output',
                type: 'output' as const,
                x: nodeWidth,
                y: nodeHeight / 2
              }]
            }
          : n
      ));
      
      // Add to gallery
      const galleryItem = {
        id: `gallery-${Date.now()}-enhanced-empty-node`,
        base64: result[0],
        prompt: prompt,
        createdAt: new Date()
      };
      setGalleryImages(prev => [galleryItem, ...prev]);
      
      setTimeout(() => saveToHistory(), 100);
    } catch (err) {
      onError('Failed to generate image');
      setNodes(prev => prev.map(n => 
        n.id === emptyNodeModal.nodeId
          ? { ...n, status: 'error' as const }
          : n
      ));
    }
  };

  // Handle prompt enhancement
  const handleEnhancePrompt = async () => {
    if (!textPrompt.trim()) return;
    
    setIsEnhancingPrompt(true);
    try {
      const enhanced = await enhancePrompt(textPrompt.trim());
      setTextPrompt(enhanced);
    } catch (err) {
      onError('Failed to enhance prompt');
    } finally {
      setIsEnhancingPrompt(false);
    }
  };

  // Handle text-to-image generation in panel
  const handleGenerateFromTextPanel = async () => {
    if (!textPrompt.trim()) {
      onError('Please enter a prompt');
      return;
    }
    
    setIsGeneratingInPanel(true);
    onError(null);
    
    try {
      const results = await generateImageFromText({
        prompt: textPrompt.trim(),
        numberOfImages: genNumImages,
        aspectRatio: genAspectRatio,
        style: genStyle,
        quality: genQuality
      });
      
      const newResults = results.map((base64, index) => ({
        id: `gen-${Date.now()}-${index}`,
        base64,
        prompt: textPrompt.trim()
      }));
      
      setGeneratedResults(prev => [...newResults, ...prev]);
      
      // Also add to gallery
      const galleryItems = results.map((base64, index) => ({
        id: `gallery-${Date.now()}-${index}`,
        base64,
        prompt: textPrompt.trim(),
        createdAt: new Date()
      }));
      setGalleryImages(prev => [...galleryItems, ...prev]);
    } catch (err) {
      onError('Generation failed');
    } finally {
      setIsGeneratingInPanel(false);
    }
  };

  // Handle asset generation in panel
  const handleGenerateAssetsPanel = async () => {
    if (!referenceImageForAssets) {
      onError('Please upload a reference image');
      return;
    }
    
    if (!assetObjects.trim()) {
      onError('Please enter objects to generate');
      return;
    }
    
    setIsGeneratingInPanel(true);
    onError(null);
    
    try {
      const description = await analyzeImageStyle(referenceImageForAssets, 'image/png');
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      
      const objects = assetObjects.split(',').map(o => o.trim()).filter(Boolean);
      const results = await Promise.all(
        objects.map(async (object) => {
          const prompt = masterPrompt.replace('[OBJECT]', object);
          const [base64] = await generateImageFromText({
            prompt,
            numberOfImages: 1,
            aspectRatio: '1:1'
          });
          return { id: `asset-${Date.now()}-${object}`, base64, prompt: object };
        })
      );
      
      setGeneratedResults(prev => [...results, ...prev]);
      
      // Also add to gallery
      const galleryItems = results.map((result) => ({
        id: `gallery-${Date.now()}-${result.id}`,
        base64: result.base64,
        prompt: result.prompt,
        createdAt: new Date()
      }));
      setGalleryImages(prev => [...galleryItems, ...prev]);
    } catch (err) {
      onError('Asset generation failed');
    } finally {
      setIsGeneratingInPanel(false);
    }
  };

  // Add generated image to canvas as node
  const handleAddGeneratedToCanvas = (result: { id: string; base64: string; prompt: string }) => {
    const canvasCenter = screenToCanvas(window.innerWidth / 2, window.innerHeight / 2);
    const newNode = createImageNode(canvasCenter.x, canvasCenter.y, result.base64, 'image/png');
    newNode.prompt = result.prompt;
    setNodes(prev => [...prev.map(n => ({ ...n, selected: false })), newNode]);
    setSelectedNodeId(newNode.id);
    setTimeout(() => saveToHistory(), 100);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check if user is typing in an input field
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || 
                       target.tagName === 'TEXTAREA' || 
                       target.isContentEditable;
      
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        // Undo/Redo should work even when typing
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        // Don't delete nodes when typing in input fields
        if (isTyping) return;
        
        // Delete selected nodes
        if (selectedNodeIds.size > 0) {
          e.preventDefault();
          handleDeleteMultipleNodes(Array.from(selectedNodeIds));
        } else if (selectedNodeId) {
          e.preventDefault();
          handleDeleteNode(selectedNodeId);
        }
      } else if (e.key === ' ') {
        // Don't activate hand tool when typing in input fields
        if (isTyping) return;
        
        e.preventDefault();
        setActiveTool('hand');
      }
    };
    
    const handleKeyUp = (e: KeyboardEvent) => {
      // Check if user is typing in an input field
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || 
                       target.tagName === 'TEXTAREA' || 
                       target.isContentEditable;
      
      if (e.key === ' ') {
        // Don't deactivate hand tool when typing in input fields
        if (isTyping) return;
        
        e.preventDefault();
        setActiveTool('select');
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleUndo, handleRedo, selectedNodeId, selectedNodeIds, handleDeleteNode, handleDeleteMultipleNodes]);

  // Resize canvas to fit container
  useEffect(() => {
    const updateCanvasSize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      renderCanvas();
    };
    
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [renderCanvas]);

  return (
    <div className={`h-full p-4 ${isDark ? 'bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900' : 'bg-gradient-to-br from-slate-100 via-slate-50 to-slate-100'}`}>
      {/* Main Canvas */}
      <div className={`h-full relative rounded-xl overflow-hidden ${isDark ? 'bg-slate-900/50 border border-slate-700/50' : 'bg-white/70 border border-slate-300'}`}>
        {/* Left Toolbar Overlay */}
        <div className={`absolute top-4 left-4 z-30 w-14 border rounded-xl p-2 space-y-2 shadow-lg backdrop-blur-sm ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        <button
          onClick={() => setActiveTool('select')}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            activeTool === 'select'
              ? 'bg-indigo-600 text-white shadow-lg'
              : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Select (V)"
        >
          <MousePointerIcon className="w-5 h-5" />
        </button>

        <button
          onClick={() => setActiveTool('hand')}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            activeTool === 'hand'
              ? 'bg-indigo-600 text-white shadow-lg'
              : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
          title="Hand (H / Space)"
        >
          <HandIcon className="w-5 h-5" />
        </button>

        <div className={`h-px my-2 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />

        <button
          onClick={handleAddEmptyNode}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all hover:bg-indigo-600 hover:text-white ${isDark ? 'bg-slate-800/50 text-slate-400' : 'bg-slate-100 text-slate-600'}`}
          title="Add Empty Node"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        </button>

        <label htmlFor="upload-node" className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all cursor-pointer ${isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'}`} title="Upload Image Node">
          <UploadIcon className="w-5 h-5" />
          <input
            id="upload-node"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0])}
          />
        </label>

        <div className={`h-px my-2 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />

        <button
          onClick={() => setShowGenerationPanel(!showGenerationPanel)}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            showGenerationPanel
              ? 'bg-purple-600 text-white shadow-lg'
              : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-purple-600 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-purple-600 hover:text-white'
          }`}
          title="AI Generation Panel"
        >
          <SparklesIcon className="w-5 h-5" />
        </button>
        
        <button
          onClick={() => setShowGalleryPanel(!showGalleryPanel)}
          className={`w-full aspect-square rounded-lg flex items-center justify-center transition-all ${
            showGalleryPanel
              ? 'bg-purple-600 text-white shadow-lg'
              : isDark ? 'bg-slate-800/50 text-slate-400 hover:bg-purple-600 hover:text-white' : 'bg-slate-100 text-slate-600 hover:bg-purple-600 hover:text-white'
          }`}
          title="Generated Images Gallery"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
            <circle cx="8.5" cy="8.5" r="1.5"/>
            <polyline points="21,15 16,10 5,21"/>
          </svg>
        </button>
      </div>
        {/* Top Toolbar */}
        <div className={`absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 backdrop-blur-sm border rounded-lg p-2 shadow-lg ${isDark ? 'bg-slate-900/90 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
          <button
            onClick={handleUndo}
            disabled={historyIndex <= 0}
            className={`p-2 rounded-md transition-all disabled:opacity-30 ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
            title="Undo (Ctrl+Z)"
          >
            <UndoIcon className="w-4 h-4" />
          </button>
          <button
            onClick={handleRedo}
            disabled={historyIndex >= history.length - 1}
            className={`p-2 rounded-md transition-all disabled:opacity-30 ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
            title="Redo (Ctrl+Shift+Z)"
          >
            <RedoIcon className="w-4 h-4" />
          </button>
          
          <div className={`h-6 w-px mx-1 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
          
          {/* Background Pattern Controls */}
          <button
            onClick={() => setBackgroundPattern('grid')}
            className={`p-2 rounded-md transition-all ${
              backgroundPattern === 'grid'
                ? 'bg-indigo-600 text-white shadow-md'
                : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
            }`}
            title="Grid View"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7" />
              <rect x="14" y="3" width="7" height="7" />
              <rect x="14" y="14" width="7" height="7" />
              <rect x="3" y="14" width="7" height="7" />
            </svg>
          </button>
          
          <button
            onClick={() => setBackgroundPattern('dots')}
            className={`p-2 rounded-md transition-all ${
              backgroundPattern === 'dots'
                ? 'bg-indigo-600 text-white shadow-md'
                : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
            }`}
            title="Dot View"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="5" cy="5" r="1.5" />
              <circle cx="12" cy="5" r="1.5" />
              <circle cx="19" cy="5" r="1.5" />
              <circle cx="5" cy="12" r="1.5" />
              <circle cx="12" cy="12" r="1.5" />
              <circle cx="19" cy="12" r="1.5" />
              <circle cx="5" cy="19" r="1.5" />
              <circle cx="12" cy="19" r="1.5" />
              <circle cx="19" cy="19" r="1.5" />
            </svg>
          </button>
          
          <button
            onClick={() => setBackgroundPattern('plain')}
            className={`p-2 rounded-md transition-all ${
              backgroundPattern === 'plain'
                ? 'bg-indigo-600 text-white shadow-md'
                : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
            }`}
            title="Plain View"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2" />
            </svg>
          </button>
          
          {/* Selection Count Indicator */}
          {selectedNodeIds.size > 0 && (
            <div className="px-3 py-1 bg-indigo-600/20 border border-indigo-500/30 rounded-md text-sm text-indigo-300 font-medium">
              {selectedNodeIds.size} selected
            </div>
          )}
          
          <div className={`w-px h-6 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
          
          <span className={`text-sm font-mono px-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
            {Math.round(viewport.zoom * 100)}%
          </span>
          <button
            onClick={() => setViewport({ x: 400, y: 300, zoom: 1 })}
            className={`px-3 py-1 text-xs rounded-md transition-all ${isDark ? 'text-slate-300 hover:text-white hover:bg-slate-700/50' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'}`}
            title="Reset View"
          >
            Reset
          </button>
          
          <div className={`w-px h-6 ${isDark ? 'bg-slate-700/50' : 'bg-slate-300'}`} />
          
          <span className={`text-xs px-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {nodes.length} node{nodes.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Canvas */}
        <div ref={containerRef} className="w-full h-full relative">
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-default"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onContextMenu={(e) => e.preventDefault()}
          />
          
          {/* Empty state overlay */}
          {nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <div className={`w-24 h-24 mx-auto mb-4 rounded-full flex items-center justify-center ${isDark ? 'bg-slate-800/50' : 'bg-slate-100'}`}>
                  <PhotoIcon className={`w-12 h-12 ${isDark ? 'text-slate-600' : 'text-slate-400'}`} />
                </div>
                <h3 className={`text-xl font-semibold mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Empty Workflow</h3>
                <p className={`${isDark ? 'text-slate-500' : 'text-slate-600'} mb-2`}>Upload an image or create an empty node to start</p>
                <p className={`text-xs ${isDark ? 'text-slate-600' : 'text-slate-500'}`}>Click a node or the green right circle to add a child</p>
              </div>
            </div>
          )}
        </div>

        {/* Context Menu */}
        {contextMenu && (
          <>
            <div 
              className="fixed inset-0 z-20"
              onClick={() => setContextMenu(null)}
            />
            <div
              className={`fixed z-30 rounded-lg shadow-xl overflow-hidden min-w-[200px] ${
                isDark 
                  ? 'bg-slate-800 border border-slate-700' 
                  : 'bg-white border border-slate-300 shadow-2xl'
              }`}
              style={{ left: contextMenu.x, top: contextMenu.y }}
            >
              {(() => {
                const node = nodes.find(n => n.id === contextMenu.nodeId);
                const isEmptyNode = node?.type === 'empty';
                
                if (isEmptyNode) {
                  return (
                    <>
                      <div className={`px-3 py-2 border-b ${
                        isDark 
                          ? 'bg-slate-700/50 border-slate-700' 
                          : 'bg-slate-100 border-slate-200'
                      }`}>
                        <span className={`text-xs font-semibold uppercase ${
                          isDark ? 'text-slate-400' : 'text-slate-600'
                        }`}>Empty Node</span>
                      </div>
                      
                      <label className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors cursor-pointer ${
                        isDark 
                          ? 'text-slate-200 hover:bg-slate-700' 
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}>
                        <UploadIcon className="w-4 h-4 text-blue-400" />
                        <span>Upload Image</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              handleUploadToEmptyNode(e.target.files[0]);
                              setContextMenu(null);
                            }
                          }}
                        />
                      </label>
                      
                      <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />
                      
                      <button
                        onClick={() => handleDeleteNode(contextMenu.nodeId)}
                        className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                          isDark 
                            ? 'text-red-400 hover:bg-red-900/20' 
                            : 'text-red-600 hover:bg-red-50'
                        }`}
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                          <line x1="10" y1="11" x2="10" y2="17"/>
                          <line x1="14" y1="11" x2="14" y2="17"/>
                        </svg>
                        <span>Delete Node</span>
                      </button>
                    </>
                  );
                }
                
                return (
                  <>
              <div className={`px-3 py-2 border-b ${
                isDark 
                  ? 'bg-slate-700/50 border-slate-700' 
                  : 'bg-slate-100 border-slate-200'
              }`}>
                <span className={`text-xs font-semibold uppercase ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}>AI Operations</span>
              </div>
              
              <button
                onClick={() => handleApplyEnhance(contextMenu.nodeId)}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-slate-200 hover:bg-slate-700' 
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <SparklesIcon className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-500'}`} />
                <span>Enhance Quality</span>
              </button>
              
              <button
                onClick={() => handleApplyInpaint(contextMenu.nodeId)}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-slate-200 hover:bg-slate-700' 
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <PaintBrushIcon className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-500'}`} />
                      <span>Inpaint Image</span>
              </button>
              
              <button
                onClick={() => handleGenerateVariation(contextMenu.nodeId)}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-slate-200 hover:bg-slate-700' 
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <PlayIcon className={`w-4 h-4 ${isDark ? 'text-indigo-400' : 'text-indigo-500'}`} />
                <span>Create Variation</span>
              </button>
              
              <button
                onClick={() => handleGenerateAssets(contextMenu.nodeId)}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-slate-200 hover:bg-slate-700' 
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <svg className={`w-4 h-4 ${isDark ? 'text-teal-400' : 'text-teal-500'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7"/>
                  <rect x="14" y="3" width="7" height="7"/>
                  <rect x="14" y="14" width="7" height="7"/>
                  <rect x="3" y="14" width="7" height="7"/>
                </svg>
                <span>Generate Assets</span>
              </button>
              
              <div className={`h-px my-1 ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />
              
              <button
                onClick={() => {
                  const node = nodes.find(n => n.id === contextMenu.nodeId);
                  if (node?.imageData) {
                    const link = document.createElement('a');
                    link.href = `data:${node.mimeType};base64,${node.imageData}`;
                    link.download = `node-${node.id}.png`;
                    link.click();
                  }
                  setContextMenu(null);
                }}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-slate-200 hover:bg-slate-700' 
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <DownloadIcon className={`w-4 h-4 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
                <span>Download</span>
              </button>
              
              <div className={`h-px ${isDark ? 'bg-slate-700' : 'bg-slate-200'}`} />
              
              <button
                onClick={() => handleDeleteNode(contextMenu.nodeId)}
                className={`w-full px-4 py-2.5 text-left text-sm flex items-center gap-3 transition-colors ${
                  isDark 
                    ? 'text-red-400 hover:bg-red-900/20' 
                    : 'text-red-600 hover:bg-red-50'
                }`}
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  <line x1="10" y1="11" x2="10" y2="17"/>
                  <line x1="14" y1="11" x2="14" y2="17"/>
                </svg>
                <span>Delete Node</span>
              </button>
                  </>
                );
              })()}
            </div>
          </>
        )}

        {/* Asset Generation Modal */}
        {assetGenModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className={`rounded-2xl shadow-2xl max-w-2xl w-full mx-4 overflow-hidden ${
              isDark 
                ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700' 
                : 'bg-gradient-to-br from-white to-slate-50 border border-slate-300'
            }`}>
              {assetGenModal.stage === 'analyzing' ? (
                // Analyzing Stage
                <div className="p-8 text-center">
                  <div className="mb-6">
                    <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-500/20 rounded-full mb-4 animate-pulse">
                      <SparklesIcon className="w-8 h-8 text-blue-400" />
                    </div>
                    <h3 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Analyzing Style...
                    </h3>
                    <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                      AI is analyzing your image to suggest relevant assets
                    </p>
                  </div>
                  
                  <div className="flex justify-center gap-2">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              ) : (
                // Selection Stage
                <div className="flex flex-col max-h-[80vh]">
                  <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
                    <h3 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                      Select Assets to Generate
                    </h3>
                    <p className={isDark ? 'text-slate-400' : 'text-slate-600'}>
                      Choose which assets you want to create based on your image style
                    </p>
                  </div>
                  
                  <div className="p-6 overflow-y-auto flex-1">
                    {/* Custom Asset Input */}
                    <div className="mb-6">
                      <label className={`block text-sm font-medium mb-2 ${
                        isDark ? 'text-slate-300' : 'text-slate-700'
                      }`}>Add Custom Asset</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={assetGenModal.customAsset}
                          onChange={(e) => setAssetGenModal(prev => ({ ...prev, customAsset: e.target.value }))}
                          placeholder="Enter custom asset name..."
                          className={`flex-1 px-4 py-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                            isDark 
                              ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500 focus:border-transparent'
                              : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-blue-500'
                          }`}
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              handleAddCustomAsset();
                            }
                          }}
                        />
                        <button
                          onClick={handleAddCustomAsset}
                          disabled={!assetGenModal.customAsset.trim()}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-lg transition-colors"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {assetGenModal.suggestions.map((suggestion) => (
                        <label
                          key={suggestion}
                          className={`
                            relative flex items-center gap-3 p-4 rounded-lg border-2 transition-all cursor-pointer
                            ${assetGenModal.selected.has(suggestion)
                              ? 'border-blue-500 bg-blue-500/10'
                              : isDark 
                                ? 'border-slate-700 bg-slate-800/50 hover:border-slate-600'
                                : 'border-slate-300 bg-slate-100 hover:border-slate-400'
                            }
                          `}
                        >
                          <input
                            type="checkbox"
                            checked={assetGenModal.selected.has(suggestion)}
                            onChange={(e) => {
                              const newSelected = new Set(assetGenModal.selected);
                              if (e.target.checked) {
                                newSelected.add(suggestion);
                              } else {
                                newSelected.delete(suggestion);
                              }
                              setAssetGenModal(prev => ({ ...prev, selected: newSelected }));
                            }}
                            className={`w-5 h-5 text-blue-500 rounded focus:ring-2 focus:ring-blue-500 ${
                              isDark ? 'bg-slate-700 border-slate-600' : 'bg-white border-slate-300'
                            }`}
                          />
                          <span className={`text-sm font-medium capitalize ${
                            isDark ? 'text-white' : 'text-slate-900'
                          }`}>{suggestion}</span>
                          {assetGenModal.selected.has(suggestion) && (
                            <svg className="absolute top-2 right-2 w-4 h-4 text-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </label>
                      ))}
                    </div>
                    
                    <div className={`mt-4 p-4 rounded-lg ${
                      isDark 
                        ? 'bg-slate-800/50 border border-slate-700' 
                        : 'bg-slate-100 border border-slate-300'
                    }`}>
                      <p className={`text-sm ${
                        isDark ? 'text-slate-400' : 'text-slate-600'
                      }`}>
                        💡 <span className={`font-semibold ${
                          isDark ? 'text-slate-300' : 'text-slate-700'
                        }`}>Tip:</span> Selected assets will be generated as child nodes connected to your image
                      </p>
                    </div>
                  </div>
                  
                  <div className={`p-6 border-t flex justify-between items-center ${
                    isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'
                  }`}>
                    <div className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {assetGenModal.selected.size} asset{assetGenModal.selected.size !== 1 ? 's' : ''} selected
                    </div>
                    <div className="flex gap-3">
                      <button
                        onClick={() => setAssetGenModal({ isOpen: false, stage: 'analyzing', nodeId: null, suggestions: [], selected: new Set(), customAsset: '' })}
                        className={`px-6 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                          isDark 
                            ? 'text-slate-300 bg-slate-700 hover:bg-slate-600'
                            : 'text-slate-700 bg-slate-200 hover:bg-slate-300'
                        }`}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleConfirmAssetGeneration}
                        disabled={assetGenModal.selected.size === 0}
                        className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-all shadow-lg hover:shadow-blue-500/50"
                      >
                        Generate {assetGenModal.selected.size > 0 && `(${assetGenModal.selected.size})`}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Empty Node Modal */}
        {emptyNodeModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden">
              <div className="p-6 border-b border-slate-700">
                <h3 className="text-2xl font-bold text-white mb-2">Add Content to Node</h3>
                <p className="text-slate-400">Choose how you want to fill this node</p>
              </div>
              
              <div className="p-6 space-y-3">
                {/* Upload Image Option */}
                <label
                  htmlFor="empty-node-upload"
                  className="block p-6 rounded-lg border-2 border-slate-700 bg-slate-800/50 hover:border-blue-500 hover:bg-blue-500/10 cursor-pointer transition-all group"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center group-hover:bg-blue-500/30 transition-colors">
                      <UploadIcon className="w-6 h-6 text-blue-400" />
                    </div>
                    <div>
                      <h4 className="text-lg font-semibold text-white">Upload Image</h4>
                      <p className="text-sm text-slate-400">Choose an image from your computer</p>
                    </div>
                  </div>
                  <input
                    id="empty-node-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleUploadToEmptyNode(file);
                        e.target.value = ''; // Reset input
                      }
                    }}
                  />
                </label>

                {/* Generate from Text Option */}
                <button
                  onClick={() => {
                    setEmptyNodeGenModal({
                      isOpen: true,
                      nodeId: emptyNodeModal.nodeId,
                      prompt: '',
                      style: 'photorealistic',
                      aspectRatio: '1:1',
                      quality: 'high',
                      isGenerating: false
                    });
                  }}
                  className="w-full p-6 rounded-lg border-2 border-slate-700 bg-slate-800/50 hover:border-purple-500 hover:bg-purple-500/10 transition-all group text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-lg bg-purple-500/20 flex items-center justify-center group-hover:bg-purple-500/30 transition-colors">
                      <SparklesIcon className="w-6 h-6 text-purple-400" />
                    </div>
                    <div>
                      <h4 className="text-lg font-semibold text-white">Generate from Text</h4>
                      <p className="text-sm text-slate-400">Create an image using AI description</p>
                    </div>
                  </div>
                </button>
              </div>
              
              <div className="p-6 border-t border-slate-700 bg-slate-900/50">
                <button
                  onClick={() => setEmptyNodeModal({ isOpen: false, nodeId: null })}
                  className="w-full px-6 py-2.5 text-sm font-medium text-slate-300 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Empty Node Generation Modal */}
      {emptyNodeGenModal.isOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-xl overflow-hidden">
            {/* Header */}
            <div className="p-6 border-b border-slate-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-purple-600 rounded-lg flex items-center justify-center">
                    <SparklesIcon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-white">Generate Image</h3>
                    <p className="text-sm text-slate-400">Create an image for this node</p>
                  </div>
                </div>
                <button
                  onClick={() => setEmptyNodeGenModal({ isOpen: false, nodeId: null, prompt: '', style: 'photorealistic', aspectRatio: '1:1', quality: 'high', isGenerating: false })}
                  className="text-slate-400 hover:text-white transition-colors"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Prompt Input */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">
                  Describe Your Image
                </label>
                <textarea
                  value={emptyNodeGenModal.prompt}
                  onChange={(e) => setEmptyNodeGenModal(prev => ({ ...prev, prompt: e.target.value }))}
                  placeholder="A serene mountain lake at sunset, with dramatic clouds reflecting on still water..."
                  className="w-full h-24 px-4 py-3 bg-slate-800/80 border border-slate-700 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
                  disabled={emptyNodeGenModal.isGenerating}
                />
              </div>

              {/* Style */}
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-2">Style</label>
                <select
                  value={emptyNodeGenModal.style}
                  onChange={(e) => setEmptyNodeGenModal(prev => ({ ...prev, style: e.target.value as any }))}
                  className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
                  disabled={emptyNodeGenModal.isGenerating}
                >
                  <option value="photorealistic">Photorealistic</option>
                  <option value="artistic">Artistic</option>
                  <option value="anime">Anime</option>
                </select>
              </div>

              {/* Aspect Ratio and Quality */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Aspect Ratio</label>
                  <select
                    value={emptyNodeGenModal.aspectRatio}
                    onChange={(e) => setEmptyNodeGenModal(prev => ({ ...prev, aspectRatio: e.target.value as any }))}
                    className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
                    disabled={emptyNodeGenModal.isGenerating}
                  >
                    <option value="1:1">Square (1:1)</option>
                    <option value="16:9">Landscape (16:9)</option>
                    <option value="9:16">Portrait (9:16)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-300 mb-2">Quality</label>
                  <select
                    value={emptyNodeGenModal.quality}
                    onChange={(e) => setEmptyNodeGenModal(prev => ({ ...prev, quality: e.target.value as any }))}
                    className="w-full px-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none cursor-pointer"
                    disabled={emptyNodeGenModal.isGenerating}
                  >
                    <option value="standard">Standard</option>
                    <option value="high">High Quality</option>
                  </select>
                </div>
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerateForEmptyNodeProfessional}
                disabled={emptyNodeGenModal.isGenerating || !emptyNodeGenModal.prompt.trim()}
                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
              >
                {emptyNodeGenModal.isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    Generate Image
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inpainting Modal */}
      {inpaintingModal.isOpen && (() => {
        const node = nodes.find(n => n.id === inpaintingModal.nodeId);
        if (!node || !node.imageData) return null;
        
        const imageUrl = `data:${node.mimeType || 'image/png'};base64,${node.imageData}`;
        
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className={`rounded-2xl shadow-2xl max-w-4xl w-full mx-4 overflow-hidden max-h-[90vh] flex flex-col ${
              isDark 
                ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700' 
                : 'bg-gradient-to-br from-white to-slate-50 border border-slate-300'
            }`}>
              {/* Header */}
              <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-green-600 flex items-center justify-center">
                      <PaintBrushIcon className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>
                        Inpaint Image
                      </h3>
                      <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                        Paint over the area you want to modify
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setInpaintingModal({ isOpen: false, nodeId: null });
                      setInpaintInstruction('');
                    }}
                    className={`transition-colors ${
                      isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>
              
              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="space-y-6">
                  {/* Canvas */}
                  <div>
                    <label className={`block text-sm font-medium mb-3 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                      Draw Mask (paint over area to inpaint)
                    </label>
                    <div className={`rounded-xl p-4 border ${
                      isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-100 border-slate-300'
                    }`}>
                      <InpaintingCanvas
                        ref={inpaintCanvasRef}
                        imageUrl={imageUrl}
                        brushSize={inpaintBrushSize}
                      />
                    </div>
                  </div>

                  {/* Brush Size */}
                  <div>
                    <label className={`block text-sm font-medium mb-3 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                      Brush Size: {inpaintBrushSize}px
                    </label>
                    <div className="flex items-center gap-4">
                      <input
                        type="range"
                        min="10"
                        max="100"
                        value={inpaintBrushSize}
                        onChange={(e) => setInpaintBrushSize(Number(e.target.value))}
                        className={`flex-1 h-2 rounded-lg appearance-none cursor-pointer ${
                          isDark ? 'bg-slate-700' : 'bg-slate-300'
                        }`}
                      />
                      <button
                        onClick={() => inpaintCanvasRef.current?.clearMask()}
                        className={`px-4 py-2 text-white text-sm font-medium rounded-lg transition-colors ${
                          isDark ? 'bg-slate-700 hover:bg-slate-600' : 'bg-slate-600 hover:bg-slate-700'
                        }`}
                      >
                        Clear Mask
                      </button>
                    </div>
                  </div>

                  {/* Instruction */}
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                      What should be generated in the masked area?
                    </label>
                    <textarea
                      value={inpaintInstruction}
                      onChange={(e) => setInpaintInstruction(e.target.value)}
                      placeholder="Example: A beautiful sunset, A person smiling, Remove the object, etc..."
                      className={`w-full h-24 px-4 py-3 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-green-500 ${
                        isDark 
                          ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500 focus:border-transparent'
                          : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-green-500'
                      }`}
                    />
                  </div>

                  {/* Instructions */}
                  <div className={`rounded-lg p-4 ${
                    isDark 
                      ? 'bg-blue-500/10 border border-blue-500/30' 
                      : 'bg-blue-50 border border-blue-200'
                  }`}>
                    <h4 className={`text-sm font-semibold mb-2 ${
                      isDark ? 'text-blue-300' : 'text-blue-700'
                    }`}>💡 How to use:</h4>
                    <ul className={`text-sm space-y-1 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>
                      <li>1. Paint over the area you want to modify using your mouse or touch</li>
                      <li>2. Adjust brush size if needed</li>
                      <li>3. Describe what should appear in the masked area</li>
                      <li>4. Click "Generate Inpaint" to create the result</li>
                    </ul>
                  </div>
                </div>
              </div>
              
              {/* Footer */}
              <div className={`p-6 border-t ${
                isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'
              }`}>
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => {
                      setInpaintingModal({ isOpen: false, nodeId: null });
                      setInpaintInstruction('');
                    }}
                    className={`px-6 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isDark 
                        ? 'text-slate-300 bg-slate-700 hover:bg-slate-600'
                        : 'text-slate-700 bg-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmInpaint}
                    className="px-6 py-2.5 text-sm font-medium text-white bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 rounded-lg transition-all shadow-lg flex items-center gap-2"
                  >
                    <PaintBrushIcon className="w-4 h-4" />
                    Generate Inpaint
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Image Variation Modal */}
      {variationModal.isOpen && (() => {
        const node = nodes.find(n => n.id === variationModal.nodeId);
        if (!node || !node.imageData) return null;
        
        return (
          <ImageVariationModal
            isOpen={variationModal.isOpen}
            imageData={node.imageData}
            mimeType={node.mimeType || 'image/png'}
            onConfirm={handleConfirmVariation}
            onCancel={() => setVariationModal({ isOpen: false, nodeId: null })}
          />
        );
      })()}

      {/* AI Generation Panel - Floating Overlay */}
      {showGenerationPanel && (
        <div className={`fixed right-4 top-24 bottom-8 w-[380px] z-50 backdrop-blur-xl border rounded-xl flex flex-col overflow-hidden shadow-2xl ${
          isDark 
            ? 'bg-slate-900/95 border-slate-700/50' 
            : 'bg-white/95 border-slate-300'
        }`}>
          {/* Panel Header */}
          <div className={`p-4 border-b ${isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
            <div className="flex items-center justify-between mb-3">
              <h3 className={`text-lg font-semibold flex items-center gap-2 ${
                isDark ? 'text-white' : 'text-slate-900'
              }`}>
                <SparklesIcon className="w-5 h-5 text-purple-400" />
                AI Generation
              </h3>
              <button
                onClick={() => setShowGenerationPanel(false)}
                className={`transition-colors ${
                  isDark ? 'text-slate-400 hover:text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
            
            {/* Mode Tabs */}
            <div className="flex gap-2">
              <button
                onClick={() => setGenerationMode('text')}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  generationMode === 'text'
                    ? 'bg-indigo-600 text-white'
                    : isDark
                      ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Text to Image
              </button>
              <button
                onClick={() => setGenerationMode('assets')}
                className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  generationMode === 'assets'
                    ? 'bg-indigo-600 text-white'
                    : isDark
                      ? 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Asset Generator
              </button>
            </div>
          </div>

          {/* Generation Form */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {generationMode === 'text' ? (
              <>
                {/* Describe Your Image */}
                <div>
                  <label className={`block text-sm font-medium mb-2 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>
                    Describe Your Image
                  </label>
                  <div className="relative">
                    <textarea
                      value={textPrompt}
                      onChange={(e) => setTextPrompt(e.target.value)}
                      placeholder="A serene mountain lake at sunset, with dramatic clouds reflecting on still water, photorealistic style..."
                      className={`w-full h-32 px-4 py-3 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                        isDark 
                          ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500 focus:border-transparent'
                          : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400 focus:border-indigo-500'
                      }`}
                      disabled={isGeneratingInPanel}
                    />
                    <button
                      onClick={handleEnhancePrompt}
                      disabled={isEnhancingPrompt || !textPrompt.trim() || isGeneratingInPanel}
                      className="absolute bottom-3 right-3 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-all flex items-center gap-1.5"
                    >
                      {isEnhancingPrompt ? (
                        <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <SparklesIcon className="w-3.5 h-3.5" />
                      )}
                      Enhance
                    </button>
                  </div>
                </div>

                {/* Style */}
                <div>
                  <label className={`block text-sm font-medium mb-2 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>Style</label>
                  <select
                    value={genStyle}
                    onChange={(e) => setGenStyle(e.target.value as any)}
                    className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${
                      isDark 
                        ? 'bg-slate-800/80 border border-slate-700 text-white'
                        : 'bg-white border border-slate-300 text-slate-900'
                    }`}
                    disabled={isGeneratingInPanel}
                  >
                    <option value="photorealistic">Photorealistic</option>
                    <option value="artistic">Artistic</option>
                    <option value="anime">Anime</option>
                  </select>
                </div>

                {/* Aspect Ratio and Quality */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>Aspect Ratio</label>
                    <select
                      value={genAspectRatio}
                      onChange={(e) => setGenAspectRatio(e.target.value as any)}
                      className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${
                        isDark 
                          ? 'bg-slate-800/80 border border-slate-700 text-white'
                          : 'bg-white border border-slate-300 text-slate-900'
                      }`}
                      disabled={isGeneratingInPanel}
                    >
                      <option value="1:1">Square (1:1)</option>
                      <option value="16:9">Landscape (16:9)</option>
                      <option value="9:16">Portrait (9:16)</option>
                    </select>
                  </div>
                  <div>
                    <label className={`block text-sm font-medium mb-2 ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}>Quality</label>
                    <select
                      value={genQuality}
                      onChange={(e) => setGenQuality(e.target.value as any)}
                      className={`w-full px-4 py-2.5 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer ${
                        isDark 
                          ? 'bg-slate-800/80 border border-slate-700 text-white'
                          : 'bg-white border border-slate-300 text-slate-900'
                      }`}
                      disabled={isGeneratingInPanel}
                    >
                      <option value="standard">Standard</option>
                      <option value="high">High Quality</option>
                    </select>
                  </div>
                </div>

                {/* Number of Images */}
                <div>
                  <label className={`block text-sm font-medium mb-3 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>Number of Images</label>
                  <div className="flex gap-3">
                    {([1, 2, 4] as const).map((num) => (
                      <button
                        key={num}
                        onClick={() => setGenNumImages(num)}
                        disabled={isGeneratingInPanel}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all disabled:opacity-50 ${
                          genNumImages === num
                            ? 'bg-indigo-600 text-white'
                            : isDark
                              ? 'bg-slate-800/80 text-slate-400 hover:bg-slate-700/80'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Generate Button */}
                <button
                  onClick={handleGenerateFromTextPanel}
                  disabled={isGeneratingInPanel || !textPrompt.trim()}
                  className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  {isGeneratingInPanel ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      Generate Image
                    </>
                  )}
                </button>

                {/* Example Prompts */}
                <div>
                  <p className={`text-xs font-medium mb-2 uppercase tracking-wide ${
                    isDark ? 'text-slate-400' : 'text-slate-600'
                  }`}>Example Prompts</p>
                  <div className="space-y-2">
                    {[
                      'A modern office workspace with natural lighting and plants',
                      'A diverse team of professionals collaborating around a conference table',
                      'Fresh vegetables and fruits arranged on a clean white background',
                      'A scenic mountain landscape during golden hour'
                    ].map((example, i) => (
                      <button
                        key={i}
                        onClick={() => setTextPrompt(example)}
                        className={`w-full text-left px-3 py-2 text-xs rounded-lg transition-all ${
                          isDark 
                            ? 'text-slate-400 bg-slate-800/50 hover:bg-slate-800 hover:text-slate-300'
                            : 'text-slate-600 bg-slate-100 hover:bg-slate-200 hover:text-slate-900'
                        }`}
                        disabled={isGeneratingInPanel}
                      >
                        {example}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <label className="block">
                  <span className={`text-sm font-medium mb-2 block ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>Reference Image:</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    id="asset-ref-upload"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const base64 = await fileToBase64(file);
                        setReferenceImageForAssets(base64);
                      }
                    }}
                  />
                  <label
                    htmlFor="asset-ref-upload"
                    className={`block w-full px-4 py-3 rounded-xl cursor-pointer text-center transition-all ${
                      isDark 
                        ? 'bg-slate-800/80 border border-slate-700 text-slate-400 hover:bg-slate-700/50'
                        : 'bg-white border border-slate-300 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {referenceImageForAssets ? '✓ Image Uploaded' : 'Upload Reference Image'}
                  </label>
                </label>
                
                <div>
                  <label className={`block text-sm font-medium mb-2 ${
                    isDark ? 'text-slate-300' : 'text-slate-700'
                  }`}>Objects to Generate</label>
                  <textarea
                    value={assetObjects}
                    onChange={(e) => setAssetObjects(e.target.value)}
                    placeholder="Enter objects (comma-separated)&#10;Example: sword, shield, health potion, magic wand"
                    className={`w-full h-24 px-4 py-3 rounded-xl resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                      isDark 
                        ? 'bg-slate-800/80 border border-slate-700 text-white placeholder-slate-500'
                        : 'bg-white border border-slate-300 text-slate-900 placeholder-slate-400'
                    }`}
                    disabled={isGeneratingInPanel}
                  />
                </div>
                
                <button
                  onClick={handleGenerateAssetsPanel}
                  disabled={isGeneratingInPanel || !referenceImageForAssets || !assetObjects.trim()}
                  className="w-full py-3.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg"
                >
                  {isGeneratingInPanel ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      Generate Assets
                    </>
                  )}
                </button>
              </>
            )}

            {/* Results Grid */}
            <div>
              {generatedResults.length > 0 && (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-medium text-slate-400 uppercase tracking-wide">Generated Results</p>
                    <button
                      onClick={() => setGeneratedResults([])}
                      className="text-xs text-slate-500 hover:text-slate-300"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {generatedResults.map((result) => (
                      <button
                        key={result.id}
                        onClick={() => handleAddGeneratedToCanvas(result)}
                        className="relative group aspect-square rounded-xl overflow-hidden border-2 border-slate-700 hover:border-indigo-500 transition-all"
                        title={`Click to add: ${result.prompt}`}
                      >
                        <img
                          src={`data:image/png;base64,${result.base64}`}
                          alt={result.prompt}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <div className="text-white text-center p-2">
                            <svg className="w-8 h-8 mx-auto mb-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <line x1="12" y1="5" x2="12" y2="19" />
                              <line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                            <p className="text-xs">Add to Canvas</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Gallery Panel - Floating Overlay */}
      {showGalleryPanel && (
        <div className="fixed right-4 top-24 bottom-8 w-[380px] z-50 bg-slate-900/95 backdrop-blur-xl border border-slate-700/50 rounded-xl flex flex-col overflow-hidden shadow-2xl">
          {/* Panel Header */}
          <div className="p-6 border-b border-slate-700/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21,15 16,10 5,21"/>
                  </svg>
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white">Generated Images</h3>
                  <p className="text-sm text-slate-400">{galleryImages.length} images created</p>
                </div>
              </div>
              <button
                onClick={() => setShowGalleryPanel(false)}
                className="text-slate-400 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Gallery Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {galleryImages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-16 h-16 bg-indigo-600/20 rounded-full flex items-center justify-center mb-4">
                  <svg className="w-8 h-8 text-indigo-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                    <circle cx="8.5" cy="8.5" r="1.5"/>
                    <polyline points="21,15 16,10 5,21"/>
                  </svg>
                </div>
                <h4 className="text-lg font-semibold text-white mb-2">No images generated yet</h4>
                <p className="text-sm text-slate-400">Create your first AI-generated image above</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                {galleryImages.map((image) => (
                  <div
                    key={image.id}
                    className="group relative bg-slate-800/50 rounded-xl overflow-hidden border border-slate-700/50 hover:border-indigo-500/50 transition-all"
                  >
                    <div className="aspect-square relative">
                      <img
                        src={`data:image/png;base64,${image.base64}`}
                        alt={image.prompt}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <div className="text-center p-4">
                          <button
                            onClick={() => handleAddGeneratedToCanvas({
                              id: image.id,
                              base64: image.base64,
                              prompt: image.prompt
                            })}
                            className="w-12 h-12 bg-indigo-600 hover:bg-indigo-700 rounded-full flex items-center justify-center mb-2 transition-colors"
                            title="Add to Canvas"
                          >
                            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <line x1="12" y1="5" x2="12" y2="19" />
                              <line x1="5" y1="12" x2="19" y2="12" />
                            </svg>
                          </button>
                          <p className="text-xs text-white font-medium">Add to Canvas</p>
                        </div>
                      </div>
                    </div>
                    <div className="p-3">
                      <p className="text-sm text-white font-medium line-clamp-2 mb-1" title={image.prompt}>
                        {image.prompt}
                      </p>
                      <p className="text-xs text-slate-400">
                        {image.createdAt.toLocaleDateString()} at {image.createdAt.toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
