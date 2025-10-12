import React, { useState, useCallback, useEffect } from 'react';
import { GeneratedImage, GenerationParams, ImageFile, StyleAnalysis, ImageMetadata } from '../../types';
import { NUMBER_OF_IMAGES_OPTIONS, EXAMPLE_PROMPTS, DEFAULT_ASPECT_RATIOS, DEFAULT_QUALITY_OPTIONS, DEFAULT_STYLE_OPTIONS, MAX_IMAGE_BYTES } from '../../constants';
import { fileToBase64, safeDownloadBase64Png } from '../../utils';
import { generateImageFromText, analyzeImageStyle, createMasterPromptForAssetGeneration, generateImageVariation, suggestRelatedObjects, generateMetadata, enhancePrompt } from '../../services/geminiService';
import { SparklesDiamondIcon, ResetIcon, ClipboardDocumentIcon, ChevronDownIcon, NewStyleIcon, ImageTextIcon, DownloadIcon, PaintBrushIcon, SearchIcon, TextToImageIcon, WarningIcon } from '../common/icons';
import { useTheme } from '../../contexts/ThemeContext';
import { getComponentStyles } from '../../constants/design-system';

interface ImageGenerationPlaygroundProps {
  generatedImages: GeneratedImage[];
  onImageGenerated: (image: GeneratedImage) => void;
  onImageUpdate: (id: string, updates: Partial<GeneratedImage>) => void;
  onImageDelete: (id: string) => void;
  onEditWithAI: (image: GeneratedImage) => void;
  isGenerating: boolean;
  setIsGenerating: (value: boolean) => void;
  setError: (error: string | null) => void;
}

export const ImageGenerationPlayground: React.FC<ImageGenerationPlaygroundProps> = ({
  generatedImages,
  onImageGenerated,
  onImageUpdate,
  onImageDelete,
  onEditWithAI,
  isGenerating,
  setIsGenerating,
  setError
}) => {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const styles = getComponentStyles(theme);
  
  // Shared State
  const [generationMode, setGenerationMode] = useState<'text' | 'style' | 'image'>('text');
  const [numberOfImages, setNumberOfImages] = useState<1 | 2 | 4>(1);

  // Text-to-Image State
  const [prompt, setPrompt] = useState('');
  const [generationParams, setGenerationParams] = useState<Omit<GenerationParams, 'prompt' | 'numberOfImages'>>({
    style: 'photorealistic',
    aspectRatio: '1:1',
    quality: 'high'
  });

  // Style-to-Asset State
  const [referenceImage, setReferenceImage] = useState<ImageFile | null>(null);
  const [styleAnalysis, setStyleAnalysis] = useState<StyleAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalysisExpanded, setIsAnalysisExpanded] = useState(false);
  const [assetInput, setAssetInput] = useState('');

  // Image-to-Image State
  const [sourceImage, setSourceImage] = useState<ImageFile | null>(null);
  const [variationPrompt, setVariationPrompt] = useState('');
  const [isUploadingSource, setIsUploadingSource] = useState(false);
  
  // Expanded image modal state
  const [expandedImage, setExpandedImage] = useState<GeneratedImage | null>(null);
  const [isGeneratingMetadata, setIsGeneratingMetadata] = useState(false);
  const [expandedImageMetadata, setExpandedImageMetadata] = useState<ImageMetadata | null>(null);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataTab, setMetadataTab] = useState<'details' | 'keywords'>('details');
  const [isEnhancingTextPrompt, setIsEnhancingTextPrompt] = useState(false);
  const [isEnhancingVariationPrompt, setIsEnhancingVariationPrompt] = useState(false);
  
  const anyProcessRunning = isGenerating || isAnalyzing || isUploadingSource;

  const handleGenerateFromText = async () => {
    if (!prompt.trim()) {
      setError('Please enter a prompt to generate an image.');
      return;
    }
    setIsGenerating(true);
    setError(null);

    const currentPrompt = prompt.trim();
    const newImagePlaceholders: GeneratedImage[] = Array(numberOfImages).fill(null).map((_, i) => ({
      id: `generated-${Date.now()}-${i}`,
      prompt: currentPrompt,
      base64: '',
      timestamp: new Date(),
      status: 'processing',
      error: null
    }));
    
    newImagePlaceholders.forEach(img => onImageGenerated(img));

    const params: GenerationParams = { ...generationParams, prompt: currentPrompt, numberOfImages };
    try {
      const results = await generateImageFromText(params);
      results.forEach((base64, i) => {
        onImageUpdate(newImagePlaceholders[i].id, { base64, status: 'complete' });
      });
    } catch (err) {
      console.error('Image generation failed:', err);
      const errorMessage = err instanceof Error && err.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS')
        ? '🚫 Content Generation Restricted: The prompt violates safety policies.'
        : err instanceof Error ? err.message : 'Image generation failed. Please try again.';
      
      newImagePlaceholders.forEach(img => {
        onImageUpdate(img.id, { status: 'error', error: errorMessage });
      });
      setError(errorMessage);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStyleImageUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/') || file.size > MAX_IMAGE_BYTES) {
      setError('Please upload a valid image file under 20MB.');
      return;
    }
    setIsAnalyzing(true);
    setStyleAnalysis(null);
    setError(null);
    try {
      const base64 = await fileToBase64(file);
      const imageFile: ImageFile = { file, previewUrl: URL.createObjectURL(file), base64, mimeType: file.type };
      setReferenceImage(imageFile);

      const [description, suggestions] = await Promise.all([
        analyzeImageStyle(base64, file.type),
        suggestRelatedObjects(base64, file.type)
      ]);
      
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      
      setStyleAnalysis({ description, masterPrompt, suggestions });
      setIsAnalysisExpanded(false);
    } catch (err) {
      console.error('Style analysis failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze image style.');
      setReferenceImage(null);
    } finally {
      setIsAnalyzing(false);
    }
  }, [setError]);

  const handleGenerateAsset = useCallback(async () => {
    if (!assetInput.trim() || !styleAnalysis || !referenceImage) return;
    
    const objects = assetInput.trim().split('\n').map(o => o.trim()).filter(Boolean);
    if (objects.length === 0) return;

    setIsGenerating(true);
    setError(null);

    const newAssetPlaceholders: GeneratedImage[] = objects.map(object => ({
      id: `asset-${Date.now()}-${Math.random()}`,
      prompt: styleAnalysis.masterPrompt.replace('[OBJECT]', object),
      object,
      base64: '',
      timestamp: new Date(),
      status: 'processing' as 'processing',
      error: null,
      styleReference: referenceImage.base64,
    }));

    newAssetPlaceholders.forEach(asset => onImageGenerated(asset));
    setAssetInput('');

    let errorSet = false;

    const generationPromises = newAssetPlaceholders.map(placeholder =>
      generateImageFromText({
        prompt: placeholder.prompt,
        aspectRatio: '1:1',
        numberOfImages: 1,
      })
      .then(results => {
        onImageUpdate(placeholder.id, { base64: results[0], status: 'complete' });
      })
      .catch(err => {
        const errorMessage = err instanceof Error ? err.message : 'Failed to generate asset.';
        if (!errorSet) {
          setError(errorMessage);
          errorSet = true;
        }
        onImageUpdate(placeholder.id, { status: 'error', error: errorMessage });
      })
    );

    await Promise.all(generationPromises);
    setIsGenerating(false);

  }, [assetInput, styleAnalysis, referenceImage, setError, onImageGenerated, onImageUpdate]);

  const resetStyleGenerator = () => {
    if (referenceImage) URL.revokeObjectURL(referenceImage.previewUrl);
    setReferenceImage(null);
    setStyleAnalysis(null);
    setIsAnalysisExpanded(false);
    setAssetInput('');
    setError(null);
  };

  const handleSourceImageUpload = useCallback(async (file: File) => {
    if (!file.type.startsWith('image/') || file.size > MAX_IMAGE_BYTES) {
      setError('Please upload a valid image file under 20MB.');
      return;
    }
    setIsUploadingSource(true);
    setError(null);
    try {
      const base64 = await fileToBase64(file);
      const imageFile: ImageFile = { file, previewUrl: URL.createObjectURL(file), base64, mimeType: file.type };
      setSourceImage(imageFile);
    } catch (err) {
      console.error('Source image upload failed:', err);
      setError(err instanceof Error ? err.message : 'Failed to process source image.');
      setSourceImage(null);
    } finally {
      setIsUploadingSource(false);
    }
  }, [setError]);

  const handleGenerateVariation = useCallback(async () => {
    if (!variationPrompt.trim() || !sourceImage) return;
    setIsGenerating(true);
    setError(null);

    const prompt = variationPrompt.trim();
    const newVariationPlaceholders: GeneratedImage[] = Array(numberOfImages).fill(null).map((_, i) => ({
      id: `variation-${Date.now()}-${i}`,
      prompt,
      base64: '',
      timestamp: new Date(),
      status: 'processing',
      error: null,
      sourceImage: sourceImage.base64,
    }));
    
    newVariationPlaceholders.forEach(v => onImageGenerated(v));

    try {
      const results = await generateImageVariation(sourceImage.base64, sourceImage.mimeType, prompt, numberOfImages);
      results.forEach((result, i) => {
        if (result instanceof Error) {
          const errorMessage = result.message.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS')
            ? '🚫 Variation blocked by safety filters.'
            : result.message;
          onImageUpdate(newVariationPlaceholders[i].id, { status: 'error', error: errorMessage });
        } else {
          onImageUpdate(newVariationPlaceholders[i].id, { base64: result, status: 'complete' });
        }
      });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to generate variations.';
      setError(errorMessage);
      newVariationPlaceholders.forEach(v => {
        onImageUpdate(v.id, { status: 'error', error: errorMessage });
      });
    } finally {
      setIsGenerating(false);
    }
  }, [variationPrompt, sourceImage, setError, onImageGenerated, onImageUpdate, numberOfImages]);

  const resetVariationGenerator = () => {
    if (sourceImage) URL.revokeObjectURL(sourceImage.previewUrl);
    setSourceImage(null);
    setVariationPrompt('');
    setError(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!expandedImage) return;
      if (e.key === 'Escape') {
        handleCloseExpanded();
      } else if (e.key.toLowerCase() === 'd') {
        handleDownloadImage(expandedImage);
      } else if (e.key.toLowerCase() === 'e') {
        onEditWithAI(expandedImage);
      } else if (e.key.toLowerCase() === 'm') {
        if (!isGeneratingMetadata) handleGenerateMetadata();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expandedImage, isGeneratingMetadata, onEditWithAI]);

  useEffect(() => {
    const handlePaste = async (event: ClipboardEvent) => {
      if (anyProcessRunning) return;

      const items = event.clipboardData?.items;
      if (!items) return;

      let imageFile: File | null = null;
      for (let i = 0; i < items.length; i++) {
        if (items[i].kind === 'file' && items[i].type.startsWith('image/')) {
          imageFile = items[i].getAsFile();
          break;
        }
      }

      if (imageFile) {
        event.preventDefault();
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const fileExtension = imageFile.type.split('/')[1] || 'png';
        const renamedFile = new File([imageFile], `pasted-image-${timestamp}.${fileExtension}`, { type: imageFile.type });

        if (generationMode === 'style' && !referenceImage) {
          await handleStyleImageUpload(renamedFile);
        } else if (generationMode === 'image' && !sourceImage) {
          await handleSourceImageUpload(renamedFile);
        }
      }
    };

    document.addEventListener('paste', handlePaste);
    return () => {
      document.removeEventListener('paste', handlePaste);
    };
  }, [anyProcessRunning, generationMode, referenceImage, sourceImage, handleStyleImageUpload, handleSourceImageUpload]);


  const handleDownloadImage = (image: GeneratedImage) => {
    if (!image.base64) return;
    const filename = `${(image.object || image.prompt).substring(0, 30).replace(/\s+/g, '_')}-${image.id}.png`;
    safeDownloadBase64Png(image.base64, filename);
  };

  const handleOpenExpanded = (image: GeneratedImage) => {
    setExpandedImage(image);
    setExpandedImageMetadata(null);
    setMetadataError(null);
    setIsGeneratingMetadata(false);
    setMetadataTab('details');
  };

  const handleCloseExpanded = () => {
    setExpandedImage(null);
    setExpandedImageMetadata(null);
    setMetadataError(null);
    setIsGeneratingMetadata(false);
  };

  const handleGenerateMetadata = async () => {
    if (!expandedImage || !expandedImage.base64) return;
    setIsGeneratingMetadata(true);
    setMetadataError(null);
    setExpandedImageMetadata(null);
    try {
      const meta = await generateMetadata(expandedImage.base64, 'image/png');
      setExpandedImageMetadata(meta);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate metadata.';
      if (msg.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') || msg.toLowerCase().includes('blocked') || msg.toLowerCase().includes('safety')) {
        setMetadataError('🚫 Metadata Generation Blocked: Content violates safety policies.');
      } else if (msg.includes('Unsupported MIME type')) {
        setMetadataError('🚫 Unsupported Image Format: Please use JPEG, PNG, GIF, or WebP.');
      } else {
        setMetadataError(msg);
      }
    } finally {
      setIsGeneratingMetadata(false);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      // no-op; clipboard might be blocked
    }
  };

  const examplePrompts = EXAMPLE_PROMPTS;

  const NumberOfImagesSelector = () => (
    <div>
      <label className="block text-sm font-medium text-slate-300 mb-2">Number of Images</label>
      <div className="flex gap-2">
        {(NUMBER_OF_IMAGES_OPTIONS).map((num) =>
          <button
            key={num}
            onClick={() => setNumberOfImages(num)}
            disabled={anyProcessRunning}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${ 
              numberOfImages === num
                ? 'bg-indigo-600 text-white shadow-md'
                : isDark ? 'bg-slate-700/30 text-slate-300 hover:bg-slate-700/50 border border-slate-600/50' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-300'
            }`}
          >
            {num}
          </button>
        )}
      </div>
    </div>
  );

  const renderTextToImage = () => (
    <div className="space-y-6">
      <div>
        <label htmlFor="prompt" className={`block text-sm font-medium mb-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          Describe Your Image
        </label>
        <div className="relative">
          <textarea
            id="prompt" 
            value={prompt} 
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="A serene mountain lake at sunset, with dramatic clouds reflecting on still water, photorealistic style..."
            rows={4}
            className={`w-full pr-24 px-4 py-3 rounded-lg resize-none transition-all focus:outline-none focus:ring-2 ${styles.input.base}`}
            disabled={anyProcessRunning}
          />
          <button
            type="button"
            onClick={async () => {
              if (!prompt.trim()) return;
              setIsEnhancingTextPrompt(true);
              try {
                const enhanced = await enhancePrompt(prompt);
                setPrompt(enhanced);
              } catch (err) {
                const msg = err instanceof Error ? err.message : 'Failed to enhance prompt.';
                setError(msg);
              } finally {
                setIsEnhancingTextPrompt(false);
              }
            }}
            className="absolute right-3 top-3 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 border border-indigo-500/50 transition-all shadow-sm"
            disabled={anyProcessRunning || isEnhancingTextPrompt || !prompt.trim()}
            title="Enhance prompt with AI"
          >
            {isEnhancingTextPrompt ? 'Enhancing...' : '✨ Enhance'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Style</label>
          <select
            value={generationParams.style}
            onChange={(e) => setGenerationParams(prev => ({ ...prev, style: e.target.value }))}
            className={`w-full px-4 py-2.5 rounded-lg transition-all focus:outline-none focus:ring-2 ${styles.input.base}`}
            disabled={anyProcessRunning}
          >
            {DEFAULT_STYLE_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Aspect Ratio</label>
          <select
            value={generationParams.aspectRatio}
            onChange={(e) => setGenerationParams(prev => ({ ...prev, aspectRatio: e.target.value }))}
            className={`w-full px-4 py-2.5 rounded-lg transition-all focus:outline-none focus:ring-2 ${styles.input.base}`}
            disabled={anyProcessRunning}
          >
            {DEFAULT_ASPECT_RATIOS.map((r) => (
              <option key={r} value={r}>
                {r === '1:1' ? 'Square (1:1)' : r === '16:9' ? 'Landscape (16:9)' : r === '9:16' ? 'Portrait (9:16)' : 'Standard (4:3)'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Quality</label>
          <select
            value={generationParams.quality}
            onChange={(e) => setGenerationParams(prev => ({ ...prev, quality: e.target.value }))}
            className={`w-full px-4 py-2.5 rounded-lg transition-all focus:outline-none focus:ring-2 ${styles.input.base}`}
            disabled={anyProcessRunning}
          >
            {DEFAULT_QUALITY_OPTIONS.map((q) => (
              <option key={q} value={q}>
                {q === 'high' ? 'High Quality' : q === 'standard' ? 'Standard' : 'Fast'}
              </option>
            ))}
          </select>
        </div>
        
        <NumberOfImagesSelector />
      </div>

      <button
        onClick={handleGenerateFromText} 
        disabled={anyProcessRunning || !prompt.trim()}
        className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all disabled:bg-slate-700 disabled:cursor-not-allowed disabled:shadow-none"
      >
        {isGenerating ? (
          <span className="flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            Generating...
          </span>
        ) : (
          `Generate ${numberOfImages > 1 ? `${numberOfImages} Images` : 'Image'}`
        )}
      </button>

      <div className="pt-2">
        <h4 className={`text-xs font-medium mb-3 uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Example Prompts</h4>
        <div className="flex flex-wrap gap-2">
          {examplePrompts.map((p, i) => (
            <button 
              key={i} 
              onClick={() => setPrompt(p)} 
              disabled={anyProcessRunning} 
              className={`text-xs px-3 py-1.5 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed ${isDark ? 'bg-slate-700/30 hover:bg-slate-700/50 text-slate-300 hover:text-white border border-slate-600/50 hover:border-slate-500' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 border border-slate-300 hover:border-slate-400'}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  const renderStyleToAsset = () => {
    const objectCount = assetInput.trim() ? assetInput.trim().split('\n').filter(Boolean).length : 0;
    
    return !referenceImage ? (
      <div className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-16 text-center transition-all duration-300 group ${isDark ? 'bg-slate-800/30 border-slate-600/50 hover:border-indigo-500/50 hover:bg-slate-800/50' : 'bg-slate-50 border-slate-300 hover:border-indigo-400 hover:bg-slate-100'}`}>
        <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-100'}`}>
          <NewStyleIcon className={`w-10 h-10 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
        </div>
        <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Upload a Style Reference</h2>
        <p className={`mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>AI will analyze its visual style to generate matching assets</p>
        <p className={`text-sm mb-8 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Paste from clipboard or click to browse</p>
        <label htmlFor="asset-file-upload" className="cursor-pointer inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-8 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-105">
          <UploadIcon className="w-5 h-5" />
          Select Image
        </label>
        <input id="asset-file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files && handleStyleImageUpload(e.target.files[0])} />
      </div>
    ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Reference */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Style Reference</h3>
            <button 
              onClick={resetStyleGenerator} 
              disabled={anyProcessRunning} 
              className={`flex items-center gap-2 text-sm font-medium py-2 px-3 rounded-lg transition-all border disabled:opacity-50 ${isDark ? 'bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 border-slate-600/50' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'}`}
            >
              <ResetIcon className="w-4 h-4"/> 
              Change
            </button>
          </div>
          <div className={`relative rounded-lg overflow-hidden border-2 ${isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
            <img src={referenceImage.previewUrl} alt="Style Reference" className="w-full aspect-square object-cover" />
          </div>
          
          {/* Analysis Panel */}
          <div className={`rounded-lg border ${isDark ? 'bg-slate-900/50 border-slate-700/50' : 'bg-white border-slate-300'}`}>
            <button 
              onClick={() => setIsAnalysisExpanded(!isAnalysisExpanded)}
              className={`w-full flex justify-between items-center p-4 transition-all rounded-lg ${isDark ? 'hover:bg-slate-800/50' : 'hover:bg-slate-50'}`}
              disabled={isAnalyzing || !styleAnalysis}
            >
              <h4 className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>AI Style Analysis</h4>
              {!isAnalyzing && styleAnalysis && (
                <ChevronDownIcon className={`w-5 h-5 transition-transform duration-300 ${isAnalysisExpanded ? 'rotate-180' : ''} ${isDark ? 'text-slate-400' : 'text-slate-600'}`} />
              )}
            </button>

            {isAnalyzing ? (
              <div className="px-4 pb-4 flex items-center gap-3">
                <div className="animate-spin rounded-full h-5 w-5 border-2 border-indigo-400 border-t-transparent"></div>
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Analyzing visual style...</p>
              </div>
            ) : (
              styleAnalysis && (
                <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isAnalysisExpanded ? 'max-h-96' : 'max-h-0'}`}>
                  <div className="px-4 pb-4">
                    <div className={`border-t pt-4 ${isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
                      <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{styleAnalysis.description}</p>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Right: Generation */}
        <div className="space-y-4">
          <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Generate New Assets</h3>
          <div className="flex flex-col gap-2">
            <label htmlFor="asset-object" className={`block text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              What assets do you want to create? (one per line)
            </label>
            <textarea
              id="asset-object"
              value={assetInput}
              onChange={(e) => setAssetInput(e.target.value)}
              placeholder="magical sword&#10;health potion&#10;treasure chest&#10;shield"
              rows={5}
              className={`w-full border rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 outline-none resize-none transition-all ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'}`}
              disabled={anyProcessRunning || !styleAnalysis}
            />
          </div>
          
          {styleAnalysis?.suggestions && styleAnalysis.suggestions.length > 0 && !isAnalyzing && (
            <div>
              <h4 className={`text-xs font-medium mb-2 uppercase tracking-wider ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Suggestions</h4>
              <div className="flex flex-wrap gap-2">
                {styleAnalysis.suggestions.map((suggestion, i) => (
                  <button
                    key={i}
                    onClick={() => setAssetInput(prev => prev ? `${prev}\n${suggestion}`.trim() : suggestion)}
                    disabled={anyProcessRunning}
                    className={`text-xs px-3 py-1.5 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed border ${isDark ? 'bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border-indigo-500/20' : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200'}`}
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          <button
            onClick={handleGenerateAsset}
            disabled={anyProcessRunning || !assetInput.trim() || !styleAnalysis}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all disabled:bg-slate-700 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isGenerating ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Generating...
              </span>
            ) : (
              `Generate ${objectCount > 1 ? `${objectCount} Assets` : 'Asset'}`
            )}
          </button>
        </div>
      </div>
    )
  };

  const renderImageToImage = () => (
    !sourceImage ? (
      <div className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-16 text-center transition-all duration-300 group ${isDark ? 'bg-slate-800/30 border-slate-600/50 hover:border-indigo-500/50 hover:bg-slate-800/50' : 'bg-slate-50 border-slate-300 hover:border-indigo-400 hover:bg-slate-100'}`}>
        <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-100'}`}>
          <ImageTextIcon className={`w-10 h-10 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
        </div>
        <h2 className={`text-xl font-bold mb-2 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Upload a Source Image</h2>
        <p className={`mb-2 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>AI will create variations based on your description</p>
        <p className={`text-sm mb-8 ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Paste from clipboard or click to browse</p>
        <label htmlFor="source-file-upload" className="cursor-pointer inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-8 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:scale-105">
          <UploadIcon className="w-5 h-5" />
          Select Image
        </label>
        <input id="source-file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files && handleSourceImageUpload(e.target.files[0])} />
      </div>
    ) : (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Source Image */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Source Image</h3>
            <button 
              onClick={resetVariationGenerator} 
              disabled={anyProcessRunning} 
              className={`flex items-center gap-2 text-sm font-medium py-2 px-3 rounded-lg transition-all border disabled:opacity-50 ${isDark ? 'bg-slate-700/50 hover:bg-slate-600/50 text-slate-300 border-slate-600/50' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'}`}
            >
              <ResetIcon className="w-4 h-4"/> 
              Change
            </button>
          </div>
          <div className={`relative rounded-lg overflow-hidden border-2 ${isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
            <img src={sourceImage.previewUrl} alt="Source" className="w-full aspect-square object-cover" />
          </div>
        </div>

        {/* Right: Generation */}
        <div className="space-y-4">
          <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Describe the Variation</h3>
          <div className="flex flex-col gap-2">
            <label htmlFor="variation-prompt" className={`block text-sm font-medium ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              How should AI transform this image?
            </label>
            <div className="relative">
              <textarea
                id="variation-prompt" 
                value={variationPrompt} 
                onChange={(e) => setVariationPrompt(e.target.value)}
                placeholder="Transform into a cyberpunk city at night with neon lights and rain..."
                rows={5}
                className={`w-full pr-24 px-4 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 resize-none transition-all ${isDark ? 'bg-slate-900/50 border-slate-700/50 text-slate-200 placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'}`}
                disabled={anyProcessRunning}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!variationPrompt.trim()) return;
                  setIsEnhancingVariationPrompt(true);
                  try {
                    const enhanced = await enhancePrompt(variationPrompt);
                    setVariationPrompt(enhanced);
                  } catch (err) {
                    const msg = err instanceof Error ? err.message : 'Failed to enhance prompt.';
                    setError(msg);
                  } finally {
                    setIsEnhancingVariationPrompt(false);
                  }
                }}
                className="absolute right-3 top-3 px-3 py-1.5 rounded-md text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 border border-indigo-500/50 transition-all shadow-sm"
                disabled={anyProcessRunning || isEnhancingVariationPrompt || !variationPrompt.trim()}
                title="Enhance prompt with AI"
              >
                {isEnhancingVariationPrompt ? 'Enhancing...' : '✨ Enhance'}
              </button>
            </div>
          </div>
          
          <NumberOfImagesSelector />
          
          <button
            onClick={handleGenerateVariation}
            disabled={anyProcessRunning || !variationPrompt.trim()}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-6 py-3 rounded-lg shadow-lg hover:shadow-xl transition-all disabled:bg-slate-700 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {isGenerating ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                Generating...
              </span>
            ) : (
              `Generate ${numberOfImages > 1 ? `${numberOfImages} Variations` : 'Variation'}`
            )}
          </button>
        </div>
      </div>
    )
  );

  // Add UploadIcon if not imported
  const UploadIcon: React.FC<{className?: string}> = ({className}) => (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
  );

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      {/* Generation Controls */}
      <div className={`backdrop-blur-sm rounded-xl shadow-lg overflow-hidden ${styles.card.base}`}>
        {/* Modern Tab Navigation */}
        <div className={`border-b ${isDark ? 'border-slate-700/50 bg-slate-900/30' : 'border-slate-300/50 bg-slate-100/30'}`}>
          <div className="flex">
            <button 
              onClick={() => setGenerationMode('text')} 
              className={`flex-1 px-6 py-4 text-base font-semibold transition-all relative ${
                generationMode === 'text' 
                  ? isDark ? 'text-white bg-slate-800/50' : 'text-slate-900 bg-slate-50'
                  : isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <TextToImageIcon className="w-[30px] h-[30px]" />
                Text to Image
              </span>
              {generationMode === 'text' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"></div>
              )}
            </button>
            <button 
              onClick={() => setGenerationMode('style')} 
              className={`flex-1 px-6 py-4 text-base font-semibold transition-all relative ${
                generationMode === 'style' 
                  ? isDark ? 'text-white bg-slate-800/50' : 'text-slate-900 bg-slate-50'
                  : isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <NewStyleIcon className="w-5 h-5" />
                Style Generator
              </span>
              {generationMode === 'style' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"></div>
              )}
            </button>
            <button 
              onClick={() => setGenerationMode('image')} 
              className={`flex-1 px-6 py-4 text-base font-semibold transition-all relative ${
                generationMode === 'image' 
                  ? isDark ? 'text-white bg-slate-800/50' : 'text-slate-900 bg-slate-50'
                  : isDark ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="flex items-center justify-center gap-2">
                <ImageTextIcon className="w-5 h-5" />
                Image Variation
              </span>
              {generationMode === 'image' && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500"></div>
              )}
            </button>
          </div>
        </div>
        
        {/* Content Area */}
        <div className="p-6">
          {generationMode === 'text' && renderTextToImage()}
          {generationMode === 'style' && renderStyleToAsset()}
          {generationMode === 'image' && renderImageToImage()}
        </div>
      </div>

      {/* Generated Images Gallery */}
      <div className={`backdrop-blur-sm rounded-xl shadow-lg p-6 ${styles.card.base}`}>
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isDark ? 'bg-indigo-600/20' : 'bg-indigo-100'}`}>
              <SparklesDiamondIcon className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
            </div>
            <div>
              <h3 className={`text-xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Generated Images</h3>
              <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{generatedImages.length} {generatedImages.length === 1 ? 'image' : 'images'} created</p>
            </div>
          </div>
          {generatedImages.length > 0 && (
            <button
              onClick={() => {
                if (window.confirm(`Are you sure you want to clear all ${generatedImages.length} generated images?`)) {
                  generatedImages.forEach(img => onImageDelete(img.id));
                }
              }}
              className={`text-sm font-medium transition-colors ${isDark ? 'text-slate-400 hover:text-red-400' : 'text-slate-600 hover:text-red-600'}`}
            >
              Clear All
            </button>
          )}
        </div>
        
        {generatedImages.length === 0 ? (
          <div className="text-center py-16">
            <div className={`w-20 h-20 mx-auto mb-4 rounded-full flex items-center justify-center ${isDark ? 'bg-slate-700/30' : 'bg-slate-200'}`}>
              <SparklesDiamondIcon className={`w-10 h-10 ${isDark ? 'text-slate-500' : 'text-slate-400'}`} />
            </div>
            <p className={`text-lg font-medium mb-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>No images generated yet</p>
            <p className={`text-sm ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>Create your first AI-generated image above</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {generatedImages.map((image) => (
              <div key={image.id} className={`rounded-lg overflow-hidden transition-all group ${isDark ? 'bg-slate-900/50 border border-slate-700/50 hover:border-slate-600' : 'bg-white border border-slate-300 hover:border-slate-400 hover:shadow-md'}`}>
                {/* Image Container */}
                <div
                  className={`aspect-square flex items-center justify-center cursor-pointer relative ${isDark ? 'bg-slate-900/80' : 'bg-slate-100'}`}
                  onClick={() => image.status === 'complete' && image.base64 && handleOpenExpanded(image)}
                >
                  {image.status === 'processing' ? (
                    <div className="flex flex-col items-center gap-3">
                      <div className="animate-spin rounded-full h-10 w-10 border-3 border-indigo-500 border-t-transparent"></div>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Generating...</p>
                    </div>
                  ) : image.status === 'error' ? (
                    <div className="text-center text-red-400 p-4">
                      <div className={`w-12 h-12 mx-auto mb-2 rounded-full flex items-center justify-center ${isDark ? 'bg-red-500/10' : 'bg-red-50'}`}>
                        <WarningIcon className="w-6 h-6" />
                      </div>
                      <p className="text-xs">{image.error}</p>
                    </div>
                  ) : image.base64 ? (
                    <>
                      <img src={`data:image/png;base64,${image.base64}`} alt={image.prompt} className="w-full h-full object-cover" />
                      
                      {/* Hover Overlay */}
                      <div className={`absolute inset-0 bg-gradient-to-t opacity-0 group-hover:opacity-100 transition-all duration-200 ${isDark ? 'from-black/80 via-black/20' : 'from-white/90 via-white/40'} to-transparent`}>
                        {/* Action Buttons */}
                        <div className="absolute top-3 right-3 flex gap-2">
                          <button
                            title="Download"
                            onClick={(e) => { e.stopPropagation(); handleDownloadImage(image); }}
                            className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all shadow-lg backdrop-blur-sm ${isDark ? 'bg-slate-800/90 hover:bg-slate-700 border border-slate-600/50 text-slate-200' : 'bg-white/90 hover:bg-white border border-slate-300 text-slate-700'}`}
                          >
                            <DownloadIcon className="w-4 h-4" />
                          </button>
                          <button
                            title="Edit with AI"
                            onClick={(e) => { e.stopPropagation(); onEditWithAI(image); }}
                            className="w-9 h-9 rounded-lg bg-indigo-600/90 hover:bg-indigo-600 border border-indigo-500/50 text-white flex items-center justify-center transition-all shadow-lg backdrop-blur-sm"
                          >
                            <PaintBrushIcon className="w-4 h-4" />
                          </button>
                        </div>
                        
                        {/* Expand Hint */}
                        <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
                          <div className={`px-3 py-1.5 text-xs font-medium rounded-full backdrop-blur-sm flex items-center gap-2 ${isDark ? 'text-white bg-slate-900/90 border border-slate-600/50' : 'text-slate-900 bg-white/90 border border-slate-300'}`}>
                            <SearchIcon className="w-3 h-3" />
                            Click to expand
                          </div>
                        </div>
                      </div>
                      
                      {/* Source Indicator Badge */}
                      {image.sourceImage ? (
                        <div className={`absolute top-3 left-3 flex items-center gap-2 backdrop-blur-sm px-2 py-1 rounded-full ${isDark ? 'bg-slate-900/90 border border-slate-600/50' : 'bg-white/90 border border-slate-300'}`} title="From source image">
                          <img src={`data:image/png;base64,${image.sourceImage}`} alt="source" className={`w-5 h-5 rounded-full object-cover border ${isDark ? 'border-slate-600' : 'border-slate-300'}`} />
                          <span className={`text-xs font-medium pr-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Variation</span>
                        </div>
                      ) : image.styleReference && (
                        <div className={`absolute top-3 left-3 flex items-center gap-2 backdrop-blur-sm px-2 py-1 rounded-full ${isDark ? 'bg-slate-900/90 border border-slate-600/50' : 'bg-white/90 border border-slate-300'}`} title="From style reference">
                          <img src={`data:image/png;base64,${image.styleReference}`} alt="style" className={`w-5 h-5 rounded-full object-cover border ${isDark ? 'border-slate-600' : 'border-slate-300'}`} />
                          <span className={`text-xs font-medium pr-1 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Style</span>
                        </div>
                      )}
                    </>
                  ) : null}
                </div>

                {/* Image Info */}
                <div className="p-4 space-y-2">
                  <h4 className={`text-sm font-semibold line-clamp-1 ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                    {image.object || 'Generated Image'}
                  </h4>
                  <p className={`text-xs line-clamp-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    {image.prompt}
                  </p>
                  <div className={`flex items-center gap-2 text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                    <span>{new Date(image.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expanded Image Modal */}
      {expandedImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          {/* Backdrop */}
          <div className={`absolute inset-0 backdrop-blur-sm ${isDark ? 'bg-black/80' : 'bg-black/50'}`} onClick={handleCloseExpanded}></div>
          
          {/* Modal */}
          <div className={`relative z-10 w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col ${isDark ? 'bg-slate-900 border border-slate-700/50' : 'bg-white border border-slate-300'}`}>
            {/* Header */}
            <div className={`flex items-center justify-between px-6 py-4 border-b backdrop-blur-sm ${isDark ? 'border-slate-700/50 bg-slate-900/50' : 'border-slate-300 bg-slate-50/50'}`}>
              <div className="flex-1 min-w-0">
                <h3 className={`text-lg font-semibold truncate ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                  {expandedImage.object || 'Generated Image'}
                </h3>
                <p className={`text-sm truncate mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{expandedImage.prompt}</p>
              </div>
              <button 
                onClick={handleCloseExpanded} 
                className={`flex-shrink-0 ml-4 px-4 py-2 text-sm font-medium rounded-lg border transition-all ${isDark ? 'text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border-slate-600/50' : 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border-slate-300'}`}
              >
                Close
              </button>
            </div>

            {/* Content Grid */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
              {/* Left: Image Preview */}
              <div className={`relative flex items-center justify-center p-8 ${isDark ? 'bg-slate-950/50' : 'bg-slate-100'}`}>
                <img 
                  src={`data:image/png;base64,${expandedImage.base64}`} 
                  alt={expandedImage.prompt} 
                  className="max-h-full max-w-full object-contain rounded-lg shadow-2xl" 
                />
              </div>

              {/* Right: Metadata & Actions */}
              <div className={`flex flex-col border-l max-h-[calc(90vh-5rem)] ${isDark ? 'border-slate-700/50 bg-slate-900/30' : 'border-slate-300 bg-slate-50/30'}`}>
                {/* Metadata Header */}
                <div className={`px-6 py-4 border-b ${isDark ? 'border-slate-700/50' : 'border-slate-300'}`}>
                  {!expandedImageMetadata && !isGeneratingMetadata && !metadataError && (
                    <div className={`flex items-center gap-3 text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isDark ? 'bg-slate-700/30' : 'bg-slate-200'}`}>
                        <ClipboardDocumentIcon className="w-4 h-4" />
                      </div>
                      <span>Generate SEO metadata for stock platforms</span>
                    </div>
                  )}
                  {metadataError && (
                    <div className={`flex items-center gap-2 text-sm text-red-400 rounded-lg p-3 ${isDark ? 'bg-red-500/10 border border-red-500/30' : 'bg-red-50 border border-red-200'}`}>
                      <WarningIcon className="w-4 h-4" />
                      {metadataError}
                    </div>
                  )}
                </div>

                {/* Metadata Content */}
                <div className="flex-1 overflow-y-auto">
                  {isGeneratingMetadata && (
                    <div className={`p-6 flex items-center gap-3 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                      <div className="animate-spin rounded-full h-5 w-5 border-2 border-indigo-400 border-t-transparent"></div>
                      <span className="text-sm">Generating metadata...</span>
                    </div>
                  )}
                  
                  {expandedImageMetadata && (
                    <div className="flex flex-col h-full">
                      {/* Tabs */}
                      <div className="px-6 pt-4 pb-3">
                        <div className={`inline-flex items-center border rounded-lg p-1 ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-100 border-slate-300'}`}>
                          <button 
                            onClick={() => setMetadataTab('details')} 
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                              metadataTab === 'details' 
                                ? 'bg-indigo-600 text-white shadow-sm' 
                                : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Details
                          </button>
                          <button 
                            onClick={() => setMetadataTab('keywords')} 
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-all ${
                              metadataTab === 'keywords' 
                                ? 'bg-indigo-600 text-white shadow-sm' 
                                : isDark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Keywords
                          </button>
                        </div>
                      </div>

                      {/* Tab Content */}
                      {metadataTab === 'details' && (
                        <div className="px-6 pb-6 space-y-4">
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <h4 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Title</h4>
                              <button 
                                onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.title)} 
                                className={`text-xs px-3 py-1 rounded-md transition-all ${isDark ? 'text-slate-400 hover:text-slate-200 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50' : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300'}`}
                              >
                                Copy
                              </button>
                            </div>
                            <p className={`text-base leading-relaxed ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>{expandedImageMetadata.title}</p>
                          </div>
                          
                          <div className="pt-2">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Description</h4>
                              <button 
                                onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.description)} 
                                className={`text-xs px-3 py-1 rounded-md transition-all ${isDark ? 'text-slate-400 hover:text-slate-200 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50' : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300'}`}
                              >
                                Copy
                              </button>
                            </div>
                            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{expandedImageMetadata.description}</p>
                          </div>
                        </div>
                      )}
                      
                      {metadataTab === 'keywords' && (
                        <div className="px-6 pb-6 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className={`text-sm font-semibold uppercase tracking-wider ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                              Keywords ({expandedImageMetadata.keywords.length})
                            </h4>
                            <button 
                              onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.keywords.join(', '))} 
                              className={`text-xs px-3 py-1 rounded-md transition-all ${isDark ? 'text-slate-400 hover:text-slate-200 bg-slate-700/30 hover:bg-slate-700/50 border border-slate-600/50' : 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300'}`}
                            >
                              Copy All
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {expandedImageMetadata.keywords.map((k, i) => (
                              <span 
                                key={`${k}-${i}`} 
                                className={`inline-flex items-center text-xs px-3 py-1 rounded-full ${isDark ? 'text-slate-200 bg-indigo-500/10 border border-indigo-500/20' : 'text-indigo-700 bg-indigo-50 border border-indigo-200'}`}
                              >
                                {k}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Modal Actions */}
                <div className={`border-t p-4 backdrop-blur-sm flex gap-3 ${isDark ? 'border-slate-700/50 bg-slate-900/50' : 'border-slate-300 bg-slate-50/50'}`}>
                  <button 
                    onClick={() => onEditWithAI(expandedImage)} 
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 transition-all shadow-md"
                  >
                    <PaintBrushIcon className="w-4 h-4" />
                    Edit with AI
                  </button>
                  <button 
                    onClick={handleGenerateMetadata} 
                    disabled={isGeneratingMetadata} 
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-white transition-all shadow-md ${isGeneratingMetadata ? isDark ? 'bg-slate-700 cursor-not-allowed' : 'bg-slate-400 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'}`}
                  >
                    <ClipboardDocumentIcon className="w-4 h-4" />
                    {isGeneratingMetadata ? 'Generating...' : 'Generate Metadata'}
                  </button>
                  <button 
                    onClick={() => handleDownloadImage(expandedImage)} 
                    className={`ml-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-all ${isDark ? 'text-slate-300 bg-slate-700/50 hover:bg-slate-700 border-slate-600/50' : 'text-slate-700 bg-slate-100 hover:bg-slate-200 border-slate-300'}`}
                  >
                    <DownloadIcon className="w-4 h-4" />
                    Download
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

