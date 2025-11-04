import type { CanvasNode } from '../types';

export function rectFromDrag(startX: number, startY: number, endX: number, endY: number) {
  return {
    x: Math.min(startX, endX),
    y: Math.min(startY, endY),
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY)
  };
}

export function nodesIntersectingRect(nodes: CanvasNode[], rect: { x: number; y: number; width: number; height: number }): Set<string> {
  const selectedIds = new Set<string>();
  const rx = rect.x, ry = rect.y, rw = rect.width, rh = rect.height;
  nodes.forEach(node => {
    const nodeLeft = node.x;
    const nodeRight = node.x + node.width;
    const nodeTop = node.y;
    const nodeBottom = node.y + node.height;
    if (nodeLeft < rx + rw && nodeRight > rx && nodeTop < ry + rh && nodeBottom > ry) {
      selectedIds.add(node.id);
    }
  });
  return selectedIds;
}

export function createConnection(params: { sourceNodeId: string; sourcePortId: string; targetNodeId: string; targetPortId: string }) {
  return {
    id: `conn-${Date.now()}`,
    sourceNodeId: params.sourceNodeId,
    sourcePortId: params.sourcePortId,
    targetNodeId: params.targetNodeId,
    targetPortId: params.targetPortId,
  };
}


