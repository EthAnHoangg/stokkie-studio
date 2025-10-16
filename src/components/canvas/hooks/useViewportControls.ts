import { useCallback, useEffect } from 'react';

export interface ViewportState { x: number; y: number; zoom: number }

interface UseViewportControlsParams {
  canvasRef: React.RefObject<HTMLCanvasElement>;
  containerRef: React.RefObject<HTMLDivElement>;
  viewport: ViewportState;
  setViewport: (v: ViewportState) => void;
  renderCanvas: () => void;
}

export function useViewportControls({ canvasRef, containerRef, viewport, setViewport, renderCanvas }: UseViewportControlsParams) {
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.3, Math.min(3, viewport.zoom * zoomFactor));
    const zoomRatio = newZoom / viewport.zoom;
    const newX = mouseX - (mouseX - viewport.x) * zoomRatio;
    const newY = mouseY - (mouseY - viewport.y) * zoomRatio;
    setViewport({ x: newX, y: newY, zoom: newZoom });
  }, [canvasRef, viewport, setViewport]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel as EventListener);
  }, [canvasRef, handleWheel]);

  useEffect(() => {
    const updateCanvasSize = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      if (width === 0 || height === 0) return; // Don't update if container has no size
      canvas.width = width;
      canvas.height = height;
      renderCanvas();
    };
    
    // Use requestAnimationFrame to ensure DOM is fully ready
    const rafId = requestAnimationFrame(() => {
      updateCanvasSize();
    });
    
    window.addEventListener('resize', updateCanvasSize);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updateCanvasSize);
    };
  }, [canvasRef, containerRef, renderCanvas]);
}

export default useViewportControls;


