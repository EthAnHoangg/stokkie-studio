import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { BatchImage } from '../../types';
import { 
  SparklesIcon, PhotoIcon, UploadIcon
} from '../common/icons';
// Service calls are routed through hooks; no direct imports here
import { fileToBase64 } from '../../utils';
import { kvGet, kvSet, saveImageToIDB, getManyImagesFromIDB, deleteImageFromIDB } from '../../utils/idb';
import { ImageVariationModal } from './modals/ImageVariationModal';
import { InpaintingModal } from './modals/InpaintingModal';
import { ContextMenu as ContextMenuOverlay } from './overlays/ContextMenu';
import { GenerationPanel } from './overlays/GenerationPanel';
import { GalleryPanel } from './overlays/GalleryPanel';
import { Toolbars } from './overlays/Toolbars';
import { renderCanvas as renderCanvasModule } from './renderer/canvasRenderer';
import { useCanvasInteractions } from './hooks/useCanvasInteractions';
import type { CanvasNode, Connection, Viewport, Tool } from './types';
import { 
  createImageNode,
  createEmptyNode,
  createAnalysisNode,
  getNodeAtPosition as utilGetNodeAtPosition,
  getAddButtonAtPosition as utilGetAddButtonAtPosition,
  getPortAtPosition
} from './utils/nodeUtils';
import { runStreamingAnalysisForImage, runMetadataOnlyForImage } from '../../services/analysis';
import { AnalysisModal } from './modals/AnalysisModal';
import { useCanvasGeneration } from './hooks/useCanvasGeneration';
import { useTheme } from '../../contexts/ThemeContext';
import { useViewportControls } from './hooks/useViewportControls';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
//
import type { SnapGuide } from './utils/snapping';

//

// Types moved to ./types
type BackgroundPattern = 'dots' | 'plain';

// Viewport type moved to ./types

interface CreativeCanvasProps {
  onError: (error: string | null) => void;
}

export const CreativeCanvas: React.FC<CreativeCanvasProps> = ({ onError }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  
  // Canvas state (hydrate from IndexedDB on mount)
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 400, y: 300, zoom: 1 });
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Tool state
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [backgroundPattern, setBackgroundPattern] = useState<BackgroundPattern>('plain');
  
  // Interaction state
  const [isDragging, setIsDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredPort, setHoveredPort] = useState<{ nodeId: string; portId: string; type: 'input' | 'output' } | null>(null);
  const [snapGuidesState, setSnapGuidesState] = useState<SnapGuide[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const pendingChildPlacementRef = useRef<{ x: number; y: number; sourceNodeId: string } | null>(null);
  const lastClickRef = useRef<{ nodeId: string; time: number } | null>(null);
  
  // Clipboard state for copy/paste
  const [clipboard, setClipboard] = useState<CanvasNode[]>([]);
  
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
  const [analysisModal, setAnalysisModal] = useState<{ 
    isOpen: boolean; 
    nodeId: string | null;
    nodeIds?: string[]; // For batch analysis
  }>({ isOpen: false, nodeId: null });
  // Inpainting behavior handled by InpaintingModal; remove local canvas refs/state
  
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
  const [galleryImages, setGalleryImages] = useState<Array<{ id: string; base64: string; prompt: string; createdAt: Date }>>([]);
  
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

  // Helper to persist nodes without imageData in IDB
  const saveNodesToDB = useCallback(async (nodesToSave: CanvasNode[]) => {
    const nodesWithoutImages = nodesToSave.map(node => ({
      ...node,
      imageData: undefined
    }));
    try { await kvSet('canvas-nodes', nodesWithoutImages); } catch {}
  }, []);

  // Persist canvas nodes to IDB (excluding imageData)
  useEffect(() => {
    saveNodesToDB(nodes);
  }, [nodes, saveNodesToDB]);

  // Hydrate state from IDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [savedNodes, savedConnections, savedViewport, savedPattern, savedGallery] = await Promise.all([
          kvGet<any[]>('canvas-nodes'),
          kvGet<Connection[]>('canvas-connections'),
          kvGet<Viewport>('canvas-viewport'),
          kvGet<BackgroundPattern>('canvas-background-pattern'),
          kvGet<any[]>('canvas-gallery')
        ]);
        if (cancelled) return;
        if (savedNodes) {
          const normalized: CanvasNode[] = (savedNodes as CanvasNode[]).map((node) => node.status === 'processing' ? { ...node, status: 'idle' as const } : node);
          setNodes(normalized);
        }
        if (savedConnections) setConnections(savedConnections);
        if (savedViewport) setViewport(savedViewport);
        if (savedPattern) {
          const pattern = savedPattern as any;
          setBackgroundPattern(pattern === 'grid' ? 'dots' : pattern);
        }
        if (savedGallery) {
          setGalleryImages(savedGallery.map((img: any) => ({ ...img, createdAt: new Date(img.createdAt) })));
        }
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);

  // Persist any available imageData to IndexedDB for durability
  useEffect(() => {
    const toPersist = nodes.filter(n => n.imageData);
    if (toPersist.length === 0) return;
    toPersist.forEach(n => {
      saveImageToIDB(n.id, n.imageData as string, n.mimeType);
    });
  }, [nodes]);

  // On first mount, try to hydrate missing imageData from IndexedDB
  useEffect(() => {
    let cancelled = false;
    const missingIds = nodes.filter(n => !n.imageData).map(n => n.id);
    if (missingIds.length === 0) return;
    (async () => {
      try {
        const map = await getManyImagesFromIDB(missingIds);
        if (cancelled) return;
        const hydrated = nodes.map(n => {
          if (n.imageData) return n;
          const rec = map[n.id];
          if (rec?.base64) {
            return { ...n, imageData: rec.base64, mimeType: rec.mimeType || n.mimeType } as CanvasNode;
          }
          return n;
        });
        setNodes(hydrated);
      } catch {}
    })();
    return () => { cancelled = true; };
  // purposefully run only on mount; eslint disabled via dependency list
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    kvSet('canvas-connections', connections).catch(() => {});
  }, [connections]);

  useEffect(() => {
    kvSet('canvas-viewport', viewport).catch(() => {});
  }, [viewport]);

  // Persist background pattern preference
  useEffect(() => {
    kvSet('canvas-background-pattern', backgroundPattern).catch(() => {});
  }, [backgroundPattern]);

  // Persist gallery images (metadata-only to avoid quota)
  useEffect(() => {
    const MAX_PERSISTED = 12;
    const galleryToSave = galleryImages.slice(0, MAX_PERSISTED).map(img => ({
      id: img.id,
      prompt: img.prompt,
      createdAt: img.createdAt.toISOString()
    }));
    kvSet('canvas-gallery', galleryToSave).catch(() => {});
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

  // Zoom to selection - center selected objects in viewport
  const handleZoomToSelection = useCallback(() => {
    if (selectedNodeIds.size === 0) return;
    
    const selectedNodes = nodes.filter(n => selectedNodeIds.has(n.id));
    if (selectedNodes.length === 0) return;
    
    // Calculate bounding box of selected nodes
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    selectedNodes.forEach(node => {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + node.width);
      maxY = Math.max(maxY, node.y + node.height);
    });
    
    const selectionWidth = maxX - minX;
    const selectionHeight = maxY - minY;
    const selectionCenterX = minX + selectionWidth / 2;
    const selectionCenterY = minY + selectionHeight / 2;
    
    // Get canvas dimensions
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const canvasWidth = canvas.clientWidth;
    const canvasHeight = canvas.clientHeight;
    
    // Calculate zoom level to fit selection with some padding
    const padding = 100; // pixels of padding around selection
    const zoomX = (canvasWidth - padding * 2) / selectionWidth;
    const zoomY = (canvasHeight - padding * 2) / selectionHeight;
    const targetZoom = Math.min(zoomX, zoomY, 3); // Cap at 3x zoom
    
    // Calculate viewport position to center the selection
    const targetX = canvasWidth / 2 - selectionCenterX * targetZoom;
    const targetY = canvasHeight / 2 - selectionCenterY * targetZoom;
    
    setViewport({ x: targetX, y: targetY, zoom: targetZoom });
  }, [selectedNodeIds, nodes, setViewport]);

  // Use shared createImageNode from utils/nodeUtils

  // Render canvas
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    renderCanvasModule({
      ctx,
      canvas,
      nodes,
      connections,
      viewport,
      hoveredNodeId,
      isDrawingConnection,
      connectionStart,
      connectionEnd,
      isSelecting,
      selectionRect,
      isDark,
      backgroundPattern,
      imageCache: imageCache.current,
      requestRender: () => requestAnimationFrame(() => renderCanvas()),
      snapGuides: snapGuidesState
    });
  }, [nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern, snapGuidesState]);

  // Render on changes
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Force initial render after canvas is mounted
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    
    // Ensure canvas is sized and rendered on mount
    const initCanvas = () => {
      if (container.clientWidth > 0 && container.clientHeight > 0) {
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
        renderCanvas();
      } else {
        // Retry if container isn't ready
        requestAnimationFrame(initCanvas);
      }
    };
    
    requestAnimationFrame(initCanvas);
  }, []); // Only run once on mount

  // Viewport zoom and resize via hook
  useViewportControls({ canvasRef, containerRef, viewport, setViewport, renderCanvas });

  // Check if point is inside node
  const getNodeAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    return utilGetNodeAtPosition(nodes, x, y);
  }, [nodes]);

  // Check if clicking on the (+) button (at output port position)
  const getAddButtonAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    return utilGetAddButtonAtPosition(nodes, x, y, viewport.zoom);
  }, [nodes, viewport.zoom]);

  // Check if clicking on output port
  const getOutputPortAt = useCallback((x: number, y: number) => {
    return getPortAtPosition(nodes, x, y, viewport.zoom, 'output');
  }, [nodes, viewport.zoom]);

  // Check if clicking on input port
  const getInputPortAt = useCallback((x: number, y: number) => {
    return getPortAtPosition(nodes, x, y, viewport.zoom, 'input');
  }, [nodes, viewport.zoom]);

  // Handle click on empty node
  const handleEmptyNodeClick = useCallback((nodeId: string) => {
    setEmptyNodeModal({ isOpen: true, nodeId });
  }, []);

  const { handleMouseDown, handleMouseMove, handleMouseUp, snapGuides } = useCanvasInteractions({
    canvasRef,
    nodes,
    setNodes,
    connections,
    setConnections,
    viewport,
    setViewport,
    activeTool,
    selectedNodeId,
    setSelectedNodeId,
    selectedNodeIds,
    setSelectedNodeIds,
    hoveredNodeId,
    setHoveredNodeId,
    isPanning,
    setIsPanning,
    isDragging,
    setIsDragging,
    dragStart,
    setDragStart,
    isSelecting,
    setIsSelecting,
    selectionRect,
    setSelectionRect,
    isDrawingConnection,
    setIsDrawingConnection,
    connectionStart,
    setConnectionStart,
    connectionEnd,
    setConnectionEnd,
    setContextMenu,
    handleEmptyNodeClick,
    onOpenAnalysis: (nodeId) => setAnalysisModal({ isOpen: true, nodeId }),
    saveToHistory,
    screenToCanvas,
    getNodeAtPosition,
    getAddButtonAtPosition,
    getOutputPortAt,
    getInputPortAt,
    lastClickRef
  });

  // Sync snap guides from hook to component state for rendering
  useEffect(() => {
    setSnapGuidesState(snapGuides);
  }, [snapGuides]);

  // Lightweight animation loop for hover/selection/connection preview
  const animRef = useRef<number | null>(null);
  useEffect(() => {
    const shouldAnimate = hoveredNodeId !== null || hoveredPort !== null || isDrawingConnection || selectedNodeIds.size > 0;
    if (!shouldAnimate) {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      animRef.current = null;
      return;
    }
    const tick = () => {
      renderCanvas();
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      animRef.current = null;
    };
  }, [hoveredNodeId, hoveredPort, isDrawingConnection, selectedNodeIds, renderCanvas]);

  const handleDeepAnalyze = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    setContextMenu(null);
    // Use pending drop placement if present, otherwise default at right of parent
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x:number; y:number; sourceNodeId:string } | undefined;
    const toCanvas = (sx:number, sy:number) => screenToCanvas(sx, sy);
    let childCenterX: number;
    let parentCenterY: number;
    if (pending && pending.sourceNodeId === nodeId) {
      const c = toCanvas(pending.x, pending.y);
      childCenterX = c.x;
      parentCenterY = c.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const ANALYSIS_W = 240;
      const H_GAP = 80;
      childCenterX = parentRight + H_GAP + (ANALYSIS_W / 2);
    }
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    const analysisNode = createAnalysisNode(childCenterX, parentCenterY, node.id);
    analysisNode.status = 'processing';

    const newConn = {
      id: `conn-${Date.now()}`,
      sourceNodeId: node.id,
      sourcePortId: node.outputPorts[0]?.id || 'output',
      targetNodeId: analysisNode.id,
      targetPortId: analysisNode.inputPorts[0]?.id || 'input'
    } as Connection;
    setNodes(prev => [...prev, analysisNode]);
    setConnections(prev => [...prev, newConn]);
    setSelectedNodeId(analysisNode.id);
    setTimeout(() => saveToHistory(), 50);

    const batchLike: BatchImage = {
      id: analysisNode.id,
      file: { file: new File([], 'image.png'), previewUrl: '', base64: node.imageData!, mimeType: node.mimeType || 'image/png' },
      status: 'processing',
      feedback: null,
      metadata: null,
      editorialInfo: null,
      history: [],
      historyIndex: 0,
      enhancementPrompt: '',
      error: null
    };
    try {
      await runStreamingAnalysisForImage(batchLike, (updates) => {
        setNodes(prev => prev.map(n => {
          if (n.id !== analysisNode.id) return n;
          const next = { ...n } as any;
          next.analysis = {
            feedback: updates.feedback ?? next.analysis?.feedback ?? null,
            metadata: updates.metadata ?? next.analysis?.metadata ?? null,
            editorialInfo: updates.editorialInfo ?? next.analysis?.editorialInfo ?? null,
            enhancementPrompt: updates.enhancementPrompt ?? next.analysis?.enhancementPrompt ?? null,
            error: (updates as any).error ?? next.analysis?.error ?? null
          };
          if (updates.status) next.status = updates.status;
          return next;
        }));
      });
    } catch (e) {
      setNodes(prev => prev.map(n => n.id === analysisNode.id ? ({ ...n, status: 'error', analysis: { ...(n as any).analysis, error: 'Analysis failed' } }) : n));
    } finally {
      setTimeout(() => saveToHistory(), 50);
    }
  };

  const handleBatchDeepAnalyze = async (nodeIds: string[]) => {
    const sourceNodes = nodes.filter(n => nodeIds.includes(n.id) && n.imageData);
    if (sourceNodes.length === 0) return;
    
    setContextMenu(null);
    
    // Create analysis nodes for each source node
    const analysisNodes: CanvasNode[] = [];
    const newConnections: Connection[] = [];
    
    sourceNodes.forEach((node, index) => {
      const parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const ANALYSIS_W = 240;
      const H_GAP = 80;
      const childCenterX = parentRight + H_GAP + (ANALYSIS_W / 2);
      
      const analysisNode = createAnalysisNode(childCenterX, parentCenterY, node.id);
      analysisNode.status = 'processing';
      analysisNodes.push(analysisNode);
      
      const newConn = {
        id: `conn-${Date.now()}-${index}`,
        sourceNodeId: node.id,
        sourcePortId: node.outputPorts[0]?.id || 'output',
        targetNodeId: analysisNode.id,
        targetPortId: analysisNode.inputPorts[0]?.id || 'input'
      } as Connection;
      newConnections.push(newConn);
    });
    
    setNodes(prev => [...prev, ...analysisNodes]);
    setConnections(prev => [...prev, ...newConnections]);
    setTimeout(() => saveToHistory(), 50);
    
    // Open batch analysis modal
    setAnalysisModal({ isOpen: true, nodeId: null, nodeIds: analysisNodes.map(n => n.id) });
    
    // Run analysis for all nodes in parallel
    const analysisPromises = sourceNodes.map((node, index) => {
      const analysisNode = analysisNodes[index];
      const batchLike: BatchImage = {
        id: analysisNode.id,
        file: { file: new File([], 'image.png'), previewUrl: '', base64: node.imageData!, mimeType: node.mimeType || 'image/png' },
        status: 'processing',
        feedback: null,
        metadata: null,
        editorialInfo: null,
        history: [],
        historyIndex: 0,
        enhancementPrompt: '',
        error: null
      };
      
      return runStreamingAnalysisForImage(batchLike, (updates) => {
        setNodes(prev => prev.map(n => {
          if (n.id !== analysisNode.id) return n;
          const next = { ...n } as any;
          next.analysis = {
            feedback: updates.feedback ?? next.analysis?.feedback ?? null,
            metadata: updates.metadata ?? next.analysis?.metadata ?? null,
            editorialInfo: updates.editorialInfo ?? next.analysis?.editorialInfo ?? null,
            enhancementPrompt: updates.enhancementPrompt ?? next.analysis?.enhancementPrompt ?? null,
            error: (updates as any).error ?? next.analysis?.error ?? null
          };
          if (updates.status) next.status = updates.status;
          return next;
        }));
      }).catch(e => {
        setNodes(prev => prev.map(n => n.id === analysisNode.id ? ({ ...n, status: 'error', analysis: { ...(n as any).analysis, error: 'Analysis failed' } }) : n));
      });
    });
    
    try {
      await Promise.all(analysisPromises);
    } finally {
      setTimeout(() => saveToHistory(), 50);
    }
  };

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
  

  const handleApplyInpaint = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    
    setContextMenu(null);
    setInpaintingModal({ isOpen: true, nodeId });
  };
  
  const handleConfirmInpaintFromModal = async (maskBase64: string, instruction: string) => {
    if (!inpaintingModal.nodeId) return;
    const sourceId = inpaintingModal.nodeId;
    setInpaintingModal({ isOpen: false, nodeId: null });
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x:number; y:number; sourceNodeId:string } | undefined;
    const placement = pending && pending.sourceNodeId === sourceId ? screenToCanvas(pending.x, pending.y) : undefined;
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    await inpaintNode(sourceId, maskBase64, instruction, placement);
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
    const sourceId = node.id;
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x:number; y:number; sourceNodeId:string } | undefined;
    const placement = pending && pending.sourceNodeId === sourceId ? screenToCanvas(pending.x, pending.y) : undefined;
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    await generateVariation(sourceId, variationPrompt, placement);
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

  const handleAnalyzeMetadata = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    setContextMenu(null);
    // Prefer drop placement if present
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x:number; y:number; sourceNodeId:string } | undefined;
    let childCenterX: number;
    let parentCenterY: number;
    if (pending && pending.sourceNodeId === nodeId) {
      const c = screenToCanvas(pending.x, pending.y);
      childCenterX = c.x;
      parentCenterY = c.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
      const ANALYSIS_W = 240;
      const H_GAP = 80;
      childCenterX = parentRight + H_GAP + (ANALYSIS_W / 2);
    }
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    const analysisNode = createAnalysisNode(childCenterX, parentCenterY, node.id);
    analysisNode.status = 'processing';
    const newConn = {
      id: `conn-${Date.now()}`,
      sourceNodeId: node.id,
      sourcePortId: node.outputPorts[0]?.id || 'output',
      targetNodeId: analysisNode.id,
      targetPortId: analysisNode.inputPorts[0]?.id || 'input'
    } as Connection;
    setNodes(prev => [...prev, analysisNode]);
    setConnections(prev => [...prev, newConn]);
    setSelectedNodeId(analysisNode.id);
    setTimeout(() => saveToHistory(), 50);

    const batchLike: BatchImage = {
      id: analysisNode.id,
      file: { file: new File([], 'image.png'), previewUrl: '', base64: node.imageData!, mimeType: node.mimeType || 'image/png' },
      status: 'processing',
      feedback: null,
      metadata: null,
      editorialInfo: null,
      history: [],
      historyIndex: 0,
      enhancementPrompt: '',
      error: null
    };
    try {
      await runMetadataOnlyForImage(batchLike, (updates) => {
        setNodes(prev => prev.map(n => {
          if (n.id !== analysisNode.id) return n;
          const next = { ...n } as any;
          next.analysis = {
            feedback: next.analysis?.feedback ?? null,
            metadata: updates.metadata ?? next.analysis?.metadata ?? null,
            editorialInfo: next.analysis?.editorialInfo ?? null,
            enhancementPrompt: next.analysis?.enhancementPrompt ?? null,
            error: (updates as any).error ?? next.analysis?.error ?? null
          };
          if (updates.status) next.status = updates.status;
          return next;
        }));
      });
    } catch (e) {
      setNodes(prev => prev.map(n => n.id === analysisNode.id ? ({ ...n, status: 'error', analysis: { ...(n as any).analysis, error: 'Metadata analysis failed' } }) : n));
    } finally {
      setTimeout(() => saveToHistory(), 50);
    }
  };

  // Generate AI-suggested assets based on the image
  const generateAssetSuggestions = async (nodeId: string): Promise<string[]> => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return ['treasure chest', 'health potion', 'magic sword', 'shield', 'coin', 'key'];
    
    try {
      const suggestions = await suggestAssets(node.imageData, node.mimeType || 'image/png');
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
      await generateForNode(
        emptyNodeGenModal.nodeId,
        emptyNodeGenModal.prompt.trim(),
        emptyNodeGenModal.aspectRatio,
        emptyNodeGenModal.style,
        emptyNodeGenModal.quality
      );
    } catch {}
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
    await generateAssets(nodeId, objects);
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
    await enhanceNode(nodeId, instruction);
  };

  const handleRemoveBackground = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    setContextMenu(null);
    await enhanceNode(nodeId, 'Remove background, make it transparent');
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
    // Clean up persisted image
    deleteImageFromIDB(nodeId).catch(() => {});
    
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
    // Clean up persisted images for all removed nodes
    nodeIds.forEach(id => deleteImageFromIDB(id).catch(() => {}));
    
    // Clear selection
    setSelectedNodeIds(new Set());
    setSelectedNodeId(null);
    
    setTimeout(() => saveToHistory(), 100);
  };

  // Copy selected nodes to clipboard
  const handleCopyNodes = useCallback(() => {
    const selectedNodes = nodes.filter(n => selectedNodeIds.has(n.id));
    if (selectedNodes.length === 0) return;
    
    // Deep clone the nodes
    const copiedNodes = JSON.parse(JSON.stringify(selectedNodes));
    setClipboard(copiedNodes);
    console.log(`Copied ${copiedNodes.length} node(s)`);
  }, [nodes, selectedNodeIds]);

  // Paste nodes from clipboard
  const handlePasteNodes = useCallback(() => {
    if (clipboard.length === 0) return;
    
    // Calculate center of clipboard nodes
    let minX = Infinity, minY = Infinity;
    clipboard.forEach(node => {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
    });
    
    // Get canvas center for paste position
    const canvasCenter = screenToCanvas(
      window.innerWidth / 2,
      window.innerHeight / 2
    );
    
    // Calculate offset to paste at canvas center
    const offsetX = canvasCenter.x - minX;
    const offsetY = canvasCenter.y - minY;
    
    // Create new nodes with new IDs and offset positions
    const pastedNodes = clipboard.map(node => ({
      ...node,
      id: `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      x: node.x + offsetX,
      y: node.y + offsetY,
      selected: true
    }));
    
    // Add pasted nodes to canvas
    setNodes(prev => [
      ...prev.map(n => ({ ...n, selected: false })), // Deselect existing
      ...pastedNodes
    ]);
    
    // Select the pasted nodes
    const newNodeIds = new Set(pastedNodes.map(n => n.id));
    setSelectedNodeIds(newNodeIds);
    setSelectedNodeId(newNodeIds.size === 1 ? Array.from(newNodeIds)[0] : null);
    
    setTimeout(() => saveToHistory(), 100);
  }, [clipboard, screenToCanvas, setNodes, setSelectedNodeIds, setSelectedNodeId, saveToHistory]);

  // Duplicate selected nodes (copy + paste in place with offset)
  const handleDuplicateNodes = useCallback(() => {
    const selectedNodes = nodes.filter(n => selectedNodeIds.has(n.id));
    if (selectedNodes.length === 0) return;
    
    const DUPLICATE_OFFSET = 50; // Offset for duplicated nodes
    
    // Create duplicated nodes with new IDs and offset positions
    const duplicatedNodes = selectedNodes.map(node => ({
      ...JSON.parse(JSON.stringify(node)), // Deep clone
      id: `node-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      x: node.x + DUPLICATE_OFFSET,
      y: node.y + DUPLICATE_OFFSET,
      selected: true
    }));
    
    // Add duplicated nodes to canvas
    setNodes(prev => [
      ...prev.map(n => ({ ...n, selected: false })), // Deselect existing
      ...duplicatedNodes
    ]);
    
    // Select the duplicated nodes
    const newNodeIds = new Set(duplicatedNodes.map(n => n.id));
    setSelectedNodeIds(newNodeIds);
    setSelectedNodeId(newNodeIds.size === 1 ? Array.from(newNodeIds)[0] : null);
    
    setTimeout(() => saveToHistory(), 100);
  }, [nodes, selectedNodeIds, setNodes, setSelectedNodeIds, setSelectedNodeId, saveToHistory]);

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
      const enhanced = await enhanceTextPrompt(prompt);
      await generateForNode(emptyNodeModal.nodeId, enhanced, '1:1');
    } catch {}
  };

  // Handle prompt enhancement
  const handleEnhancePrompt = async () => {
    if (!textPrompt.trim()) return;
    
    setIsEnhancingPrompt(true);
    try {
      const enhanced = await enhanceTextPrompt(textPrompt.trim());
      setTextPrompt(enhanced);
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
      const newResults = await generateImages({
        prompt: textPrompt.trim(),
        numberOfImages: genNumImages,
        aspectRatio: genAspectRatio,
        style: genStyle,
        quality: genQuality
      });
      setGeneratedResults(prev => [...newResults, ...prev]);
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
      const objects = assetObjects.split(',').map(o => o.trim()).filter(Boolean);
      const results = await generateAssetsViaPanel({
        referenceImageBase64: referenceImageForAssets,
        referenceMimeType: 'image/png',
        objects
      });
      setGeneratedResults(prev => [...results, ...prev]);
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

  // Keyboard shortcuts via hook
  useKeyboardShortcuts({
    onUndo: handleUndo,
    onRedo: handleRedo,
    onDeleteSelected: () => {
      if (selectedNodeIds.size > 0) {
        handleDeleteMultipleNodes(Array.from(selectedNodeIds));
      } else if (selectedNodeId) {
        handleDeleteNode(selectedNodeId);
      }
    },
    onCopy: handleCopyNodes,
    onPaste: handlePasteNodes,
    onDuplicate: handleDuplicateNodes,
    hasSelection: selectedNodeIds.size > 0 || !!selectedNodeId,
    setActiveHand: (isHand) => setActiveTool(isHand ? 'hand' : 'select'),
    setActiveTool: (tool) => setActiveTool(tool),
    onSelectAll: () => {
      if (nodes.length === 0) return;
      const allIds = new Set(nodes.map(n => n.id));
      setSelectedNodeIds(allIds);
      setSelectedNodeId(null);
      setNodes(prev => prev.map(n => ({ ...n, selected: true })));
    }
  });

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

  const { generateForNode, enhanceNode, inpaintNode, generateAssets, addToGallery, generateVariation, enhanceTextPrompt, generateImages, generateAssetsViaPanel, suggestAssets } = useCanvasGeneration({
    nodes,
    setNodes,
    setConnections,
    setGalleryImages,
    saveToHistory,
    onError
  });

  return (
    <div className="h-full w-full">
      {/* Main Canvas */}
      <div className="h-full w-full relative">
        <Toolbars
          isDark={isDark}
          activeTool={activeTool}
          setActiveTool={setActiveTool as any}
          onAddEmptyNode={handleAddEmptyNode}
          onUploadNode={handleUploadImage}
          showGenerationPanel={showGenerationPanel}
          setShowGenerationPanel={setShowGenerationPanel}
          showGalleryPanel={showGalleryPanel}
          setShowGalleryPanel={setShowGalleryPanel}
          historyIndex={historyIndex}
          historyLength={history.length}
          onUndo={handleUndo}
          onRedo={handleRedo}
          backgroundPattern={backgroundPattern}
          setBackgroundPattern={setBackgroundPattern as any}
          selectedCount={selectedNodeIds.size}
          zoomPercent={Math.round(viewport.zoom * 100)}
          onResetView={() => setViewport({ x: 400, y: 300, zoom: 1 })}
          nodeCount={nodes.length}
          setViewport={setViewport}
          onZoomToSelection={handleZoomToSelection}
        />

        {/* Canvas */}
        <div ref={containerRef} className="w-full h-full relative">
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-default"
            aria-label="Canvas workspace. Use V for Select, H or Space for Hand/Pan. Cmd/Ctrl + Plus/Minus to zoom."
            title="Canvas: V=Select, H/Space=Hand, Cmd/Ctrl +/−=Zoom, Shift+F=Fit"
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
        <ContextMenuOverlay
          isDark={isDark}
          contextMenu={contextMenu}
          nodes={nodes}
          selectedNodeIds={Array.from(selectedNodeIds)}
          onClose={() => setContextMenu(null)}
          onUploadToEmptyNode={(file) => handleUploadToEmptyNode(file)}
          onDeleteNode={handleDeleteNode}
          onInpaint={handleApplyInpaint}
          onGenerateVariation={handleGenerateVariation}
          onGenerateAssets={handleGenerateAssets}
          onDeepAnalyze={handleDeepAnalyze}
          onBatchDeepAnalyze={handleBatchDeepAnalyze}
          onAnalyzeMetadata={handleAnalyzeMetadata}
          onCopyNode={(nodeId) => {
            // Select and copy the single node
            setSelectedNodeIds(new Set([nodeId]));
            setSelectedNodeId(nodeId);
            setNodes(prev => prev.map(n => ({ ...n, selected: n.id === nodeId })));
            setTimeout(() => handleCopyNodes(), 0);
          }}
          onDuplicateNode={(nodeId) => {
            // Select and duplicate the single node
            setSelectedNodeIds(new Set([nodeId]));
            setSelectedNodeId(nodeId);
            setNodes(prev => prev.map(n => ({ ...n, selected: n.id === nodeId })));
            setTimeout(() => handleDuplicateNodes(), 0);
          }}
        />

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
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
            <div className={`rounded-2xl shadow-2xl max-w-md w-full mx-4 overflow-hidden ${isDark ? 'bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700' : 'bg-white border border-slate-300' }`}>
              <div className={`p-6 border-b ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
                <h3 className={`text-2xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>Add Content to Node</h3>
                <p className={`${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Choose how you want to fill this node</p>
              </div>
              
              <div className="p-6 space-y-3">
                {/* Upload Image Option */}
                <label
                  htmlFor="empty-node-upload"
                  className={`block p-6 rounded-lg border-2 cursor-pointer transition-all group ${isDark ? 'border-slate-700 bg-slate-800/50 hover:border-blue-500 hover:bg-blue-500/10' : 'border-slate-300 bg-slate-100 hover:border-blue-500 hover:bg-blue-50'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center transition-colors ${isDark ? 'bg-blue-500/20 group-hover:bg-blue-500/30' : 'bg-blue-500/10 group-hover:bg-blue-500/20'}`}>
                      <UploadIcon className={`w-6 h-6 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                    </div>
                    <div>
                      <h4 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>Upload Image</h4>
                      <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Choose an image from your computer</p>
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
                  className={`w-full p-6 rounded-lg border-2 transition-all group text-left ${isDark ? 'border-slate-700 bg-slate-800/50 hover:border-purple-500 hover:bg-purple-500/10' : 'border-slate-300 bg-slate-100 hover:border-purple-500 hover:bg-purple-50'}`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center transition-colors ${isDark ? 'bg-purple-500/20 group-hover:bg-purple-500/30' : 'bg-purple-500/10 group-hover:bg-purple-500/20'}`}>
                      <SparklesIcon className={`w-6 h-6 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                    </div>
                    <div>
                      <h4 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>Generate from Text</h4>
                      <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Create an image using AI description</p>
                    </div>
                  </div>
                </button>
              </div>
              
              <div className={`p-6 border-t ${isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-300 bg-slate-50'}`}>
                <button
                  onClick={() => setEmptyNodeModal({ isOpen: false, nodeId: null })}
                  className={`w-full px-6 py-2.5 text-sm font-medium rounded-lg transition-colors ${isDark ? 'text-slate-300 bg-slate-700 hover:bg-slate-600' : 'text-slate-700 bg-slate-200 hover:bg-slate-300'}`}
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
        
        return (
          <InpaintingModal
            isOpen={inpaintingModal.isOpen}
            imageData={node.imageData}
            mimeType={node.mimeType || 'image/png'}
            onConfirm={handleConfirmInpaintFromModal}
            onCancel={() => setInpaintingModal({ isOpen: false, nodeId: null })}
          />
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

      {/* Analysis Modal */}
      {analysisModal.isOpen && (() => {
        // Handle both single and batch modes
        const isBatchMode = analysisModal.nodeIds && analysisModal.nodeIds.length > 0;
        const node = analysisModal.nodeId ? nodes.find(n => n.id === analysisModal.nodeId) || null : null;
        const batchNodes = isBatchMode ? nodes.filter(n => analysisModal.nodeIds!.includes(n.id)) : undefined;
        
        return (
          <AnalysisModal
            isOpen={analysisModal.isOpen}
            node={node}
            nodes={batchNodes}
            isDark={isDark}
            onClose={() => setAnalysisModal({ isOpen: false, nodeId: null, nodeIds: null })}
          />
        );
      })()}

      {/* AI Generation Panel - Floating Overlay */}
      <GenerationPanel
        isDark={isDark}
        open={showGenerationPanel}
        onClose={() => setShowGenerationPanel(false)}
        generationMode={generationMode}
        setGenerationMode={setGenerationMode}
        textPrompt={textPrompt}
        setTextPrompt={setTextPrompt}
        isEnhancingPrompt={isEnhancingPrompt}
        onEnhancePrompt={handleEnhancePrompt}
        genStyle={genStyle}
        setGenStyle={setGenStyle as any}
        genAspectRatio={genAspectRatio}
        setGenAspectRatio={setGenAspectRatio as any}
        genQuality={genQuality}
        setGenQuality={setGenQuality as any}
        genNumImages={genNumImages}
        setGenNumImages={setGenNumImages as any}
        isGeneratingInPanel={isGeneratingInPanel}
        onGenerateFromText={handleGenerateFromTextPanel}
        referenceImageForAssets={referenceImageForAssets}
        onReferenceFileSelected={async (file) => {
                        const base64 = await fileToBase64(file);
                        setReferenceImageForAssets(base64);
        }}
        assetObjects={assetObjects}
        setAssetObjects={setAssetObjects}
        onGenerateAssets={handleGenerateAssetsPanel}
        generatedResults={generatedResults}
        onClearResults={() => setGeneratedResults([])}
        onAddGeneratedToCanvas={handleAddGeneratedToCanvas}
      />

      {/* Gallery Panel - Floating Overlay */}
      <GalleryPanel
        isDark={isDark}
        open={showGalleryPanel}
        onClose={() => setShowGalleryPanel(false)}
        images={galleryImages}
        onAddToCanvas={handleAddGeneratedToCanvas}
      />
    </div>
  );
};
