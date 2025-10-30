import React, { useState, useRef, useCallback, useEffect } from 'react';
import type { BatchImage } from '../../types';
import { fileToBase64 } from '../../utils';
import { kvGet, kvSet, saveImageToIDB, getManyImagesFromIDB, deleteImageFromIDB } from '../../utils/idb';
import { ImageVariationModal } from './modals/ImageVariationModal';
import { InpaintingModal } from './modals/InpaintingModal';
import { AssetGenerationModal } from './modals/AssetGenerationModal';
import { EmptyNodeModal } from './modals/EmptyNodeModal';
import { EmptyNodeGenerationModal } from './modals/EmptyNodeGenerationModal';
import { ContextMenu as ContextMenuOverlay } from './overlays/ContextMenu';
import { GenerationPanel } from './overlays/GenerationPanel';
import { GalleryPanel } from './overlays/GalleryPanel';
import { Toolbars } from './overlays/Toolbars';
import { EmptyState } from './overlays/EmptyState';
import { renderCanvas as renderCanvasModule } from './renderer/canvasRenderer';
import { useCanvasInteractions } from './hooks/useCanvasInteractions';
import type { CanvasNode, Connection, Viewport, Tool } from './types';
import {
  createImageNode,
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
import type { SnapGuide } from './utils/snapping';

// Collaboration imports
import { useAuth } from '../../contexts/AuthContext';
import { useCollaborativeCanvas } from './hooks/useCollaborativeCanvas';
import { AuthModal } from '../auth/AuthModal';
import { CommentsPanel } from './overlays/CommentsPanel';
import { VersionHistoryPanel } from './overlays/VersionHistoryPanel';
import { ShareDialog } from './overlays/ShareDialog';
import { PresenceOverlay } from './overlays/PresenceOverlay';
import { commentService } from '../../services/commentService';
import { projectService } from '../../services/projectService';

type BackgroundPattern = 'dots' | 'plain';


interface CreativeCanvasProps {
  onError: (error: string | null) => void;
}

export const CreativeCanvas: React.FC<CreativeCanvasProps> = ({ onError }) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  // Collaboration: Auth state
  const { user, session } = useAuth();
  const isAuthenticated = !!user;
  const isCollaborationEnabled = import.meta.env.VITE_ENABLE_COLLABORATION === 'true';

  // Collaboration: Project state
  const [projectId, setProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState('Untitled Canvas');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCommentsPanel, setShowCommentsPanel] = useState(false);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [unresolvedCommentCount, setUnresolvedCommentCount] = useState(0);

  // Canvas state (hydrate from IndexedDB on mount)
  const [nodes, setNodes] = useState<CanvasNode[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [viewport, setViewport] = useState<Viewport>({ x: 400, y: 300, zoom: 1 });
  // Guard to avoid overwriting saved data with defaults before hydration completes
  const [isHydrated, setIsHydrated] = useState(false);

  // Collaboration: Initialize collaborative canvas
  const {
    nodes: collaborativeNodes,
    connections: collaborativeConnections,
    remoteUsers,
    isConnected,
    updateNodes,
    updateConnections,
    broadcastCursor,
    broadcastSelection,
    saveVersion,
    restoreVersion,
  } = useCollaborativeCanvas(
    projectId,
    user?.id || null,
    user?.user_metadata?.name || user?.email || null,
    isCollaborationEnabled && isAuthenticated && !!projectId
  );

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
    if (!isHydrated) return; // avoid writing defaults before hydration
    const nodesWithoutImages = nodesToSave.map(node => ({
      ...node,
      imageData: undefined
    }));
    try { await kvSet('canvas-nodes', nodesWithoutImages); } catch { }
  }, [isHydrated]);

  // Persist canvas nodes to IDB (excluding imageData)
  useEffect(() => {
    saveNodesToDB(nodes);
  }, [nodes, saveNodesToDB]);

  // Collaboration: Sync local state with collaborative state
  useEffect(() => {
    if (isConnected) {
      setNodes(collaborativeNodes);
    }
  }, [collaborativeNodes, isConnected]);

  useEffect(() => {
    if (isConnected) {
      setConnections(collaborativeConnections);
    }
  }, [collaborativeConnections, isConnected]);

  // Collaboration: Broadcast selection changes
  useEffect(() => {
    if (isConnected) {
      const selectedIds = nodes.filter((node) => node.selected).map((node) => node.id);
      broadcastSelection(selectedIds);
    }
  }, [nodes, isConnected, broadcastSelection]);

  // Collaboration: Load comment counts
  useEffect(() => {
    if (projectId && isAuthenticated) {
      const loadComments = async () => {
        const { data } = await commentService.getProjectComments(projectId);
        if (data) {
          const unresolved = data.filter((c) => !c.resolved).length;
          setUnresolvedCommentCount(unresolved);
        }
      };
      loadComments();
      
      // Subscribe to comment changes
      const channel = commentService.subscribeToComments(projectId, () => {
        loadComments();
      });

      return () => {
        commentService.unsubscribe(channel);
      };
    }
  }, [projectId, isAuthenticated]);

  // Collaboration: Load project from URL if project ID in query params
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const urlProjectId = searchParams.get('project');
    if (urlProjectId && isAuthenticated) {
      setProjectId(urlProjectId);
      // Load project details
      projectService.getProject(urlProjectId).then(({ data }) => {
        if (data) {
          setProjectName(data.name);
        }
      });
    }
  }, [isAuthenticated]);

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
        setIsHydrated(true);
      } catch { }
    })();
    return () => { cancelled = true; };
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

  // Hydrate missing imageData from IndexedDB whenever nodes change and any imageData is missing
  useEffect(() => {
    if (!isHydrated) return;
    // Find nodes with missing imageData (but type 'image')
    const missingIds = nodes.filter(n => n.type === 'image' && !n.imageData).map(n => n.id);
    if (missingIds.length === 0) return;
    let cancelled = false;
    (async () => {
      try {
        const map = await getManyImagesFromIDB(missingIds);
        if (cancelled) return;
        let changed = false;
        const hydrated = nodes.map(n => {
          if (n.type === 'image' && !n.imageData) {
            const rec = map[n.id];
            if (rec?.base64) {
              changed = true;
              return { ...n, imageData: rec.base64, mimeType: rec.mimeType || n.mimeType } as CanvasNode;
            }
          }
          return n;
        });
        if (changed) setNodes(hydrated);
      } catch {}
    })();
    return () => { cancelled = true; };
  }, [nodes, isHydrated]);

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
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
    const toCanvas = (sx: number, sy: number) => screenToCanvas(sx, sy);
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
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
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
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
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
    const pending = (window as any).__VC_PENDING_CHILD_PLACEMENT__ as { x: number; y: number; sourceNodeId: string } | undefined;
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
    deleteImageFromIDB(nodeId).catch(() => { });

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
    nodeIds.forEach(id => deleteImageFromIDB(id).catch(() => { }));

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
    } catch { }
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

  // Collaboration: Handlers
  const handleShare = useCallback(() => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    setShowShareDialog(true);
  }, [isAuthenticated]);

  const handleAddComment = useCallback(async (nodeId: string) => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    
    const content = prompt('Enter your comment:');
    if (content && projectId) {
      await commentService.addComment(projectId, nodeId, content);
    }
  }, [isAuthenticated, projectId]);

  const handleSaveVersion = useCallback(async () => {
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }
    
    if (!projectId) {
      // Create new project first
      const { data } = await projectService.createProject(projectName, {
        nodes: isConnected ? collaborativeNodes : nodes,
        connections: isConnected ? collaborativeConnections : connections,
      });
      if (data) {
        setProjectId(data.id);
        // Update URL with project ID
        const url = new URL(window.location.href);
        url.searchParams.set('project', data.id);
        window.history.pushState({}, '', url);
      }
      return;
    }
    
    const label = prompt('Enter version label (optional):') || undefined;
    await saveVersion(label);
    alert('Version saved successfully!');
  }, [isAuthenticated, projectId, projectName, nodes, connections, collaborativeNodes, collaborativeConnections, isConnected, saveVersion]);

  const handleRestoreVersion = useCallback((snapshot: any) => {
    restoreVersion(snapshot);
    setShowVersionHistory(false);
  }, [restoreVersion]);

  // Collaboration: Keyboard shortcut for save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        handleSaveVersion();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleSaveVersion]);

  // Collaboration: Update handleMouseMove to broadcast cursor
  const originalHandleMouseMove = handleMouseMove;
  const enhancedHandleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    // Broadcast cursor position if in collaborative mode
    if (isConnected && activeTool === 'select' && !isDragging && !isPanning) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = (e.clientX - rect.left - viewport.x) / viewport.zoom;
      const y = (e.clientY - rect.top - viewport.y) / viewport.zoom;
      broadcastCursor(x, y);
    }
    // Call original handler
    originalHandleMouseMove(e);
  }, [isConnected, activeTool, isDragging, isPanning, viewport, broadcastCursor, originalHandleMouseMove]);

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
          isCollaborationEnabled={isCollaborationEnabled}
          isAuthenticated={isAuthenticated}
          onShare={handleShare}
          onToggleComments={() => setShowCommentsPanel(!showCommentsPanel)}
          onToggleVersionHistory={() => setShowVersionHistory(!showVersionHistory)}
          onSaveVersion={handleSaveVersion}
          unresolvedCommentCount={unresolvedCommentCount}
          connectedUserCount={remoteUsers.length}
          remoteUsers={remoteUsers}
        />

        {/* Sign In Button - Always visible when collaboration enabled but not authenticated */}
        {isCollaborationEnabled && !isAuthenticated && (
          <div className="absolute top-4 right-4 z-30">
            <button
              onClick={() => setShowAuthModal(true)}
              className={`px-6 py-2.5 rounded-lg font-semibold shadow-lg transition-all ${
                isDark
                  ? 'bg-blue-600 hover:bg-blue-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                <span>Sign In to Collaborate</span>
              </div>
            </button>
          </div>
        )}

        {/* Canvas */}
        <div ref={containerRef} className="w-full h-full relative">
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-default"
            aria-label="Canvas workspace. Use V for Select, H or Space for Hand/Pan. Cmd/Ctrl + Plus/Minus to zoom."
            title="Canvas: V=Select, H/Space=Hand, Cmd/Ctrl +/−=Zoom, Shift+F=Fit"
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
          isAuthenticated={isAuthenticated}
          onAddComment={handleAddComment}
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

      {/* Collaboration: Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
      />

      {/* Collaboration: Comments Panel */}
      {showCommentsPanel && projectId && (
        <CommentsPanel
          projectId={projectId}
          selectedNodeId={nodes.find((n) => n.selected)?.id}
          onCommentClick={(nodeId) => {
            // Highlight and focus on the node
            setNodes((prev) =>
              prev.map((n) => ({ ...n, selected: n.id === nodeId }))
            );
            setSelectedNodeId(nodeId);
            setSelectedNodeIds(new Set([nodeId]));
          }}
          onClose={() => setShowCommentsPanel(false)}
        />
      )}

      {/* Collaboration: Version History Panel */}
      {showVersionHistory && projectId && (
        <VersionHistoryPanel
          projectId={projectId}
          onRestore={handleRestoreVersion}
          onClose={() => setShowVersionHistory(false)}
        />
      )}

      {/* Collaboration: Share Dialog */}
      {showShareDialog && projectId && (
        <ShareDialog
          projectId={projectId}
          projectName={projectName}
          onClose={() => setShowShareDialog(false)}
        />
      )}

      {/* Collaboration: Presence Overlay - Remote Cursors */}
      {isConnected && remoteUsers.length > 0 && (
        <PresenceOverlay
          remoteUsers={remoteUsers}
          viewportTransform={{
            zoom: viewport.zoom,
            panX: viewport.x,
            panY: viewport.y,
          }}
        />
      )}
    </div>
  );
};
