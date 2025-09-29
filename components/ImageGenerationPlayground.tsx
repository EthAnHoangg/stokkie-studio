import React, { useState, useCallback, useEffect } from 'react';
import { GeneratedImage, GenerationParams, ImageFile, StyleAnalysis, ImageMetadata } from '../types';
import { NUMBER_OF_IMAGES_OPTIONS, EXAMPLE_PROMPTS, DEFAULT_ASPECT_RATIOS, DEFAULT_QUALITY_OPTIONS, DEFAULT_STYLE_OPTIONS, MAX_IMAGE_BYTES } from '../constants';
import { fileToBase64, safeDownloadBase64Png } from '../utils';
import { generateImageFromText, analyzeImageStyle, createMasterPromptForAssetGeneration, generateImageVariation, suggestRelatedObjects, generateMetadata, enhancePrompt } from '../services/geminiService';
import { WandSparklesIcon, ResetIcon, ClipboardDocumentIcon, ChevronDownIcon, NewStyleIcon, ImageTextIcon } from './icons';

// helpers centralized in utils.ts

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

      // Run analysis and suggestions in parallel
      const descriptionPromise = analyzeImageStyle(base64, file.type);
      const suggestionsPromise = suggestRelatedObjects(base64, file.type);

      const [description, suggestions] = await Promise.all([descriptionPromise, suggestionsPromise]);
      
      const masterPrompt = await createMasterPromptForAssetGeneration(description);
      
      setStyleAnalysis({ description, masterPrompt, suggestions });
      // Keep panel collapsed by default after analysis completes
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
    setAssetInput(''); // Clear input after starting

    let errorSet = false;

    const generationPromises = newAssetPlaceholders.map(placeholder =>
      generateImageFromText({
        prompt: placeholder.prompt,
        aspectRatio: '1:1',
        numberOfImages: 1, // Generate one image per object
      })
      .then(results => {
        onImageUpdate(placeholder.id, { base64: results[0], status: 'complete' });
      })
      .catch(err => {
        const errorMessage = err instanceof Error ? err.message : 'Failed to generate asset.';
        // FIX: Replaced undefined 'error' variable with a local flag 'errorSet' to ensure
        // the global error is set only once for the first error in a batch operation.
        if (!errorSet) {
          setError(errorMessage); // Show first error for the batch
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
    // Keyboard shortcuts for modal actions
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
      // Normalize safety filter messaging similar to App.tsx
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
        <label className="block text-sm font-medium text-slate-300 mb-1">Number of Images</label>
        <div className="flex gap-1 bg-black/20 border border-slate-700/80 rounded-md p-1">
            {(NUMBER_OF_IMAGES_OPTIONS).map((num) =>
                <button
                    key={num}
                    onClick={() => setNumberOfImages(num)}
                    disabled={anyProcessRunning}
                    className={`flex-1 px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                        numberOfImages === num
                            ? 'bg-violet-600 text-white shadow-md'
                            : 'bg-transparent text-slate-300 hover:bg-white/10'
                    }`}
                >
                    {num}
                </button>
            )}
        </div>
    </div>
  );

  const renderTextToImage = () => (
    <div className="space-y-4">
      <div>
        <label htmlFor="prompt" className="block text-sm font-medium text-sky-400 mb-2">
          Describe the image you want to create:
        </label>
        <div className="relative">
          <textarea
            id="prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., A photorealistic image of a red panda playing a tiny banjo in a forest..."
            rows={3}
            className="w-full pr-28 px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 resize-none"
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
            className="absolute right-2 top-2 h-8 px-3 rounded-md text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/20 border border-slate-600/60"
            disabled={anyProcessRunning || isEnhancingTextPrompt || !prompt.trim()}
            title="Enhance prompt"
          >{isEnhancingTextPrompt ? 'Enhancing…' : '✨ Enhance'}</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Param selects... */}
        <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Style</label>
              <select
                value={generationParams.style}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, style: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={anyProcessRunning}
              >
                {DEFAULT_STYLE_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Aspect Ratio</label>
              <select
                value={generationParams.aspectRatio}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, aspectRatio: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={anyProcessRunning}
              >
                {DEFAULT_ASPECT_RATIOS.map((r) => (
                  <option key={r} value={r}>{r === '1:1' ? 'Square (1:1)' : r === '16:9' ? 'Landscape (16:9)' : r === '9:16' ? 'Portrait (9:16)' : 'Standard (4:3)'}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1">Quality</label>
              <select
                value={generationParams.quality}
                onChange={(e) => setGenerationParams(prev => ({ ...prev, quality: e.target.value }))}
                className="w-full px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50"
                disabled={anyProcessRunning}
              >
                {DEFAULT_QUALITY_OPTIONS.map((q) => (
                  <option key={q} value={q}>
                    {q === 'high' ? 'High Quality' : q === 'standard' ? 'Standard' : 'Fast Generation'}
                  </option>
                ))}
              </select>
            </div>
            <NumberOfImagesSelector />
      </div>
      <button
        onClick={handleGenerateFromText} disabled={anyProcessRunning || !prompt.trim()}
        className="w-full bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold px-6 py-3 rounded-md shadow-md shadow-violet-500/20 hover:shadow-lg hover:shadow-violet-500/40 hover:from-violet-700 hover:to-purple-700 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed"
      >
        {isGenerating ? "Generating..." : `Generate ${numberOfImages > 1 ? `${numberOfImages} Images` : 'Image'}`}
      </button>
      <div className="mt-4">
          <h3 className="text-sm font-medium text-slate-300 mb-2">Example prompts to try:</h3>
          <div className="flex flex-wrap gap-2">
            {examplePrompts.map((p, i) => <button key={i} onClick={() => setPrompt(p)} disabled={anyProcessRunning} className="text-xs bg-white/10 hover:bg-white/20 text-slate-300 px-3 py-1 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed border border-slate-600/60">{p}</button>)}
          </div>
      </div>
    </div>
  );

  const renderStyleToAsset = () => {
    const objectCount = assetInput.trim() ? assetInput.trim().split('\n').filter(Boolean).length : 0;
    
    return !referenceImage ? (
        <div className="flex flex-col items-center justify-center bg-black/25 border border-slate-600/60 rounded-xl p-12 text-center transition-all duration-300 hover:border-slate-500/80 hover:bg-black/35 hover:shadow-xl hover:shadow-teal-500/10">
            <NewStyleIcon className="w-16 h-16 text-teal-400 mb-4 drop-shadow-lg" />
            <h2 className="text-xl font-bold text-slate-100 mb-2">Upload a Style Reference Image</h2>
            <p className="text-slate-400 mb-2">The AI will analyze its style to generate new assets.</p>
            <p className="text-slate-500 text-sm mb-6">You can also paste an image from your clipboard.</p>
            <label htmlFor="asset-file-upload" className="cursor-pointer bg-gradient-to-r from-teal-600 to-green-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-teal-500/25 hover:from-teal-700 hover:to-green-600 hover:shadow-teal-500/40 transition-all duration-300 transform hover:scale-105">
                Select Image
            </label>
            <input id="asset-file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files && handleStyleImageUpload(e.target.files[0])} />
        </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Reference */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-slate-100">Style Reference</h3>
            <button onClick={resetStyleGenerator} disabled={anyProcessRunning} className="flex items-center gap-2 text-sm bg-white/10 text-slate-300 font-semibold py-1 px-3 rounded-md hover:bg-white/20 transition-colors border border-slate-700 disabled:opacity-50"><ResetIcon className="w-4 h-4"/> New Style</button>
          </div>
          <img src={referenceImage.previewUrl} alt="Style Reference" className="w-full aspect-square object-cover rounded-lg border-2 border-slate-700" />
        </div>
        {/* Right: Generation + Analysis */}
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Generate New Asset(s)</h3>
             <div className="flex flex-col gap-2">
                <label htmlFor="asset-object" className="block text-sm font-medium text-sky-400">
                    What asset(s) do you want to create? (one per line)
                </label>
                <textarea
                    id="asset-object"
                    value={assetInput}
                    onChange={(e) => setAssetInput(e.target.value)}
                    placeholder="a treasure chest&#10;a health potion&#10;a shield"
                    rows={4}
                    className="w-full bg-black/30 border border-slate-600 rounded-md px-4 py-3 text-slate-200 focus:ring-2 focus:ring-teal-500 focus:border-teal-500 outline-none placeholder-slate-500 resize-none"
                    disabled={anyProcessRunning || !styleAnalysis}
                />
            </div>
             {styleAnalysis?.suggestions && styleAnalysis.suggestions.length > 0 && !isAnalyzing && (
              <div className="pt-2">
                <h4 className="text-sm font-medium text-slate-300 mb-2">💡 Suggestions:</h4>
                <div className="flex flex-wrap gap-2">
                  {styleAnalysis.suggestions.map((suggestion, i) => (
                    <button
                      key={i}
                      onClick={() => setAssetInput(prev => prev ? `${prev}\n${suggestion}`.trim() : suggestion)}
                      disabled={anyProcessRunning}
                      className="text-xs bg-teal-500/10 hover:bg-teal-500/20 text-teal-200 px-3 py-1.5 rounded-full transition-all disabled:opacity-50 disabled:cursor-not-allowed border border-teal-500/20"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <button
                onClick={handleGenerateAsset}
                disabled={anyProcessRunning || !assetInput.trim() || !styleAnalysis}
                className="w-full bg-gradient-to-r from-teal-600 to-green-500 text-white font-semibold px-6 py-3 rounded-md shadow-md shadow-teal-500/20 hover:shadow-lg hover:shadow-teal-500/40 hover:from-teal-700 hover:to-green-600 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed"
            >
                {isGenerating ? 'Generating...' : `Generate ${objectCount > 1 ? `${objectCount} Assets` : 'Asset'}`}
            </button>

            {/* Analysis Panel moved directly under generation block */}
            <div className="bg-black/30 rounded-lg border border-slate-700">
              <button 
                onClick={() => setIsAnalysisExpanded(!isAnalysisExpanded)}
                className="w-full flex justify-between items-center p-4 disabled:cursor-not-allowed"
                disabled={isAnalyzing || !styleAnalysis}
              >
                <h4 className="text-md font-semibold text-teal-300">AI Style Analysis</h4>
                {!isAnalyzing && styleAnalysis && (
                  <ChevronDownIcon className={`w-5 h-5 text-slate-400 transition-transform duration-300 ${isAnalysisExpanded ? 'rotate-180' : ''}`} />
                )}
              </button>

              {isAnalyzing ? (
                <div className="p-4 border-t border-slate-700 flex items-center gap-3">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-teal-400"></div>
                  <p className="text-sm text-slate-400">Analyzing style...</p>
                </div>
              ) : (
                styleAnalysis && (
                  <div className={`transition-all duration-500 ease-in-out overflow-hidden ${isAnalysisExpanded ? 'max-h-96' : 'max-h-0'}`}>
                    <div className="p-4 pt-0">
                      <div className="border-t border-slate-700 pt-4">
                        <p className="text-sm text-slate-300 leading-relaxed">{styleAnalysis.description}</p>
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>
        </div>
      </div>
    )
  };

  const renderImageToImage = () => (
    !sourceImage ? (
        <div className="flex flex-col items-center justify-center bg-black/25 border border-slate-600/60 rounded-xl p-12 text-center transition-all duration-300 hover:border-slate-500/80 hover:bg-black/35 hover:shadow-xl hover:shadow-amber-500/10">
            <ImageTextIcon className="w-16 h-16 text-amber-400 mb-4 drop-shadow-lg" />
            <h2 className="text-xl font-bold text-slate-100 mb-2">Upload a Source Image</h2>
            <p className="text-slate-400 mb-2">The AI will re-imagine this image based on your text prompt.</p>
            <p className="text-slate-500 text-sm mb-6">You can also paste an image from your clipboard.</p>
            <label htmlFor="source-file-upload" className="cursor-pointer bg-gradient-to-r from-amber-600 to-orange-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-amber-500/25 hover:from-amber-700 hover:to-orange-600 hover:shadow-amber-500/40 transition-all duration-300 transform hover:scale-105">
                Select Image
            </label>
            <input id="source-file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" onChange={(e) => e.target.files && handleSourceImageUpload(e.target.files[0])} />
        </div>
    ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Source Image */}
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-slate-100">Source Image</h3>
            <button onClick={resetVariationGenerator} disabled={anyProcessRunning} className="flex items-center gap-2 text-sm bg-white/10 text-slate-300 font-semibold py-1 px-3 rounded-md hover:bg-white/20 transition-colors border border-slate-700 disabled:opacity-50"><ResetIcon className="w-4 h-4"/> New Image</button>
          </div>
          <img src={sourceImage.previewUrl} alt="Source for variation" className="w-full aspect-square object-cover rounded-lg border-2 border-slate-700" />
        </div>
        {/* Right: Generation */}
        <div className="space-y-4">
            <h3 className="text-lg font-semibold text-slate-100">Describe the Variation</h3>
            <div className="flex flex-col gap-2">
                <label htmlFor="variation-prompt" className="block text-sm font-medium text-sky-400">
                    How do you want to transform the image?
                </label>
              <div className="relative">
                <textarea
                    id="variation-prompt" value={variationPrompt} onChange={(e) => setVariationPrompt(e.target.value)}
                    placeholder="e.g., Turn this into a cyberpunk city at night, raining, with neon lights."
                    rows={4}
                    className="w-full pr-28 px-3 py-2 bg-black/20 border border-slate-700/80 rounded-md text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50 resize-none"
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
                  className="absolute right-2 top-2 h-8 px-3 rounded-md text-xs font-semibold text-slate-200 bg-white/10 hover:bg-white/20 border border-slate-600/60"
                  disabled={anyProcessRunning || isEnhancingVariationPrompt || !variationPrompt.trim()}
                  title="Enhance prompt"
                >{isEnhancingVariationPrompt ? 'Enhancing…' : '✨ Enhance'}</button>
              </div>
            </div>
            <NumberOfImagesSelector />
            <button
                onClick={handleGenerateVariation}
                disabled={anyProcessRunning || !variationPrompt.trim()}
                className="w-full bg-gradient-to-r from-amber-600 to-orange-500 text-white font-semibold px-6 py-3 rounded-md shadow-md shadow-amber-500/20 hover:shadow-lg hover:shadow-amber-500/40 hover:from-amber-700 hover:to-orange-600 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed"
            >
                {isGenerating ? 'Generating...' : `Generate ${numberOfImages > 1 ? `${numberOfImages} Variations` : 'Variation'}`}
            </button>
        </div>
      </div>
    )
  );


  return (
    <div className="w-full max-w-7xl mx-auto space-y-6">
      <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 shadow-xl shadow-black/20">
        <div className="flex border-b border-slate-700 mb-4">
            <button onClick={() => setGenerationMode('text')} className={`px-4 py-2 text-lg font-semibold transition-colors ${generationMode === 'text' ? 'text-violet-300 border-b-2 border-violet-400' : 'text-slate-400 hover:text-slate-200'}`}>
                From Text
            </button>
            <button onClick={() => setGenerationMode('style')} className={`px-4 py-2 text-lg font-semibold transition-colors flex items-center gap-2 ${generationMode === 'style' ? 'text-teal-300 border-b-2 border-teal-400' : 'text-slate-400 hover:text-slate-200'}`}>
                <NewStyleIcon className="w-5 h-5" /> From Style
            </button>
             <button onClick={() => setGenerationMode('image')} className={`px-4 py-2 text-lg font-semibold transition-colors flex items-center gap-2 ${generationMode === 'image' ? 'text-amber-300 border-b-2 border-amber-400' : 'text-slate-400 hover:text-slate-200'}`}>
                <ImageTextIcon className="w-5 h-5" /> From Image + Text
            </button>
        </div>
        {generationMode === 'text' ? renderTextToImage() : generationMode === 'style' ? renderStyleToAsset() : renderImageToImage()}
      </div>

      <div className="bg-black/20 backdrop-blur-lg border border-slate-700/80 rounded-2xl p-6 shadow-xl shadow-black/20">
        <h3 className="text-xl font-bold text-slate-100 mb-4">Generated Images ({generatedImages.length})</h3>
        {generatedImages.length === 0 ? (
          <div className="text-center py-12 text-slate-400"><p>Your generated images will appear here.</p></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {generatedImages.map((image) => (
              <div key={image.id} className="bg-black/30 border border-slate-700/80 rounded-lg overflow-hidden backdrop-blur-sm relative group">
                <div
                  className="aspect-square bg-black/40 flex items-center justify-center cursor-zoom-in outline-none"
                  tabIndex={0}
                  onClick={() => image.status === 'complete' && image.base64 && handleOpenExpanded(image)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && image.status === 'complete' && image.base64) {
                      handleOpenExpanded(image);
                    }
                  }}
                >
                  {image.status === 'processing' ? (
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-violet-500"></div>
                  ) : image.status === 'error' ? (
                    <div className="text-center text-red-400 p-4"><div className="text-3xl mb-2">❌</div><p className="text-sm">{image.error}</p></div>
                  ) : image.base64 ? (
                    <img src={`data:image/png;base64,${image.base64}`} alt={image.prompt} className="w-full h-full object-cover" />
                  ) : null}
                  {image.status === 'complete' && image.base64 && (
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors">
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-2 py-1 text-[11px] font-medium text-white/90 bg-black/50 rounded-full border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity">Click to expand</div>
                      <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          title="Download"
                          onClick={(e) => { e.stopPropagation(); handleDownloadImage(image); }}
                          className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/60 border border-white/10 text-slate-200 text-sm flex items-center justify-center"
                        >⬇️</button>
                        <button
                          title="Edit"
                          onClick={(e) => { e.stopPropagation(); onEditWithAI(image); }}
                          className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/60 border border-white/10 text-slate-200 text-sm flex items-center justify-center"
                        >🎨</button>
                        <button
                          title="Expand"
                          onClick={(e) => { e.stopPropagation(); handleOpenExpanded(image); }}
                          className="w-8 h-8 rounded-full bg-black/50 hover:bg-black/60 border border-white/10 text-slate-200 text-sm flex items-center justify-center"
                        >🔍</button>
                      </div>
                    </div>
                  )}
                </div>
                 {image.sourceImage ? (
                    <div className="absolute top-2 left-2 z-10 flex items-center gap-2 bg-black/60 backdrop-blur-sm p-1 pr-2 rounded-full border border-slate-600" title="Generated from a source image">
                        <img src={`data:image/png;base64,${image.sourceImage}`} alt="source" className="w-6 h-6 rounded-full object-cover" />
                        <ClipboardDocumentIcon className="w-3 h-3 text-amber-300" />
                    </div>
                ) : image.styleReference && (
                    <div className="absolute top-2 left-2 z-10 flex items-center gap-2 bg-black/60 backdrop-blur-sm p-1 pr-2 rounded-full border border-slate-600" title="Generated from a style reference">
                      <img src={`data:image/png;base64,${image.styleReference}`} alt="style ref" className="w-6 h-6 rounded-full object-cover" />
                      <WandSparklesIcon className="w-3 h-3 text-teal-300" />
                    </div>
                )}
                <div className="p-4">
                  <p className="text-sm text-slate-200 mb-2 line-clamp-2 font-semibold">
                    {image.sourceImage ? "Image Variation" : image.object ? image.object : "From Text Prompt"}
                  </p>
                  <p className="text-xs text-slate-400 mb-3 line-clamp-2">
                    {image.sourceImage ? image.prompt : image.object ? `Style-based generation of "${image.object}"` : image.prompt}
                  </p>
                  {false && image.status === 'complete' && image.base64}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      {expandedImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/70" onClick={handleCloseExpanded}></div>
          <div className="relative z-10 w-[90vw] max-w-5xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-700">
              <div>
                <p className="text-slate-200 text-sm font-semibold">{expandedImage.object ? expandedImage.object : (expandedImage.sourceImage ? 'Image Variation' : 'From Text Prompt')}</p>
                <p className="text-slate-400 text-xs line-clamp-1">{expandedImage.prompt}</p>
              </div>
              <button onClick={handleCloseExpanded} className="text-slate-300 hover:text-white text-sm bg-white/10 hover:bg-white/20 px-3 py-1.5 rounded-md border border-slate-600">Close</button>
            </div>
            <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-0 overflow-hidden">
              <div className="relative bg-black/40 flex items-center justify-center p-4">
                <img src={`data:image/png;base64,${expandedImage.base64}`} alt={expandedImage.prompt} className="max-h-full max-w-full object-contain rounded" />
              </div>
              <div className="flex flex-col border-l border-slate-700 max-h-[60vh] md:max-h-none">
                <div className="p-4 border-b border-slate-700">
                  {!expandedImageMetadata && !isGeneratingMetadata && !metadataError && (
                    <div className="text-sm text-slate-400">Generate metadata to get a title, description, and keywords.</div>
                  )}
                  {metadataError && (
                    <div className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded p-2">{metadataError}</div>
                  )}
                </div>
                <div className="p-0 overflow-auto flex-1 flex flex-col">
                  {isGeneratingMetadata && (
                    <div className="p-4 flex items-center gap-3 text-slate-300 text-sm"><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-sky-400"></div>Generating metadata...</div>
                  )}
                  {expandedImageMetadata && (
                    <div className="flex-1 flex flex-col">
                      <div className="px-4 pt-3">
                        <div className="inline-flex items-center bg-black/30 border border-slate-700 rounded-lg p-1">
                          <button onClick={() => setMetadataTab('details')} className={`px-3 py-1.5 text-xs rounded-md ${metadataTab === 'details' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'}`}>Details</button>
                          <button onClick={() => setMetadataTab('keywords')} className={`px-3 py-1.5 text-xs rounded-md ${metadataTab === 'keywords' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'}`}>Keywords</button>
                        </div>
                      </div>
                      {metadataTab === 'details' && (
                        <div className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-slate-200 text-sm font-semibold">Title</h4>
                            <button onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.title)} className="text-xs text-slate-300 bg-white/10 hover:bg-white/20 border border-slate-600 px-2 py-1 rounded">Copy</button>
                          </div>
                          <p className="text-slate-300 text-sm">{expandedImageMetadata.title}</p>
                          <div className="flex items-center justify-between pt-2">
                            <h4 className="text-slate-200 text-sm font-semibold">Description</h4>
                            <button onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.description)} className="text-xs text-slate-300 bg-white/10 hover:bg-white/20 border border-slate-600 px-2 py-1 rounded">Copy</button>
                          </div>
                          <p className="text-slate-300 text-sm leading-relaxed">{expandedImageMetadata.description}</p>
                        </div>
                      )}
                      {metadataTab === 'keywords' && (
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between">
                            <h4 className="text-slate-200 text-sm font-semibold">Keywords</h4>
                            <button onClick={() => expandedImageMetadata && handleCopyText(expandedImageMetadata.keywords.join(', '))} className="text-xs text-slate-300 bg-white/10 hover:bg-white/20 border border-slate-600 px-2 py-1 rounded">Copy All</button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {expandedImageMetadata.keywords.map((k, i) => (
                              <span key={`${k}-${i}`} className="text-[11px] text-slate-200 bg-white/5 border border-slate-600/60 px-2 py-1 rounded-full">{k}</span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="sticky bottom-0 bg-slate-900 border-t border-slate-700 p-3 flex gap-2">
                  <button onClick={() => onEditWithAI(expandedImage)} className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-semibold text-slate-200 bg-gradient-to-r from-violet-600/70 to-fuchsia-600/70 hover:from-violet-600 hover:to-fuchsia-600 border border-violet-500/40 shadow-md shadow-violet-900/30">🎨 Edit</button>
                  <button onClick={handleGenerateMetadata} disabled={isGeneratingMetadata} className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-semibold text-white bg-sky-600/90 hover:bg-sky-600 disabled:bg-slate-600">{isGeneratingMetadata ? 'Generating…' : '📝 Generate Metadata'}</button>
                  <button onClick={() => handleDownloadImage(expandedImage)} className="ml-auto inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-slate-600/60">⬇️ Download</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
