import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ArrowsRightLeftIcon } from '../common/icons';

interface ImageComparisonSliderProps {
  originalImageUrl: string;
  enhancedImageUrl: string;
  mimeType: string;
}

export const ImageComparisonSlider: React.FC<ImageComparisonSliderProps> = ({ originalImageUrl, enhancedImageUrl, mimeType }) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    let percentage = (x / rect.width) * 100;
    if (percentage < 0) percentage = 0;
    if (percentage > 100) percentage = 100;
    setSliderPosition(percentage);
  }, []);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (isDragging) handleMove(e.clientX);
  }, [isDragging, handleMove]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (isDragging) handleMove(e.touches[0].clientX);
  }, [isDragging, handleMove]);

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
    <div className="w-full h-full relative group select-none">
      <div
        ref={containerRef}
        className="relative w-full h-full overflow-hidden cursor-ew-resize"
        onMouseDown={(e) => { e.preventDefault(); setIsDragging(true); handleMove(e.clientX); }}
        onTouchStart={(e) => { e.preventDefault(); setIsDragging(true); handleMove(e.touches[0].clientX); }}
      >
        {/* Original Image (Background) - Relative to set container height */}
        <img
          src={originalImageUrl}
          alt="Original"
          className="relative block w-full h-auto object-contain"
          draggable="false"
        />

        {/* Floating Label: Original */}
        <div className={`absolute top-4 left-4 px-3 py-1.5 rounded-full backdrop-blur-md bg-black/40 border border-white/10 text-white text-xs font-bold tracking-wider uppercase transition-opacity duration-300 ${sliderPosition < 10 ? 'opacity-0' : 'opacity-100'
          }`}>
          Original
        </div>

        {/* Enhanced Image (Foreground, Clipped) */}
        <div
          className="absolute inset-0 w-full h-full overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
        >
          <img
            src={`data:${mimeType};base64,${enhancedImageUrl}`}
            alt="Enhanced"
            className="absolute inset-0 w-full h-full object-contain"
            draggable="false"
          />

          {/* Floating Label: Enhanced */}
          <div className={`absolute top-4 right-4 px-3 py-1.5 rounded-full backdrop-blur-md bg-indigo-500/80 border border-white/20 text-white text-xs font-bold tracking-wider uppercase shadow-lg shadow-indigo-500/20 transition-opacity duration-300 ${sliderPosition > 90 ? 'opacity-0' : 'opacity-100'
            }`}>
            Enhanced
          </div>
        </div>

        {/* Slider Handle Line */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-gradient-to-b from-transparent via-white to-transparent shadow-[0_0_10px_rgba(255,255,255,0.5)]"
          style={{ left: `${sliderPosition}%` }}
        >
          {/* Circular Handle */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className={`relative flex items-center justify-center w-10 h-10 rounded-full backdrop-blur-xl border-2 border-white/80 shadow-[0_0_20px_rgba(99,102,241,0.5)] transition-transform duration-200 ${isDragging ? 'scale-110 bg-white/20' : 'bg-white/10 hover:scale-105'
              }`}>
              <ArrowsRightLeftIcon className="w-5 h-5 text-white drop-shadow-md" />

              {/* Glow Effect Ring */}
              <div className="absolute inset-0 rounded-full border border-white/30 animate-pulse-slow"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
