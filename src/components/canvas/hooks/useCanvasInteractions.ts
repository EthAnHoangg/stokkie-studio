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
  setHoveredPort?: (v: { nodeId: string; portId: string; type: 'input' | 'output' } | null) => void;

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
  onAddEmptyNode: (x: number, y: number) => void;
  saveToHistory: () => void;

  screenToCanvas: (sx: number, sy: number) => { x: number; y: number };
  getNodeAtPosition: (x: number, y: number) => CanvasNode | null;
  getChatIconAtPosition: (x: number, y: number) => CanvasNode | null;
  getOutputPortAt: (x: number, y: number) => PortsAtResult | null;
  getInputPortAt: (x: number, y: number) => PortsAtResult | null;
  handleChatIconClick: (nodeId: string) => void;
  handleChatIconHover: (nodeId: string | null, screenPos?: { x: number; y: number }) => void;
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
    setHoveredPort,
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
    handleChatIconClick,
    handleChatIconHover,
    onAddEmptyNode,
    saveToHistory,
    screenToCanvas,
    getNodeAtPosition,
    getChatIconAtPosition,
    getOutputPortAt,
    getInputPortAt,
    lastClickRef
  } = params;

  // Internal resize state (kept inside the hook to avoid prop churn)
  const isResizingRef = useRef(false);
  const resizingNodeIdRef = useRef<string | null>(null);
  const resizeStartRef = useRef<{ startX: number; startY: number; width: number; height: number } | null>(null);
  const connectionStartScreenRef = useRef<{ x: number; y: number } | null>(null);
  const lastEmptySpaceClickRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const MIN_NODE_WIDTH = 120;
  const MIN_NODE_HEIGHT = 120;
  const DOUBLE_CLICK_TIME_MS = 300;
  const DOUBLE_CLICK_DISTANCE_THRESHOLD = 20;
  const DRAG_THRESHOLD_PX = 8;

  // Return which resize handle (corner) the pointer is over, or null
  const getResizeHandleAt = useCallback((node: CanvasNode, x: number, y: number, zoom: number): 'tl' | 'tr' | 'bl' | 'br' | null => {
    const size = 12 / zoom; // match visual size roughly
    const half = size / 2;
    const tl = { x: node.x - half, y: node.y - half, w: size, h: size };
    const tr = { x: node.x + node.width - half, y: node.y - half, w: size, h: size };
    const bl = { x: node.x - half, y: node.y + node.height - half, w: size, h: size };
    const br = { x: node.x + node.width - half, y: node.y + node.height - half, w: size, h: size };
    const hit = (r: {x:number;y:number;w:number;h:number}) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (hit(tl)) return 'tl';
    if (hit(tr)) return 'tr';
    if (hit(bl)) return 'bl';
    if (hit(br)) return 'br';
    return null;
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);

    // Handle resize corner click
    const hoveredForResize = nodes
      .map(n => ({ n, corner: getResizeHandleAt(n, canvasPos.x, canvasPos.y, viewport.zoom) }))
      .find(r => r.corner !== null) as { n: CanvasNode; corner: 'tl'|'tr'|'bl'|'br' } | undefined;
    if (hoveredForResize && e.button === 0) {
      isResizingRef.current = (hoveredForResize.corner as any) as boolean;
      (isResizingRef as any).corner = hoveredForResize.corner;
      resizingNodeIdRef.current = hoveredForResize.n.id;
      (resizeStartRef as any).current = {
        startX: canvasPos.x,
        startY: canvasPos.y,
        width: hoveredForResize.n.width,
        height: hoveredForResize.n.height,
        nodeX: hoveredForResize.n.x,
        nodeY: hoveredForResize.n.y
      };
      return;
    }

    // Handle right-click for context menu
    if (e.button === 2) {
      e.preventDefault(); // Prevent browser's default context menu
      (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
      const node = getNodeAtPosition(canvasPos.x, canvasPos.y);
      if (node) setContextMenu({ x: e.clientX, y: e.clientY, nodeId: node.id });
      return;
    }

    // Handle middle mouse or hand tool for panning
    if (e.button === 1 || activeTool === 'hand') {
      setIsPanning(true);
      setDragStart({ x: mouseX, y: mouseY });
      return;
    }

    // Handle connection drawing from output port
    const outputPort = getOutputPortAt(canvasPos.x, canvasPos.y);
    if (outputPort) {
      setIsDrawingConnection(true);
      setConnectionStart({ nodeId: outputPort.node.id, portId: outputPort.port.id });
      setConnectionEnd({ x: canvasPos.x, y: canvasPos.y });
      if (setHoveredPort) setHoveredPort({ nodeId: outputPort.node.id, portId: outputPort.port.id, type: 'output' });
      connectionStartScreenRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Handle chat icon click (copy prompt to clipboard)
    const chatIconNode = getChatIconAtPosition(canvasPos.x, canvasPos.y);
    if (chatIconNode) {
      handleChatIconClick(chatIconNode.id);
      return;
    }

    const clickedNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    if (clickedNode) {
      // Reset empty space click tracking when clicking on a node
      lastEmptySpaceClickRef.current = null;

      // Handle double-click on analysis or empty node to open modal
      const now = Date.now();
      const lastClick = lastClickRef.current;
      if (lastClick && lastClick.nodeId === clickedNode.id && now - lastClick.time < DOUBLE_CLICK_TIME_MS) {
        if (clickedNode.type === 'analysis') {
          params.onOpenAnalysis?.(clickedNode.id);
        } else if (clickedNode.type === 'empty') {
          handleEmptyNodeClick(clickedNode.id);
        }
        lastClickRef.current = null;
        return;
      }
      lastClickRef.current = { nodeId: clickedNode.id, time: now };

      if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd+Click: Toggle node in selection
        const newSelectedIds = new Set(selectedNodeIds);
        if (newSelectedIds.has(clickedNode.id)) newSelectedIds.delete(clickedNode.id); else newSelectedIds.add(clickedNode.id);
        setSelectedNodeIds(newSelectedIds);
        setSelectedNodeId(newSelectedIds.size === 1 ? Array.from(newSelectedIds)[0] : null);
        setNodes(nodes.map(n => ({ ...n, selected: newSelectedIds.has(n.id) })));
      } else if (e.shiftKey) {
        // Shift+Click: Add node to selection
        const newSelectedIds = new Set(selectedNodeIds);
        newSelectedIds.add(clickedNode.id);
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
      // Handle double-click on empty space to create empty node
      const now = Date.now();
      const lastEmptyClick = lastEmptySpaceClickRef.current;

      if (lastEmptyClick && now - lastEmptyClick.time < DOUBLE_CLICK_TIME_MS) {
        const dx = canvasPos.x - lastEmptyClick.x;
        const dy = canvasPos.y - lastEmptyClick.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < DOUBLE_CLICK_DISTANCE_THRESHOLD) {
          onAddEmptyNode(canvasPos.x, canvasPos.y);
          lastEmptySpaceClickRef.current = null;
          return;
        }
      }

      lastEmptySpaceClickRef.current = { time: now, x: canvasPos.x, y: canvasPos.y };

      if (activeTool === 'select' && !e.ctrlKey && !e.metaKey) {
        setIsSelecting(true);
        setSelectionRect({ x: canvasPos.x, y: canvasPos.y, width: 0, height: 0 });
        // If not holding Shift, clear existing selection
        if (!e.shiftKey) {
          setSelectedNodeId(null);
          setSelectedNodeIds(new Set());
          setNodes(nodes.map(n => ({ ...n, selected: false })));
        }
      } else {
        setSelectedNodeId(null);
        setSelectedNodeIds(new Set());
        setNodes(nodes.map(n => ({ ...n, selected: false })));
      }
    }
  }, [
    canvasRef,
    screenToCanvas,
    nodes,
    viewport.zoom,
    getResizeHandleAt,
    getNodeAtPosition,
    getOutputPortAt,
    getChatIconAtPosition,
    handleChatIconClick,
    handleEmptyNodeClick,
    activeTool,
    selectedNodeIds,
    lastClickRef,
    params,
    setContextMenu,
    setIsPanning,
    setDragStart,
    setIsDrawingConnection,
    setConnectionStart,
    setConnectionEnd,
    setHoveredPort,
    setSelectedNodeId,
    setSelectedNodeIds,
    setNodes,
    setIsSelecting,
    setSelectionRect,
    setIsDragging,
    onAddEmptyNode
  ]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const canvasPos = screenToCanvas(e.clientX, e.clientY);

    const hoveredNode = getNodeAtPosition(canvasPos.x, canvasPos.y);
    setHoveredNodeId(hoveredNode?.id || null);

    // Check for chat icon hover and show tooltip
    const chatIconNode = getChatIconAtPosition(canvasPos.x, canvasPos.y);
    if (chatIconNode) {
      handleChatIconHover(chatIconNode.id, { x: e.clientX, y: e.clientY });
    } else {
      handleChatIconHover(null);
    }

    const canvas = canvasRef.current;
    if (canvas) {
      const overCorner = nodes
        .map(n => getResizeHandleAt(n, canvasPos.x, canvasPos.y, viewport.zoom))
        .find(Boolean) as ('tl'|'tr'|'bl'|'br'|null);
      if (overCorner || (isResizingRef.current as unknown as boolean)) {
        const corner = overCorner || ((isResizingRef as any).corner as ('tl'|'tr'|'bl'|'br'|undefined));
        canvas.style.cursor = corner === 'tl' || corner === 'br' ? 'nwse-resize' : 'nesw-resize';
      } else {
        if (chatIconNode) canvas.style.cursor = 'pointer';
        else if (hoveredNode) canvas.style.cursor = 'move';
        else if (activeTool === 'hand' || isPanning) canvas.style.cursor = 'grab';
        else canvas.style.cursor = 'default';
      }
    }

    if ((isResizingRef.current as unknown as boolean) && resizingNodeIdRef.current && resizeStartRef.current) {
      const { startX, startY, width, height, nodeX, nodeY } = (resizeStartRef as any).current as { startX:number; startY:number; width:number; height:number; nodeX:number; nodeY:number };
      const dx = canvasPos.x - startX;
      const dy = canvasPos.y - startY;
      const corner = (isResizingRef as any).corner as 'tl'|'tr'|'bl'|'br';
      const baseWidth = Math.max(width, MIN_NODE_WIDTH);
      const baseHeight = Math.max(height, MIN_NODE_HEIGHT);

      // interpret movement relative to corner
      const widthChange = corner === 'tl' || corner === 'bl' ? -dx : dx;
      const heightChange = corner === 'tl' || corner === 'tr' ? -dy : dy;
      const scaleX = (baseWidth + widthChange) / baseWidth;
      const scaleY = (baseHeight + heightChange) / baseHeight;
      const uniformScale = Math.max(scaleX, scaleY);

      const targetId = resizingNodeIdRef.current;
      setNodes(nodes.map(n => {
        if (n.id !== targetId) return n;
        let nextWidth = Math.max(MIN_NODE_WIDTH, Math.round(baseWidth * uniformScale));
        let nextHeight = Math.max(MIN_NODE_HEIGHT, Math.round(baseHeight * uniformScale));

        // keep opposite corner fixed
        let nextX = nodeX;
        let nextY = nodeY;
        if (corner === 'tl') { nextX = nodeX + (width - nextWidth); nextY = nodeY + (height - nextHeight); }
        if (corner === 'tr') { nextX = nodeX; nextY = nodeY + (height - nextHeight); }
        if (corner === 'bl') { nextX = nodeX + (width - nextWidth); nextY = nodeY; }
        // br keeps x,y

        return {
          ...n,
          x: nextX,
          y: nextY,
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
      if (setHoveredPort) {
        const inputHover = getInputPortAt(canvasPos.x, canvasPos.y);
        setHoveredPort(inputHover ? { nodeId: inputHover.node.id, portId: inputHover.port.id, type: 'input' } : null);
      }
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

      // Update all selected nodes with new position
      setNodes(nodes.map(n =>
        selectedNodeIds.has(n.id)
          ? { ...n, x: n.x + dx, y: n.y + dy }
          : n
      ));
      setDragStart({ x: canvasPos.x, y: canvasPos.y });
    }

    // When idle, update hovered port state for visual feedback
    if (setHoveredPort) {
      const op = getOutputPortAt(canvasPos.x, canvasPos.y);
      const ip = getInputPortAt(canvasPos.x, canvasPos.y);
      if (op) setHoveredPort({ nodeId: op.node.id, portId: op.port.id, type: 'output' });
      else if (ip) setHoveredPort({ nodeId: ip.node.id, portId: ip.port.id, type: 'input' });
      else setHoveredPort(null);
    }
  }, [
    canvasRef,
    screenToCanvas,
    nodes,
    viewport.zoom,
    getResizeHandleAt,
    getNodeAtPosition,
    getChatIconAtPosition,
    handleChatIconHover,
    getOutputPortAt,
    getInputPortAt,
    activeTool,
    isPanning,
    isDragging,
    isDrawingConnection,
    isSelecting,
    selectedNodeIds,
    dragStart,
    selectionRect,
    setHoveredNodeId,
    setViewport,
    setDragStart,
    setConnectionEnd,
    setSelectionRect,
    setNodes,
    setHoveredPort
  ]);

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
      } else {
        // No valid target: open operations/context menu with smart placement
        const start = connectionStartScreenRef.current;
        const dx = start ? e.clientX - start.x : 0;
        const dy = start ? e.clientY - start.y : 0;
        const distSq = dx * dx + dy * dy;

        // Only stash placement if user actually dragged beyond threshold
        if (distSq >= DRAG_THRESHOLD_PX * DRAG_THRESHOLD_PX) {
          (window as any).__VC_PENDING_CHILD_PLACEMENT__ = {
            x: e.clientX,
            y: e.clientY,
            sourceNodeId: connectionStart.nodeId
          };
        } else {
          (window as any).__VC_PENDING_CHILD_PLACEMENT__ = null;
        }
        setContextMenu({ x: e.clientX, y: e.clientY, nodeId: connectionStart.nodeId });
        return;
      }
      setIsDrawingConnection(false);
      setConnectionStart(null);
      setConnectionEnd(null);
      if (setHoveredPort) setHoveredPort(null);
      connectionStartScreenRef.current = null;
    }

    if (isSelecting && selectionRect) {
      const rect = rectFromDrag(selectionRect.x, selectionRect.y, selectionRect.x + selectionRect.width, selectionRect.y + selectionRect.height);
      const boxSelectedIds = nodesIntersectingRect(nodes, rect);

      // If Shift was held (indicated by having existing selection), merge with existing selection
      const finalSelectedIds = e.shiftKey
        ? new Set([...selectedNodeIds, ...boxSelectedIds])
        : boxSelectedIds;

      setSelectedNodeIds(finalSelectedIds);
      setSelectedNodeId(finalSelectedIds.size === 1 ? Array.from(finalSelectedIds)[0] : null);
      setNodes(nodes.map(n => ({ ...n, selected: finalSelectedIds.has(n.id) })));
      setIsSelecting(false);
      setSelectionRect(null);
    }

    if (isDragging) saveToHistory();
    setIsPanning(false);
    setIsDragging(false);
  }, [
    screenToCanvas,
    getInputPortAt,
    nodes,
    selectedNodeIds,
    connectionStart,
    isDrawingConnection,
    isSelecting,
    isDragging,
    selectionRect,
    setConnections,
    setContextMenu,
    setIsDrawingConnection,
    setConnectionStart,
    setConnectionEnd,
    setHoveredPort,
    setSelectedNodeIds,
    setSelectedNodeId,
    setNodes,
    setIsSelecting,
    setSelectionRect,
    setIsPanning,
    setIsDragging,
    saveToHistory
  ]);

  return { handleMouseDown, handleMouseMove, handleMouseUp };
}

export default useCanvasInteractions;


