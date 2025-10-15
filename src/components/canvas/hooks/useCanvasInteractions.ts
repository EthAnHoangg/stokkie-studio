import { useCallback, useRef } from 'react';
import type { CanvasNode, Connection, Viewport, Tool } from '../types';
import { rectFromDrag, nodesIntersectingRect, createConnection } from '../utils/interaction';

interface PortsAtResult {
  node: CanvasNode;
  port: { id: string };
}

interface UseCanvasInteractionsParams {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  nodes: CanvasNode[];
  setNodes: React.Dispatch<React.SetStateAction<CanvasNode[]>>;
  connections: Connection[];
  setConnections: React.Dispatch<React.SetStateAction<Connection[]>>;
  viewport: Viewport;
  setViewport: React.Dispatch<React.SetStateAction<Viewport>>;

  activeTool: Tool;
  selectedNodeId: string | null;
  setSelectedNodeId: (id: string | null) => void;
  selectedNodeIds: Set<string>;
  setSelectedNodeIds: (ids: Set<string>) => void;
  hoveredNodeId: string | null;
  setHoveredNodeId: (id: string | null) => void;

  isPanning: boolean;
  setIsPanning: (v: boolean) => void;
  isDragging: boolean;
  setIsDragging: (v: boolean) => void;
  dragStart: { x: number; y: number };
  setDragStart: (p: { x: number; y: number }) => void;

  isSelecting: boolean;
  setIsSelecting: (v: boolean) => void;
  selectionRect: { x: number; y: number; width: number; height: number } | null;
  setSelectionRect: (rect: { x: number; y: number; width: number; height: number } | null) => void;

  isDrawingConnection: boolean;
  setIsDrawingConnection: (v: boolean) => void;
  connectionStart: { nodeId: string; portId: string } | null;
  setConnectionStart: (v: { nodeId: string; portId: string } | null) => void;
  connectionEnd: { x: number; y: number } | null;
  setConnectionEnd: (v: { x: number; y: number } | null) => void;

  setContextMenu: (pos: { x: number; y: number; nodeId: string } | null) => void;
  handleEmptyNodeClick: (nodeId: string) => void;
  onOpenAnalysis?: (nodeId: string) => void;
  saveToHistory: () => void;

  screenToCanvas: (sx: number, sy: number) => { x: number; y: number };
  getNodeAtPosition: (x: number, y: number) => CanvasNode | null;
  getAddButtonAtPosition: (x: number, y: number) => CanvasNode | null;
  getOutputPortAt: (x: number, y: number) => PortsAtResult | null;
  getInputPortAt: (x: number, y: number) => PortsAtResult | null;
  lastClickRef: React.MutableRefObject<{ nodeId: string; time: number } | null>;
}

export function useCanvasInteractions(params: UseCanvasInteractionsParams) {
  const {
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
    setConnectionEnd,
    setContextMenu,
    handleEmptyNodeClick,
    saveToHistory,
    screenToCanvas,
    getNodeAtPosition,
    getAddButtonAtPosition,
    getOutputPortAt,
    getInputPortAt,
    lastClickRef
  } = params;

  // Internal resize state (kept inside the hook to avoid prop churn)
  const isResizingRef = useRef(false);
  const resizingNodeIdRef = useRef<string | null>(null);
  const resizeStartRef = useRef<{ startX: number; startY: number; width: number; height: number } | null>(null);

  const MIN_NODE_WIDTH = 120;
  const MIN_NODE_HEIGHT = 120;

  const isOverResizeHandle = useCallback((node: CanvasNode, x: number, y: number, zoom: number) => {
    const handleSize = 12 / zoom;
    const handleX = node.x + node.width - handleSize;
    const handleY = node.y + node.height - handleSize;
    return x >= handleX && x <= handleX + handleSize && y >= handleY && y <= handleY + handleSize;
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);

    // Resize start
    const hoveredForResize = nodes.find(n => isOverResizeHandle(n, canvasPos.x, canvasPos.y, viewport.zoom));
    if (hoveredForResize && e.button === 0) {
      isResizingRef.current = true;
      resizingNodeIdRef.current = hoveredForResize.id;
      resizeStartRef.current = { startX: canvasPos.x, startY: canvasPos.y, width: hoveredForResize.width, height: hoveredForResize.height };
      return;
    }

    const addButtonNode = getAddButtonAtPosition(canvasPos.x, canvasPos.y);
    if (addButtonNode) {
      setContextMenu({ x: e.clientX, y: e.clientY, nodeId: addButtonNode.id });
      return;
    }

    if (e.button === 2) {
      const node = getNodeAtPosition(canvasPos.x, canvasPos.y);
      if (node) setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
      return;
    }

    if (e.button === 1 || activeTool === 'hand') {
      setIsPanning(true);
      setDragStart({ x: mouseX, y: mouseY });
      return;
    }

    const outputPort = getOutputPortAt(canvasPos.x, canvasPos.y);
    if (outputPort) {
      setIsDrawingConnection(true);
      setConnectionStart({ nodeId: outputPort.node.id, portId: outputPort.port.id });
      setConnectionEnd({ x: canvasPos.x, y: canvasPos.y });
      return;
    }

    const clickedNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    if (clickedNode) {

      const now = Date.now();
      const lastClick = lastClickRef.current;
      if (lastClick && lastClick.nodeId === clickedNode.id && now - lastClick.time < 300) {
        if (clickedNode.type === 'analysis') {
          // open analysis detail modal
          params.onOpenAnalysis && params.onOpenAnalysis(clickedNode.id);
        } else if (clickedNode.type === 'empty') {
          handleEmptyNodeClick(clickedNode.id);
        } else if (clickedNode.imageData) {
          setContextMenu({ x: e.clientX, y: e.clientY, nodeId: clickedNode.id });
        }
        lastClickRef.current = null;
        return;
      }
      lastClickRef.current = { nodeId: clickedNode.id, time: now };

      if (e.ctrlKey || e.metaKey) {
        const newSelectedIds = new Set(selectedNodeIds);
        if (newSelectedIds.has(clickedNode.id)) newSelectedIds.delete(clickedNode.id); else newSelectedIds.add(clickedNode.id);
        setSelectedNodeIds(newSelectedIds);
        setSelectedNodeId(newSelectedIds.size === 1 ? Array.from(newSelectedIds)[0] : null);
        setNodes(nodes.map(n => ({ ...n, selected: newSelectedIds.has(n.id) })));
      } else {
        if (selectedNodeIds.has(clickedNode.id)) {
          // Preserve existing multi-selection when clicking within it
          // Do not modify selected sets; just proceed to drag
        } else {
          setSelectedNodeId(clickedNode.id);
          setSelectedNodeIds(new Set([clickedNode.id]));
          setNodes(nodes.map(n => ({ ...n, selected: n.id === clickedNode.id })));
        }
      }

      setIsDragging(true);
      setDragStart({ x: canvasPos.x, y: canvasPos.y });
    } else {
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
  }, [canvasRef, screenToCanvas, getAddButtonAtPosition, getNodeAtPosition, getOutputPortAt, activeTool, setIsPanning, setDragStart, setIsDrawingConnection, setConnectionStart, setConnectionEnd, handleEmptyNodeClick, lastClickRef, selectedNodeIds, setSelectedNodeIds, setSelectedNodeId, setNodes, nodes, setIsSelecting, setSelectionRect, setContextMenu, setIsDragging]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);

    const hoveredNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    setHoveredNodeId(hoveredNode?.id || null);

    const canvas = canvasRef.current;
    if (canvas) {
      const overResize = nodes.some(n => isOverResizeHandle(n, canvasPos.x, canvasPos.y, viewport.zoom));
      if (overResize || isResizingRef.current) {
        canvas.style.cursor = 'nwse-resize';
      } else {
        const addButton = getAddButtonAtPosition(canvasPos.x, canvasPos.y);
        if (addButton) canvas.style.cursor = 'pointer';
        else if (hoveredNode) canvas.style.cursor = 'move';
        else if (activeTool === 'hand' || isPanning) canvas.style.cursor = 'grab';
        else canvas.style.cursor = 'default';
      }
    }

    if (isResizingRef.current && resizingNodeIdRef.current && resizeStartRef.current) {
      const { startX, startY, width, height } = resizeStartRef.current;
      const dx = canvasPos.x - startX;
      const dy = canvasPos.y - startY;
      const targetId = resizingNodeIdRef.current;
      const baseWidth = Math.max(width, MIN_NODE_WIDTH);
      const baseHeight = Math.max(height, MIN_NODE_HEIGHT);
      const scaleX = (baseWidth + dx) / baseWidth;
      const scaleY = (baseHeight + dy) / baseHeight;
      const uniformScale = Math.max(scaleX, scaleY);
      setNodes(nodes.map(n => {
        if (n.id !== targetId) return n;
        const nextWidth = Math.max(MIN_NODE_WIDTH, Math.round(baseWidth * uniformScale));
        const nextHeight = Math.max(MIN_NODE_HEIGHT, Math.round(baseHeight * uniformScale));
        return {
          ...n,
          width: nextWidth,
          height: nextHeight,
          inputPorts: n.inputPorts.map(p => ({ ...p, x: 0, y: nextHeight / 2 })),
          outputPorts: n.outputPorts.map(p => ({ ...p, x: nextWidth, y: nextHeight / 2 }))
        };
      }));
      return;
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
      const width = canvasPos.x - selectionRect.x;
      const height = canvasPos.y - selectionRect.y;
      setSelectionRect({ ...selectionRect, width, height });
      return;
    }

    if (isDragging && selectedNodeIds.size > 0) {
      const dx = canvasPos.x - dragStart.x;
      const dy = canvasPos.y - dragStart.y;
      setNodes(nodes.map(n => selectedNodeIds.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n));
      setDragStart({ x: canvasPos.x, y: canvasPos.y });
    }
  }, [canvasRef, screenToCanvas, getNodeAtPosition, getAddButtonAtPosition, setHoveredNodeId, activeTool, isPanning, dragStart, setViewport, setDragStart, isDrawingConnection, setConnectionEnd, isSelecting, selectionRect, setSelectionRect, isDragging, selectedNodeIds, setNodes, nodes]);

  const handleMouseUp = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvasPos = screenToCanvas(e.clientX, e.clientY);

    if (isResizingRef.current) {
      isResizingRef.current = false;
      resizingNodeIdRef.current = null;
      resizeStartRef.current = null;
      saveToHistory();
      return;
    }

    if (isDrawingConnection && connectionStart) {
      const inputPort = getInputPortAt(canvasPos.x, canvasPos.y);
      if (inputPort && inputPort.node.id !== connectionStart.nodeId) {
        const newConnection: Connection = createConnection({
          sourceNodeId: connectionStart.nodeId,
          sourcePortId: connectionStart.portId,
          targetNodeId: inputPort.node.id,
          targetPortId: inputPort.port.id,
        }) as Connection;
        setConnections(prev => [...prev, newConnection]);
        saveToHistory();
      }
      setIsDrawingConnection(false);
      setConnectionStart(null);
      setConnectionEnd(null);
    }

    if (isSelecting && selectionRect) {
      const rect = rectFromDrag(selectionRect.x, selectionRect.y, selectionRect.x + selectionRect.width, selectionRect.y + selectionRect.height);
      const selectedIds = nodesIntersectingRect(nodes, rect);
      setSelectedNodeIds(selectedIds);
      setSelectedNodeId(selectedIds.size === 1 ? Array.from(selectedIds)[0] : null);
      setNodes(nodes.map(n => ({ ...n, selected: selectedIds.has(n.id) })));
      setIsSelecting(false);
      setSelectionRect(null);
    }

    if (isDragging) saveToHistory();
    setIsPanning(false);
    setIsDragging(false);
  }, [screenToCanvas, isDrawingConnection, connectionStart, getInputPortAt, setConnections, saveToHistory, setIsDrawingConnection, setConnectionStart, setConnectionEnd, isSelecting, selectionRect, nodes, setSelectedNodeIds, setSelectedNodeId, setNodes, setIsSelecting, setSelectionRect, isDragging, setIsPanning, setIsDragging]);

  return { handleMouseDown, handleMouseMove, handleMouseUp };
}

export default useCanvasInteractions;


