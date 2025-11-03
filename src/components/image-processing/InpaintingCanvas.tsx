import React, { useRef, useState, useEffect } from 'react';
import { maskColors } from '../../constants/design-system';

export interface InpaintingCanvasHandles {
  clearMask: () => void;
  getMaskAsBase64: () => string;
}

interface InpaintingCanvasProps {
  imageUrl: string;
  brushSize: number;
}

export const InpaintingCanvas = React.forwardRef<InpaintingCanvasHandles, InpaintingCanvasProps>(({ imageUrl, brushSize }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const MASK_COLOR = maskColors.overlay;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageUrl;
    img.onload = () => {
      const containerWidth = canvas.parentElement?.clientWidth || 800;
      const scale = containerWidth / img.width;
      canvas.width = containerWidth;
      canvas.height = img.height * scale;

      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      imageRef.current = img;

      // Initialize offscreen mask canvas to match display canvas size
      if (!maskCanvasRef.current) {
        maskCanvasRef.current = document.createElement('canvas');
      }
      const maskCanvas = maskCanvasRef.current;
      maskCanvas.width = canvas.width;
      maskCanvas.height = canvas.height;
      const maskCtx = maskCanvas.getContext('2d');
      if (maskCtx) {
        // Black background (preserve) by default
        maskCtx.fillStyle = '#000';
        maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
      }
    };
  }, [imageUrl]);

  const getMousePos = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) / rect.width * canvas.width,
      y: (clientY - rect.top) / rect.height * canvas.height,
    };
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    const maskCtx = maskCanvasRef.current?.getContext('2d');
    if (!context) return;
    const pos = getMousePos(e);
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.lineWidth = brushSize;
    context.strokeStyle = MASK_COLOR;

    if (lastPoint.current) {
      context.beginPath();
      context.moveTo(lastPoint.current.x, lastPoint.current.y);
      context.lineTo(pos.x, pos.y);
      context.stroke();

      // Mirror the stroke onto the mask canvas in solid white
      if (maskCtx) {
        maskCtx.lineJoin = 'round';
        maskCtx.lineCap = 'round';
        maskCtx.lineWidth = brushSize;
        maskCtx.strokeStyle = '#fff';
        maskCtx.beginPath();
        maskCtx.moveTo(lastPoint.current.x, lastPoint.current.y);
        maskCtx.lineTo(pos.x, pos.y);
        maskCtx.stroke();
      }
    }
    lastPoint.current = pos;
  };

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    lastPoint.current = getMousePos(e);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    lastPoint.current = null;
  };

  React.useImperativeHandle(ref, () => ({
    clearMask: () => {
      const canvas = canvasRef.current;
      const context = canvas?.getContext('2d');
      const img = imageRef.current;
      if (canvas && context && img) {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      // Reset offscreen mask to black
      const maskCanvas = maskCanvasRef.current;
      const maskCtx = maskCanvas?.getContext('2d');
      if (maskCanvas && maskCtx) {
        maskCtx.fillStyle = '#000';
        maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
      }
    },
    getMaskAsBase64: () => {
      const displayCanvas = canvasRef.current;
      const originalImage = imageRef.current;
      const drawnMaskCanvas = maskCanvasRef.current;
      if (!displayCanvas || !originalImage || !drawnMaskCanvas) return '';

      // Create a mask at original image resolution
      const hiResMask = document.createElement('canvas');
      hiResMask.width = originalImage.width;
      hiResMask.height = originalImage.height;
      const hiResCtx = hiResMask.getContext('2d');
      if (!hiResCtx) return '';

      // Scale the drawn mask up to original size (nearest-neighbor behavior)
      hiResCtx.imageSmoothingEnabled = false;
      hiResCtx.drawImage(
        drawnMaskCanvas,
        0,
        0,
        drawnMaskCanvas.width,
        drawnMaskCanvas.height,
        0,
        0,
        hiResMask.width,
        hiResMask.height
      );

      // Count white pixels to ensure mask has content
      const maskData = hiResCtx.getImageData(0, 0, hiResMask.width, hiResMask.height).data;
      let paintedPixels = 0;
      for (let i = 0; i < maskData.length; i += 4) {
        if (maskData[i] > 10 || maskData[i + 1] > 10 || maskData[i + 2] > 10) {
          paintedPixels++;
          if (paintedPixels > 50) break; // early exit
        }
      }
      if (paintedPixels === 0) {
        console.warn('No painted areas detected in mask');
        return '';
      }

      return hiResMask.toDataURL('image/png').split(',')[1];
    }
  }));

  return (
    <canvas
      ref={canvasRef}
      className="w-full rounded-lg cursor-crosshair bg-black/30 border border-[var(--border-primary)]"
      onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
      onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing}
    />
  );
});


