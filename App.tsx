
import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo } from './types';
import { analyzeImage, generateMetadata, enhanceImage, generateEditorialInfo, generateEnhancementPromptFromFeedback } from './services/geminiService';
import { UploadIcon, SparklesIcon, CopyIcon, CheckIcon, ResetIcon, WarningIcon, ArrowsRightLeftIcon } from './components/icons';

// --- Helper Function ---
const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
  });

// --- Sub-components ---

interface ImageUploaderProps {
  onImageUpload: (file: ImageFile) => void;
  setIsLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

const ImageUploader: React.FC<ImageUploaderProps> = ({ onImageUpload, setIsLoading, setError }) => {
  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      try {
        setIsLoading(true);
        setError(null);
        const base64 = await fileToBase64(file);
        onImageUpload({
          file,
          previewUrl: URL.createObjectURL(file),
          base64,
          mimeType: file.type,
        });
      } catch (err) {
        setError('Failed to read the image file.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    } else if (file) {
      setError('Please select a valid image file.');
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="flex flex-col items-center justify-center bg-slate-800/50 border-2 border-dashed border-sky-500 rounded-2xl p-12 text-center transition-all duration-300 hover:bg-slate-800/80 hover:border-sky-400">
        <UploadIcon className="w-16 h-16 text-sky-400 mb-4" />
        <h2 className="text-2xl font-bold text-slate-100 mb-2">Upload Your Image</h2>
        <p className="text-slate-400 mb-6">Drag & drop or click to select a file</p>
        <label htmlFor="file-upload" className="cursor-pointer bg-sky-600 text-white font-semibold px-6 py-3 rounded-lg shadow-lg hover:bg-sky-500 transition-colors duration-300">
          Select Image
        </label>
        <input id="file-upload" type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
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

interface ImageDisplayProps {
  title: string;
  imageUrl: string;
  children?: React.ReactNode;
}

const ImageDisplay: React.FC<ImageDisplayProps> = ({ title, imageUrl, children }) => (
  <div className="bg-slate-800 rounded-2xl p-4 flex flex-col h-full">
    <h3 className="text-lg font-semibold text-sky-400 mb-3 text-center">{title}</h3>
    <div className="flex-grow flex items-center justify-center overflow-hidden rounded-lg relative">
      <img src={imageUrl} alt={title} className="w-full h-full object-contain" />
    </div>
    {children}
  </div>
);

interface ImageComparisonSliderProps {
    originalImageUrl: string;
    enhancedImageUrl: string;
    mimeType: string;
}

const ImageComparisonSlider: React.FC<ImageComparisonSliderProps> = ({ originalImageUrl, enhancedImageUrl, mimeType }) => {
    const [sliderPosition, setSliderPosition] = useState(50);
    const [isDragging, setIsDragging] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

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
                        className="absolute inset-0 w-full h-full object-contain"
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

        // This chain of replacements correctly formats headings, bold text, and lists.
        // The order is important to handle markdown within list items.
        return feedback
            // Process headings (e.g., ### Title)
            .replace(/^### (.*)$/gm, '<h3 class="text-lg font-semibold text-slate-100 mt-4 mb-2">$1</h3>')
            
            // Process bolded keywords with specific colors
            .replace(/\*\*Strengths\*\*/g, '<strong class="text-green-400">Strengths</strong>')
            .replace(/\*\*Weaknesses\*\*/g, '<strong class="text-amber-400">Weaknesses</strong>')
            .replace(/\*\*Suggestions for Improvement\*\*/g, '<strong class="text-sky-400">Suggestions for Improvement</strong>')
            
            // Process generic bold text (e.g., **Title:**) - THIS IS THE MAIN FIX
            .replace(/\*\*(.*?)\*\*/g, '<strong class="font-semibold text-slate-200">$1</strong>')

            // Process list items. Find blocks of lines starting with '*'
            // and wrap them in a <ul> for proper semantic HTML and styling.
            .replace(/(?:^\* .*(?:\n|$))+/gm, (match) => {
                const items = match.trim().split('\n').map(item =>
                    // remove '* ' from the start and wrap in <li>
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


// --- Main App Component ---

export default function App() {
  const [imageFile, setImageFile] = useState<ImageFile | null>(null);
  const [enhancedImage, setEnhancedImage] = useState<EnhancedImageData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<ImageMetadata | null>(null);
  const [editorialInfo, setEditorialInfo] = useState<EditorialInfo | null>(null);
  const [enhancementPrompt, setEnhancementPrompt] = useState('');
  
  const [isUploading, setIsUploading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isLoading = isUploading || isAnalyzing || isEnhancing;

  const handleImageUpload = useCallback((file: ImageFile) => {
    setImageFile(file);
  }, []);

  const handleAnalysis = async () => {
    if (!imageFile) return;

    setIsAnalyzing(true);
    setError(null);
    setFeedback(null);
    setMetadata(null);
    setEditorialInfo(null);
    setEnhancementPrompt('');

    try {
        setLoadingMessage('Running comprehensive AI analysis...');
        const [analysisResult, metadataResult, editorialResult] = await Promise.all([
            analyzeImage(imageFile.base64, imageFile.mimeType),
            generateMetadata(imageFile.base64, imageFile.mimeType),
            generateEditorialInfo(imageFile.base64, imageFile.mimeType),
        ]);
        
        setFeedback(analysisResult);
        setMetadata(metadataResult);
        setEditorialInfo(editorialResult);
        
        setLoadingMessage('Generating enhancement suggestion...');
        const suggestedPrompt = await generateEnhancementPromptFromFeedback(analysisResult);
        setEnhancementPrompt(suggestedPrompt);

    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during analysis.';
      setError(`Analysis failed: ${errorMessage}`);
    } finally {
      setIsAnalyzing(false);
      setLoadingMessage('');
    }
  };

  const handleEnhancement = async () => {
      if (!imageFile) return;

      setIsEnhancing(true);
      setError(null);
      
      try {
        setLoadingMessage('Applying AI image enhancements...');
        const result = await enhanceImage(imageFile.base64, imageFile.mimeType, enhancementPrompt);
        setEnhancedImage(result);
      } catch (err) {
        console.error(err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during enhancement.';
        setError(`Enhancement failed: ${errorMessage}`);
      } finally {
        setIsEnhancing(false);
        setLoadingMessage('');
      }
  }

  const reset = () => {
    setImageFile(null);
    setEnhancedImage(null);
    setFeedback(null);
    setMetadata(null);
    setEditorialInfo(null);
    setEnhancementPrompt('');
    setError(null);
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

        {!imageFile ? (
          <ImageUploader onImageUpload={handleImageUpload} setIsLoading={setIsUploading} setError={setError} />
        ) : (
          <div className="flex flex-col gap-6">
            <div className="bg-slate-800/50 rounded-2xl p-6 flex flex-col items-center gap-6">
                 <div className="w-full">
                    {enhancedImage ? (
                        <ImageComparisonSlider 
                            originalImageUrl={imageFile.previewUrl}
                            enhancedImageUrl={enhancedImage.base64}
                            mimeType={imageFile.mimeType}
                        />
                    ) : (
                        <div className="bg-slate-800 rounded-2xl p-4 flex flex-col h-full">
                            <h3 className="text-lg font-semibold text-sky-400 mb-3 text-center">Original Image</h3>
                            <div className="flex-grow flex items-center justify-center overflow-hidden rounded-lg relative">
                                <img src={imageFile.previewUrl} alt="Original Image" className="w-full h-full object-contain" />
                            </div>
                         </div>
                    )}
                </div>
                
                <div className="w-full max-w-3xl">
                    <label htmlFor="enhancement-prompt" className="block text-sm font-medium text-sky-400 mb-2">AI Editing Instructions</label>
                    <div className="flex gap-2">
                        <input 
                            id="enhancement-prompt"
                            type="text"
                            value={enhancementPrompt}
                            onChange={(e) => setEnhancementPrompt(e.target.value)}
                            placeholder="e.g., 'Make the sky more dramatic'"
                            className="flex-grow bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-sm text-slate-200 focus:ring-2 focus:ring-sky-500 focus:border-sky-500 outline-none"
                            disabled={isEnhancing}
                        />
                        <button
                            onClick={handleEnhancement}
                            className="flex items-center gap-2 bg-sky-600 text-white font-semibold px-4 py-2 rounded-md hover:bg-sky-500 transition-colors disabled:bg-slate-600 disabled:cursor-not-allowed"
                            disabled={isEnhancing || !enhancementPrompt}
                        >
                            <SparklesIcon className="w-5 h-5"/> Enhance
                        </button>
                    </div>
                </div>
            </div>
            
            <div className="flex justify-center items-center gap-4 my-2">
                <button 
                    onClick={handleAnalysis}
                    className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-500 text-white font-bold py-3 px-8 rounded-full shadow-lg hover:scale-105 transform transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100"
                    disabled={isLoading}
                >
                    Analyze & Generate Data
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
            
            {(feedback || metadata || editorialInfo) && (
                 <div className="bg-slate-800/50 rounded-2xl p-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-8">
                        <div className="border-b lg:border-b-0 lg:border-r border-slate-700 pb-8 lg:pb-0 lg:pr-8 space-y-8">
                             <FeedbackDisplay feedback={feedback} />
                             <EditorialInfoDisplay info={editorialInfo} />
                        </div>
                        <div>
                             <MetadataDisplay metadata={metadata} />
                        </div>
                    </div>
                 </div>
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
