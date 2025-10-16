import type { CanvasNode } from '../types';

export interface SnapGuide {
  type: 'vertical' | 'horizontal';
  position: number;
  nodeIds: string[];
}

export interface SnapResult {
  x: number;
  y: number;
  guides: SnapGuide[];
}

const SNAP_THRESHOLD = 5; // pixels - reduced for more natural feel

/**
 * Calculate snapping positions for a node being dragged
 * @param draggedNodes - Nodes being dragged
 * @param otherNodes - Other nodes to snap to
 * @param targetX - Target X position
 * @param targetY - Target Y position
 * @param zoom - Current zoom level
 * @param velocity - Optional velocity for snap resistance (higher velocity = less snapping)
 */
export function calculateSnapping(
  draggedNodes: CanvasNode[],
  otherNodes: CanvasNode[],
  targetX: number,
  targetY: number,
  zoom: number = 1,
  velocity: { x: number; y: number } = { x: 0, y: 0 }
): SnapResult {
  if (draggedNodes.length === 0 || otherNodes.length === 0) {
    return { x: targetX, y: targetY, guides: [] };
  }

  // Adjust snap threshold based on zoom and velocity
  // Higher velocity reduces snapping strength
  const baseThreshold = SNAP_THRESHOLD / zoom;
  const velocityMagnitude = Math.sqrt(velocity.x ** 2 + velocity.y ** 2);
  const velocityFactor = Math.max(0.3, 1 - velocityMagnitude / 100); // Reduce snapping at high velocity
  const threshold = baseThreshold * velocityFactor;

  // Calculate bounds of dragged nodes group
  const draggedBounds = getDraggedBounds(draggedNodes);
  const draggedLeft = targetX + draggedBounds.left;
  const draggedRight = targetX + draggedBounds.right;
  const draggedTop = targetY + draggedBounds.top;
  const draggedBottom = targetY + draggedBounds.bottom;
  const draggedCenterX = (draggedLeft + draggedRight) / 2;
  const draggedCenterY = (draggedTop + draggedBottom) / 2;

  let snappedX = targetX;
  let snappedY = targetY;
  const guides: SnapGuide[] = [];

  let minXDist = Infinity;
  let minYDist = Infinity;

  // Check each other node for snapping
  for (const other of otherNodes) {
    const otherLeft = other.x;
    const otherRight = other.x + other.width;
    const otherTop = other.y;
    const otherBottom = other.y + other.height;
    const otherCenterX = (otherLeft + otherRight) / 2;
    const otherCenterY = (otherTop + otherBottom) / 2;

    // Vertical snapping (X-axis)
    const verticalSnaps = [
      { pos: otherLeft, type: 'left-to-left', offset: draggedBounds.left },
      { pos: otherRight, type: 'right-to-right', offset: draggedBounds.right },
      { pos: otherCenterX, type: 'center-to-center', offset: (draggedBounds.left + draggedBounds.right) / 2 },
      { pos: otherLeft, type: 'right-to-left', offset: draggedBounds.right },
      { pos: otherRight, type: 'left-to-right', offset: draggedBounds.left },
    ];

    for (const snap of verticalSnaps) {
      const expectedX = snap.pos - snap.offset;
      const dist = Math.abs(targetX - expectedX);
      
      if (dist < threshold && dist < minXDist) {
        minXDist = dist;
        snappedX = expectedX;
        
        // Remove old vertical guides
        const oldGuideIndex = guides.findIndex(g => g.type === 'vertical');
        if (oldGuideIndex !== -1) {
          guides.splice(oldGuideIndex, 1);
        }
        
        // Add new vertical guide
        guides.push({
          type: 'vertical',
          position: snap.pos,
          nodeIds: [other.id]
        });
      }
    }

    // Horizontal snapping (Y-axis)
    const horizontalSnaps = [
      { pos: otherTop, type: 'top-to-top', offset: draggedBounds.top },
      { pos: otherBottom, type: 'bottom-to-bottom', offset: draggedBounds.bottom },
      { pos: otherCenterY, type: 'center-to-center', offset: (draggedBounds.top + draggedBounds.bottom) / 2 },
      { pos: otherTop, type: 'bottom-to-top', offset: draggedBounds.bottom },
      { pos: otherBottom, type: 'top-to-bottom', offset: draggedBounds.top },
    ];

    for (const snap of horizontalSnaps) {
      const expectedY = snap.pos - snap.offset;
      const dist = Math.abs(targetY - expectedY);
      
      if (dist < threshold && dist < minYDist) {
        minYDist = dist;
        snappedY = expectedY;
        
        // Remove old horizontal guides
        const oldGuideIndex = guides.findIndex(g => g.type === 'horizontal');
        if (oldGuideIndex !== -1) {
          guides.splice(oldGuideIndex, 1);
        }
        
        // Add new horizontal guide
        guides.push({
          type: 'horizontal',
          position: snap.pos,
          nodeIds: [other.id]
        });
      }
    }
  }

  // Only snap on one axis at a time - whichever is closer
  // This makes it easier to escape snapping
  if (minXDist < Infinity && minYDist < Infinity) {
    if (minXDist < minYDist) {
      // Snap only X, not Y
      snappedY = targetY;
      const horizontalGuideIndex = guides.findIndex(g => g.type === 'horizontal');
      if (horizontalGuideIndex !== -1) {
        guides.splice(horizontalGuideIndex, 1);
      }
    } else {
      // Snap only Y, not X
      snappedX = targetX;
      const verticalGuideIndex = guides.findIndex(g => g.type === 'vertical');
      if (verticalGuideIndex !== -1) {
        guides.splice(verticalGuideIndex, 1);
      }
    }
  }

  return { x: snappedX, y: snappedY, guides };
}

/**
 * Get the relative bounds of dragged nodes from their first node
 */
function getDraggedBounds(nodes: CanvasNode[]): {
  left: number;
  right: number;
  top: number;
  bottom: number;
} {
  if (nodes.length === 0) {
    return { left: 0, right: 0, top: 0, bottom: 0 };
  }

  // Use first node as reference (0,0)
  const firstNode = nodes[0];
  
  let minX = 0;
  let maxX = firstNode.width;
  let minY = 0;
  let maxY = firstNode.height;

  for (let i = 1; i < nodes.length; i++) {
    const node = nodes[i];
    const relX = node.x - firstNode.x;
    const relY = node.y - firstNode.y;
    
    minX = Math.min(minX, relX);
    maxX = Math.max(maxX, relX + node.width);
    minY = Math.min(minY, relY);
    maxY = Math.max(maxY, relY + node.height);
  }

  return {
    left: minX,
    right: maxX,
    top: minY,
    bottom: maxY
  };
}

/**
 * Draw snap guides on canvas
 */
export function drawSnapGuides(
  ctx: CanvasRenderingContext2D,
  guides: SnapGuide[],
  viewport: { x: number; y: number; zoom: number },
  canvasWidth: number,
  canvasHeight: number,
  isDark: boolean
) {
  if (guides.length === 0) return;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset transform to screen coordinates
  
  const guideColor = isDark ? '#3b82f6' : '#2563eb';
  ctx.strokeStyle = guideColor;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);

  for (const guide of guides) {
    ctx.beginPath();
    
    if (guide.type === 'vertical') {
      const screenX = guide.position * viewport.zoom + viewport.x;
      ctx.moveTo(screenX, 0);
      ctx.lineTo(screenX, canvasHeight);
    } else {
      const screenY = guide.position * viewport.zoom + viewport.y;
      ctx.moveTo(0, screenY);
      ctx.lineTo(canvasWidth, screenY);
    }
    
    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Calculate smart spacing suggestions between nodes
 */
export function calculateSpacing(
  node: CanvasNode,
  otherNodes: CanvasNode[],
  threshold: number = 20
): { suggestion: 'equal-horizontal' | 'equal-vertical' | null; position: number } | null {
  // Find nodes on same horizontal or vertical line
  const onSameHorizontal = otherNodes.filter(n => 
    Math.abs((n.y + n.height / 2) - (node.y + node.height / 2)) < threshold
  );
  
  const onSameVertical = otherNodes.filter(n =>
    Math.abs((n.x + n.width / 2) - (node.x + node.width / 2)) < threshold
  );

  // Check for equal spacing patterns
  if (onSameHorizontal.length >= 2) {
    const sorted = [...onSameHorizontal, node].sort((a, b) => a.x - b.x);
    const gaps = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(sorted[i].x - (sorted[i - 1].x + sorted[i - 1].width));
    }
    
    // Check if gaps are similar (equal spacing)
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const isEqualSpacing = gaps.every(gap => Math.abs(gap - avgGap) < threshold);
    
    if (isEqualSpacing) {
      return { suggestion: 'equal-horizontal', position: avgGap };
    }
  }

  if (onSameVertical.length >= 2) {
    const sorted = [...onSameVertical, node].sort((a, b) => a.y - b.y);
    const gaps = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push(sorted[i].y - (sorted[i - 1].y + sorted[i - 1].height));
    }
    
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    const isEqualSpacing = gaps.every(gap => Math.abs(gap - avgGap) < threshold);
    
    if (isEqualSpacing) {
      return { suggestion: 'equal-vertical', position: avgGap };
    }
  }

  return null;
}
