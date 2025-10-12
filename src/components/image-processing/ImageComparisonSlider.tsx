import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import type { ColorAdjustments } from '../../types';
import { ArrowsRightLeftIcon } from '../common/icons';

interface ImageComparisonSliderProps {
  originalImageUrl: string;
  enhancedImageUrl: string;
  mimeType: string;
  adjustments: ColorAdjustments;
}

export const ImageComparisonSlider: React.FC<ImageComparisonSliderProps> = ({ originalImageUrl, enhancedImageUrl, mimeType, adjustments }) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const filterStyle = useMemo(() => ({
    filter: `brightness(${adjustments.brightness}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%) hue-rotate(${adjustments.hue}deg)`,
  }), [adjustments]);

  const handleMove = useCallback((clientX: number) => {
    if (!isDragging || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    let percentage = (x / rect.width) * 100;
    if (percentage < 0) percentage = 0;
    if (percentage > 100) percentage = 100;
    setSliderPosition(percentage);
  }, [isDragging]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    handleMove(e.clientX);
  }, [handleMove]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    handleMove(e.touches[0].clientX);
  }, [handleMove]);

  const handleMouseUp = useCallback(() => setIsDragging(false), []);
  const handleTouchEnd = useCallback(() => setIsDragging(false), []);

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchend', handleTouchEnd);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isDragging, handleMouseMove, handleTouchMove, handleMouseUp, handleTouchEnd]);

  return (
    <div className="w-full text-center">
      <h3 className="text-lg font-semibold text-blue-300 mb-3" style={{ textShadow: '0 0 10px rgba(59, 130, 246, 0.4)'}}>
        Before & After Comparison
        {enhancedImageUrl && originalImageUrl !== enhancedImageUrl && (
          <span className="block text-sm text-[var(--text-tertiary)] font-normal mt-1">
            Drag to compare versions
          </span>
        )}
      </h3>
      <div
        ref={containerRef}
        className="relative w-full aspect-video select-none overflow-hidden rounded-lg group bg-black/40 backdrop-blur-sm border border-[var(--border-secondary)]/60 shadow-lg hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300"
        onMouseDown={(e) => { e.preventDefault(); setIsDragging(true); }}
        onTouchStart={(e) => { e.preventDefault(); setIsDragging(true); }}
      >
        <img
          src={originalImageUrl}
          alt="Original"
          className="absolute inset-0 w-full h-full object-contain"
          draggable="false"
        />
        <div
          className="absolute inset-0 w-full h-full overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
        >
          <img
            src={`data:${mimeType};base64,${enhancedImageUrl}`}
            alt="Enhanced"
            className="absolute inset-0 w-full h-full object-contain transition-all duration-100"
            style={filterStyle}
            draggable="false"
          />
        </div>
        <div
          className="absolute top-0 bottom-0 w-1 bg-gradient-to-b from-blue-400 to-cyan-400 cursor-ew-resize shadow-[0_0_20px_rgba(59,130,246,0.8)]" drop-shadow-lg
          style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-br from-blue-400 to-cyan-400 text-slate-900 rounded-full p-2 shadow-lg shadow-blue-500/50 transition-transform group-hover:scale-110">
            <ArrowsRightLeftIcon className="w-6 h-6" />
          </div>
        </div>
      </div>
    </div>
  );
};


