import React, { useRef, useState, useEffect } from 'react';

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
  const [isDrawing, setIsDrawing] = useState(false);
  const lastPoint = useRef<{ x: number; y: number } | null>(null);
  const MASK_COLOR = 'rgba(14, 165, 233, 0.5)';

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
    },
    getMaskAsBase64: () => {
      const canvas = canvasRef.current;
      const originalImage = imageRef.current;
      if (!canvas || !originalImage) return '';

      const originalCanvas = document.createElement('canvas');
      originalCanvas.width = canvas.width;
      originalCanvas.height = canvas.height;
      const originalCtx = originalCanvas.getContext('2d');
      if(!originalCtx) return '';
      originalCtx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
      const originalImageData = originalCtx.getImageData(0, 0, canvas.width, canvas.height).data;

      const drawnCtx = canvas.getContext('2d');
      if (!drawnCtx) return '';
      const drawnImageData = drawnCtx.getImageData(0, 0, canvas.width, canvas.height);
      const drawnData = drawnImageData.data;

      const maskCanvas = document.createElement('canvas');
      maskCanvas.width = originalImage.width;
      maskCanvas.height = originalImage.height;
      const maskCtx = maskCanvas.getContext('2d');
      if (!maskCtx) return '';

      const maskImageData = maskCtx.createImageData(maskCanvas.width, maskCanvas.height);
      const maskData = maskImageData.data;

      const scaleX = originalImage.width / canvas.width;
      const scaleY = originalImage.height / canvas.height;

      let paintedPixels = 0;

      for (let y = 0; y < maskCanvas.height; y++) {
        for (let x = 0; x < maskCanvas.width; x++) {
          const canvasX = Math.floor(x / scaleX);
          const canvasY = Math.floor(y / scaleY);
          const canvasIndex = (canvasY * canvas.width + canvasX) * 4;
          if (canvasX >= canvas.width || canvasY >= canvas.height || canvasIndex >= drawnData.length) continue;

          const rDiff = Math.abs(drawnData[canvasIndex] - originalImageData[canvasIndex]);
          const gDiff = Math.abs(drawnData[canvasIndex + 1] - originalImageData[canvasIndex + 1]);
          const bDiff = Math.abs(drawnData[canvasIndex + 2] - originalImageData[canvasIndex + 2]);

          const isPainted = rDiff > 5 || gDiff > 5 || bDiff > 5;

          const maskIndex = (y * maskCanvas.width + x) * 4;
          if (isPainted) {
            maskData[maskIndex] = 255;
            maskData[maskIndex + 1] = 255;
            maskData[maskIndex + 2] = 255;
            maskData[maskIndex + 3] = 255;
            paintedPixels++;
          } else {
            maskData[maskIndex] = 0;
            maskData[maskIndex + 1] = 0;
            maskData[maskIndex + 2] = 0;
            maskData[maskIndex + 3] = 255;
          }
        }
      }

      if (paintedPixels === 0) {
        console.warn('No painted areas detected in mask');
        return '';
      }

      maskCtx.putImageData(maskImageData, 0, 0);
      return maskCanvas.toDataURL('image/png').split(',')[1];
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


