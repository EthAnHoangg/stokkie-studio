
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo, BatchImage, ColorAdjustments, Preset } from './types';
import { analyzeImage, generateMetadata, enhanceImage, generateEditorialInfo, generateEnhancementPromptFromFeedback, inpaintImage } from './services/geminiService';
import { UploadIcon, SparklesIcon, CopyIcon, CheckIcon, ResetIcon, WarningIcon, ArrowsRightLeftIcon, PhotoIcon, SunIcon, ContrastIcon, DropletIcon, PaletteIcon, MountainIcon, UserIcon, CircleHalfIcon, FilmIcon, PaintBrushIcon, EraserIcon, UndoIcon, RedoIcon } from './components/icons';

// --- Helper Function ---
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
  });
  
const DEFAULT_ADJUSTMENTS: ColorAdjustments = {
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
};

const PRESETS: (Preset & { icon: React.FC<{className?: string}> })[] = [
    { name: 'Vibrant Landscape', icon: MountainIcon, adjustments: { brightness: 105, contrast: 120, saturation: 130, hue: 0 } },
    { name: 'Soft Portrait', icon: UserIcon, adjustments: { brightness: 102, contrast: 90, saturation: 95, hue: 0 } },
    { name: 'High Contrast B&W', icon: CircleHalfIcon, adjustments: { brightness: 100, contrast: 150, saturation: 0, hue: 0 } },
    { name: 'Vintage Film', icon: FilmIcon, adjustments: { brightness: 110, contrast: 90, saturation: 80, hue: -25 } },
];


// --- Sub-components ---

interface ImageUploaderProps {
  onImageUpload: (files: File[]) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, setIsLoading, setError }) => {
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    if (files.length > 0) {
      const imageFiles = files.filter(file => file.type.startsWith('image/'));
      if (imageFiles.length === 0) {
        setError('No valid image files selected.');
        return;
      }
      try {
        setIsLoading(true);
        setError(null);
        onImageUpload(imageFiles);
      } catch (err) {
        setError('Failed to read image files.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center justify-center bg-slate-800/50 border-2 border-dashed border-sky-500 rounded-2xl p-12 text-center transition-all duration-300 hover:bg-slate-800/80 hover:border-sky-400">
        <UploadIcon className="w-16 h-16 text-sky-400 mb-4" />
        <h2 className="text-2xl font-bold text-slate-100 mb-2">Upload Your Images</h2>
        <p className="text-slate-400 mb-6">Drag & drop or click to select multiple files</p>
        <label htmlFor="file-upload" className="cursor-pointer bg-sky-600 text-white font-semibold px-6 py-3 rounded-lg shadow-lg hover:bg-sky-500 transition-colors duration-300">
          Select Images
        </label>
        <input id="file-upload" type="file" className="hidden" accept="image/*" onChange={handleFileChange} multiple />
      </div>
    </div>
  );
};

interface LoadingOverlayProps {
  message: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => (
  <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center z-50">
    <div className="w-16 h-16 border-4 border-t-sky-500 border-r-sky-500 border-b-sky-500 border-slate-700 rounded-full animate-spin mb-4"></div>
    <p className="text-xl text-slate-200 font-semibold">{message}</p>
  </div>
);

interface ImageComparisonSliderProps {
    originalImageUrl: string;
    enhancedImageUrl: string;
    mimeType: string;
    adjustments: ColorAdjustments;
}

const ImageComparisonSlider: React.FC<ImageComparisonSliderProps> = ({ originalImageUrl, enhancedImageUrl, mimeType, adjustments }) => {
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
             <h3 className="text-lg font-semibold text-sky-400 mb-3">Before & After Comparison</h3>
             <div
                ref={containerRef}
                className="relative w-full aspect-video select-none overflow-hidden rounded-lg group bg-slate-900/50"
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
                    className="absolute top-0 bottom-0 w-1 bg-sky-400/80 cursor-ew-resize"
                    style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
                >
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-sky-400 text-slate-900 rounded-full p-2 shadow-lg transition-transform group-hover:scale-110">
                        <ArrowsRightLeftIcon className="w-6 h-6" />
                    </div>
                </div>
            </div>
        </div>
    );
};

interface MetadataDisplayProps {
  metadata: ImageMetadata | null;
}

const MetadataDisplay: React.FC<MetadataDisplayProps> = ({ metadata }) => {
    const [copied, setCopied] = useState<string | null>(null);

    const handleCopy = (text: string, field: string) => {
        navigator.clipboard.writeText(text);
        setCopied(field);
        setTimeout(() => setCopied(null), 2000);
    };

    const copyAll = () => {
        if (!metadata) return;
        const allText = `Title: ${metadata.title}\n\nDescription: ${metadata.description}\n\nKeywords: ${metadata.keywords.join(', ')}`;
        handleCopy(allText, 'all');
    };

    if (!metadata) return null;

  return (
    <div className="space-y-4">
        <div className="flex justify-between items-center">
             <h3 className="text-lg font-semibold text-slate-100">Generated Metadata</h3>
             <button onClick={copyAll} className="flex items-center text-sm bg-slate-700 px-3 py-1 rounded-md hover:bg-slate-600 transition-colors">
                {copied === 'all' ? <CheckIcon className="w-4 h-4 mr-1 text-green-400"/> : <CopyIcon className="w-4 h-4 mr-1"/>}
                Copy All
             </button>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Title</label>
            <p className="p-3 bg-slate-900 rounded-md text-slate-300 text-sm">{metadata.title}</p>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Description</label>
            <p className="p-3 bg-slate-900 rounded-md text-slate-300 text-sm leading-relaxed">{metadata.description}</p>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Keywords</label>
            <div className="flex flex-wrap gap-2 p-3 bg-slate-900 rounded-md">
                {metadata.keywords.map((kw, i) => (
                    <span key={i} className="bg-sky-800/50 text-sky-200 text-xs font-medium px-2.5 py-1 rounded-full">{kw}</span>
                ))}
            </div>
        </div>
    </div>
  );
};

interface FeedbackDisplayProps {
  feedback: string | null;
}

const FeedbackDisplay: React.FC<FeedbackDisplayProps> = ({ feedback }) => {
    const formattedFeedback = useMemo(() => {
        if (!feedback) return null;
        return feedback
            .replace(/^### (.*)$/gm, '<h3 class="text-lg font-semibold text-slate-100 mt-4 mb-2">$1</h3>')
            .replace(/\*\*Strengths\*\*/g, '<strong class="text-green-400">Strengths</strong>')
            .replace(/\*\*Weaknesses\*\*/g, '<strong class="text-amber-400">Weaknesses</strong>')
            .replace(/\*\*Suggestions for Improvement\*\*/g, '<strong class="text-sky-400">Suggestions for Improvement</strong>')
            .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-slate-200">$1</strong>')
            .replace(/(?:^\* .*(?:\n|$))+/gm, (match) => {
                const items = match.trim().split('\n').map(item =>
                    `<li class="text-slate-300 leading-relaxed">${item.substring(2)}</li>`
                ).join('');
                return `<ul class="list-disc list-inside space-y-2 pl-2">${items}</ul>`;
            });
    }, [feedback]);


  if (!feedback) return null;

  return (
    <div>
        <h3 className="text-lg font-semibold text-slate-100 mb-4">AI Analysis & Feedback</h3>
        <div className="prose prose-sm prose-invert max-w-none text-slate-300" dangerouslySetInnerHTML={{ __html: formattedFeedback || '' }} />
    </div>
  );
};

interface EditorialInfoDisplayProps {
    info: EditorialInfo | null;
}
const EditorialInfoDisplay: React.FC<EditorialInfoDisplayProps> = ({ info }) => {
    if (!info) return null;

    return (
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Editorial Information</h3>
            <div>
                <label className="block text-sm font-medium text-sky-400 mb-2">Suggested Categories</label>
                <div className="flex flex-wrap gap-2">
                    {info.categories.map((cat, i) => (
                        <span key={i} className="bg-indigo-800/50 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full">{cat}</span>
                    ))}
                </div>
            </div>
             <div>
                <label className="block text-sm font-medium text-sky-400 mb-2">Release Radar</label>
                <div className="space-y-3">
                    <div className={`p-3 rounded-lg flex items-start gap-3 ${info.modelReleaseRequired ? 'bg-amber-900/50 border border-amber-700' : 'bg-green-900/30 border border-green-800'}`}>
                        {info.modelReleaseRequired ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
                        <div>
                            <h5 className={`font-semibold ${info.modelReleaseRequired ? 'text-amber-300' : 'text-green-300'}`}>Model Release</h5>
                            <p className="text-sm text-slate-300">{info.modelReleaseReason}</p>
                        </div>
                    </div>
                     <div className={`p-3 rounded-lg flex items-start gap-3 ${info.propertyReleaseRequired ? 'bg-amber-900/50 border border-amber-700' : 'bg-green-900/30 border border-green-800'}`}>
                        {info.propertyReleaseRequired ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
                        <div>
                            <h5 className={`font-semibold ${info.propertyReleaseRequired ? 'text-amber-300' : 'text-green-300'}`}>Property Release</h5>
                            <p className="text-sm text-slate-300">{info.propertyReleaseReason}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

interface ColorAdjustmentPanelProps {
    adjustments: ColorAdjustments;
    onAdjustmentChange: (field: keyof ColorAdjustments, value: number) => void;
    disabled: boolean;
}

const ColorAdjustmentPanel: React.FC<ColorAdjustmentPanelProps> = ({ adjustments, onAdjustmentChange, disabled }) => {
    const sliders = [
        { name: 'Brightness', field: 'brightness', icon: SunIcon, min: 0, max: 200, value: adjustments.brightness },
        { name: 'Contrast', field: 'contrast', icon: ContrastIcon, min: 0, max: 200, value: adjustments.contrast },
        { name: 'Saturation', field: 'saturation', icon: DropletIcon, min: 0, max: 200, value: adjustments.saturation },
        { name: 'Hue', field: 'hue', icon: PaletteIcon, min: -180, max: 180, value: adjustments.hue },
    ] as const;

    return (
        <div className="w-full max-w-3xl space-y-4">
            <h3 className="text-base font-semibold text-sky-400 text-center">Manual Adjustments</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                {sliders.map(slider => (
                    <div key={slider.field} className="flex items-center gap-3">
                        <slider.icon className="w-5 h-5 text-slate-400 flex-shrink-0" />
                        <label htmlFor={slider.field} className="text-sm font-medium text-slate-300 w-20 flex-shrink-0">{slider.name}</label>
                        <input
                            id={slider.field}
                            type="range"
                            min={slider.min}
                            max={slider.max}
                            value={slider.value}
                            disabled={disabled}
                            onChange={(e) => onAdjustmentChange(slider.field, e.target.valueAsNumber)}
                            className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-500 [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:ring-1 [&::-webkit-slider-thumb]:ring-slate-800/50 [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-sky-500 [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:shadow-md"
                        />
                         <span className="text-sm font-mono text-slate-300 w-12 text-center bg-slate-700/50 px-2 py-0.5 rounded-md">{slider.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
};


interface PresetPanelProps {
    onApply: (adjustments: ColorAdjustments) => void;
    disabled: boolean;
}

const PresetPanel: React.FC<PresetPanelProps> = ({ onApply, disabled }) => (
    <div className="w-full max-w-3xl space-y-3">
        <h3 className="text-base font-semibold text-sky-400 text-center">Smart Presets</h3>
        <div className="flex flex-wrap justify-center gap-3">
            {PRESETS.map(preset => (
                <button
                    key={preset.name}
                    onClick={() => onApply(preset.adjustments)}
                    disabled={disabled}
                    className="flex items-center gap-2 bg-slate-700/80 text-slate-300 px-3 py-2 rounded-md hover:bg-slate-600/80 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <preset.icon className="w-4 h-4" />
                    {preset.name}
                </button>
            ))}
            <button
                onClick={() => onApply(DEFAULT_ADJUSTMENTS)}
                disabled={disabled}
                className="flex items-center gap-2 bg-slate-700/80 text-slate-300 px-3 py-2 rounded-md hover:bg-slate-600/80 transition-colors text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <ResetIcon className="w-4 h-4" />
                Reset
            </button>
        </div>
    </div>
);

interface InpaintingCanvasHandles {
    clearMask: () => void;
    getMaskAsBase64: () => string;
}

interface InpaintingCanvasProps {
    imageUrl: string;
    brushSize: number;
}

const InpaintingCanvas = React.forwardRef<InpaintingCanvasHandles, InpaintingCanvasProps>(({ imageUrl, brushSize }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const imageRef = useRef<HTMLImageElement | null>(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const lastPoint = useRef<{ x: number; y: number } | null>(null);
    const MASK_COLOR = 'rgba(14, 165, 233, 0.5)'; // semi-transparent sky blue

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) return;

        const img = new Image();
        img.crossOrigin = "anonymous";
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

            // Create a temporary canvas to draw the original image for comparison
            const originalCanvas = document.createElement('canvas');
            originalCanvas.width = canvas.width;
            originalCanvas.height = canvas.height;
            const originalCtx = originalCanvas.getContext('2d');
            if(!originalCtx) return '';
            originalCtx.drawImage(originalImage, 0, 0, canvas.width, canvas.height);
            const originalImageData = originalCtx.getImageData(0, 0, canvas.width, canvas.height).data;

            // Get the data from the user-drawn canvas
            const drawnCtx = canvas.getContext('2d');
            if (!drawnCtx) return '';
            const drawnImageData = drawnCtx.getImageData(0, 0, canvas.width, canvas.height);
            const drawnData = drawnImageData.data;

            // Create the final mask canvas
            const maskCanvas = document.createElement('canvas');
            maskCanvas.width = originalImage.width;
            maskCanvas.height = originalImage.height;
            const maskCtx = maskCanvas.getContext('2d');
            if (!maskCtx) return '';

            const maskImageData = maskCtx.createImageData(maskCanvas.width, maskCanvas.height);
            const maskData = maskImageData.data;

            // Scale factor between display canvas and original image
            const scaleX = originalImage.width / canvas.width;
            const scaleY = originalImage.height / canvas.height;

            for (let y = 0; y < maskCanvas.height; y++) {
                for (let x = 0; x < maskCanvas.width; x++) {
                    const canvasX = Math.floor(x / scaleX);
                    const canvasY = Math.floor(y / scaleY);
                    const canvasIndex = (canvasY * canvas.width + canvasX) * 4;

                    const isPainted = drawnData[canvasIndex] !== originalImageData[canvasIndex] ||
                                    drawnData[canvasIndex + 1] !== originalImageData[canvasIndex + 1] ||
                                    drawnData[canvasIndex + 2] !== originalImageData[canvasIndex + 2];

                    const maskIndex = (y * maskCanvas.width + x) * 4;
                    if (isPainted) {
                        // Black for masked area
                        maskData[maskIndex] = 0;
                        maskData[maskIndex + 1] = 0;
                        maskData[maskIndex + 2] = 0;
                        maskData[maskIndex + 3] = 255; // Opaque
                    } else {
                        // Transparent for unmasked area
                        maskData[maskIndex + 3] = 0;
                    }
                }
            }

            maskCtx.putImageData(maskImageData, 0, 0);
            return maskCanvas.toDataURL('image/png').split(',')[1];
        }
    }));

    return (
        <canvas
            ref={canvasRef}
            className="w-full rounded-lg cursor-crosshair bg-slate-900/50"
            onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
            onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing}
        />
    );
});


// --- Main App Component ---

export default function App() {
  const [batch, setBatch] = useState<BatchImage[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isApplyingInpainting, setIsApplyingInpainting] = useState(false);
  const [isInpaintingMode, setIsInpaintingMode] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inpaintingCanvasRef = useRef<InpaintingCanvasHandles>(null);
  
  const selectedImage = useMemo(() => batch.find(img => img.id === selectedImageId), [batch, selectedImageId]);
  const currentEnhancedData = useMemo(() => {
    if (selectedImage && selectedImage.historyIndex > -1) {
        return selectedImage.history[selectedImage.historyIndex];
    }
    return null;
  }, [selectedImage]);
  
  const canUndo = useMemo(() => selectedImage && selectedImage.historyIndex >= 0, [selectedImage]);
  const canRedo = useMemo(() => selectedImage && selectedImage.historyIndex < selectedImage.history.length - 1, [selectedImage]);
  
  const isLoading = isUploading || isProcessingBatch || isEnhancing || isApplyingInpainting;

  const currentImageSourceForEditing = useMemo(() => {
    if (!selectedImage) return '';
    return currentEnhancedData ? `data:${selectedImage.file.mimeType};base64,${currentEnhancedData.base64}` : selectedImage.file.previewUrl;
  }, [selectedImage, currentEnhancedData]);

  const sliderOriginalUrl = useMemo(() => {
      if (!selectedImage) return '';
      if (selectedImage.historyIndex <= 0) {
          return selectedImage.file.previewUrl;
      }
      const previousState = selectedImage.history[selectedImage.historyIndex - 1];
      return `data:${selectedImage.file.mimeType};base64,${previousState.base64}`;
  }, [selectedImage]);


  const handleImageUpload = useCallback(async (files: File[]) => {
    const newBatchImages: BatchImage[] = [];
    for (const file of files) {
        const base64 = await fileToBase64(file);
        const newImage: BatchImage = {
            id: crypto.randomUUID(),
            file: { file, previewUrl: URL.createObjectURL(file), base64, mimeType: file.type },
            status: 'idle',
            feedback: null,
            metadata: null,
            editorialInfo: null,
            history: [],
            historyIndex: -1,
            enhancementPrompt: '',
            error: null,
        };
        newBatchImages.push(newImage);
    }
    setBatch(currentBatch => [...currentBatch, ...newBatchImages]);
    if (!selectedImageId && newBatchImages.length > 0) {
        setSelectedImageId(newBatchImages[0].id);
    }
  }, [selectedImageId]);

  const updateBatchImage = (id: string, updates: Partial<BatchImage>) => {
      setBatch(currentBatch => 
          currentBatch.map(image => 
              image.id === id ? { ...image, ...updates } : image
          )
      );
  };

  const handleBatchAnalysis = async () => {
    setIsProcessingBatch(true);
    setError(null);
    let processedCount = 0;
    const imagesToProcess = batch.filter(img => img.status === 'idle');

    for (const image of imagesToProcess) {
        processedCount++;
        setLoadingMessage(`Analyzing image ${processedCount} of ${imagesToProcess.length}...`);
        updateBatchImage(image.id, { status: 'processing' });
        
        try {
            const { base64, mimeType } = image.file;
            const [analysisResult, metadataResult, editorialResult] = await Promise.all([
                analyzeImage(base64, mimeType),
                generateMetadata(base64, mimeType),
                generateEditorialInfo(base64, mimeType),
            ]);
            const suggestedPrompt = await generateEnhancementPromptFromFeedback(analysisResult);
            updateBatchImage(image.id, {
                status: 'complete',
                feedback: analysisResult,
                metadata: metadataResult,
                editorialInfo: editorialResult,
                enhancementPrompt: suggestedPrompt
            });
        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
            updateBatchImage(image.id, { status: 'error', error: errorMessage });
        }
    }
    setIsProcessingBatch(false);
    setLoadingMessage('');
  };
  
  const handleHistoryUpdate = (image: BatchImage, result: Omit<EnhancedImageData, 'adjustments'>) => {
    const newHistoryEntry: EnhancedImageData = { ...result, adjustments: { ...DEFAULT_ADJUSTMENTS } };
    const newHistory = image.history.slice(0, image.historyIndex + 1);
    newHistory.push(newHistoryEntry);
    updateBatchImage(image.id, { history: newHistory, historyIndex: newHistory.length - 1 });
  };

  const handleEnhancement = async () => {
      if (!selectedImage) return;
      setIsEnhancing(true);
      setError(null);
      try {
        setLoadingMessage('Applying AI image enhancements...');
        const result = await enhanceImage(selectedImage.file.base64, selectedImage.file.mimeType, selectedImage.enhancementPrompt);
        handleHistoryUpdate(selectedImage, result);
      } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Enhancement failed: ${errorMessage}`);
      } finally {
        setIsEnhancing(false);
        setLoadingMessage('');
      }
  };

  const handleStartInpainting = () => {
    if (selectedImage && selectedImage.historyIndex < selectedImage.history.length - 1) {
        if(window.confirm("Starting a new edit from here will remove your 'redo' history. Are you sure you want to continue?")) {
            setIsInpaintingMode(true);
        }
    } else {
        setIsInpaintingMode(true);
    }
  };

  const handleInpainting = async () => {
    if (!selectedImage || !inpaintingCanvasRef.current) return;
    const maskBase64 = inpaintingCanvasRef.current.getMaskAsBase64();
    if (!maskBase64) {
        setError("Could not generate a mask. Please draw on the image to indicate the area to edit.");
        return;
    }
    setIsApplyingInpainting(true);
    setError(null);
    try {
        setLoadingMessage('Applying AI inpainting...');
        const sourceBase64 = currentEnhancedData ? currentEnhancedData.base64 : selectedImage.file.base64;
        const result = await inpaintImage(sourceBase64, selectedImage.file.mimeType, maskBase64, selectedImage.enhancementPrompt);
        handleHistoryUpdate(selectedImage, result);
        setIsInpaintingMode(false);
    } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        setError(`Inpainting failed: ${errorMessage}`);
    } finally {
        setIsApplyingInpainting(false);
        setLoadingMessage('');
    }
  };

  const handleUndo = () => {
    if (!canUndo || !selectedImage) return;
    updateBatchImage(selectedImage.id, { historyIndex: selectedImage.historyIndex - 1 });
  };
  
  const handleRedo = () => {
    if (!canRedo || !selectedImage) return;
    updateBatchImage(selectedImage.id, { historyIndex: selectedImage.historyIndex + 1 });
  };

  const handlePromptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!selectedImageId) return;
      updateBatchImage(selectedImageId, { enhancementPrompt: e.target.value });
  }

  const applyAdjustments = (image: BatchImage, newAdjustments: ColorAdjustments) => {
    if (image.historyIndex === -1) {
      // First edit: create history from original image
      const newHistoryEntry: EnhancedImageData = {
        base64: image.file.base64,
        text: 'Manual adjustment applied.',
        adjustments: newAdjustments,
      };
      updateBatchImage(image.id, { history: [newHistoryEntry], historyIndex: 0 });
    } else {
      // Subsequent edit: update current history entry
      const currentHistoryEntry = image.history[image.historyIndex];
      const newHistoryEntry = { ...currentHistoryEntry, adjustments: newAdjustments };
      const newHistory = [...image.history];
      newHistory[image.historyIndex] = newHistoryEntry;
      updateBatchImage(image.id, { history: newHistory });
    }
  };

  const handleAdjustmentChange = (field: keyof ColorAdjustments, value: number) => {
    if (!selectedImage) return;
    const baseAdjustments = selectedImage.history[selectedImage.historyIndex]?.adjustments || DEFAULT_ADJUSTMENTS;
    const newAdjustments = { ...baseAdjustments, [field]: value };
    applyAdjustments(selectedImage, newAdjustments);
  };

  const handlePresetApply = (adjustments: ColorAdjustments) => {
    if (!selectedImage) return;
    applyAdjustments(selectedImage, adjustments);
  };

  const reset = () => {
    setBatch([]);
    setSelectedImageId(null);
    setError(null);
    setIsInpaintingMode(false);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans p-4 sm:p-6 lg:p-8">
      {isLoading && <LoadingOverlay message={loadingMessage} />}
      <header className="text-center mb-8">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-cyan-300">
          Stock Photo Enhancer
        </h1>
        <p className="mt-2 text-lg text-slate-400">Your AI toolkit for creating professional, sale-ready stock images.</p>
      </header>

      <main className="container mx-auto max-w-7xl">
        {error && (
          <div className="bg-red-900/50 border border-red-700 text-red-200 px-4 py-3 rounded-lg relative mb-6" role="alert">
            <strong className="font-bold">Error: </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}

        {batch.length === 0 ? (
          <ImageUploader onImageUpload={handleImageUpload} setIsLoading={setIsUploading} setError={setError} />
        ) : (
          <div className="flex flex-col gap-6">
            <div className="bg-slate-800/50 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                  <PhotoIcon className="w-6 h-6 text-sky-400"/>
                  <h2 className="text-xl font-bold text-slate-100">Image Gallery ({batch.length})</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                  {batch.map(image => (
                      <button key={image.id} onClick={() => { setSelectedImageId(image.id); setIsInpaintingMode(false); }} className={`relative aspect-square rounded-lg overflow-hidden focus:outline-none ring-offset-4 ring-offset-slate-900 transition-all duration-200 ${selectedImageId === image.id ? 'ring-2 ring-sky-500' : 'ring-1 ring-slate-700 hover:ring-sky-600'}`}>
                          <img src={image.file.previewUrl} alt={image.file.file.name} className="w-full h-full object-cover"/>
                          <div className="absolute inset-0 bg-black/50 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center justify-center p-2">
                            <p className="text-xs text-center text-white break-words">{image.file.file.name}</p>
                          </div>
                          {image.status === 'processing' && <div className="absolute inset-0 bg-sky-900/80 flex items-center justify-center"><div className="w-6 h-6 border-2 border-t-sky-400 border-slate-600 rounded-full animate-spin"></div></div>}
                          {image.status === 'complete' && <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-slate-800"></div>}
                          {image.status === 'error' && <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 border-2 border-slate-800"></div>}
                      </button>
                  ))}
              </div>
            </div>

            <div className="flex justify-center items-center gap-4 my-2">
                <button 
                    onClick={handleBatchAnalysis}
                    className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-500 text-white font-bold py-3 px-8 rounded-full shadow-lg hover:scale-105 transform transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
                    disabled={isLoading || batch.every(img => img.status !== 'idle')}
                >
                    Analyze All Images
                </button>
                <button 
                    onClick={reset}
                    className="flex items-center gap-2 bg-slate-700 text-slate-300 font-bold py-3 px-8 rounded-full hover:bg-slate-600 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    disabled={isLoading}
                >
                    <ResetIcon className="w-5 h-5"/>
                    Start Over
                </button>
            </div>

            {selectedImage && (
              <>
                <div className="bg-slate-800/50 rounded-2xl p-6 flex flex-col items-center gap-6">
                    <div className="w-full">
                        {isInpaintingMode ? (
                            <InpaintingCanvas ref={inpaintingCanvasRef} imageUrl={currentImageSourceForEditing} brushSize={brushSize} />
                        ) : currentEnhancedData ? (
                            <ImageComparisonSlider 
                                originalImageUrl={sliderOriginalUrl}
                                enhancedImageUrl={currentEnhancedData.base64}
                                mimeType={selectedImage.file.mimeType}
                                adjustments={currentEnhancedData.adjustments}
                            />
                        ) : (
                            <div className="bg-slate-800 rounded-2xl p-4 flex flex-col h-full">
                                <h3 className="text-lg font-semibold text-sky-400 mb-3 text-center">Original Image</h3>
                                <div className="flex-grow flex items-center justify-center overflow-hidden rounded-lg relative">
                                    <img src={selectedImage.file.previewUrl} alt="Original Image" className="w-full h-full object-contain" />
                                </div>
                            </div>
                        )}
                    </div>
                    
                    {selectedImage.status === 'complete' && (
                        <div className="w-full max-w-3xl flex flex-col items-center gap-6">
                            <div className="w-full">
                                <label htmlFor="enhancement-prompt" className="block text-sm font-medium text-sky-400 mb-2">{isInpaintingMode ? 'AI Inpainting Instructions' : 'AI Editing Instructions'}</label>
                                <div className="flex gap-2">
                                    <input 
                                        id="enhancement-prompt" type="text" value={selectedImage.enhancementPrompt} onChange={handlePromptChange}
                                        placeholder={isInpaintingMode ? "e.g., 'remove the person in the background'" : "e.g., 'Make the sky more dramatic'"}
                                        className="flex-grow bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                                        disabled={isLoading}
                                    />
                                    {!isInpaintingMode && ( <>
                                        <div className="flex items-center bg-slate-800 border border-slate-700 rounded-md">
                                            <button onClick={handleUndo} disabled={!canUndo || isLoading} className="p-2 text-slate-300 hover:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed rounded-l-md transition-colors"><UndoIcon className="w-5 h-5"/></button>
                                            <div className="w-px h-4 bg-slate-600"></div>
                                            <button onClick={handleRedo} disabled={!canRedo || isLoading} className="p-2 text-slate-300 hover:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed rounded-r-md transition-colors"><RedoIcon className="w-5 h-5"/></button>
                                        </div>
                                        <button onClick={handleEnhancement} className="flex-shrink-0 flex items-center gap-2 bg-sky-600 text-white font-semibold px-4 py-2 rounded-md hover:bg-sky-500 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed" disabled={isLoading || !selectedImage.enhancementPrompt} >
                                            <SparklesIcon className="w-5 h-5"/> Enhance
                                        </button>
                                        <button onClick={handleStartInpainting} className="flex-shrink-0 flex items-center gap-2 bg-purple-600 text-white font-semibold px-4 py-2 rounded-md hover:bg-purple-500 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed" disabled={isLoading} >
                                            <PaintBrushIcon className="w-5 h-5"/> Edit
                                        </button>
                                    </> )}
                                </div>
                            </div>

                            {isInpaintingMode && (
                                <div className="w-full bg-slate-900/50 p-4 rounded-lg flex flex-col md:flex-row items-center justify-between gap-4">
                                    <div className="flex items-center gap-3 w-full md:w-1/2">
                                        <label htmlFor="brush-size" className="text-sm font-medium text-slate-300">Brush Size</label>
                                        <input id="brush-size" type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(e.target.valueAsNumber)} className="w-full h-1.5 bg-slate-700 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-500" />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={() => inpaintingCanvasRef.current?.clearMask()} className="flex items-center gap-2 bg-slate-700 text-slate-300 font-semibold px-3 py-2 rounded-md hover:bg-slate-600 transition-colors"><EraserIcon className="w-5 h-5"/> Clear</button>
                                        <button onClick={() => setIsInpaintingMode(false)} className="bg-slate-700 text-slate-300 font-semibold px-3 py-2 rounded-md hover:bg-slate-600 transition-colors">Cancel</button>
                                        <button onClick={handleInpainting} className="flex items-center gap-2 bg-sky-600 text-white font-semibold px-4 py-2 rounded-md hover:bg-sky-500 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed" disabled={isApplyingInpainting || !selectedImage.enhancementPrompt}>
                                            <SparklesIcon className="w-5 h-5"/> Apply Inpainting
                                        </button>
                                    </div>
                                </div>
                            )}

                             {selectedImage.status === 'complete' && !isInpaintingMode && (
                                <>
                                 <PresetPanel onApply={handlePresetApply} disabled={isLoading} />
                                 <ColorAdjustmentPanel 
                                    adjustments={currentEnhancedData?.adjustments || DEFAULT_ADJUSTMENTS} 
                                    onAdjustmentChange={handleAdjustmentChange} 
                                    disabled={isLoading} 
                                />
                                </>
                            )}
                        </div>
                    )}
                </div>
            
                {(selectedImage.feedback || selectedImage.metadata || selectedImage.editorialInfo) && (
                    <div className="bg-slate-800/50 rounded-2xl p-6">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-8">
                            <div className="border-b lg:border-b-0 lg:border-r border-slate-700 pb-8 lg:pb-0 lg:pr-8 space-y-8">
                                <FeedbackDisplay feedback={selectedImage.feedback} />
                                <EditorialInfoDisplay info={selectedImage.editorialInfo} />
                            </div>
                            <div>
                                <MetadataDisplay metadata={selectedImage.metadata} />
                            </div>
                        </div>
                    </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
      <footer className="text-center mt-12 text-slate-500 text-sm">
        <p>Powered by Google Gemini. Built for superior image quality and workflow efficiency.</p>
      </footer>
    </div>
  );
}
