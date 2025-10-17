import type { CanvasNode, Connection } from '../types';
import type { SnapGuide } from '../utils/snapping';
import { drawSnapGuides } from '../utils/snapping';

export interface RenderColors {
  background: string;
  grid: string;
  connection: string;
  connectionActive: string;
  nodeBackground: string;
  nodeBackgroundHover: string;
  nodeBackgroundSelected: string;
  nodeBorder: string;
  nodeBorderHover: string;
  nodeBorderSelected: string;
  nodeShadowLight: string;
  nodeShadowDark: string;
  nodeHeaderBackground: string;
  nodeHeaderText: string;
  nodePlaceholder: string;
  nodePlaceholderText: string;
  processingOverlay: string;
  processingText: string;
  inputPort: string;
  inputPortBorder: string;
  outputPort: string;
  outputPortBorder: string;
  addButton: string;
  addButtonIcon: string;
  selection: string;
  selectionFill: string;
}

export type BackgroundPattern = 'dots' | 'plain';

export interface RenderParams {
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
  imageCache: Map<string, HTMLImageElement>;
  requestRender: () => void;
  snapGuides?: SnapGuide[]; // Optional snap guides
}

export function renderCanvas(params: RenderParams) {
  const { ctx, canvas, nodes, connections, viewport, hoveredNodeId, isDrawingConnection, connectionStart, connectionEnd, isSelecting, selectionRect, isDark, backgroundPattern, imageCache, requestRender, snapGuides } = params;

  const canvasColors: RenderColors = isDark ? {
    background: '#0f172a', grid: '#1e293b', connection: '#3b82f6', connectionActive: '#60a5fa', nodeBackground: '#1a2332', nodeBackgroundHover: '#1f2937', nodeBackgroundSelected: '#1e3a5f', nodeBorder: 'rgba(255, 255, 255, 0.05)', nodeBorderHover: 'rgba(255, 255, 255, 0.1)', nodeBorderSelected: '#3b82f6', nodeShadowLight: 'rgba(255, 255, 255, 0.05)', nodeShadowDark: 'rgba(0, 0, 0, 0.6)', nodeHeaderBackground: 'rgba(30, 41, 59, 0.5)', nodeHeaderText: '#e2e8f0', nodePlaceholder: '#1e293b', nodePlaceholderText: '#475569', processingOverlay: 'rgba(0, 0, 0, 0.7)', processingText: '#3b82f6', inputPort: '#3b82f6', inputPortBorder: '#1e40af', outputPort: '#10b981', outputPortBorder: '#059669', addButton: '#3b82f6', addButtonIcon: '#ffffff', selection: '#3b82f6', selectionFill: 'rgba(59, 130, 246, 0.1)'
  } : {
    background: '#e8ecf0', grid: '#d1d9e2', connection: '#3b82f6', connectionActive: '#60a5fa', nodeBackground: '#e8ecf0', nodeBackgroundHover: '#ecf0f4', nodeBackgroundSelected: '#dbeafe', nodeBorder: 'rgba(0, 0, 0, 0.05)', nodeBorderHover: 'rgba(0, 0, 0, 0.08)', nodeBorderSelected: '#3b82f6', nodeShadowLight: 'rgba(255, 255, 255, 0.9)', nodeShadowDark: 'rgba(163, 177, 198, 0.6)', nodeHeaderBackground: 'rgba(226, 232, 240, 0.5)', nodeHeaderText: '#475569', nodePlaceholder: '#d1d9e2', nodePlaceholderText: '#94a3b8', processingOverlay: 'rgba(255, 255, 255, 0.9)', processingText: '#3b82f6', inputPort: '#3b82f6', inputPortBorder: '#1e40af', outputPort: '#10b981', outputPortBorder: '#059669', addButton: '#3b82f6', addButtonIcon: '#ffffff', selection: '#3b82f6', selectionFill: 'rgba(59, 130, 246, 0.15)'
  };

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = canvasColors.background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(viewport.x, viewport.y);
  ctx.scale(viewport.zoom, viewport.zoom);
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  const fontSize = (basePx: number) => clamp(basePx, 10 / viewport.zoom, 22 / viewport.zoom);

  if (backgroundPattern === 'dots' && viewport.zoom >= 0.4) {
    const dotSpacing = 25;
    const dotSize = 1.5;
    const startX = Math.floor(-viewport.x / viewport.zoom / dotSpacing) * dotSpacing;
    const startY = Math.floor(-viewport.y / viewport.zoom / dotSpacing) * dotSpacing;
    const endX = startX + canvas.width / viewport.zoom + dotSpacing;
    const endY = startY + canvas.height / viewport.zoom + dotSpacing;
    ctx.fillStyle = canvasColors.grid;
    const maxDotsPerAxis = 150;
    const xStep = Math.max(dotSpacing, Math.ceil((endX - startX) / dotSpacing / maxDotsPerAxis) * dotSpacing);
    const yStep = Math.max(dotSpacing, Math.ceil((endY - startY) / dotSpacing / maxDotsPerAxis) * dotSpacing);
    for (let x = startX; x < endX; x += xStep) {
      for (let y = startY; y < endY; y += yStep) {
        ctx.beginPath(); ctx.arc(x, y, dotSize, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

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
      const controlOffset = Math.abs(endX - startX) * 0.5;
      const gradient = ctx.createLinearGradient(startX, startY, endX, endY);
      gradient.addColorStop(0, '#10b981');
      gradient.addColorStop(1, '#3b82f6');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.bezierCurveTo(startX + controlOffset, startY, endX - controlOffset, endY, endX, endY);
      ctx.stroke();
    }
  });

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

  const time = Date.now();
  nodes.forEach(node => {
    ctx.save();
    const isHovered = hoveredNodeId === node.id;
    const isSelected = node.selected;
    const radius = 20;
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

    const shadowOffset = 8;
    const shadowBlur = 16;
    ctx.save();
    ctx.shadowColor = canvasColors.nodeShadowDark;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = shadowOffset;
    ctx.shadowOffsetY = shadowOffset;
    ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
    drawRoundedRect(node.x, node.y, node.width, node.height, radius);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.shadowColor = canvasColors.nodeShadowLight;
    ctx.shadowBlur = shadowBlur;
    ctx.shadowOffsetX = -shadowOffset / 2;
    ctx.shadowOffsetY = -shadowOffset / 2;
    ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
    drawRoundedRect(node.x, node.y, node.width, node.height, radius);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = isSelected ? canvasColors.nodeBackgroundSelected : isHovered ? canvasColors.nodeBackgroundHover : canvasColors.nodeBackground;
    drawRoundedRect(node.x, node.y, node.width, node.height, radius);
    ctx.fill();
    // Selection glow pulse
    if (isSelected) {
      const pulse = (Math.sin(time / 300) + 1) / 2; // 0..1
      const glow = 6 + pulse * 6;
      ctx.save();
      ctx.shadowColor = canvasColors.nodeBorderSelected;
      ctx.shadowBlur = glow;
      ctx.strokeStyle = canvasColors.nodeBorderSelected;
      ctx.lineWidth = 2;
      drawRoundedRect(node.x, node.y, node.width, node.height, radius);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = isSelected ? canvasColors.nodeBorderSelected : isHovered ? canvasColors.nodeBorderHover : canvasColors.nodeBorder;
    ctx.lineWidth = isSelected ? 3 : 1;
    ctx.stroke();

    // (Selection outline/handles will be drawn AFTER header/content so they stay on top)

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
    ctx.strokeStyle = canvasColors.nodeBorder;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(node.x + 12, node.y + headerHeight);
    ctx.lineTo(node.x + node.width - 12, node.y + headerHeight);
    ctx.stroke();

    ctx.fillStyle = canvasColors.nodeHeaderText;
    ctx.font = `600 ${fontSize(11)}px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    (ctx as any).letterSpacing = '0.5px';
    const displayType = node.type === 'empty' ? 'IMAGE' : node.type.toUpperCase();
    ctx.fillText(displayType, node.x + 16, node.y + 25);

    // Re-stroke the outer border last so it appears above the header fill
    ctx.strokeStyle = isSelected ? canvasColors.nodeBorderSelected : isHovered ? canvasColors.nodeBorderHover : canvasColors.nodeBorder;
    ctx.lineWidth = isSelected ? 3 : 1;
    drawRoundedRect(node.x, node.y, node.width, node.height, radius);
    ctx.stroke();

    // Add selection corner handles on top of everything for clear visibility
    if (isSelected) {
      const handleSize = 8;
      const handleRadius = 4;
      ctx.fillStyle = canvasColors.nodeBorderSelected;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;

      const corners = [
        { x: node.x - handleSize / 2, y: node.y - handleSize / 2 },
        { x: node.x + node.width - handleSize / 2, y: node.y - handleSize / 2 },
        { x: node.x - handleSize / 2, y: node.y + node.height - handleSize / 2 },
        { x: node.x + node.width - handleSize / 2, y: node.y + node.height - handleSize / 2 }
      ];

      corners.forEach(({ x, y }) => {
        ctx.beginPath();
        ctx.roundRect(x, y, handleSize, handleSize, handleRadius);
        ctx.fill();
        ctx.stroke();
      });
    }

    if (node.type === 'analysis') {
      // Draw abstract analysis card content with clipping to avoid bleed when zoomed out
      const bodyPadding = 12;
      const contentY = node.y + headerHeight + bodyPadding;
      const contentHeight = Math.max(0, node.height - headerHeight - bodyPadding * 2);
      const contentWidth = Math.max(0, node.width - bodyPadding * 2);
      const radiusInner = 10;

      const makeInnerPath = () => {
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
      };

      ctx.save();
      ctx.fillStyle = isDark ? 'rgba(59, 130, 246, 0.08)' : 'rgba(59, 130, 246, 0.08)';
      makeInnerPath();
      ctx.fill();

      // Clip the inner area
      ctx.save();
      makeInnerPath();
      ctx.clip();

      // Status pill
      const statusText = node.status === 'processing' ? 'Processing…' : node.status === 'error' ? 'Error' : 'Ready';
      const statusColor = node.status === 'processing' ? (isDark ? '#60a5fa' : '#2563eb') : node.status === 'error' ? (isDark ? '#f87171' : '#dc2626') : (isDark ? '#34d399' : '#059669');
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
      if ((ctx as any).roundRect) {
        (ctx as any).roundRect(pillX, pillY, pillW, pillH, 8);
      } else {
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
      }
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = statusColor;
      ctx.fillText(statusText, pillX + pillPaddingX, pillY + pillH - 6);

      // Abstract lines representing summary
      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      const lineStartY = pillY + pillH + 12;
      const lineX = node.x + bodyPadding + 10;
      const maxLineW = Math.max(0, contentWidth - 20);
      for (let i = 0; i < 4; i++) {
        const y = lineStartY + i * 10;
        const w = Math.max(0, Math.min(maxLineW, contentWidth * (0.8 - i * 0.12)));
        ctx.fillRect(lineX, y, w, 2);
      }

      ctx.restore(); // end clip
      ctx.restore(); // end analysis panel save
    } else if (node.imageData) {
      let img = imageCache.get(node.id);
      if (!img) {
        img = new Image();
        const mimeType = node.mimeType || 'image/png';
        img.src = `data:${mimeType};base64,${node.imageData}`;
        imageCache.set(node.id, img);
        img.onload = () => requestRender();
      }
      if (img.complete && (img as any).naturalHeight !== 0) {
        const imgPadding = 12;
        const imgY = node.y + headerHeight + imgPadding;
        const imgHeight = node.height - headerHeight - imgPadding * 2;
        const imgWidth = node.width - imgPadding * 2;
        const imgRadius = 12;
        ctx.save();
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
        ctx.drawImage(img as any, node.x + imgPadding, imgY, imgWidth, imgHeight);
        ctx.restore();
      }
    } else {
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

    if (node.status === 'processing') {
      // For analysis nodes, avoid drawing the heavy overlay so the status pill stays legible
      if (node.type !== 'analysis') {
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
    }

    node.inputPorts.forEach(port => {
      const portSize = 8;
      const portX = node.x + port.x;
      const portY = node.y + port.y;
      const glowGradient = ctx.createRadialGradient(portX, portY, 0, portX, portY, portSize + 4);
      glowGradient.addColorStop(0, isDark ? 'rgba(59, 130, 246, 0.5)' : 'rgba(59, 130, 246, 0.6)');
      glowGradient.addColorStop(1, 'rgba(59, 130, 246, 0)');
      ctx.fillStyle = glowGradient;
      ctx.beginPath(); ctx.arc(portX, portY, portSize + 4, 0, Math.PI * 2); ctx.fill();
      const portGradient = ctx.createRadialGradient(portX - portSize * 0.3, portY - portSize * 0.3, 0, portX, portY, portSize);
      portGradient.addColorStop(0, isDark ? '#60a5fa' : '#93c5fd');
      portGradient.addColorStop(1, canvasColors.inputPort);
      ctx.fillStyle = portGradient;
      ctx.beginPath(); ctx.arc(portX, portY, portSize, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.5; ctx.stroke();
    });

    node.outputPorts.forEach(port => {
      const portSize = 8;
      const portX = node.x + port.x;
      const portY = node.y + port.y;
      const glowGradient = ctx.createRadialGradient(portX, portY, 0, portX, portY, portSize + 4);
      glowGradient.addColorStop(0, isDark ? 'rgba(16, 185, 129, 0.5)' : 'rgba(16, 185, 129, 0.6)');
      glowGradient.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = glowGradient;
      ctx.beginPath(); ctx.arc(portX, portY, portSize + 4, 0, Math.PI * 2); ctx.fill();
      const portGradient = ctx.createRadialGradient(portX - portSize * 0.3, portY - portSize * 0.3, 0, portX, portY, portSize);
      portGradient.addColorStop(0, isDark ? '#34d399' : '#6ee7b7');
      portGradient.addColorStop(1, canvasColors.outputPort);
      ctx.fillStyle = portGradient;
      ctx.beginPath(); ctx.arc(portX, portY, portSize, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1.5; ctx.stroke();
    });

    if (isHovered && node.imageData && node.outputPorts.length > 0) {
      const port = node.outputPorts[0];
      const buttonSize = 26;
      const buttonX = node.x + port.x;
      const buttonY = node.y + port.y;
      ctx.save();
      ctx.shadowColor = isDark ? 'rgba(0, 0, 0, 0.5)' : 'rgba(163, 177, 198, 0.5)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
      const buttonGradient = ctx.createRadialGradient(buttonX - buttonSize * 0.15, buttonY - buttonSize * 0.15, 0, buttonX, buttonY, buttonSize / 2);
      buttonGradient.addColorStop(0, isDark ? '#6366f1' : '#818cf8');
      buttonGradient.addColorStop(1, isDark ? '#4f46e5' : '#6366f1');
      ctx.fillStyle = buttonGradient;
      ctx.beginPath(); ctx.arc(buttonX, buttonY, buttonSize / 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(buttonX, buttonY, buttonSize / 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      const iconSize = 6;
      ctx.beginPath(); ctx.moveTo(buttonX, buttonY - iconSize); ctx.lineTo(buttonX, buttonY + iconSize); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(buttonX - iconSize, buttonY); ctx.lineTo(buttonX + iconSize, buttonY); ctx.stroke();
    }

    // Legacy bottom-right resize handle removed (we now draw interactive handles at all corners)
    ctx.restore();
  });

  if (isSelecting && selectionRect) {
    ctx.save();
    ctx.strokeStyle = canvasColors.selection;
    ctx.fillStyle = canvasColors.selectionFill;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    const rect = { x: Math.min(selectionRect.x, selectionRect.x + selectionRect.width), y: Math.min(selectionRect.y, selectionRect.y + selectionRect.height), width: Math.abs(selectionRect.width), height: Math.abs(selectionRect.height) };
    ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    ctx.strokeRect(rect.x, rect.y, rect.width, rect.height);
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.restore();
  
  // Draw snap guides (after ctx.restore() to use screen coordinates)
  if (snapGuides && snapGuides.length > 0) {
    drawSnapGuides(ctx, snapGuides, viewport, canvas.width, canvas.height, isDark);
  }
}


