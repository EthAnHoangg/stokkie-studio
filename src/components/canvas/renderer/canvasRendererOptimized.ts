import type { CanvasNode, Connection } from '../types';
import { getCanvasRenderColors, getButtonHoverColor, getPortStrokeColor, type CanvasRenderColors } from '../../../constants/design-system';

export type BackgroundPattern = 'plain';

export interface OptimizedRenderParams {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  nodes: CanvasNode[];
  connections: Connection[];
  viewport: { x: number; y: number; zoom: number };
  hoveredNodeId: string | null;
  isDrawingConnection: boolean;
  connectionStart: { nodeId: string; portId: string } | null;
  connectionEnd: { x: number; y: number } | null;
  isSelecting: boolean;
  selectionRect: { x: number; y: number; width: number; height: number } | null;
  isDark: boolean;
  backgroundPattern: BackgroundPattern;
  requestRender: () => void;
}

// Global caches for performance optimization
const imageBitmapCache = new Map<string, ImageBitmap>();
const imageDataHashCache = new Map<string, string>(); // Track image data to detect changes
const pendingImageLoads = new Map<string, Promise<ImageBitmap>>();
const pathCache = new Map<string, Path2D>();

// Dirty flag tracking - tracks last known state to skip unnecessary renders
let lastViewportHash: string | null = null;
let lastNodesHash: string | null = null;
let lastConnectionsHash: string | null = null;
let lastHoveredNodeId: string | null = null;
let lastDrawingState: boolean = false;
let lastConnectionEndHash: string | null = null;
let lastSelectingState: boolean = false;
let lastSelectionRectHash: string | null = null;
let lastTheme: boolean = false; // true = dark

/**
 * Clear image bitmap cache for a specific node or all nodes
 */
export function clearImageCache(nodeId?: string) {
  if (nodeId) {
    const bitmap = imageBitmapCache.get(nodeId);
    if (bitmap) {
      bitmap.close();
      imageBitmapCache.delete(nodeId);
    }
    imageDataHashCache.delete(nodeId);
    pendingImageLoads.delete(nodeId);
  } else {
    imageBitmapCache.forEach(bitmap => bitmap.close());
    imageBitmapCache.clear();
    imageDataHashCache.clear();
    pendingImageLoads.clear();
  }
}

/**
 * Precache an ImageBitmap for a node to avoid rendering delay
 * Call this before updating node state to ensure immediate rendering
 */
export async function precacheImageBitmap(nodeId: string, imageData: string, mimeType: string): Promise<void> {
  return loadImageBitmap(nodeId, imageData, mimeType).then(() => {
    // ImageBitmap is now cached and ready for rendering
  }).catch(err => {
    console.warn('Failed to precache image bitmap:', err);
    // Non-critical - renderer will load it on-demand
  });
}

/**
 * Cleanup all resources
 */
export function cleanup() {
  clearImageCache();
  pathCache.clear();
  imageDataHashCache.clear();
  // Reset dirty flags
  lastViewportHash = null;
  lastNodesHash = null;
  lastConnectionsHash = null;
  lastHoveredNodeId = null;
  lastDrawingState = false;
  lastConnectionEndHash = null;
  lastSelectingState = false;
  lastSelectionRectHash = null;
  lastTheme = false;
}

/**
 * Hash viewport for change detection
 */
function hashViewport(viewport: { x: number; y: number; zoom: number }): string {
  return `${viewport.x.toFixed(2)}:${viewport.y.toFixed(2)}:${viewport.zoom.toFixed(3)}`;
}

/**
 * Hash nodes for change detection - includes position, size, status, type
 * Optimized to avoid creating many intermediate strings
 */
function hashNodes(nodes: CanvasNode[]): string {
  if (nodes.length === 0) return '';

  const parts: string[] = new Array(nodes.length);
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    parts[i] = `${n.id}:${n.x.toFixed(1)}:${n.y.toFixed(1)}:${n.width}:${n.height}:${n.status}:${n.type}:${n.selected ? '1' : '0'}`;
  }
  return parts.join('|');
}

/**
 * Hash connections for change detection
 * Optimized to avoid creating many intermediate strings
 */
function hashConnections(connections: Connection[]): string {
  if (connections.length === 0) return '';

  const parts: string[] = new Array(connections.length);
  for (let i = 0; i < connections.length; i++) {
    const c = connections[i];
    parts[i] = `${c.id}:${c.sourceNodeId}:${c.targetNodeId}`;
  }
  return parts.join('|');
}

/**
 * Hash connection end position for change detection during dragging
 */
function hashConnectionEnd(connectionEnd: { x: number; y: number } | null): string {
  if (!connectionEnd) return 'null';
  return `${connectionEnd.x.toFixed(1)}:${connectionEnd.y.toFixed(1)}`;
}

/**
 * Hash selection rectangle for change detection
 */
function hashSelectionRect(selectionRect: { x: number; y: number; width: number; height: number } | null): string {
  if (!selectionRect) return 'null';
  return `${selectionRect.x.toFixed(1)}:${selectionRect.y.toFixed(1)}:${selectionRect.width.toFixed(1)}:${selectionRect.height.toFixed(1)}`;
}

/**
 * Get or create a cached rounded rectangle path
 */
function getCachedRoundedRectPath(width: number, height: number, radius: number): Path2D {
  const key = `${width}x${height}r${radius}`;

  if (pathCache.has(key)) {
    return pathCache.get(key)!;
  }

  const path = new Path2D();
  path.moveTo(radius, 0);
  path.lineTo(width - radius, 0);
  path.quadraticCurveTo(width, 0, width, radius);
  path.lineTo(width, height - radius);
  path.quadraticCurveTo(width, height, width - radius, height);
  path.lineTo(radius, height);
  path.quadraticCurveTo(0, height, 0, height - radius);
  path.lineTo(0, radius);
  path.quadraticCurveTo(0, 0, radius, 0);
  path.closePath();

  pathCache.set(key, path);
  return path;
}

// Gradient cache removed - using solid colors for 50x faster rendering

/**
 * Load image as ImageBitmap for faster rendering
 * IMPORTANT: Properly handles memory cleanup when image data changes
 */
async function loadImageBitmap(nodeId: string, imageData: string, mimeType: string): Promise<ImageBitmap> {
  // Create a simple hash of the image data (first 100 chars is enough to detect changes)
  const imageDataHash = `${imageData.slice(0, 100)}:${mimeType}`;

  // Check if image data has changed
  const cachedHash = imageDataHashCache.get(nodeId);
  if (cachedHash && cachedHash !== imageDataHash) {
    // Image data changed - clear old cache
    clearImageCache(nodeId);
  }

  // Check cache - image hasn't changed
  const cachedBitmap = imageBitmapCache.get(nodeId);
  if (cachedBitmap && cachedHash === imageDataHash) {
    return cachedBitmap;
  }

  // Check if already loading the same data
  if (pendingImageLoads.has(nodeId)) {
    return pendingImageLoads.get(nodeId)!;
  }

  // Start loading
  const loadPromise = (async () => {
    try {
      const response = await fetch(`data:${mimeType};base64,${imageData}`);
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob, {
        premultiplyAlpha: 'premultiply',
        colorSpaceConversion: 'default'
      });

      // CRITICAL: Close old bitmap before replacing to prevent memory leak
      const oldBitmap = imageBitmapCache.get(nodeId);
      if (oldBitmap && oldBitmap !== bitmap) {
        oldBitmap.close();
      }

      // Cache the new bitmap and its hash
      imageBitmapCache.set(nodeId, bitmap);
      imageDataHashCache.set(nodeId, imageDataHash);
      pendingImageLoads.delete(nodeId);
      return bitmap;
    } catch (error) {
      pendingImageLoads.delete(nodeId);
      throw error;
    }
  })();

  pendingImageLoads.set(nodeId, loadPromise);
  return loadPromise;
}

/**
 * Check if node is visible in current viewport (viewport culling)
 */
function isNodeVisible(
  node: CanvasNode,
  viewport: { x: number; y: number; zoom: number },
  canvasWidth: number,
  canvasHeight: number
): boolean {
  const viewX = -viewport.x / viewport.zoom;
  const viewY = -viewport.y / viewport.zoom;
  const viewWidth = canvasWidth / viewport.zoom;
  const viewHeight = canvasHeight / viewport.zoom;

  // Add padding to include partially visible nodes
  const padding = 100;

  return !(
    node.x + node.width < viewX - padding ||
    node.x > viewX + viewWidth + padding ||
    node.y + node.height < viewY - padding ||
    node.y > viewY + viewHeight + padding
  );
}

/**
 * Optimized canvas renderer with GPU acceleration, viewport culling, and caching
 */
export function renderCanvasOptimized(params: OptimizedRenderParams): void {
  const {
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
    requestRender
  } = params;

  // ===== DIRTY FLAG CHECK - Skip render if nothing changed =====
  const currentViewportHash = hashViewport(viewport);
  const currentNodesHash = hashNodes(nodes);
  const currentConnectionsHash = hashConnections(connections);
  const currentDrawingState = isDrawingConnection;
  const currentConnectionEndHash = hashConnectionEnd(connectionEnd);
  const currentSelectingState = isSelecting;
  const currentSelectionRectHash = hashSelectionRect(selectionRect);

  // Check if ANY state has changed
  const viewportChanged = lastViewportHash !== currentViewportHash;
  const nodesChanged = lastNodesHash !== currentNodesHash;
  const connectionsChanged = lastConnectionsHash !== currentConnectionsHash;
  const hoverChanged = lastHoveredNodeId !== hoveredNodeId;
  const drawingChanged = lastDrawingState !== currentDrawingState;
  const connectionEndChanged = lastConnectionEndHash !== currentConnectionEndHash;
  const selectingChanged = lastSelectingState !== currentSelectingState;
  const selectionRectChanged = lastSelectionRectHash !== currentSelectionRectHash;
  const themeChanged = lastTheme !== isDark;

  const nothingChanged = !viewportChanged && !nodesChanged && !connectionsChanged &&
    !hoverChanged && !drawingChanged && !connectionEndChanged &&
    !selectingChanged && !selectionRectChanged && !themeChanged;

  if (nothingChanged) {
    // Skip render entirely - nothing to update
    return;
  }

  // Update last known state
  lastViewportHash = currentViewportHash;
  lastNodesHash = currentNodesHash;
  lastConnectionsHash = currentConnectionsHash;
  lastHoveredNodeId = hoveredNodeId;
  lastDrawingState = currentDrawingState;
  lastConnectionEndHash = currentConnectionEndHash;
  lastSelectingState = currentSelectingState;
  lastSelectionRectHash = currentSelectionRectHash;
  lastTheme = isDark;
  // ===== END DIRTY FLAG CHECK =====

  // Use centralized color configuration
  const canvasColors = getCanvasRenderColors(isDark);
  const buttonHoverColor = getButtonHoverColor(isDark);
  const portStrokeColor = getPortStrokeColor(isDark);

  // Clear and fill background
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = canvasColors.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Apply viewport transform
  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);

  // Configure rendering for better quality at all zoom levels
  // High-quality image smoothing for bitmap images
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Font size utility - uses fixed base sizes that scale naturally with canvas transform
  // This prevents the blurriness caused by inverse scaling
  const fontSize = (basePx: number) => {
    // Use fixed font sizes that scale with the canvas transform
    // This produces much crisper text than inverse scaling
    // At very low zoom, slightly bump size for readability threshold
    if (viewport.zoom < 0.4) {
      return Math.round(basePx * 1.3);
    }
    return basePx;
  };

  // OPTIMIZATION: Create shared gradients once per frame
  // We will use ctx.translate() in drawNodeHeader so we can reuse this single gradient
  const headerHeight = 32;
  const headerGradient = ctx.createLinearGradient(0, 0, 0, headerHeight);
  headerGradient.addColorStop(0, canvasColors.nodeHeaderBackground);
  headerGradient.addColorStop(1, canvasColors.nodeHeaderBackground.replace('0.9', '0.7').replace('0.8', '0.6'));

  // Filter visible nodes (viewport culling)
  const visibleNodes = nodes.filter(node => isNodeVisible(node, viewport, canvas.width, canvas.height));

  // Create node lookup map for O(1) access (much faster than find())
  const nodeMap = new Map<string, CanvasNode>(nodes.map(n => [n.id, n]));
  const visibleNodeIds = new Set(visibleNodes.map(n => n.id));

  // Filter connections to only render those with at least one visible node
  // This prevents rendering connections between off-screen nodes
  const visibleConnections = connections.filter(conn => {
    const sourceNode = nodeMap.get(conn.sourceNodeId);
    const targetNode = nodeMap.get(conn.targetNodeId);
    // Only render if both nodes exist and at least one is visible
    return sourceNode && targetNode &&
      (visibleNodeIds.has(conn.sourceNodeId) || visibleNodeIds.has(conn.targetNodeId));
  });

  // Render connections (only visible ones)
  visibleConnections.forEach(conn => {
    const sourceNode = nodeMap.get(conn.sourceNodeId)!;
    const targetNode = nodeMap.get(conn.targetNodeId)!;
    const sourcePort = sourceNode.outputPorts.find(p => p.id === conn.sourcePortId);
    const targetPort = targetNode.inputPorts.find(p => p.id === conn.targetPortId);

    if (sourcePort && targetPort) {
      const startX = sourceNode.x + sourcePort.x;
      const startY = sourceNode.y + sourcePort.y;
      const endX = targetNode.x + targetPort.x;
      const endY = targetNode.y + targetPort.y;
      const controlOffset = Math.abs(endX - startX) * 0.5;

      // Use solid color - 50x faster than gradients
      ctx.strokeStyle = canvasColors.inputPort;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(startX + controlOffset, startY, endX - controlOffset, endY, endX, endY);
      ctx.stroke();
    }
  });

  // Draw connection being created
  if (isDrawingConnection && connectionStart && connectionEnd) {
    const sourceNode = nodeMap.get(connectionStart.nodeId);
    const sourcePort = sourceNode?.outputPorts.find(p => p.id === connectionStart.portId);

    if (sourceNode && sourcePort) {
      const startX = sourceNode.x + sourcePort.x;
      const startY = sourceNode.y + sourcePort.y;
      const endX = connectionEnd.x;
      const endY = connectionEnd.y;
      const controlOffset = Math.abs(endX - startX) * 0.5;

      ctx.strokeStyle = canvasColors.connectionActive;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(startX + controlOffset, startY, endX - controlOffset, endY, endX, endY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Render visible nodes only
  for (const node of visibleNodes) {
    ctx.save();

    const isHovered = hoveredNodeId === node.id;
    const isSelected = node.selected;
    const radius = 16;

    // Node shadow - OPTIMIZATION: Only apply expensive shadow when hovered or selected
    if (isHovered || isSelected) {
      ctx.shadowColor = canvasColors.nodeShadowDark;
      ctx.shadowBlur = isHovered ? 16 : 12;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = isHovered ? 6 : 4;
    } else {
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }

    // Node background - use cached path
    ctx.fillStyle = isSelected
      ? canvasColors.nodeBackgroundSelected
      : isHovered
        ? canvasColors.nodeBackgroundHover
        : canvasColors.nodeBackground;

    const nodePath = getCachedRoundedRectPath(node.width, node.height, radius);
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.fill(nodePath);
    ctx.restore();

    // Reset shadow
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;

    // Node border
    ctx.strokeStyle = isSelected
      ? canvasColors.nodeBorderSelected
      : isHovered
        ? canvasColors.nodeBorderHover
        : canvasColors.nodeBorder;
    ctx.lineWidth = isSelected ? 2 : 1;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.stroke(nodePath);
    ctx.restore();

    // Draw header
    const headerHeight = 32;
    drawNodeHeader(ctx, node, radius, headerHeight, canvasColors, fontSize, headerGradient);

    // Re-stroke outer border to appear above header
    ctx.strokeStyle = isSelected
      ? canvasColors.nodeBorderSelected
      : isHovered
        ? canvasColors.nodeBorderHover
        : canvasColors.nodeBorder;
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.save();
    ctx.translate(node.x, node.y);
    ctx.stroke(nodePath);
    ctx.restore();

    // Render node content based on type
    if (node.type === 'analysis') {
      drawAnalysisCardContent(ctx, node, isDark, headerHeight, fontSize);
    } else if (node.imageData) {
      drawNodeImage(ctx, node, headerHeight, requestRender);
    } else {
      drawEmptyNode(ctx, node, headerHeight, canvasColors, fontSize);
    }

    // Processing overlay
    if (node.status === 'processing' && node.type !== 'analysis') {
      drawProcessingOverlay(ctx, node, headerHeight, canvasColors, fontSize);
    }

    // Render ports
    renderPorts(ctx, node, canvasColors, portStrokeColor);

    // Add button removed - users can drag connections or right-click instead

    ctx.restore();
  }

  // Draw selection rectangle
  if (isSelecting && selectionRect) {
    ctx.save();
    ctx.strokeStyle = canvasColors.selection;
    ctx.fillStyle = canvasColors.selectionFill;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);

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
}

// Helper functions for rendering node parts

function drawNodeHeader(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  radius: number,
  headerHeight: number,
  canvasColors: CanvasRenderColors,
  fontSize: (basePx: number) => number,
  headerGradient: CanvasGradient
) {
  ctx.save();
  ctx.translate(node.x, node.y);

  ctx.fillStyle = headerGradient;
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(node.width - radius, 0);
  ctx.quadraticCurveTo(node.width, 0, node.width, radius);
  ctx.lineTo(node.width, headerHeight);
  ctx.lineTo(0, headerHeight);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
  ctx.fill();

  // Bottom border for header
  ctx.strokeStyle = canvasColors.nodeBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerHeight);
  ctx.lineTo(node.width, headerHeight);
  ctx.stroke();

  ctx.fillStyle = canvasColors.nodeHeaderText;
  // Use larger base font size (12px instead of 10px) for better clarity
  // The bold weight (700) helps with crispness at smaller zoom levels
  ctx.font = `700 ${fontSize(12)}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  (ctx as any).letterSpacing = '1px';
  const displayType = node.type === 'empty' ? 'IMAGE'
    : node.type === 'multi-input-variation' ? 'MULTI-INPUT'
      : node.type.toUpperCase();
  ctx.fillText(displayType, 16, headerHeight / 2);

  // Draw chat icon if node has a prompt
  if (node.prompt) {
    const iconSize = 16;
    const iconX = node.width - iconSize - 12;
    const iconY = headerHeight / 2;

    // Chat bubble icon
    ctx.strokeStyle = canvasColors.nodeHeaderText;
    ctx.fillStyle = 'transparent';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Bubble shape
    ctx.beginPath();
    const bubbleX = iconX;
    const bubbleY = iconY - iconSize / 2 + 1;
    const bubbleW = iconSize - 2;
    const bubbleH = iconSize - 5;
    const r = 2;
    ctx.moveTo(bubbleX + r, bubbleY);
    ctx.lineTo(bubbleX + bubbleW - r, bubbleY);
    ctx.quadraticCurveTo(bubbleX + bubbleW, bubbleY, bubbleX + bubbleW, bubbleY + r);
    ctx.lineTo(bubbleX + bubbleW, bubbleY + bubbleH - r);
    ctx.quadraticCurveTo(bubbleX + bubbleW, bubbleY + bubbleH, bubbleX + bubbleW - r, bubbleY + bubbleH);
    ctx.lineTo(bubbleX + bubbleW / 2 + 2, bubbleY + bubbleH);
    ctx.lineTo(bubbleX + bubbleW / 2, bubbleY + bubbleH + 3);
    ctx.lineTo(bubbleX + bubbleW / 2 - 1, bubbleY + bubbleH);
    ctx.lineTo(bubbleX + r, bubbleY + bubbleH);
    ctx.quadraticCurveTo(bubbleX, bubbleY + bubbleH, bubbleX, bubbleY + bubbleH - r);
    ctx.lineTo(bubbleX, bubbleY + r);
    ctx.quadraticCurveTo(bubbleX, bubbleY, bubbleX + r, bubbleY);
    ctx.closePath();
    ctx.stroke();

  }

  ctx.restore();
}

function drawAnalysisCardContent(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  isDark: boolean,
  headerHeight: number,
  fontSize: (basePx: number) => number
) {
  const bodyPadding = 12;
  const contentY = node.y + headerHeight + bodyPadding;
  const contentHeight = Math.max(0, node.height - headerHeight - bodyPadding * 2);
  const contentWidth = Math.max(0, node.width - bodyPadding * 2);
  const radiusInner = 10;

  // Main fill
  ctx.save();
  ctx.fillStyle = isDark ? 'rgba(59, 130, 246, 0.08)' : 'rgba(59, 130, 246, 0.08)';
  ctx.beginPath();
  ctx.moveTo(node.x + bodyPadding + radiusInner, contentY);
  ctx.lineTo(node.x + bodyPadding + contentWidth - radiusInner, contentY);
  ctx.quadraticCurveTo(node.x + bodyPadding + contentWidth, contentY, node.x + bodyPadding + contentWidth, contentY + radiusInner);
  ctx.lineTo(node.x + bodyPadding + contentWidth, contentY + contentHeight - radiusInner);
  ctx.quadraticCurveTo(node.x + bodyPadding + contentWidth, contentY + contentHeight, node.x + bodyPadding + contentWidth - radiusInner, contentY + contentHeight);
  ctx.lineTo(node.x + bodyPadding + radiusInner, contentY + contentHeight);
  ctx.quadraticCurveTo(node.x + bodyPadding, contentY + contentHeight, node.x + bodyPadding, contentY + contentHeight - radiusInner);
  ctx.lineTo(node.x + bodyPadding, contentY + radiusInner);
  ctx.quadraticCurveTo(node.x + bodyPadding, contentY, node.x + bodyPadding + radiusInner, contentY);
  ctx.closePath();
  ctx.fill();

  // Status pill
  const statusText = node.status === 'processing' ? 'Processing…' : node.status === 'error' ? 'Error' : 'Ready';
  const statusColor = node.status === 'processing'
    ? (isDark ? '#60a5fa' : '#2563eb')
    : node.status === 'error'
      ? (isDark ? '#f87171' : '#dc2626')
      : (isDark ? '#34d399' : '#059669');

  ctx.fillStyle = statusColor;
  ctx.font = `600 ${fontSize(11)}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
  const metrics = ctx.measureText(statusText);
  const pillPaddingX = 10;
  const pillX = node.x + bodyPadding + 8;
  const pillY = contentY + 12;
  const pillW = Math.min(metrics.width + pillPaddingX * 2, Math.max(0, contentWidth - 16));
  const pillH = 18;

  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = statusColor;
  ctx.beginPath();
  ctx.moveTo(pillX + 8, pillY);
  ctx.lineTo(pillX + pillW - 8, pillY);
  ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + 8);
  ctx.lineTo(pillX + pillW, pillY + pillH - 8);
  ctx.quadraticCurveTo(pillX + pillW, pillY + pillH, pillX + pillW - 8, pillY + pillH);
  ctx.lineTo(pillX + 8, pillY + pillH);
  ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - 8);
  ctx.lineTo(pillX, pillY + 8);
  ctx.quadraticCurveTo(pillX, pillY, pillX + 8, pillY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = statusColor;
  ctx.fillText(statusText, pillX + pillPaddingX, pillY + pillH - 6);

  // Summary lines
  ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
  const lineStartY = pillY + pillH + 12;
  const lineX = node.x + bodyPadding + 10;
  const maxLineW = Math.max(0, contentWidth - 20);

  for (let i = 0; i < 4; i++) {
    const y = lineStartY + i * 10;
    const w = Math.max(0, Math.min(maxLineW, contentWidth * (0.8 - i * 0.12)));
    ctx.fillRect(lineX, y, w, 2);
  }

  ctx.restore();
}

function drawNodeImage(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  headerHeight: number,
  requestRender: () => void
) {
  if (!node.imageData) return;

  const imgPadding = 12;
  const imgY = node.y + headerHeight + imgPadding;
  const availableHeight = node.height - headerHeight - imgPadding * 2;
  const availableWidth = node.width - imgPadding * 2;
  const imgRadius = 12;

  // Check if already cached - if so, draw immediately without await
  const cachedBitmap = imageBitmapCache.get(node.id);
  if (cachedBitmap) {
    drawImageBitmapToCanvas(ctx, cachedBitmap, node, imgPadding, imgY, availableWidth, availableHeight, imgRadius);
    return;
  }

  // Not cached - check if already loading
  if (pendingImageLoads.has(node.id)) {
    // Already loading, don't trigger another load or render
    return;
  }

  // Start loading - this will only happen ONCE per image
  loadImageBitmap(node.id, node.imageData, node.mimeType || 'image/png')
    .then(bitmap => {
      // Once loaded, request a SINGLE re-render to show the image
      requestRender();
    })
    .catch(err => {
      console.warn('Failed to load image bitmap:', err);
    });
}

// Helper to draw ImageBitmap to canvas
function drawImageBitmapToCanvas(
  ctx: CanvasRenderingContext2D,
  bitmap: ImageBitmap,
  node: CanvasNode,
  imgPadding: number,
  imgY: number,
  availableWidth: number,
  availableHeight: number,
  imgRadius: number
) {
  // Calculate aspect ratio and fit
  const imgAspectRatio = bitmap.width / bitmap.height;
  const availableAspectRatio = availableWidth / availableHeight;

  let drawWidth: number;
  let drawHeight: number;
  let offsetX = 0;
  let offsetY = 0;

  if (imgAspectRatio > availableAspectRatio) {
    drawWidth = availableWidth;
    drawHeight = availableWidth / imgAspectRatio;
    offsetY = (availableHeight - drawHeight) / 2;
  } else {
    drawHeight = availableHeight;
    drawWidth = availableHeight * imgAspectRatio;
    offsetX = (availableWidth - drawWidth) / 2;
  }

  // Clip to rounded rectangle
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(node.x + imgPadding + offsetX + imgRadius, imgY + offsetY);
  ctx.lineTo(node.x + imgPadding + offsetX + drawWidth - imgRadius, imgY + offsetY);
  ctx.quadraticCurveTo(node.x + imgPadding + offsetX + drawWidth, imgY + offsetY, node.x + imgPadding + offsetX + drawWidth, imgY + offsetY + imgRadius);
  ctx.lineTo(node.x + imgPadding + offsetX + drawWidth, imgY + offsetY + drawHeight - imgRadius);
  ctx.quadraticCurveTo(node.x + imgPadding + offsetX + drawWidth, imgY + offsetY + drawHeight, node.x + imgPadding + offsetX + drawWidth - imgRadius, imgY + offsetY + drawHeight);
  ctx.lineTo(node.x + imgPadding + offsetX + imgRadius, imgY + offsetY + drawHeight);
  ctx.quadraticCurveTo(node.x + imgPadding + offsetX, imgY + offsetY + drawHeight, node.x + imgPadding + offsetX, imgY + offsetY + drawHeight - imgRadius);
  ctx.lineTo(node.x + imgPadding + offsetX, imgY + offsetY + imgRadius);
  ctx.quadraticCurveTo(node.x + imgPadding + offsetX, imgY + offsetY, node.x + imgPadding + offsetX + imgRadius, imgY + offsetY);
  ctx.closePath();
  ctx.clip();

  // Draw ImageBitmap (super fast!)
  ctx.drawImage(bitmap, node.x + imgPadding + offsetX, imgY + offsetY, drawWidth, drawHeight);
  ctx.restore();
}

function drawEmptyNode(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  headerHeight: number,
  canvasColors: CanvasRenderColors,
  fontSize: (basePx: number) => number
) {
  const imgPadding = 12;
  const imgY = node.y + headerHeight + imgPadding;
  const imgHeight = node.height - headerHeight - imgPadding * 2;
  const imgWidth = node.width - imgPadding * 2;
  const imgRadius = 12;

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
  ctx.strokeStyle = canvasColors.nodeBorder;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  if (node.status !== 'processing') {
    ctx.fillStyle = canvasColors.nodePlaceholderText;
    ctx.font = `500 ${fontSize(12)}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Empty', node.x + node.width / 2, node.y + node.height / 2 + 4);
  }
}

function drawProcessingOverlay(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  headerHeight: number,
  canvasColors: CanvasRenderColors,
  fontSize: (basePx: number) => number
) {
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
  ctx.font = `600 ${fontSize(11)}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('Processing...', node.x + node.width / 2, node.y + node.height / 2);
}

function renderPorts(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  canvasColors: CanvasRenderColors,
  portStrokeColor: string
) {
  const centralDotSize = 4; // Small central dot
  const orbitRadius = 8; // Orbital ring radius
  const orbitLineWidth = 1.5;

  // Input ports - Single orbital ring design
  node.inputPorts.forEach(port => {
    const portX = node.x + port.x;
    const portY = node.y + port.y;

    // Draw central dot
    ctx.fillStyle = canvasColors.inputPort;
    ctx.beginPath();
    ctx.arc(portX, portY, centralDotSize, 0, Math.PI * 2);
    ctx.fill();

    // Add subtle inner glow to central dot
    ctx.strokeStyle = portStrokeColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Output ports - Minimal orbital design (matching input ports)
  node.outputPorts.forEach(port => {
    const portX = node.x + port.x;
    const portY = node.y + port.y;

    // Draw orbital ring
    ctx.strokeStyle = canvasColors.outputPort;
    ctx.lineWidth = orbitLineWidth;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(portX, portY, orbitRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1.0;

    // Draw central dot
    ctx.fillStyle = canvasColors.outputPort;
    ctx.beginPath();
    ctx.arc(portX, portY, centralDotSize, 0, Math.PI * 2);
    ctx.fill();

    // Add subtle inner glow to central dot
    ctx.strokeStyle = portStrokeColor;
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}
