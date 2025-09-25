
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo, BatchImage, ColorAdjustments, Preset, GeneratedImage, AppMode } from './types';
import { analyzeImage, generateMetadata, enhanceImage, analyzeComplianceAndEditorialInfo, generateEnhancementPromptFromFeedback, extractSuggestionsFromFeedback, inpaintImage } from './services/geminiService';
import { ImageGenerationPlayground } from './components/ImageGenerationPlayground';
import { QASupport } from './components/QASupport';
import { UploadIcon, SparklesIcon, CopyIcon, CheckIcon, ResetIcon, WarningIcon, ArrowsRightLeftIcon, PhotoIcon, SunIcon, ContrastIcon, DropletIcon, PaletteIcon, MountainIcon, UserIcon, CircleHalfIcon, FilmIcon, PaintBrushIcon, EraserIcon, UndoIcon, RedoIcon, QuestionMarkCircleIcon } from './components/icons';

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
  // Supported MIME types for Gemini API
  const supportedMimeTypes = [
    'image/jpeg',
    'image/jpg', 
    'image/png',
    'image/gif',
    'image/webp'
  ];

  const validateImageFiles = (files: File[]): { validFiles: File[], errors: string[] } => {
    const validFiles: File[] = [];
    const errors: string[] = [];

    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        errors.push(`${file.name}: Not an image file`);
        return;
      }

      if (!supportedMimeTypes.includes(file.type.toLowerCase())) {
        errors.push(`${file.name}: Unsupported format (${file.type}). Please use JPEG, PNG, GIF, or WebP.`);
        return;
      }

      if (file.size > 20 * 1024 * 1024) { // 20MB limit
        errors.push(`${file.name}: File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is 20MB.`);
        return;
      }

      validFiles.push(file);
    });

    return { validFiles, errors };
  };

  const handleFiles = useCallback((files: File[]) => {
    if (files.length > 0) {
      const { validFiles, errors } = validateImageFiles(files);

      if (errors.length > 0) {
        setError(`Upload Issues:\n${errors.join('\n')}`);
      }

      if (validFiles.length === 0) {
        if (errors.length === 0) {
          setError('No valid image files selected. Please use JPEG, PNG, GIF, or WebP formats.');
        }
        return;
      }

      try {
        setIsLoading(true);
        setError(null);
        onImageUpload(validFiles);
      } catch (err) {
        setError('Failed to read image files.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    }
  }, [onImageUpload, setIsLoading, setError]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = event.target.files ? Array.from(event.target.files) : [];
    handleFiles(files);
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const files: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            // Give the pasted file a more descriptive name
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const fileExtension = file.type.split('/')[1] || 'png';
            const renamedFile = new File([file], `pasted-image-${timestamp}.${fileExtension}`, { type: file.type });
            files.push(renamedFile);
          }
        }
      }

      if (files.length > 0) {
        event.preventDefault();
        handleFiles(files);
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [handleFiles]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center justify-center bg-black/25 backdrop-blur-lg border border-slate-600/60 rounded-2xl p-12 text-center transition-all duration-300 hover:border-slate-500/80 hover:bg-black/35 hover:shadow-xl hover:shadow-blue-500/10">
        <UploadIcon className="w-16 h-16 text-blue-400 mb-4 drop-shadow-lg" />
        <h2 className="text-2xl font-bold text-slate-100 mb-2">Upload Your Images</h2>
        <p className="text-slate-400 mb-2">Paste an image, drag & drop, or click to select files</p>
        <p className="text-slate-400 text-sm mb-6">Supported formats: JPEG, PNG, GIF, WebP • Max size: 20MB per file</p>
        <label htmlFor="file-upload" className="cursor-pointer bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-blue-500/25 hover:from-blue-700 hover:to-cyan-600 hover:shadow-blue-500/40 transition-all duration-300 transform hover:scale-105">
          Select Images
        </label>
        <input id="file-upload" type="file" className="hidden" accept="image/jpeg,image/jpg,image/png,image/gif,image/webp" onChange={handleFileChange} multiple />
      </div>
    </div>
  );
};

interface LoadingOverlayProps {
  message: string;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ message }) => (
  <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xl flex flex-col items-center justify-center z-50">
    <div className="w-16 h-16 border-4 border-t-blue-500 border-r-cyan-500 border-b-blue-500 border-slate-700/50 rounded-full animate-spin mb-4 shadow-lg shadow-blue-500/25"></div>
    <p className="text-xl text-slate-200 font-semibold">{message}</p>
  </div>
);

const WorkspaceLoader: React.FC<{ message: string }> = ({ message }) => (
    <div className="w-full aspect-video bg-black/40 backdrop-blur-sm border border-slate-700/60 rounded-lg flex flex-col items-center justify-center text-center p-4">
        <div className="w-12 h-12 border-4 border-t-blue-500 border-r-cyan-500 border-slate-700/50 rounded-full animate-spin shadow-lg shadow-blue-500/20"></div>
        <p className="mt-4 text-slate-300">{message}</p>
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
             <h3 className="text-lg font-semibold text-blue-300 mb-3" style={{ textShadow: '0 0 10px rgba(59, 130, 246, 0.4)'}}>
                Before & After Comparison
                {enhancedImageUrl && originalImageUrl !== enhancedImageUrl && (
                    <span className="block text-sm text-slate-400 font-normal mt-1">
                        Drag to compare versions
                    </span>
                )}
             </h3>
             <div
                ref={containerRef}
                className="relative w-full aspect-video select-none overflow-hidden rounded-lg group bg-black/40 backdrop-blur-sm border border-slate-600/60 shadow-lg hover:shadow-xl hover:shadow-blue-500/10 transition-all duration-300"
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
             <button onClick={copyAll} className="flex items-center text-sm bg-white/10 backdrop-blur-sm px-3 py-1 rounded-md hover:bg-white/20 hover:shadow-md transition-all border border-slate-600/60">
                {copied === 'all' ? <CheckIcon className="w-4 h-4 mr-1 text-green-400"/> : <CopyIcon className="w-4 h-4 mr-1"/>}
                Copy All
             </button>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Title</label>
            <p className="p-3 bg-black/20 rounded-md text-slate-300 text-sm border border-slate-700/80">{metadata.title}</p>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Description</label>
            <p className="p-3 bg-black/20 rounded-md text-slate-300 text-sm leading-relaxed border border-slate-700/80">{metadata.description}</p>
        </div>
        <div>
            <label className="block text-sm font-medium text-sky-400 mb-1">Keywords</label>
            <div className="flex flex-wrap gap-2 p-3 bg-black/20 rounded-md border border-slate-700/80">
                {metadata.keywords.map((kw, i) => (
                    <span key={i} className="bg-sky-500/10 text-sky-200 text-xs font-medium px-2.5 py-1 rounded-full border border-sky-500/20">{kw}</span>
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
        
        let formatted = feedback
            // Handle markdown headers first
            .replace(/^### (.*)$/gm, '<h3 class="text-lg font-semibold text-slate-100 mt-6 mb-3">$1</h3>')
            .replace(/^## (.*)$/gm, '<h2 class="text-xl font-semibold text-slate-100 mt-6 mb-4">$1</h2>')
            
            // Handle specific section headers with colors (before generic bold)
            .replace(/\*\*Strengths\*\*/g, '<div class="mt-6 mb-3"><strong class="text-green-400 text-lg font-semibold">Strengths</strong></div>')
            .replace(/\*\*Weaknesses\*\*/g, '<div class="mt-6 mb-3"><strong class="text-amber-400 text-lg font-semibold">Weaknesses</strong></div>')
            .replace(/\*\*Suggestions for Improvement\*\*/g, '<div class="mt-6 mb-3"><strong class="text-sky-400 text-lg font-semibold">Suggestions for Improvement</strong></div>')
            
            // Handle generic bold text (after specific sections)
            .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-slate-200">$1</strong>');
            
        // Handle bullet points with improved regex
        formatted = formatted.replace(/(?:^[\s]*\* .+(?:\n|$))+/gm, (match) => {
            const items = match.trim().split('\n')
                .filter(line => line.trim().startsWith('*'))
                .map(item => {
                    const content = item.replace(/^[\s]*\*\s*/, '').trim();
                    return `<li class="text-slate-300 leading-relaxed mb-2">${content}</li>`;
                }).join('');
            return `<ul class="list-disc list-inside space-y-1 pl-4 mt-2 mb-4">${items}</ul>`;
        });
        
        // Handle numbered lists
        formatted = formatted.replace(/(?:^[\s]*\d+\. .+(?:\n|$))+/gm, (match) => {
            const items = match.trim().split('\n')
                .filter(line => /^\s*\d+\./.test(line))
                .map(item => {
                    const content = item.replace(/^[\s]*\d+\.\s*/, '').trim();
                    return `<li class="text-slate-300 leading-relaxed mb-2">${content}</li>`;
                }).join('');
            return `<ol class="list-decimal list-inside space-y-1 pl-4 mt-2 mb-4">${items}</ol>`;
        });
        
        // Handle paragraph breaks
        formatted = formatted.replace(/\n\s*\n/g, '</p><p class="mt-3 text-slate-300">');
        
        // Wrap in paragraph if not already HTML
        if (!formatted.includes('<p>') && !formatted.startsWith('<')) {
            formatted = `<p class="text-slate-300">${formatted}</p>`;
        }
        
        return formatted;
    }, [feedback]);


  if (!feedback) return null;

  return (
    <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">AI Analysis & Feedback</h3>
        <div 
            className="prose prose-sm prose-invert max-w-none text-slate-300 space-y-4" 
            dangerouslySetInnerHTML={{ __html: formattedFeedback || '' }} 
        />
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
                        <span key={i} className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">{cat}</span>
                    ))}
                </div>
            </div>
            
             <div>
                <label className="block text-sm font-medium text-sky-400 mb-2">Release Requirements</label>
                <div className="space-y-3">
                    <div className={`p-3 rounded-lg flex items-start gap-3 ${info.modelReleaseRequired ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-green-500/10 border border-green-500/20'}`}>
                        {info.modelReleaseRequired ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
                        <div>
                            <h5 className={`font-semibold ${info.modelReleaseRequired ? 'text-amber-300' : 'text-green-300'}`}>Model Release</h5>
                            <p className="text-sm text-slate-300">{info.modelReleaseReason}</p>
                        </div>
                    </div>
                     <div className={`p-3 rounded-lg flex items-start gap-3 ${info.propertyReleaseRequired ? 'bg-red-500/10 border border-red-500/20' : 'bg-green-500/10 border border-green-500/20'}`}>
                        {info.propertyReleaseRequired ? <WarningIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"/> : <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/>}
                        <div>
                            <h5 className={`font-semibold ${info.propertyReleaseRequired ? 'text-red-300' : 'text-green-300'}`}>Property Release</h5>
                            <p className="text-sm text-slate-300">{info.propertyReleaseReason}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-sky-400 mb-2">Content Safety</label>
                <div className="space-y-3">
                    {/* Risk Level */}
                    <div className={`p-3 rounded-lg flex items-start gap-3 ${
                        info.contentSafety.riskLevel === 'low' ? 'bg-green-500/10 border border-green-500/20' :
                        info.contentSafety.riskLevel === 'medium' ? 'bg-amber-500/10 border border-amber-500/20' :
                        'bg-red-500/10 border border-red-500/20'
                    }`}>
                        {info.contentSafety.riskLevel === 'low' ? <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/> :
                         info.contentSafety.riskLevel === 'medium' ? <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/> :
                         <WarningIcon className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5"/>}
                        <div>
                            <h5 className={`font-semibold ${
                                info.contentSafety.riskLevel === 'low' ? 'text-green-300' :
                                info.contentSafety.riskLevel === 'medium' ? 'text-amber-300' :
                                'text-red-300'
                            }`}>
                                Risk Level: {info.contentSafety.riskLevel.charAt(0).toUpperCase() + info.contentSafety.riskLevel.slice(1)}
                            </h5>
                            <p className="text-sm text-slate-300">{info.contentSafety.explanation}</p>
                        </div>
                    </div>

                    {/* Content Concerns */}
                    {info.contentSafety.contentConcerns.length > 0 && (
                        <div className="p-3 rounded-lg bg-slate-500/10 border border-slate-500/20">
                            <h5 className="font-semibold text-slate-300 mb-2">Content Concerns</h5>
                            <div className="flex flex-wrap gap-2">
                                {info.contentSafety.contentConcerns.map((concern, i) => (
                                    <span key={i} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">
                                        {concern}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {info.commercialSuitability && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">Commercial Suitability</label>
                    <div className={`p-3 rounded-lg flex items-start gap-3 ${info.commercialSuitability.isCommerciallySuitable ? 'bg-green-500/10 border border-green-500/20' : 'bg-amber-500/10 border border-amber-500/20'}`}>
                        {info.commercialSuitability.isCommerciallySuitable ? <CheckIcon className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5"/> : <WarningIcon className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5"/>}
                        <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                                <h5 className="font-semibold text-slate-200">Recommended Submission:</h5>
                                <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${info.commercialSuitability.recommendedSubmissionType === 'commercial' ? 'bg-emerald-500/10 text-emerald-200 border-emerald-500/20' : 'bg-sky-500/10 text-sky-200 border-sky-500/20'}`}>
                                    {info.commercialSuitability.recommendedSubmissionType === 'commercial' ? 'Commercial' : 'Editorial'}
                                </span>
                            </div>
                            {info.commercialSuitability.reasons && info.commercialSuitability.reasons.length > 0 && (
                                <ul className="list-disc list-inside text-sm text-slate-300 space-y-1">
                                    {info.commercialSuitability.reasons.map((r, i) => (
                                        <li key={i}>{r}</li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {info.intellectualProperty && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">Intellectual Property Checks</label>
                    <div className="p-3 rounded-lg bg-slate-500/10 border border-slate-500/20 space-y-3">
                        <div className="flex flex-wrap gap-2">
                            {info.intellectualProperty.trademarkOrLogoPresent && (
                                <span className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Trademarks/Logos Present</span>
                            )}
                            {info.intellectualProperty.copyrightedArtPresent && (
                                <span className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Copyrighted Art Present</span>
                            )}
                            {info.intellectualProperty.identifiableProductsPrimarySubject && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Identifiable Product Subject</span>
                            )}
                            {info.intellectualProperty.governmentSymbolsOrDocuments && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Gov Symbols/Documents</span>
                            )}
                            {info.intellectualProperty.currencyOrFinancialInstruments && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Currency/Financial Instruments</span>
                            )}
                        </div>
                        {info.intellectualProperty.restrictedLocations && info.intellectualProperty.restrictedLocations.length > 0 && (
                            <div>
                                <h5 className="font-semibold text-slate-300 mb-1">Restricted Locations</h5>
                                <div className="flex flex-wrap gap-2">
                                    {info.intellectualProperty.restrictedLocations.map((loc, i) => (
                                        <span key={i} className="bg-slate-400/10 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">{loc}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                        {info.intellectualProperty.notes && (
                            <p className="text-sm text-slate-300">{info.intellectualProperty.notes}</p>
                        )}
                    </div>
                </div>
            )}

            {info.namesAndCharacters && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">Names & Characters</label>
                    <div className="p-3 rounded-lg bg-slate-500/10 border border-slate-500/20 space-y-3">
                        {info.namesAndCharacters.requiresEditorialOnly && (
                            <div className="flex items-center gap-2">
                                <WarningIcon className="w-5 h-5 text-amber-400"/>
                                <span className="text-sm text-amber-200">Requires editorial-only due to detected names/characters</span>
                            </div>
                        )}
                        <div className="flex flex-wrap gap-2">
                            {info.namesAndCharacters.realPersonNamesDetected?.map((n, i) => (
                                <span key={`real-${i}`} className="bg-slate-400/10 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">Real Name: {n}</span>
                            ))}
                            {info.namesAndCharacters.celebrityOrPublicFigureReferences?.map((n, i) => (
                                <span key={`cel-${i}`} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Celebrity: {n}</span>
                            ))}
                            {info.namesAndCharacters.fictionalCharacterReferences?.map((n, i) => (
                                <span key={`fic-${i}`} className="bg-red-500/10 text-red-200 text-xs font-medium px-2.5 py-1 rounded-full border border-red-500/20">Fictional: {n}</span>
                            ))}
                            {info.namesAndCharacters.artistNamesOrStyles?.map((n, i) => (
                                <span key={`art-${i}`} className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Artist/Style: {n}</span>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {info.aiDisclosure && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">AI Disclosure</label>
                    <div className="p-3 rounded-lg bg-slate-500/10 border border-slate-500/20 flex items-center gap-3 flex-wrap">
                        {info.aiDisclosure.likelyAIGenerated ? (
                            <span className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">Likely AI-generated</span>
                        ) : (
                            <span className="bg-slate-400/10 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">Not clearly AI-generated</span>
                        )}
                        {info.aiDisclosure.disclosureRecommended && (
                            <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Disclosure Recommended</span>
                        )}
                        <span className="bg-sky-500/10 text-sky-200 text-xs font-medium px-2.5 py-1 rounded-full border border-sky-500/20">Category: {info.aiDisclosure.suggestedCategory}</span>
                    </div>
                </div>
            )}

            {info.technicalFlags && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">Technical Flags</label>
                    <div className="p-3 rounded-lg bg-slate-500/10 border border-slate-500/20 space-y-3">
                        <div className="flex flex-wrap gap-2">
                            {info.technicalFlags.focusIssues && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Focus Issues</span>
                            )}
                            {info.technicalFlags.exposureIssues && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Exposure Issues</span>
                            )}
                            {info.technicalFlags.compositionIssues && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Composition Issues</span>
                            )}
                            {info.technicalFlags.artifactsOrNoise && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Artifacts/Noise</span>
                            )}
                            {info.technicalFlags.colorProfileIssues && (
                                <span className="bg-amber-500/10 text-amber-200 text-xs font-medium px-2.5 py-1 rounded-full border border-amber-500/20">Color Profile</span>
                            )}
                        </div>
                        {info.technicalFlags.explanation && (
                            <p className="text-sm text-slate-300">{info.technicalFlags.explanation}</p>
                        )}
                    </div>
                </div>
            )}

            {info.recommendations && (
                <div>
                    <label className="block text-sm font-medium text-sky-400 mb-2">Recommendations</label>
                    <div className="space-y-3">
                        {info.recommendations.mustFixBeforeSubmission && info.recommendations.mustFixBeforeSubmission.length > 0 && (
                            <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                                <h5 className="font-semibold text-red-300 mb-1">Must Fix Before Submission</h5>
                                <ul className="list-disc list-inside text-sm text-slate-300 space-y-1">
                                    {info.recommendations.mustFixBeforeSubmission.map((r, i) => (
                                        <li key={`mf-${i}`}>{r}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {info.recommendations.niceToImprove && info.recommendations.niceToImprove.length > 0 && (
                            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                                <h5 className="font-semibold text-amber-300 mb-1">Nice To Improve</h5>
                                <ul className="list-disc list-inside text-sm text-slate-300 space-y-1">
                                    {info.recommendations.niceToImprove.map((r, i) => (
                                        <li key={`ni-${i}`}>{r}</li>
                                    ))}
                                </ul>
                            </div>
                        )}
                        {(info.recommendations.suggestedCategories && info.recommendations.suggestedCategories.length > 0) && (
                            <div>
                                <h5 className="font-semibold text-slate-300 mb-2">Additional Suggested Categories</h5>
                                <div className="flex flex-wrap gap-2">
                                    {info.recommendations.suggestedCategories.map((cat, i) => (
                                        <span key={`sc-${i}`} className="bg-indigo-500/10 text-indigo-200 text-xs font-medium px-2.5 py-1 rounded-full border border-indigo-500/20">{cat}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                        {(info.recommendations.keywordHints && info.recommendations.keywordHints.length > 0) && (
                            <div>
                                <h5 className="font-semibold text-slate-300 mb-2">Keyword Hints</h5>
                                <div className="flex flex-wrap gap-2">
                                    {info.recommendations.keywordHints.map((k, i) => (
                                        <span key={`kh-${i}`} className="bg-slate-400/10 text-slate-200 text-xs font-medium px-2.5 py-1 rounded-full border border-slate-400/20">{k}</span>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}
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
        <div className="w-full space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-12 gap-y-5">
                {sliders.map(slider => (
                    <div key={slider.field} className="space-y-3">
                        <div className="flex items-center gap-3">
                        <slider.icon className="w-5 h-5 text-slate-400 flex-shrink-0" />
                            <label htmlFor={slider.field} className="text-sm font-medium text-slate-300 flex-1">{slider.name}</label>
                            <span className="text-sm font-mono text-slate-300 w-16 text-center bg-black/30 px-3 py-1 rounded-md border border-slate-600">{slider.value}</span>
                        </div>
                        <input
                            id={slider.field}
                            type="range"
                            min={slider.min}
                            max={slider.max}
                            value={slider.value}
                            disabled={disabled}
                            onChange={(e) => onAdjustmentChange(slider.field, e.target.valueAsNumber)}
                            className="w-full h-2 bg-white/10 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:-mt-[6px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400 [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:ring-2 [&::-webkit-slider-thumb]:ring-slate-900/50 [&::-webkit-slider-thumb]:hover:bg-sky-300 [&::-webkit-slider-thumb]:transition-colors [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-sky-400 [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:shadow-lg [&::-moz-range-thumb]:hover:bg-sky-300 [&::-moz-range-thumb]:transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        />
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
    <div className="w-full space-y-3">
        <h4 className="text-sm font-medium text-slate-400 mb-3">Quick Presets</h4>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            {PRESETS.map(preset => (
                <button
                    key={preset.name}
                    onClick={() => onApply(preset.adjustments)}
                    disabled={disabled}
                    className="flex flex-col items-center gap-2 bg-white/5 text-slate-300 p-4 rounded-lg hover:bg-white/10 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700/80 hover:border-slate-600 group"
                >
                    <preset.icon className="w-6 h-6 group-hover:text-sky-400 transition-colors" />
                    <span className="text-xs text-center leading-tight">{preset.name}</span>
                </button>
            ))}
            <button
                onClick={() => onApply(DEFAULT_ADJUSTMENTS)}
                disabled={disabled}
                className="flex flex-col items-center gap-2 bg-red-500/10 text-red-300 p-4 rounded-lg hover:bg-red-500/20 transition-all text-sm disabled:opacity-50 disabled:cursor-not-allowed border border-red-700/50 hover:border-red-600 group"
            >
                <ResetIcon className="w-6 h-6 group-hover:text-red-400 transition-colors" />
                <span className="text-xs text-center leading-tight">Reset</span>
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
            
            let paintedPixels = 0;

            for (let y = 0; y < maskCanvas.height; y++) {
                for (let x = 0; x < maskCanvas.width; x++) {
                    const canvasX = Math.floor(x / scaleX);
                    const canvasY = Math.floor(y / scaleY);
                    const canvasIndex = (canvasY * canvas.width + canvasX) * 4;

                    // Check if bounds are valid
                    if (canvasX >= canvas.width || canvasY >= canvas.height || canvasIndex >= drawnData.length) {
                        continue;
                    }

                    // More robust comparison with tolerance for color differences
                    const rDiff = Math.abs(drawnData[canvasIndex] - originalImageData[canvasIndex]);
                    const gDiff = Math.abs(drawnData[canvasIndex + 1] - originalImageData[canvasIndex + 1]);
                    const bDiff = Math.abs(drawnData[canvasIndex + 2] - originalImageData[canvasIndex + 2]);
                    
                    const isPainted = rDiff > 5 || gDiff > 5 || bDiff > 5; // Tolerance of 5 for color differences

                    const maskIndex = (y * maskCanvas.width + x) * 4;
                    if (isPainted) {
                        // White for areas TO EDIT (this is the standard for inpainting masks)
                        maskData[maskIndex] = 255;
                        maskData[maskIndex + 1] = 255;
                        maskData[maskIndex + 2] = 255;
                        maskData[maskIndex + 3] = 255; // Opaque
                        paintedPixels++;
                    } else {
                        // Black for areas to PRESERVE
                        maskData[maskIndex] = 0;
                        maskData[maskIndex + 1] = 0;
                        maskData[maskIndex + 2] = 0;
                        maskData[maskIndex + 3] = 255; // Opaque
                    }
                }
            }

            console.log(`Generated mask with ${paintedPixels} white pixels out of ${maskCanvas.width * maskCanvas.height} total pixels`);
            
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
            className="w-full rounded-lg cursor-crosshair bg-black/30 border border-slate-700"
            onMouseDown={startDrawing} onMouseMove={draw} onMouseUp={stopDrawing} onMouseLeave={stopDrawing}
            onTouchStart={startDrawing} onTouchMove={draw} onTouchEnd={stopDrawing}
        />
    );
});


// --- Main App Component ---

const runStreamingAnalysisForImage = async (
    image: BatchImage, 
    updateCallback: (updates: Partial<BatchImage>) => void
): Promise<void> => {
    const { base64, mimeType } = image.file;
    
    // Set initial processing state
    updateCallback({ status: 'processing' });
    
    let contentBlockingDetected = false;
    let analysisCompleted = false;
    let metadataCompleted = false;
    let editorialCompleted = false;
    let enhancementPromptCompleted = false;
    
    // Start all API calls concurrently but update UI as each completes
    const analysisPromise = analyzeImage(base64, mimeType)
        .then(result => {
            updateCallback({ feedback: result });
            analysisCompleted = true;
            return result;
        })
        .catch(err => {
            const errorMessage = err instanceof Error ? err.message : 'Unknown error';
            
            // Check for MIME type errors
            if (errorMessage.includes('Unsupported MIME type')) {
                const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
                const mimeType = mimeMatch ? mimeMatch[1] : 'this format';
                updateCallback({ 
                    status: 'error',
                    error: `🚫 Unsupported Image Format: ${mimeType} is not supported. Please use JPEG, PNG, GIF, or WebP formats.`,
                    feedback: null
                });
            } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
                errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
                contentBlockingDetected = true;
                updateCallback({ 
                    status: 'error',
                    error: '🚫 Content Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material.',
                    feedback: null
                });
            } else if (errorMessage.includes('File too large') || errorMessage.includes('exceed')) {
                updateCallback({ 
                    status: 'error',
                    error: '🚫 File Too Large: Please reduce the image size and try again. Maximum supported size is 20MB.',
                    feedback: null
                });
            } else {
                updateCallback({ 
                    status: 'error',
                    error: `🚫 Analysis Failed: ${errorMessage.includes('ApiError') ? 'Unable to process this image. Please try a different image or format.' : errorMessage}`,
                    feedback: null
                });
            }
            analysisCompleted = true;
            return null;
        });
    
    const metadataPromise = generateMetadata(base64, mimeType)
        .then(result => {
            updateCallback({ metadata: result });
            metadataCompleted = true;
            return result;
        })
        .catch(err => {
            const errorMessage = err instanceof Error ? err.message : 'Unknown error';
            
            if (errorMessage.includes('Unsupported MIME type')) {
                const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
                const mimeType = mimeMatch ? mimeMatch[1] : 'this format';
                updateCallback({ 
                    status: 'error',
                    error: `🚫 Unsupported Image Format: ${mimeType} is not supported for metadata generation. Please use JPEG, PNG, GIF, or WebP formats.`,
                    metadata: null
                });
            } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
                errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
                contentBlockingDetected = true;
                updateCallback({ 
                    status: 'error',
                    error: '🚫 Metadata Generation Blocked: This image contains content that violates platform safety policies.',
                    metadata: null
                });
            } else {
                console.warn('Metadata generation failed:', err);
                updateCallback({ metadata: null });
            }
            metadataCompleted = true;
            return null;
        });
    
    const editorialPromise = analyzeComplianceAndEditorialInfo(base64, mimeType)
        .then(result => {
            updateCallback({ editorialInfo: result });
            editorialCompleted = true;
            return result;
        })
        .catch(err => {
            const errorMessage = err instanceof Error ? err.message : 'Unknown error';
            
            if (errorMessage.includes('Unsupported MIME type')) {
                const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
                const mimeType = mimeMatch ? mimeMatch[1] : 'this format';
                updateCallback({ 
                    status: 'error',
                    error: `🚫 Unsupported Image Format: ${mimeType} is not supported for editorial analysis. Please use JPEG, PNG, GIF, or WebP formats.`,
                    editorialInfo: null
                });
            } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
                errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
                contentBlockingDetected = true;
                updateCallback({ 
                    status: 'error',
                    error: '🚫 Editorial Analysis Blocked: This image contains content that cannot be processed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material that violates content guidelines.',
                    editorialInfo: null
                });
            } else {
                console.warn('Editorial info generation failed:', err);
                updateCallback({ editorialInfo: null });
            }
            editorialCompleted = true;
            return null;
        });
    
    // Wait for analysis to complete, then generate enhancement prompt
    const enhancementPromptPromise = analysisPromise.then(analysisResult => {
        if (analysisResult && !contentBlockingDetected) {
            // Step 1: Extract only the "Suggestions for Improvement" section using rule-based parsing
            const suggestionsOnly = extractSuggestionsFromFeedback(analysisResult);
            
            // Step 2: Generate enhancement prompt from extracted suggestions (much fewer tokens)
            return generateEnhancementPromptFromFeedback(suggestionsOnly)
                .then(prompt => {
                    updateCallback({ enhancementPrompt: prompt });
                    enhancementPromptCompleted = true;
                    return prompt;
                })
                .catch(err => {
                    console.warn('Enhancement prompt generation failed:', err);
                    const fallbackPrompt = 'Enhance this image for professional stock photography use.';
                    updateCallback({ enhancementPrompt: fallbackPrompt });
                    enhancementPromptCompleted = true;
                    return fallbackPrompt;
                });
        } else {
            enhancementPromptCompleted = true;
            updateCallback({ enhancementPrompt: null });
            return null;
        }
    });
    
    // Wait for all operations to complete
    await Promise.allSettled([analysisPromise, metadataPromise, editorialPromise, enhancementPromptPromise]);
    
    // Set final status
    if (contentBlockingDetected) {
        // Error status was already set during individual promise rejections
        return;
    } else {
        updateCallback({ status: 'complete', error: null });
    }
};

export default function App() {
  // App Mode State
  const [appMode, setAppMode] = useState<AppMode>('upload');
  
  // Upload Mode State
  const [batch, setBatch] = useState<BatchImage[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  
  // Generation Mode State
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // Shared State
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessingBatch, setIsProcessingBatch] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isApplyingInpainting, setIsApplyingInpainting] = useState(false);
  const [isInpaintingMode, setIsInpaintingMode] = useState(false);
  const [isColorAdjustmentMode, setIsColorAdjustmentMode] = useState(false);
  const [isAnalysisMode, setIsAnalysisMode] = useState(false);
  const [isAIEditingMode, setIsAIEditingMode] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [globalLoadingMessage, setGlobalLoadingMessage] = useState('');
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
  
  const isGlobalLoading = isUploading || isProcessingBatch;
  const isWorkspaceLoading = (selectedImage?.status === 'processing' && !isProcessingBatch) || isEnhancing || isApplyingInpainting;
  const anyActionInProgress = isGlobalLoading || isWorkspaceLoading;

  const workspaceLoadingMessage = useMemo(() => {
    if (isEnhancing) return 'Applying AI enhancements...';
    if (isApplyingInpainting) return 'Applying AI inpainting...';
    if (selectedImage?.status === 'processing') return 'Analyzing image...';
    return '';
  }, [isEnhancing, isApplyingInpainting, selectedImage?.status]);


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

  const updateBatchImage = useCallback((id: string, updates: Partial<BatchImage>) => {
      setBatch(currentBatch => 
          currentBatch.map(image => 
              image.id === id ? { ...image, ...updates } : image
          )
      );
  }, []);

  // Generation Mode Handlers
  const handleImageGenerated = useCallback((image: GeneratedImage) => {
    setGeneratedImages(prev => [image, ...prev]);
  }, []);

  const handleImageUpdate = useCallback((id: string, updates: Partial<GeneratedImage>) => {
    setGeneratedImages(prev => 
      prev.map(image => 
        image.id === id ? { ...image, ...updates } : image
      )
    );
  }, []);

  const handleImageDelete = useCallback((id: string) => {
    setGeneratedImages(prev => prev.filter(image => image.id !== id));
  }, []);

  const handleEditWithAI = useCallback((image: GeneratedImage) => {
    // Convert GeneratedImage to BatchImage for editing
    const imageFile: ImageFile = {
      file: new File([], `generated-${image.id}.png`, { type: 'image/png' }),
      previewUrl: `data:image/png;base64,${image.base64}`,
      base64: image.base64,
      mimeType: 'image/png'
    };

    const batchImage: BatchImage = {
      id: `edit-${Date.now()}`,
      file: imageFile,
      status: 'complete',
      feedback: null,
      metadata: null,
      editorialInfo: null,
      history: [],
      historyIndex: -1,
      enhancementPrompt: '',
      error: null
    };

    // Add to batch and switch to upload mode
    setBatch(prev => [batchImage, ...prev]);
    setSelectedImageId(batchImage.id);
    setAppMode('upload');
    
    // Activate AI editing mode
    setTimeout(() => {
      setIsAIEditingMode(true);
      setIsInpaintingMode(true);
    }, 100);
  }, []);

  // Mode management functions
  const resetAllModes = () => {
    setIsInpaintingMode(false);
    setIsColorAdjustmentMode(false);
    setIsAnalysisMode(false);
    setIsAIEditingMode(false);
  };

  const handleStartAnalysis = async () => {
    if (!selectedImage) return;
    resetAllModes();
    setIsAnalysisMode(true);
    
    if (selectedImage.status === 'idle') {
        try {
            await runStreamingAnalysisForImage(
                selectedImage, 
                (updates) => updateBatchImage(selectedImage.id, updates)
            );
            } catch (err) {
            console.error(`Analysis failed for ${selectedImage.id}:`, err);
                const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during analysis.';
            
            // Provide user-friendly error messages for content blocking
            let userFriendlyError = errorMessage;
            if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
                errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
                errorMessage.includes('blocked at prompt level') || errorMessage.includes('OTHER')) {
                userFriendlyError = '🚫 Content Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material. Please review your image and ensure it meets commercial stock photography guidelines.';
            }
            
            updateBatchImage(selectedImage.id, { status: 'error', error: userFriendlyError });
        }
    }
  };

  const handleReAnalysis = async () => {
    if (!selectedImage) return;
    setIsAnalysisMode(true);
    
    try {
      // Use current enhanced version if available, otherwise use original
      const sourceBase64 = currentEnhancedData ? currentEnhancedData.base64 : selectedImage.file.base64;
      const imageForAnalysis = {
        ...selectedImage,
        file: {
          ...selectedImage.file,
          base64: sourceBase64
        }
      };
      
      await runStreamingAnalysisForImage(
        imageForAnalysis, 
        (updates) => updateBatchImage(selectedImage.id, updates)
      );
    } catch (err) {
      console.error(`Re-analysis failed for ${selectedImage.id}:`, err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during re-analysis.';
      
      // Provide user-friendly error messages for content blocking
      let userFriendlyError = errorMessage;
      if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
          errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
          errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
          errorMessage.includes('blocked at prompt level') || errorMessage.includes('OTHER')) {
          userFriendlyError = '🚫 Content Re-Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material.';
      }
      
      updateBatchImage(selectedImage.id, { status: 'error', error: userFriendlyError });
    }
  };

  const handleStartAIEditing = () => {
    resetAllModes();
    setIsAIEditingMode(true);
  };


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

  const handleAnalyzeRemaining = async () => {
    setIsProcessingBatch(true);
    setError(null);
    const imagesToProcess = batch.filter(img => img.status === 'idle');

    // Process images concurrently for faster batch processing
    const batchPromises = imagesToProcess.map(async (image, index) => {
        const imageNumber = index + 1;
        setGlobalLoadingMessage(`Processing ${imageNumber} of ${imagesToProcess.length} images...`);
        
        try {
            await runStreamingAnalysisForImage(
                image, 
                (updates) => updateBatchImage(image.id, updates)
            );
        } catch (err) {
            console.error(err);
            const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
            
            // Provide user-friendly error messages for content blocking
            let userFriendlyError = errorMessage;
            if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
                errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
                errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
                errorMessage.includes('blocked at prompt level') || errorMessage.includes('OTHER')) {
                userFriendlyError = '🚫 Content Analysis Restricted: Platform safety policies prevent automatic analysis of this image.';
            }
            
            updateBatchImage(image.id, { status: 'error', error: userFriendlyError });
        }
    });

    // Wait for all batch processing to complete
    await Promise.allSettled(batchPromises);
    
    setIsProcessingBatch(false);
    setGlobalLoadingMessage('');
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
        // Use current enhanced version if available, otherwise use original
        const sourceBase64 = currentEnhancedData ? currentEnhancedData.base64 : selectedImage.file.base64;
        const result = await enhanceImage(sourceBase64, selectedImage.file.mimeType, selectedImage.enhancementPrompt);
        handleHistoryUpdate(selectedImage, result);
      } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        
        // Provide user-friendly error messages for different types of errors
        if (errorMessage.includes('Unsupported MIME type')) {
            const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'this format';
            setError(`🚫 Unsupported Image Format: ${mimeType} is not supported for AI enhancement. Please use JPEG, PNG, GIF, or WebP formats.`);
        } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
            errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
            errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
            errorMessage.includes('blocked at prompt level')) {
            setError('🚫 AI Enhancement Blocked: This image contains content that cannot be processed by AI enhancement tools due to safety restrictions. This may include sensitive, copyrighted, or inappropriate material that violates platform guidelines.');
        } else if (errorMessage.includes('File too large') || errorMessage.includes('exceed')) {
            setError('🚫 File Too Large: Please reduce the image size and try again. Maximum supported size is 20MB.');
        } else {
            setError(`🚫 Enhancement Failed: ${errorMessage.includes('ApiError') ? 'Unable to enhance this image. Please try a different image or format.' : errorMessage}`);
        }
      } finally {
        setIsEnhancing(false);
      }
  };

  const handleStartInpainting = () => {
    if (selectedImage && selectedImage.historyIndex < selectedImage.history.length - 1) {
        if(window.confirm("Starting a new edit from here will remove your 'redo' history. Are you sure you want to continue?")) {
            resetAllModes();
            setIsInpaintingMode(true);
            setIsAIEditingMode(true);
        }
    } else {
        resetAllModes();
        setIsInpaintingMode(true);
        setIsAIEditingMode(true);
    }
  };

  const handleStartColorAdjustment = () => {
    resetAllModes();
    setIsColorAdjustmentMode(true);
    setIsAIEditingMode(true);
  };

  const handleBackToChoices = () => {
    resetAllModes();
  };

  const handleSaveChanges = () => {
    if (!selectedImage) return;
    
    try {
      // Determine what to save - enhanced version or original
      const imageToSave = currentEnhancedData 
        ? `data:${selectedImage.file.mimeType};base64,${currentEnhancedData.base64}`
        : selectedImage.file.previewUrl;
      
      // Create download link
      const link = document.createElement('a');
      link.href = imageToSave;
      
      // Generate filename
      const originalName = selectedImage.file.file.name.split('.')[0];
      const extension = selectedImage.file.mimeType.split('/')[1];
      const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '');
      const filename = currentEnhancedData 
        ? `${originalName}_enhanced_${timestamp}.${extension}`
        : `${originalName}_original_${timestamp}.${extension}`;
      
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Show success message
      setError(`✅ Image saved as "${filename}"`);
      setTimeout(() => setError(null), 3000);
    } catch (err) {
      console.error('Save failed:', err);
      setError('Failed to save image. Please try again.');
    }
  };

  const handleInpainting = async () => {
    if (!selectedImage || !inpaintingCanvasRef.current) return;
    const maskBase64 = inpaintingCanvasRef.current.getMaskAsBase64();
    if (!maskBase64) {
        setError("Could not generate a mask. Please draw on the image to indicate the area to edit.");
        return;
    }
    if (!selectedImage.enhancementPrompt.trim()) {
        setError("Please provide instructions for what you want to edit in the masked area.");
        return;
    }
    
    setIsApplyingInpainting(true);
    setError(null);
    
    try {
        const sourceBase64 = currentEnhancedData ? currentEnhancedData.base64 : selectedImage.file.base64;
        
        const result = await inpaintImage(sourceBase64, selectedImage.file.mimeType, maskBase64, selectedImage.enhancementPrompt);
        handleHistoryUpdate(selectedImage, result);
        setIsInpaintingMode(false);
        
        // Show success message if fallback was used
        if (result.text.includes('fallback')) {
            setError(`Success! ${result.text} The edit has been applied using an alternative method.`);
            // Clear the error after a few seconds since it's actually a success message
            setTimeout(() => setError(null), 5000);
        }
        
    } catch (err) {
        console.error('Inpainting error:', err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';
        
        // Provide user-friendly error messages for different types of errors
        if (errorMessage.includes('Unsupported MIME type')) {
            const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)["']/);
            const mimeType = mimeMatch ? mimeMatch[1] : 'this format';
            setError(`🚫 Unsupported Image Format: ${mimeType} is not supported for AI inpainting. Please use JPEG, PNG, GIF, or WebP formats.`);
        } else if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || 
            errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') || 
            errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
            errorMessage.includes('blocked at prompt level')) {
            setError('🚫 AI Inpainting Blocked: This image contains content that cannot be processed by AI editing tools due to safety restrictions. This may include sensitive, copyrighted, or inappropriate material that violates platform guidelines.');
        } else if (errorMessage.includes('File too large') || errorMessage.includes('exceed')) {
            setError('🚫 File Too Large: Please reduce the image size and try again. Maximum supported size is 20MB.');
        } else if (errorMessage.includes('Inpainting failed to return an image')) {
            setError("🚫 Inpainting Unavailable: The AI inpainting feature is temporarily unavailable. Please try using the regular AI Enhancement instead, which can still make targeted improvements to your image.");
        } else if (errorMessage.includes('fallback enhancement also failed')) {
            setError("🚫 Both Methods Failed: Both inpainting and enhancement methods failed. Please check your internet connection and try again with a simpler instruction.");
        } else {
            setError(`🚫 Inpainting Failed: ${errorMessage.includes('ApiError') ? 'Unable to process this image for inpainting. Please try a different image or format.' : errorMessage}`);
        }
    } finally {
        setIsApplyingInpainting(false);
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
    resetAllModes();
  };

  const removeImage = (imageId: string) => {
    setBatch(currentBatch => {
      const newBatch = currentBatch.filter(img => img.id !== imageId);
      
      // If we removed the selected image, select another one or clear selection
      if (selectedImageId === imageId) {
        if (newBatch.length > 0) {
          setSelectedImageId(newBatch[0].id);
        } else {
          setSelectedImageId(null);
        }
        resetAllModes();
      }
      
      return newBatch;
    });
  };

  const addMoreImages = useCallback(async (files: File[]) => {
    const newBatchImages: BatchImage[] = [];
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        try {
          const base64 = await fileToBase64(file);
          const previewUrl = URL.createObjectURL(file);
          
          const newImage: BatchImage = {
            id: crypto.randomUUID(),
            file: { file, previewUrl, base64, mimeType: file.type },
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
        } catch (fileError) {
          console.error(`Failed to process additional file ${file.name}:`, fileError);
          throw new Error(`Failed to process file "${file.name}": ${fileError instanceof Error ? fileError.message : 'Unknown error'}`);
        }
      }
      
      setBatch(currentBatch => [...currentBatch, ...newBatchImages]);
      
      // If no image was selected, select the first new image
      if (!selectedImageId && newBatchImages.length > 0) {
        setSelectedImageId(newBatchImages[0].id);
        resetAllModes();
      }
    } catch (error) {
      console.error('Error adding more images:', error);
      throw error;
    }
  }, [selectedImageId]);

  const renderContent = () => {
    switch (appMode) {
      case 'upload':
        return batch.length === 0 ? (
          <ImageUploader onImageUpload={handleImageUpload} setIsLoading={setIsUploading} setError={setError} />
        ) : (
            // Upload/Enhance main workspace UI
            <div className="flex flex-col gap-6">
            <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-4">
                  <PhotoIcon className="w-6 h-6 text-sky-400"/>
                  <h2 className="text-xl font-bold text-slate-100">Image Gallery ({batch.length})</h2>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8 gap-4">
                  {batch.map(image => (
                      <div key={image.id} className={`relative aspect-square rounded-lg overflow-hidden focus-within:outline-none ring-offset-4 ring-offset-slate-950 transition-all duration-200 ${selectedImageId === image.id ? 'ring-2 ring-sky-400' : 'ring-1 ring-slate-700 hover:ring-sky-500'} group`}>
                          <button 
                              onClick={() => { setSelectedImageId(image.id); resetAllModes(); }} 
                              className="w-full h-full focus:outline-none"
                          >
                          <img src={image.file.previewUrl} alt={image.file.file.name} className="w-full h-full object-cover"/>
                          <div className="absolute inset-0 bg-black/60 opacity-0 hover:opacity-100 transition-opacity duration-200 flex items-center justify-center p-2">
                            <p className="text-xs text-center text-white break-words">{image.file.file.name}</p>
                          </div>
                          {image.status === 'processing' && <div className="absolute inset-0 bg-sky-900/80 backdrop-blur-sm flex items-center justify-center"><div className="w-6 h-6 border-2 border-t-sky-400 border-slate-600 rounded-full animate-spin"></div></div>}
                          {image.status === 'complete' && <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-green-500 border-2 border-slate-800"></div>}
                          {image.status === 'error' && <div className="absolute top-1 right-1 w-4 h-4 rounded-full bg-red-500 border-2 border-slate-800"></div>}
                      </button>
                          
                          {/* Remove button */}
                          <button
                              onClick={(e) => {
                                  e.stopPropagation();
                                  removeImage(image.id);
                              }}
                              className="absolute top-2 left-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-10"
                              title="Remove image"
                          >
                              ×
                          </button>
                      </div>
                  ))}
                  
                  {/* Add More Images button */}
                  <div className="relative aspect-square rounded-lg border-2 border-dashed border-slate-600 hover:border-sky-500 transition-colors duration-200 group">
                      <label htmlFor="add-more-upload" className="w-full h-full flex flex-col items-center justify-center cursor-pointer p-4 text-center">
                          <UploadIcon className="w-8 h-8 text-slate-500 group-hover:text-sky-400 transition-colors mb-2" />
                          <span className="text-sm text-slate-500 group-hover:text-sky-400 transition-colors font-medium">Add More</span>
                          <span className="text-xs text-slate-600 group-hover:text-sky-500 transition-colors">Images</span>
                      </label>
                      <input 
                          id="add-more-upload" 
                          type="file" 
                          className="hidden" 
                          accept="image/jpeg,image/jpg,image/png,image/gif,image/webp" 
                          multiple 
                          onChange={async (e) => {
                              const files = e.target.files ? Array.from(e.target.files) : [];
                              if (files.length > 0) {
                                  // Use the same validation as the main uploader
                                  const supportedMimeTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
                                  const validFiles: File[] = [];
                                  const errors: string[] = [];

                                  files.forEach((file: File) => {
                                      if (!file.type.startsWith('image/')) {
                                          errors.push(`${file.name}: Not an image file`);
                                          return;
                                      }
                                      if (!supportedMimeTypes.includes(file.type.toLowerCase())) {
                                          errors.push(`${file.name}: Unsupported format (${file.type}). Please use JPEG, PNG, GIF, or WebP.`);
                                          return;
                                      }
                                      if (file.size > 20 * 1024 * 1024) {
                                          errors.push(`${file.name}: File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is 20MB.`);
                                          return;
                                      }
                                      validFiles.push(file);
                                  });

                                  if (errors.length > 0) {
                                      setError(`Upload Issues:\n${errors.join('\n')}`);
                                      e.target.value = '';
                                      return;
                                  }

                                  if (validFiles.length === 0) {
                                      setError('No valid image files selected. Please use JPEG, PNG, GIF, or WebP formats.');
                                      e.target.value = '';
                                      return;
                                  }

                                  try {
                                      setIsUploading(true);
                                      setError(null);
                                      await addMoreImages(validFiles);
                                  } catch (err) {
                                      setError('Failed to add images.');
                                      console.error(err);
                                  } finally {
                                      setIsUploading(false);
                                      // Clear the input so the same files can be selected again
                                      e.target.value = '';
                                  }
                              }
                          }}
                      />
                  </div>
              </div>
            </div>

            <div className="flex justify-center items-center gap-4 my-2">
                <button 
                    onClick={handleAnalyzeRemaining}
                    className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-bold py-3 px-8 rounded-full shadow-lg shadow-violet-500/25 hover:from-violet-700 hover:to-purple-700 hover:shadow-violet-500/40 hover:scale-105 transform transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
                    disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                >
                    Analyze Remaining
                </button>
                <button 
                    onClick={reset}
                    className="flex items-center gap-2 bg-white/10 text-slate-300 font-bold py-3 px-8 rounded-full hover:bg-white/20 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed border border-slate-700"
                    disabled={anyActionInProgress}
                >
                    <ResetIcon className="w-5 h-5"/>
                    Start Over
                </button>
            </div>

            {selectedImage && (
              <>
                <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 flex flex-col items-center gap-6">
                    { isWorkspaceLoading ? (
                        <WorkspaceLoader message={workspaceLoadingMessage} />
                    ) : (
                        <div className="w-full flex flex-col items-center gap-6">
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
                                <div className="w-full text-center">
                                    <h3 className="text-lg font-semibold text-blue-300 mb-3" style={{ textShadow: '0 0 10px rgba(59, 130, 246, 0.4)'}}>Original Image</h3>
                                    <div className="w-full aspect-video bg-black/30 rounded-lg flex items-center justify-center overflow-hidden border border-slate-700/80">
                                        <img src={selectedImage.file.previewUrl} alt="Original Image" className="max-w-full max-h-full object-contain" />
                                    </div>
                                </div>
                            )}

                            {/* Step-by-Step Workflow */}
                                <div className="w-full max-w-4xl flex flex-col items-center gap-6">
                                
                                {/* Step 1: Choose Your Path (Default State) */}
                                {!isAnalysisMode && !isAIEditingMode && (
                                    <div className="w-full space-y-6">
                                        <div className="text-center">
                                            <h3 className="text-2xl font-bold text-blue-300 mb-2">What would you like to do?</h3>
                                            <p className="text-slate-400">Choose your workflow to get started</p>
                                        </div>
                                        
                                        <div className="grid md:grid-cols-2 gap-6 items-stretch">
                                            {/* Analysis Option */}
                                            <div className="bg-gradient-to-br from-blue-500/15 to-cyan-500/15 backdrop-blur-sm border border-blue-500/30 rounded-lg p-6 hover:border-blue-400/50 hover:shadow-lg hover:shadow-blue-500/20 transition-all group h-full">
                                                <div className="text-center space-y-4 h-full flex flex-col justify-between">
                                                    <div className="space-y-4">
                                                        <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto group-hover:bg-blue-500/30 transition-colors">
                                                            <SparklesIcon className="w-8 h-8 text-blue-400" />
                                                        </div>
                                                        <h4 className="text-xl font-semibold text-blue-300">📊 Analyze Image</h4>
                                                        <p className="text-slate-400 text-sm leading-relaxed">
                                                            Get professional feedback, SEO metadata, and editorial insights. Perfect for understanding your image's commercial potential.
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={handleStartAnalysis}
                                                        disabled={anyActionInProgress}
                                                        className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold py-3 rounded-md shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/40 hover:from-blue-700 hover:to-cyan-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        Start Analysis
                                                    </button>
                                                </div>
                                            </div>
                                            
                                            {/* AI Editing Option */}
                                            <div className="bg-gradient-to-br from-violet-500/15 to-purple-500/15 backdrop-blur-sm border border-violet-500/30 rounded-lg p-6 hover:border-violet-400/50 hover:shadow-lg hover:shadow-violet-500/20 transition-all group h-full">
                                                <div className="text-center space-y-4 h-full flex flex-col justify-between">
                                                    <div className="space-y-4">
                                                        <div className="w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto group-hover:bg-purple-500/30 transition-colors">
                                                            <PaintBrushIcon className="w-8 h-8 text-purple-400" />
                                                        </div>
                                                        <h4 className="text-xl font-semibold text-purple-300">🎨 Edit with AI</h4>
                                                        <p className="text-slate-400 text-sm leading-relaxed">
                                                            Enhance, inpaint, or adjust colors using AI. Transform your image to maximize its commercial appeal.
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={handleStartAIEditing}
                                                        disabled={anyActionInProgress}
                                                        className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold py-3 rounded-md shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                                    >
                                                        Start AI Editing
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Analysis Mode */}
                                {isAnalysisMode && (
                                    <div className="w-full space-y-6">
                                        <div className="flex items-center justify-between">
                                            <h3 className="text-xl font-semibold text-blue-400">📊 Image Analysis</h3>
                                            <div className="flex gap-2">
                                                {selectedImage.status === 'complete' && currentEnhancedData && (
                                                    <button
                                                        onClick={handleReAnalysis}
                                                        className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold px-4 py-2 rounded-md shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/40 hover:from-emerald-700 hover:to-teal-700 transition-all"
                                                        title="Re-analyze the enhanced version"
                                                    >
                                                        🔄 Re-analyze
                                                    </button>
                                                )}
                                                {selectedImage.status === 'complete' && (
                                                    <button
                                                        onClick={handleStartAIEditing}
                                                        className="bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold px-4 py-2 rounded-md shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all"
                                                    >
                                                        → Edit with AI
                                                    </button>
                                                )}
                                                <button
                                                    onClick={handleBackToChoices}
                                                    className="bg-white/10 text-slate-300 font-semibold px-4 py-2 rounded-md hover:bg-white/20 transition-colors border border-slate-700"
                                                >
                                                    ← Back to Options
                                                </button>
                                            </div>
                                        </div>
                                        
                                        {selectedImage.status === 'processing' && (
                                            <div className="text-center py-8">
                                                <div className="w-12 h-12 border-4 border-t-blue-500 border-slate-700 rounded-full animate-spin mx-auto mb-4"></div>
                                                <p className="text-slate-300 mb-4">Analyzing your image...</p>
                                                
                                                {/* Streaming Progress Indicators */}
                                                <div className="max-w-md mx-auto space-y-3 text-left">
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.feedback ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className="text-sm text-slate-300">{selectedImage.feedback ? '✅ Content Analysis Complete' : '🔄 Analyzing content...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.metadata ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className="text-sm text-slate-300">{selectedImage.metadata ? '✅ Metadata Generated' : '🔄 Generating metadata...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.editorialInfo ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className="text-sm text-slate-300">{selectedImage.editorialInfo ? '✅ Editorial Analysis Complete' : '🔄 Analyzing editorial info...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.enhancementPrompt ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className="text-sm text-slate-300">{selectedImage.enhancementPrompt ? '✅ Enhancement Suggestions Ready' : '🔄 Generating suggestions...'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* AI Editing Mode */}
                                {isAIEditingMode && (
                                    <div className="w-full space-y-6">
                                    {isInpaintingMode ? (
                                            <>
                                                <div className="w-full bg-blue-500/10 border border-blue-500/20 rounded-lg p-4 mb-4">
                                                    <h4 className="text-sky-400 font-semibold mb-2">💡 Inpainting Tips</h4>
                                                    <ul className="text-sm text-sky-200/80 space-y-1">
                                                        <li>• Draw over the areas you want to edit</li>
                                                        <li>• Be specific in your instructions (e.g., "remove the person", "change sky to sunset")</li>
                                                        <li>• Use moderate brush size for best results</li>
                                                        <li>• If inpainting fails, the system will use AI enhancement as backup</li>
                                                    </ul>
                                                </div>
                                        <div className="w-full bg-black/20 p-4 rounded-lg flex flex-col md:flex-row items-center justify-between gap-4 border border-slate-700">
                                            <div className="flex flex-col gap-2 w-full">
                                                <label htmlFor="enhancement-prompt" className="block text-sm font-medium text-sky-400">AI Inpainting Instructions</label>
                                                        <input id="enhancement-prompt" type="text" value={selectedImage.enhancementPrompt} onChange={handlePromptChange} placeholder="e.g., 'remove the person in the background', 'change the sky to blue', 'add flowers'" className="w-full bg-black/30 border border-slate-600 rounded-md px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none" disabled={anyActionInProgress} />
                                                <div className="flex items-center gap-3 w-full">
                                                    <label htmlFor="brush-size" className="text-sm font-medium text-slate-300">Brush Size</label>
                                                    <input id="brush-size" type="range" min="5" max="100" value={brushSize} onChange={(e) => setBrushSize(e.target.valueAsNumber)} className="w-full h-1.5 bg-white/10 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:-mt-[5px] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-sky-400" />
                                                            <span className="text-sm font-mono text-slate-300 w-12 text-center">{brushSize}</span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                <button onClick={() => inpaintingCanvasRef.current?.clearMask()} className="flex items-center gap-2 bg-white/10 text-slate-300 font-semibold px-3 py-2 rounded-md hover:bg-white/20 transition-colors border border-slate-700"><EraserIcon className="w-5 h-5"/> Clear</button>
                                                        <button onClick={() => { setIsInpaintingMode(false); }} className="bg-white/10 text-slate-300 font-semibold px-3 py-2 rounded-md hover:bg-white/20 transition-colors border border-slate-700">Cancel</button>
                                                <button onClick={handleInpainting} className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-4 py-2 rounded-md shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/40 hover:from-blue-700 hover:to-cyan-600 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed" disabled={anyActionInProgress || !selectedImage.enhancementPrompt}>
                                                    <SparklesIcon className="w-5 h-5"/> Apply
                                                </button>
                                                    </div>
                                                </div>
                                            </>
                                        ) : isColorAdjustmentMode ? (
                                            <div className="w-full space-y-6">
                                                <div className="flex items-center justify-between">
                                                    <h3 className="text-xl font-semibold text-sky-400">🎨 Color & Tone Playground</h3>
                                                    <button 
                                                        onClick={() => setIsColorAdjustmentMode(false)}
                                                        className="flex items-center gap-2 bg-white/10 text-slate-300 font-semibold px-4 py-2 rounded-md hover:bg-white/20 transition-colors border border-slate-700"
                                                    >
                                                        ← Back to AI Tools
                                                    </button>
                                                </div>
                                                <div className="space-y-6">
                                                    <PresetPanel onApply={handlePresetApply} disabled={anyActionInProgress} />
                                                    <ColorAdjustmentPanel adjustments={currentEnhancedData?.adjustments || DEFAULT_ADJUSTMENTS} onAdjustmentChange={handleAdjustmentChange} disabled={anyActionInProgress} />
                                            </div>
                                        </div>
                                    ) : (
                                            <div className="w-full space-y-6">
                                                <div className="flex items-center justify-between">
                                                    <h3 className="text-xl font-semibold text-purple-400">🎨 AI Editing Tools</h3>
                                                    <button
                                                        onClick={handleBackToChoices}
                                                        className="bg-white/10 text-slate-300 font-semibold px-4 py-2 rounded-md hover:bg-white/20 transition-colors border border-slate-700"
                                                    >
                                                        ← Back to Options
                                                    </button>
                                                </div>
                                                
                                                {/* Dynamic prompt suggestion from analysis */}
                                                {selectedImage.feedback && selectedImage.enhancementPrompt === '' && (
                                                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4">
                                                        <h4 className="text-emerald-400 font-semibold mb-2">💡 AI Suggestion from Analysis</h4>
                                                        <button
                                                            onClick={() => {
                                                                updateBatchImage(selectedImage.id, { enhancementPrompt: 'Enhance lighting and color balance based on the analysis feedback' });
                                                            }}
                                                            className="text-sm bg-emerald-600 text-white px-3 py-1 rounded hover:bg-emerald-700 transition-colors"
                                                        >
                                                            Use AI-generated prompt from analysis
                                                        </button>
                                                    </div>
                                                )}

                                                <div className="bg-black/20 p-4 rounded-lg border border-slate-700/80 space-y-3">
                                                    {/* Sequential Enhancement Info */}
                                                    {!currentEnhancedData && (
                                                        <div className="bg-blue-500/10 border border-blue-500/20 rounded-md p-3">
                                                            <div className="flex items-start gap-2 text-sm text-blue-300">
                                                                <SparklesIcon className="w-4 h-4 mt-0.5 flex-shrink-0" />
                                                                <div>
                                                                    <p className="font-semibold">Sequential Enhancement</p>
                                                                    <p className="text-sky-200/80">Each enhancement builds on the current version. You can enhance multiple times for iterative improvements!</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    )}
                                                    
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label htmlFor="enhancement-prompt" className="block text-sm font-medium text-slate-300 mb-2">
                                                                AI Editing Instructions
                                                                {currentEnhancedData && <span className="text-sky-400 font-normal"> (will enhance current version)</span>}
                                                            </label>
                                                            <input 
                                                                id="enhancement-prompt" 
                                                                type="text" 
                                                                value={selectedImage.enhancementPrompt} 
                                                                onChange={handlePromptChange} 
                                                                placeholder={currentEnhancedData 
                                                                    ? "e.g., 'Make colors more vibrant', 'Sharpen details', 'Adjust contrast'" 
                                                                    : "e.g., 'Make the sky more dramatic', 'Remove background objects', 'Enhance lighting'"
                                                                } 
                                                                className="w-full bg-black/30 border border-slate-600 rounded-md px-4 py-3 text-slate-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none placeholder-slate-500" 
                                                                disabled={anyActionInProgress} 
                                                            />
                                                        </div>
                                                        <div className="space-y-3">
                                                            {/* Enhancement History Status */}
                                                            {selectedImage.history.length > 0 && (
                                                                <div className="bg-blue-500/10 border border-blue-500/20 rounded-md p-2">
                                                                    <div className="flex items-center gap-2 text-xs text-blue-300">
                                                                        <SparklesIcon className="w-3 h-3" />
                                                                        <span>
                                                                            Enhancement #{selectedImage.historyIndex + 1} 
                                                                            {selectedImage.history.length > 1 && ` of ${selectedImage.history.length}`}
                                                                            {currentEnhancedData && " - Ready for next enhancement"}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            )}
                                                            
                                                            {/* Primary Actions Row */}
                                                            <div className="flex items-center gap-2">
                                                                {/* Undo/Redo */}
                                                                <div className="flex items-center bg-black/20 border border-slate-700 rounded-md">
                                                                    <button onClick={handleUndo} disabled={!canUndo || anyActionInProgress} className="p-2 text-slate-300 hover:bg-white/10 disabled:text-slate-500 disabled:cursor-not-allowed rounded-l-md transition-colors" title="Undo">
                                                                        <UndoIcon className="w-4 h-4"/>
                                                                    </button>
                                                                    <div className="w-px h-4 bg-slate-600"></div>
                                                                    <button onClick={handleRedo} disabled={!canRedo || anyActionInProgress} className="p-2 text-slate-300 hover:bg-white/10 disabled:text-slate-500 disabled:cursor-not-allowed rounded-r-md transition-colors" title="Redo">
                                                                        <RedoIcon className="w-4 h-4"/>
                                                                    </button>
                                                                </div>
                                                                
                                                                {/* Main Action Button */}
                                                                <button 
                                                                    onClick={handleEnhancement} 
                                                                    className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-4 py-2.5 rounded-md shadow-md shadow-blue-500/20 hover:shadow-lg hover:shadow-blue-500/40 hover:from-blue-700 hover:to-cyan-600 transition-all disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed disabled:opacity-60" 
                                                                    disabled={anyActionInProgress || !selectedImage.enhancementPrompt}
                                                                    title={currentEnhancedData ? "Enhance current version further" : "Create first enhancement"}
                                                                >
                                                                    <SparklesIcon className="w-4 h-4"/> 
                                                                    {currentEnhancedData ? "Enhance Further" : "AI Enhance"}
                                                                </button>
                                                                
                                                                {/* Inpaint Button */}
                                                                <button 
                                                                    onClick={handleStartInpainting} 
                                                                    className="flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold px-4 py-2.5 rounded-md shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed disabled:opacity-60" 
                                                                    disabled={anyActionInProgress}
                                                                >
                                                                    <PaintBrushIcon className="w-4 h-4"/> Inpaint
                                                                </button>
                                                                
                                                                {/* Save Button */}
                                                                <button 
                                                                    onClick={handleSaveChanges}
                                                                    className="flex items-center justify-center gap-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold px-4 py-2.5 rounded-md shadow-md shadow-green-500/20 hover:shadow-lg hover:shadow-green-500/40 hover:from-green-700 hover:to-emerald-700 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed" 
                                                                    disabled={anyActionInProgress}
                                                                    title={currentEnhancedData ? "Save the enhanced version" : "Save the original image"}
                                                                >
                                                                    <CheckIcon className="w-4 h-4"/>
                                                                </button>
                                                            </div>
                                            </div>

                                                            {/* Secondary Actions Row */}
                                                            <div className="flex items-center gap-2">
                                                                {/* Color Adjustment */}
                                                                {(currentEnhancedData || selectedImage.historyIndex === -1) && (
                                                                    <button 
                                                                        onClick={handleStartColorAdjustment}
                                                                        className="flex items-center gap-2 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 font-medium px-3 py-2 rounded-md border border-amber-500/30 transition-colors disabled:opacity-50" 
                                                                        disabled={anyActionInProgress}
                                                                        title="Fine-tune colors and tones"
                                                                    >
                                                                        <PaletteIcon className="w-4 h-4"/> Colors
                                                                    </button>
                                                                )}
                                                                
                                                                {/* Re-analyze */}
                                                                {currentEnhancedData && (
                                                                    <button 
                                                                        onClick={handleReAnalysis}
                                                                        className="flex items-center gap-2 bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 font-medium px-3 py-2 rounded-md border border-teal-500/30 transition-colors disabled:opacity-50" 
                                                                        disabled={anyActionInProgress}
                                                                        title="Get new analysis of enhanced image"
                                                                    >
                                                                        <SparklesIcon className="w-4 h-4"/> Re-analyze
                                                                    </button>
                                                                )}
                                                                
                                                                {/* Spacer */}
                                                                <div className="flex-1"></div>
                                                                
                                                                {/* Back Button */}
                                                                <button
                                                                    onClick={handleBackToChoices}
                                                                    className="flex items-center gap-2 bg-slate-600/20 hover:bg-slate-600/30 text-slate-300 font-medium px-3 py-2 rounded-md border border-slate-500/30 transition-colors"
                                                                >
                                                                    ← Back
                                                                </button>
                                                            </div>
                                                    </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            </div>
                        </div>
                    )}
                </div>
            
                {(selectedImage.feedback || selectedImage.metadata || selectedImage.editorialInfo) && (
                    <div className="bg-black/30 backdrop-blur-lg border border-slate-600/60 rounded-2xl p-6 shadow-xl shadow-black/20">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-8">
                            <div className="border-b lg:border-b-0 lg:border-r border-slate-700/80 pb-8 lg:pb-0 lg:pr-8 space-y-8">
                                <EditorialInfoDisplay info={selectedImage.editorialInfo} />
                                <FeedbackDisplay feedback={selectedImage.feedback} />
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
        );
      case 'generate':
        return (
          <ImageGenerationPlayground
            generatedImages={generatedImages}
            onImageGenerated={handleImageGenerated}
            onImageUpdate={handleImageUpdate}
            onImageDelete={handleImageDelete}
            onEditWithAI={handleEditWithAI}
            isGenerating={isGenerating}
            setIsGenerating={setIsGenerating}
            setError={setError}
          />
        );
      case 'qa':
        return <QASupport onError={setError} />;
      default:
        return null;
    }
  };


  return (
    <div className="min-h-screen text-slate-200 font-sans p-4 sm:p-6 lg:p-8 relative z-10">
      {isGlobalLoading && <LoadingOverlay message={globalLoadingMessage} />}
      <header className="text-center mb-8">
        <h1 className="text-4xl sm:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-cyan-300" style={{ textShadow: '0 0 25px rgba(20, 184, 166, 0.5)'}}>
          VisionCraft AI
        </h1>
        <p className="mt-2 text-lg text-slate-400">Craft Your Visual Success with AI - The complete platform for stock photography contributors.</p>
      </header>

      {/* Navigation Tabs */}
      <div className="flex justify-center mb-8">
        <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-lg p-1 flex space-x-1">
          <button
            onClick={() => setAppMode('upload')}
            className={`px-6 py-3 rounded-md font-medium transition-all ${
              appMode === 'upload'
                ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-lg shadow-blue-500/25'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            📁 Deep Analyse & Enhance
          </button>
          <button
            onClick={() => setAppMode('generate')}
            className={`px-6 py-3 rounded-md font-medium transition-all ${
              appMode === 'generate'
                ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white shadow-lg shadow-violet-500/25'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            🎨 AI Generator
          </button>
          <button
            onClick={() => setAppMode('qa')}
            className={`px-6 py-3 rounded-md font-medium transition-all flex items-center gap-2 ${
              appMode === 'qa'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-500/25'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
            }`}
          >
            <QuestionMarkCircleIcon className="w-5 h-5" />
            AI Support
          </button>
        </div>
      </div>

      <main className="container mx-auto max-w-7xl">
        {error && (
          <div className="bg-red-500/15 backdrop-blur-md border border-red-500/40 text-red-100 px-4 py-3 rounded-lg relative mb-6 shadow-lg shadow-red-500/20" role="alert">
            <strong className="font-bold">Error: </strong>
            <span className="block sm:inline">{error}</span>
          </div>
        )}
        {renderContent()}
      </main>
      <footer className="text-center mt-12 text-slate-500 text-sm">
        <p>VisionCraft AI. Craft your vision into profitable reality.</p>
      </footer>
    </div>
  );
}
