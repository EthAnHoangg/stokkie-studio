import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { BatchImage, QASession } from '../../types';
import { fileToBase64 } from '../../utils';
import { kvGet, kvSet, saveImageToIDB, getManyImagesFromIDB, deleteImageFromIDB } from '../../utils/idb';
import { ImageVariationModal } from './modals/ImageVariationModal';
import { MultiInputVariationModal } from './modals/MultiInputVariationModal';
import { InpaintingModal } from './modals/InpaintingModal';
import { AssetGenerationModal } from './modals/AssetGenerationModal';
import { EmptyNodeModal } from './modals/EmptyNodeModal';
import { EmptyNodeGenerationModal } from './modals/EmptyNodeGenerationModal';
import { PromptTooltip } from './overlays/PromptTooltip';
import { ContextMenu as ContextMenuOverlay } from './overlays/ContextMenu';
import { GenerationPanel } from './overlays/GenerationPanel';
import { GalleryPanel } from './overlays/GalleryPanel';
import { Toolbars } from './overlays/Toolbars';
import { EmptyState } from './overlays/EmptyState';
import { ShortcutsHelpModal } from './overlays/ShortcutsHelpModal';
import { CommandPalette } from './overlays/CommandPalette';
import { ChatWidget } from './overlays/ChatWidget';
import { renderCanvasOptimized, clearImageCache, cleanup } from './renderer/canvasRendererOptimized';
import { useCanvasInteractions } from './hooks/useCanvasInteractions';
import type { CanvasNode, Connection, Viewport, Tool } from './types';
import {
  createImageNode,
  createAnalysisNode,
  getNodeAtPosition as utilGetNodeAtPosition,
  getPortAtPosition,
  getChatIconAtPosition as utilGetChatIconAtPosition
} from './utils/nodeUtils';
import { runStreamingAnalysisForImage, runMetadataOnlyForImage } from '../../services/analysis';
import { AnalysisModal } from './modals/AnalysisModal';
import { useCanvasGeneration } from './hooks/useCanvasGeneration';
import { useTheme } from '../../contexts/ThemeContext';
import { useViewportControls } from './hooks/useViewportControls';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

type BackgroundPattern = 'plain';


interface CreativeCanvasProps {
  onError: (error: string | null) => void;
  qaSessions: QASession[];
  onQASessionsChange: (sessions: QASession[]) => void;
  isChatWidgetOpen: boolean;
  onChatWidgetToggle: () => void;
}

export const CreativeCanvas: React.FC<CreativeCanvasProps> = ({
  onError,
  qaSessions,
  onQASessionsChange,
  isChatWidgetOpen,
  onChatWidgetToggle
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // ===== STATE DECLARATIONS =====

  // Canvas state (persisted to IndexedDB)
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 400, y: 300, zoom: 1 });
  const [isHydrated, setIsHydrated] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastClickRef = useRef<{ nodeId: string; time: number } | null>(null);

  // Tool and interaction state
  const [activeTool, setActiveTool] = useState<Tool>('select');
  const [backgroundPattern, setBackgroundPattern] = useState<BackgroundPattern>('plain');
  const [isDragging, setIsDragging] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Selection state
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedNodeIds, setSelectedNodeIds] = useState<Set<string>>(new Set());
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionRect, setSelectionRect] = useState<{ x: number; y: number; width: number; height: number } | null>(null);

  // Context menu and clipboard
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; nodeId: string } | null>(null);
  const [clipboard, setClipboard] = useState<CanvasNode[]>([]);

  // Modal states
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

  const [emptyNodeModal, setEmptyNodeModal] = useState<{ isOpen: boolean; nodeId: string | null }>({
    isOpen: false,
    nodeId: null
  });

  const [inpaintingModal, setInpaintingModal] = useState<{ isOpen: boolean; nodeId: string | null }>({
    isOpen: false,
    nodeId: null
  });

  const [variationModal, setVariationModal] = useState<{ isOpen: boolean; nodeId: string | null }>({
    isOpen: false,
    nodeId: null
  });

  const [multiInputVariationModal, setMultiInputVariationModal] = useState<{
    isOpen: boolean;
    nodeIds: [string, string] | null;
  }>({
    isOpen: false,
    nodeIds: null
  });

  const [analysisModal, setAnalysisModal] = useState<{
    isOpen: boolean;
    nodeId: string | null;
    nodeIds?: string[];
  }>({ isOpen: false, nodeId: null });

  const [promptTooltip, setPromptTooltip] = useState<{
    visible: boolean;
    prompt: string;
    nodeType?: string;
    position: { x: number; y: number };
    copied?: boolean;
  }>({ visible: false, prompt: '', nodeType: undefined, position: { x: 0, y: 0 }, copied: false });

  // Generation panel and gallery state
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
  const [showGalleryPanel, setShowGalleryPanel] = useState(false);
  const [galleryImages, setGalleryImages] = useState<Array<{ id: string; base64: string; prompt: string; createdAt: Date }>>([]);

  // UI overlay states
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [showCommandPalette, setShowCommandPalette] = useState(false);

  // Empty node generation modal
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

  // Render request tracking for event-driven rendering
  const rafIdRef = useRef<number | null>(null);
  const needsRenderRef = useRef(true);

  // Store latest state in refs to avoid useCallback dependency changes
  const stateRef = useRef({ nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern });
  stateRef.current = { nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern };

  // ===== DATA PERSISTENCE =====

  // Helper to persist nodes without imageData in IDB
  const saveNodesToDB = useCallback(async (nodesToSave: CanvasNode[]) => {
    if (!isHydrated) return; // avoid writing defaults before hydration
    const nodesWithoutImages = nodesToSave.map(node => ({
      ...node,
      imageData: undefined
    }));
    try { await kvSet('canvas-nodes', nodesWithoutImages); } catch { }
  }, [isHydrated]);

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
          const normalized: CanvasNode[] = (savedNodes as CanvasNode[]).map((node) => ({
            ...node,
            status: node.status === 'processing' ? 'idle' as const : node.status,
            createdAt: node.createdAt ? new Date(node.createdAt) : undefined
          }));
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
        setIsHydrated(true);
      } catch { }
    })();
    return () => {
      cancelled = true;
      // Cleanup renderer resources on unmount
      cleanup();
    };
  }, []);

  // Persist any available imageData to IndexedDB for durability
  useEffect(() => {
    if (!isHydrated) return;
    const toPersist = nodes.filter(n => n.imageData);
    if (toPersist.length === 0) return;
    toPersist.forEach(n => {
      saveImageToIDB(n.id, n.imageData as string, n.mimeType);
    });
  }, [nodes, isHydrated]);

  // Hydrate missing gallery image base64 from IndexedDB
  useEffect(() => {
    if (!isHydrated) return;
    const missing = galleryImages.filter(g => !g.base64).map(g => g.id);
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        const map = await getManyImagesFromIDB(missing);
        if (cancelled) return;
        const updated = galleryImages.map(g => {
          if (g.base64) return g;
          const rec = map[g.id];
          return rec?.base64 ? { ...g, base64: rec.base64 } : g;
        });
        setGalleryImages(updated);
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [galleryImages, isHydrated]);

  // Hydrate missing imageData from IndexedDB whenever nodes change and any imageData is missing
  useEffect(() => {
    if (!isHydrated) return;
    // Find nodes with missing imageData for any image-bearing node types
    const IMAGE_BEARING_TYPES = new Set(['image', 'generate', 'enhance', 'inpaint', 'upload', 'multi-input-variation']);
    const missingIds = nodes
      .filter(n => IMAGE_BEARING_TYPES.has(n.type as any) && !n.imageData)
      .map(n => n.id);
    if (missingIds.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        const map = await getManyImagesFromIDB(missingIds);
        if (cancelled) return;
        let changed = false;
        const hydrated = nodes.map(n => {
          if (IMAGE_BEARING_TYPES.has(n.type as any) && !n.imageData) {
            const rec = map[n.id];
            if (rec?.base64) {
              changed = true;
              return { ...n, imageData: rec.base64, mimeType: rec.mimeType || n.mimeType } as CanvasNode;
            }
          }
          return n;
        });
        if (changed) setNodes(hydrated);
      } catch { }
    })();
    return () => { cancelled = true; };
  }, [nodes, isHydrated]);

  // Persist connections and viewport to IDB
  useEffect(() => {
    if (!isHydrated) return;
    kvSet('canvas-connections', connections).catch(() => { });
  }, [connections, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    kvSet('canvas-viewport', viewport).catch(() => { });
  }, [viewport, isHydrated]);

  // Persist background pattern preference
  useEffect(() => {
    if (!isHydrated) return;
    kvSet('canvas-background-pattern', backgroundPattern).catch(() => { });
  }, [backgroundPattern, isHydrated]);

  // Persist gallery images (metadata-only to avoid quota)
  useEffect(() => {
    if (!isHydrated) return;
    const MAX_PERSISTED = 12;
    const galleryToSave = galleryImages.slice(0, MAX_PERSISTED).map(img => ({
      id: img.id,
      prompt: img.prompt,
      createdAt: img.createdAt.toISOString()
    }));
    kvSet('canvas-gallery', galleryToSave).catch(() => { });
  }, [galleryImages, isHydrated]);

  // ===== UTILITY FUNCTIONS =====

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

  // Stable render function using refs (no dependencies on state)
  const renderCanvasFromRefs = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true, desynchronized: true });
    if (!ctx) return;

    const state = stateRef.current;

    renderCanvasOptimized({
      ctx,
      canvas,
      nodes: state.nodes,
      connections: state.connections,
      viewport: state.viewport,
      hoveredNodeId: state.hoveredNodeId,
      isDrawingConnection: state.isDrawingConnection,
      connectionStart: state.connectionStart,
      connectionEnd: state.connectionEnd,
      isSelecting: state.isSelecting,
      selectionRect: state.selectionRect,
      isDark: state.isDark,
      backgroundPattern: state.backgroundPattern,
      requestRender: () => {
        // Only schedule if not already scheduled
        if (rafIdRef.current === null && needsRenderRef.current === false) {
          needsRenderRef.current = true;
          rafIdRef.current = requestAnimationFrame(() => {
            rafIdRef.current = null;
            if (needsRenderRef.current) {
              needsRenderRef.current = false;
              renderCanvasFromRefs();
            }
          });
        }
      }
    });
  }, []); // No dependencies - uses refs

  // Request a render (event-driven rendering) - stable, no dependencies
  const requestRender = useCallback(() => {
    needsRenderRef.current = true;
    if (rafIdRef.current === null) {
      rafIdRef.current = requestAnimationFrame(() => {
        rafIdRef.current = null;
        if (needsRenderRef.current) {
          needsRenderRef.current = false;
          renderCanvasFromRefs();
        }
      });
    }
  }, [renderCanvasFromRefs]);

  // Render on changes (event-driven) - DO NOT include requestRender in deps!
  useEffect(() => {
    requestRender();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern]);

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
        requestRender();
      } else {
        // Retry if container isn't ready
        requestAnimationFrame(initCanvas);
      }
    };

    requestAnimationFrame(initCanvas);
  }, [requestRender]); // Only run once on mount

  // Viewport zoom and resize via hook
  useViewportControls({ canvasRef, containerRef, viewport, setViewport, renderCanvas: requestRender });

  // Check if point is inside node
  const getNodeAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    return utilGetNodeAtPosition(nodes, x, y);
  }, [nodes]);


  // Check if clicking on output port
  const getOutputPortAt = useCallback((x: number, y: number) => {
    return getPortAtPosition(nodes, x, y, viewport.zoom, 'output');
  }, [nodes, viewport.zoom]);

  // Check if clicking on input port
  const getInputPortAt = useCallback((x: number, y: number) => {
    return getPortAtPosition(nodes, x, y, viewport.zoom, 'input');
  }, [nodes, viewport.zoom]);

  // Check if clicking on chat icon
  const getChatIconAtPosition = useCallback((x: number, y: number): CanvasNode | null => {
    return utilGetChatIconAtPosition(nodes, x, y, viewport.zoom);
  }, [nodes, viewport.zoom]);

  // Handle click on chat icon - copy to clipboard
  const handleChatIconClick = useCallback(async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node?.prompt) return;

    try {
      await navigator.clipboard.writeText(node.prompt);

      // Update tooltip to show "Copied!"
      setPromptTooltip(prev => ({ ...prev, copied: true }));

      // Reset tooltip copied state after 2 seconds
      setTimeout(() => {
        setPromptTooltip(prev => ({ ...prev, copied: false }));
      }, 2000);
    } catch (err) {
      // Silently fail - clipboard API may not be available or permission denied
      console.warn('Failed to copy prompt to clipboard:', err);
    }
  }, [nodes]);

  // Handle hover on chat icon - show tooltip
  const handleChatIconHover = useCallback((nodeId: string | null, screenPos?: { x: number; y: number }) => {
    if (nodeId && screenPos) {
      const node = nodes.find(n => n.id === nodeId);
      if (node?.prompt) {
        setPromptTooltip(prev => ({
          visible: true,
          prompt: node.prompt,
          nodeType: node.type,
          position: screenPos,
          copied: prev.copied // Preserve copied state
        }));
        return;
      }
    }
    setPromptTooltip({ visible: false, prompt: '', nodeType: undefined, position: { x: 0, y: 0 }, copied: false });
  }, [nodes]);

  // ===== NODE CREATION & MANIPULATION =====

  // Handle click on empty node
  const handleEmptyNodeClick = useCallback((nodeId: string) => {
    setEmptyNodeModal({ isOpen: true, nodeId });
  }, []);

  // Add empty node to canvas at specified position
  const handleAddEmptyNode = useCallback((x: number, y: number) => {
    const newNode: CanvasNode = {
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

    setNodes(prev => [...prev, newNode]);
    setTimeout(() => saveToHistory(), 100);
  }, [saveToHistory]);

  const { handleMouseDown, handleMouseMove, handleMouseUp } = useCanvasInteractions({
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
    handleChatIconClick,
    handleChatIconHover,
    onOpenAnalysis: (nodeId) => setAnalysisModal({ isOpen: true, nodeId }),
    onAddEmptyNode: handleAddEmptyNode,
    saveToHistory,
    screenToCanvas,
    getNodeAtPosition,
    getChatIconAtPosition,
    getOutputPortAt,
    getInputPortAt,
    lastClickRef
  });

  // Animation loop removed - now using event-driven rendering via requestRender()
  // Hover, selection, and interaction changes trigger renders through the useEffect above

  const handleDeepAnalyze = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;
    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);
    // Use pending drop placement if present, otherwise default at right of parent
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
    const toCanvas = (sx: number, sy: number) => screenToCanvas(sx, sy);
    let childCenterX: number;
    let parentCenterY: number;
    const ANALYSIS_W = 240;
    if (pending && pending.sourceNodeId === nodeId) {
      const c = toCanvas(pending.x, pending.y);
      // Position node so input port (at x:0, y:ANALYSIS_H/2) is exactly at mouse position
      // Node center = (mouseX + ANALYSIS_W/2, mouseY) puts input port at (mouseX, mouseY)
      childCenterX = c.x + ANALYSIS_W / 2;
      parentCenterY = c.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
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
      error: null,
      createdAt: new Date()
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
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);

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
        error: null,
        createdAt: new Date()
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

      // Create node at canvas center so it's visible
      const canvasCenter = screenToCanvas(window.innerWidth / 2, window.innerHeight / 2);
      const newNode = createImageNode(canvasCenter.x, canvasCenter.y, base64, file.type);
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
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);
    setInpaintingModal({ isOpen: true, nodeId });
  };

  const handleConfirmInpaintFromModal = async (maskBase64: string, instruction: string) => {
    if (!inpaintingModal.nodeId) return;
    const sourceId = inpaintingModal.nodeId;
    setInpaintingModal({ isOpen: false, nodeId: null });
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
    const placement = pending && pending.sourceNodeId === sourceId ? screenToCanvas(pending.x, pending.y) : undefined;
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    await inpaintNode(sourceId, maskBase64, instruction, placement);
  };

  const handleGenerateVariation = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;

    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);
    setVariationModal({ isOpen: true, nodeId });
  };

  const handleConfirmVariation = async (variationPrompt: string) => {
    const node = nodes.find(n => n.id === variationModal.nodeId);
    if (!node || !node.imageData) return;
    setVariationModal({ isOpen: false, nodeId: null });
    const sourceId = node.id;
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
    const placement = pending && pending.sourceNodeId === sourceId ? screenToCanvas(pending.x, pending.y) : undefined;
    (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
    await generateVariation(sourceId, variationPrompt, placement);
  };

  const handleGenerateMultiInputVariation = async (nodeIds: [string, string]) => {
    // Validate that we have exactly 2 nodes with images
    const validNodes = nodes.filter(n => nodeIds.includes(n.id) && n.imageData);
    if (validNodes.length !== 2) return;

    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);
    setMultiInputVariationModal({ isOpen: true, nodeIds });
  };

  const handleConfirmMultiInputVariation = async (
    variationPrompt: string,
    orderedNodeIds: [string, string],
    templateType?: 'blend' | 'style-transfer' | 'combine'
  ) => {
    if (!multiInputVariationModal.nodeIds) return;

    setMultiInputVariationModal({ isOpen: false, nodeIds: null });
    // Use the ordered node IDs from the modal (potentially swapped)
    await generateMultiInputVariation(
      orderedNodeIds,
      variationPrompt,
      templateType
    );
  };

  const handleGenerateAssets = async (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !node.imageData) return;

    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);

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
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);
    // Prefer drop placement if present
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
    let childCenterX: number;
    let parentCenterY: number;
    const ANALYSIS_W = 240;
    if (pending && pending.sourceNodeId === nodeId) {
      const c = screenToCanvas(pending.x, pending.y);
      // Position node so input port is at mouse position
      childCenterX = c.x + ANALYSIS_W / 2;
      parentCenterY = c.y;
    } else {
      parentCenterY = node.y + node.height / 2;
      const parentRight = node.x + node.width;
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
      error: null,
      createdAt: new Date()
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
    } catch { }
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

  const handleDeleteNode = (nodeId: string) => {
    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);

    // Remove connections related to this node
    const updatedConnections = connections.filter(
      conn => conn.sourceNodeId !== nodeId && conn.targetNodeId !== nodeId
    );

    // Remove the node
    const updatedNodes = nodes.filter(n => n.id !== nodeId);

    setConnections(updatedConnections);
    setNodes(updatedNodes);
    // Clean up persisted image and bitmap cache
    deleteImageFromIDB(nodeId).catch(() => { });
    clearImageCache(nodeId);

    if (selectedNodeId === nodeId) {
      setSelectedNodeId(null);
    }

    setTimeout(() => saveToHistory(), 100);
  };

  const handleDeleteMultipleNodes = (nodeIds: string[]) => {
    setContextMenu(null);
    // Clear connection drawing state
    setIsDrawingConnection(false);
    setConnectionStart(null);
    setConnectionEnd(null);

    // Remove connections related to any of these nodes
    const updatedConnections = connections.filter(
      conn => !nodeIds.includes(conn.sourceNodeId) && !nodeIds.includes(conn.targetNodeId)
    );

    // Remove the nodes
    const updatedNodes = nodes.filter(n => !nodeIds.includes(n.id));

    setConnections(updatedConnections);
    setNodes(updatedNodes);
    // Clean up persisted images and bitmap cache for all removed nodes
    nodeIds.forEach(id => {
      deleteImageFromIDB(id).catch(() => { });
      clearImageCache(id);
    });

    // Clear selection
    setSelectedNodeIds(new Set());
    setSelectedNodeId(null);

    setTimeout(() => saveToHistory(), 100);
  };

  // ===== CLIPBOARD OPERATIONS =====

  // Copy selected nodes to clipboard
  const handleCopyNodes = useCallback(() => {
    const selectedNodes = nodes.filter(n => selectedNodeIds.has(n.id));
    if (selectedNodes.length === 0) return;

    // Deep clone the nodes
    const copiedNodes = JSON.parse(JSON.stringify(selectedNodes));
    setClipboard(copiedNodes);
    // Copy count log removed for production cleanliness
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
  const handleAddGeneratedToCanvas = async (result: { id: string; base64: string; prompt: string }) => {
    const canvasCenter = screenToCanvas(window.innerWidth / 2, window.innerHeight / 2);
    const newNode = createImageNode(canvasCenter.x, canvasCenter.y, result.base64, 'image/png');
    newNode.prompt = result.prompt;
    setNodes(prev => [...prev.map(n => ({ ...n, selected: false })), newNode]);
    setSelectedNodeId(newNode.id);

    // Adjust node size to match image aspect ratio
    try {
      const { calculateNodeDimensionsFromImage } = await import('./utils/nodeUtils');
      const dims = await calculateNodeDimensionsFromImage(result.base64, 'image/png');
      setNodes(prev => prev.map(n => {
        if (n.id !== newNode.id) return n;
        const centerX = n.x + n.width / 2;
        const centerY = n.y + n.height / 2;
        return {
          ...n,
          width: dims.width,
          height: dims.height,
          x: centerX - dims.width / 2,
          y: centerY - dims.height / 2,
          inputPorts: [{ id: 'input', type: 'input', x: 0, y: dims.height / 2 }],
          outputPorts: [{ id: 'output', type: 'output', x: dims.width, y: dims.height / 2 }]
        };
      }));
    } catch { }

    setTimeout(() => saveToHistory(), 100);
  };

  // Delete image from gallery
  const handleDeleteGalleryImage = async (imageId: string) => {
    // Remove from state
    setGalleryImages(prev => prev.filter(img => img.id !== imageId));

    // Clean up from IndexedDB
    try {
      await deleteImageFromIDB(imageId);
    } catch (err) {
      console.warn('Failed to delete image from IndexedDB:', err);
    }
  };

  // Define command palette commands
  const paletteCommands = React.useMemo(() => [
    // Node commands
    {
      id: 'add-empty-node',
      label: 'Add Empty Node',
      description: 'Create a new empty node on canvas (double-click on empty space)',
      keywords: ['create', 'new', 'empty', 'node'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" /><line x1="12" y1="8" x2="12" y2="16" /><line x1="8" y1="12" x2="16" y2="12" /></svg>,
      action: () => {
        // Create at canvas center when triggered from command palette
        const canvasCenter = screenToCanvas(window.innerWidth / 2, window.innerHeight / 2);
        handleAddEmptyNode(canvasCenter.x, canvasCenter.y);
      },
      category: 'nodes' as const
    },
    // AI operations
    {
      id: 'ai-generation',
      label: 'Open AI Generation Panel',
      description: 'Generate images with AI',
      keywords: ['ai', 'generate', 'create', 'image'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3l9 4.5v9L12 21l-9-4.5v-9L12 3z" /><path d="M12 12l9-4.5M12 12v9M12 12L3 7.5" /></svg>,
      action: () => setShowGenerationPanel(true),
      category: 'ai' as const
    },
    {
      id: 'gallery',
      label: 'Open Gallery',
      description: 'View generated images',
      keywords: ['gallery', 'images', 'generated'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21,15 16,10 5,21" /></svg>,
      action: () => setShowGalleryPanel(true),
      category: 'ai' as const
    },
    // View commands
    {
      id: 'zoom-fit',
      label: 'Zoom to Fit',
      description: 'Reset view to fit all content',
      keywords: ['zoom', 'fit', 'reset', 'view'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" /></svg>,
      action: handleZoomToSelection,
      category: 'view' as const
    },
    {
      id: 'reset-view',
      label: 'Reset View',
      description: 'Reset zoom and position',
      keywords: ['reset', 'view', 'zoom', 'center'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>,
      action: () => setViewport({ x: 400, y: 300, zoom: 1 }),
      category: 'view' as const
    },
    // Edit commands
    {
      id: 'select-all',
      label: 'Select All',
      description: 'Select all nodes on canvas',
      keywords: ['select', 'all', 'nodes'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>,
      action: () => {
        if (nodes.length === 0) return;
        const allIds = new Set(nodes.map(n => n.id));
        setSelectedNodeIds(allIds);
        setSelectedNodeId(null);
        setNodes(prev => prev.map(n => ({ ...n, selected: true })));
      },
      category: 'edit' as const
    },
    {
      id: 'undo',
      label: 'Undo',
      description: 'Undo last action',
      keywords: ['undo', 'revert'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7v6h6" /><path d="M21 17a9 9 0 00-9-9 9 9 0 00-6 2.3L3 13" /></svg>,
      action: handleUndo,
      category: 'edit' as const
    },
    {
      id: 'redo',
      label: 'Redo',
      description: 'Redo last undone action',
      keywords: ['redo', 'repeat'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 7v6h-6" /><path d="M3 17a9 9 0 019-9 9 9 0 016 2.3l3 2.7" /></svg>,
      action: handleRedo,
      category: 'edit' as const
    },
    {
      id: 'copy',
      label: 'Copy Selection',
      description: 'Copy selected nodes',
      keywords: ['copy', 'duplicate', 'clipboard'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>,
      action: handleCopyNodes,
      category: 'edit' as const
    },
    {
      id: 'paste',
      label: 'Paste',
      description: 'Paste copied nodes',
      keywords: ['paste', 'clipboard'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" /><rect x="8" y="2" width="8" height="4" rx="1" ry="1" /></svg>,
      action: handlePasteNodes,
      category: 'edit' as const
    },
    {
      id: 'duplicate',
      label: 'Duplicate Selection',
      description: 'Duplicate selected nodes',
      keywords: ['duplicate', 'copy', 'clone'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" ry="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /><line x1="15" y1="12" x2="15" y2="18" /><line x1="12" y1="15" x2="18" y2="15" /></svg>,
      action: handleDuplicateNodes,
      category: 'edit' as const
    },
    {
      id: 'delete',
      label: 'Delete Selection',
      description: 'Delete selected nodes',
      keywords: ['delete', 'remove', 'trash'],
      icon: <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" /></svg>,
      action: () => {
        if (selectedNodeIds.size > 0) {
          handleDeleteMultipleNodes(Array.from(selectedNodeIds));
        } else if (selectedNodeId) {
          handleDeleteNode(selectedNodeId);
        }
      },
      category: 'edit' as const
    }
  ], [nodes, selectedNodeIds, selectedNodeId, handleAddEmptyNode, handleCopyNodes, handlePasteNodes, handleDuplicateNodes, handleUndo, handleRedo, handleZoomToSelection, screenToCanvas]);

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

  // Shortcuts modal and command palette keyboard listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      // Cmd/Ctrl+K to show command palette
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setShowCommandPalette(true);
      }

      // ? key to show shortcuts
      if (e.key === '?' && !isTyping && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setShowShortcutsModal(true);
      }

      // Escape to close modals
      if (e.key === 'Escape') {
        if (showShortcutsModal) {
          e.preventDefault();
          setShowShortcutsModal(false);
        }
        if (showCommandPalette) {
          e.preventDefault();
          setShowCommandPalette(false);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showShortcutsModal, showCommandPalette]);

  // Resize canvas to fit container
  useEffect(() => {
    const updateCanvasSize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;

      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      requestRender();
    };

    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    return () => window.removeEventListener('resize', updateCanvasSize);
  }, [requestRender]);

  const { generateForNode, inpaintNode, generateAssets, generateVariation, generateMultiInputVariation, enhanceTextPrompt, generateImages, generateAssetsViaPanel, suggestAssets } = useCanvasGeneration({
    nodes,
    setNodes,
    setConnections,
    setGalleryImages,
    saveToHistory,
    onError
  });

  const enhancedHandleMouseMove = handleMouseMove;

  return (
    <div className="h-full w-full" onContextMenu={(e) => e.preventDefault()}>
      {/* Main Canvas */}
      <div className="h-full w-full relative" onContextMenu={(e) => e.preventDefault()}>
        <Toolbars
          isDark={isDark}
          activeTool={activeTool}
          setActiveTool={setActiveTool as any}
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
          isCollaborationEnabled={false as any}
          isAuthenticated={false}
          onShare={undefined as any}
          onToggleComments={undefined as any}
          onToggleVersionHistory={undefined as any}
          onSaveVersion={undefined as any}
          unresolvedCommentCount={0}
          connectedUserCount={0}
          remoteUsers={[] as any}
        />



        {/* Canvas */}
        <div ref={containerRef} className="w-full h-full relative" onContextMenu={(e) => e.preventDefault()}>
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-default"
            aria-label="Canvas workspace. Use V for Select, H or Space for Hand/Pan. Shift+Click to add to selection. Cmd/Ctrl + Plus/Minus to zoom."
            title="Canvas: V=Select, H/Space=Hand, Shift+Click=Add to selection, Cmd/Ctrl +/−=Zoom, Shift+F=Fit"
            onMouseDown={handleMouseDown}
            onMouseMove={enhancedHandleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onContextMenu={(e) => e.preventDefault()}
          />

          {/* Empty state overlay */}
          {nodes.length === 0 && <EmptyState isDark={isDark} />}
        </div>

        {/* Context Menu */}
        <ContextMenuOverlay
          isDark={isDark}
          contextMenu={contextMenu}
          nodes={nodes}
          selectedNodeIds={Array.from(selectedNodeIds)}
          onClose={() => {
            setContextMenu(null);
            // Clear connection drawing state when menu closes
            setIsDrawingConnection(false);
            setConnectionStart(null);
            setConnectionEnd(null);
          }}
          onUploadToEmptyNode={(file) => handleUploadToEmptyNode(file)}
          onDeleteNode={handleDeleteNode}
          onInpaint={handleApplyInpaint}
          onGenerateVariation={handleGenerateVariation}
          onGenerateMultiInputVariation={handleGenerateMultiInputVariation}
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
          isAuthenticated={false}
          onAddComment={undefined as any}
        />

        {/* Asset Generation Modal */}
        <AssetGenerationModal
          isOpen={assetGenModal.isOpen}
          isDark={isDark}
          stage={assetGenModal.stage}
          suggestions={assetGenModal.suggestions}
          selected={assetGenModal.selected}
          customAsset={assetGenModal.customAsset}
          onClose={() => setAssetGenModal({ isOpen: false, stage: 'analyzing', nodeId: null, suggestions: [], selected: new Set(), customAsset: '' })}
          onToggleSuggestion={(suggestion, checked) => {
            const newSelected = new Set(assetGenModal.selected);
            if (checked) newSelected.add(suggestion); else newSelected.delete(suggestion);
            setAssetGenModal(prev => ({ ...prev, selected: newSelected }));
          }}
          onAddCustomAsset={handleAddCustomAsset}
          onCustomAssetChange={(value) => setAssetGenModal(prev => ({ ...prev, customAsset: value }))}
          onConfirm={handleConfirmAssetGeneration}
        />

        {/* Empty Node Modal */}
        <EmptyNodeModal
          isOpen={emptyNodeModal.isOpen}
          isDark={isDark}
          onClose={() => setEmptyNodeModal({ isOpen: false, nodeId: null })}
          onUpload={(file) => handleUploadToEmptyNode(file)}
          onOpenGenerate={() => setEmptyNodeGenModal({ isOpen: true, nodeId: emptyNodeModal.nodeId, prompt: '', style: 'photorealistic', aspectRatio: '1:1', quality: 'high', isGenerating: false })}
        />
      </div>

      {/* Empty Node Generation Modal */}
      <EmptyNodeGenerationModal
        isOpen={emptyNodeGenModal.isOpen}
        isDark={true}
        prompt={emptyNodeGenModal.prompt}
        style={emptyNodeGenModal.style}
        aspectRatio={emptyNodeGenModal.aspectRatio}
        quality={emptyNodeGenModal.quality}
        isGenerating={emptyNodeGenModal.isGenerating}
        onClose={() => setEmptyNodeGenModal({ isOpen: false, nodeId: null, prompt: '', style: 'photorealistic', aspectRatio: '1:1', quality: 'high', isGenerating: false })}
        onChangePrompt={(v) => setEmptyNodeGenModal(prev => ({ ...prev, prompt: v }))}
        onChangeStyle={(v) => setEmptyNodeGenModal(prev => ({ ...prev, style: v }))}
        onChangeAspect={(v) => setEmptyNodeGenModal(prev => ({ ...prev, aspectRatio: v }))}
        onChangeQuality={(v) => setEmptyNodeGenModal(prev => ({ ...prev, quality: v }))}
        onGenerate={handleGenerateForEmptyNodeProfessional}
      />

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
            existingInstruction={node.prompt}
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

      {/* Multi-Input Variation Modal */}
      {multiInputVariationModal.isOpen && (() => {
        if (!multiInputVariationModal.nodeIds) return null;

        const sourceNodes = nodes.filter(n => multiInputVariationModal.nodeIds!.includes(n.id));
        if (sourceNodes.length !== 2 || !sourceNodes[0].imageData || !sourceNodes[1].imageData) return null;

        return (
          <MultiInputVariationModal
            isOpen={multiInputVariationModal.isOpen}
            images={sourceNodes.map(n => ({
              nodeId: n.id,
              imageData: n.imageData!,
              mimeType: n.mimeType || 'image/png'
            }))}
            onConfirm={handleConfirmMultiInputVariation}
            onCancel={() => setMultiInputVariationModal({ isOpen: false, nodeIds: null })}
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
        onDeleteImage={handleDeleteGalleryImage}
      />

      {/* Keyboard Shortcuts Help Modal */}
      <ShortcutsHelpModal
        isOpen={showShortcutsModal}
        isDark={isDark}
        onClose={() => setShowShortcutsModal(false)}
      />

      {/* Command Palette */}
      <CommandPalette
        isOpen={showCommandPalette}
        isDark={isDark}
        onClose={() => setShowCommandPalette(false)}
        commands={paletteCommands}
      />

      {/* Chat Widget */}
      <ChatWidget
        isDark={isDark}
        isOpen={isChatWidgetOpen}
        onToggle={onChatWidgetToggle}
        sessions={qaSessions}
        onSessionsChange={onQASessionsChange}
        onError={onError}
      />

      {/* Prompt Tooltip */}
      {promptTooltip.visible && (
        <PromptTooltip
          prompt={promptTooltip.prompt}
          nodeType={promptTooltip.nodeType}
          position={promptTooltip.position}
          isDark={isDark}
          copied={promptTooltip.copied}
        />
      )}

    </div>
  );
};
