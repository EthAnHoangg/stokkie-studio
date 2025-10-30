import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { ImageFile, ImageMetadata, EnhancedImageData, EditorialInfo, BatchImage, ColorAdjustments, GeneratedImage, AppMode, QASession } from './types';
import { enhanceImage, inpaintImage } from './services/geminiService';
import { runStreamingAnalysisForImage } from './services/analysis';
// ImageGenerationPlayground removed; generation moved into Canvas
import { QASupport } from './components/support/QASupport';
import { CreativeCanvas } from './components/canvas/CreativeCanvas';
import { UploadIcon, SparklesIcon, CheckIcon, ResetIcon, WarningIcon, PhotoIcon, PaletteIcon, UserIcon, PaintBrushIcon, UndoIcon, RedoIcon, QuestionMarkCircleIcon, BrandLogoIcon } from './components/common/icons';
import { DEFAULT_ADJUSTMENTS, ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from './constants';
import { fileToBase64 } from './utils';
import { LoadingOverlay } from './components/common/LoadingOverlay';
import { WorkspaceLoader as WorkspaceLoaderComp } from './components/common/WorkspaceLoader';
import { ImageComparisonSlider } from './components/image-processing/ImageComparisonSlider';
import { ImageUploader } from './components/image-processing/ImageUploader';
import { MetadataDisplay } from './components/analysis/MetadataDisplay';
import { FeedbackDisplay } from './components/analysis/FeedbackDisplay';
import { EditorialInfoDisplay as EditorialInfoDisplayComp } from './components/analysis/EditorialInfoDisplay';
import { InpaintingCanvas, InpaintingCanvasHandles } from './components/image-processing/InpaintingCanvas';
import { Dashboard } from './components/dashboard/Dashboard';
import { ColorAdjustmentPanel } from './components/image-processing/ColorAdjustmentPanel';
import { PresetPanel } from './components/image-processing/PresetPanel';
import { ImageBatchGallery } from './components/upload/ImageBatchGallery';
import { WorkflowChoiceCards } from './components/upload/WorkflowChoiceCards';
import { useTheme } from './contexts/ThemeContext';
import { getComponentStyles } from './constants/design-system';

// --- Sub-components ---

const WorkspaceLoader: React.FC<{ message: string }> = ({ message }) => (
    <WorkspaceLoaderComp message={message} />
);

interface EditorialInfoDisplayProps {
    info: EditorialInfo | null;
    isDark?: boolean;
}
const EditorialInfoDisplay: React.FC<EditorialInfoDisplayProps> = ({ info, isDark }) => (
    <EditorialInfoDisplayComp info={info} isDark={isDark} />
);

// moved to components/InpaintingCanvas


// --- Main App Component ---

// moved to services/analysis

export default function App() {
  // Theme
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const styles = getComponentStyles(theme);
  
  // App Mode State
  const [appMode, setAppMode] = useState<AppMode>('dashboard' as AppMode);
  
  // Upload Mode State
  const [batch, setBatch] = useState<BatchImage[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  
  // Generation Mode State
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  
  // QA Support State - persisted across tab switches
  const [qaSessions, setQaSessions] = useState<QASession[]>([]);
  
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
  
  // Sidebar hover state
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  
  // Header state
  const [credits, setCredits] = useState(0.99); // User credits
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  const inpaintingCanvasRef = useRef<InpaintingCanvasHandles>(null);
  
  // Auto-dismiss global error messages after a short delay
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(timer);
  }, [error]);
  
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
    return (
      <>
        {/* Dashboard - Keep mounted to preserve state */}
        <div style={{ display: appMode === 'dashboard' ? 'block' : 'none' }}>
          <Dashboard batch={batch} generatedImages={generatedImages} onNavigate={(m) => setAppMode(m as AppMode)} />
        </div>
        
        {/* Canvas - Keep mounted to preserve imageData in React state */}
        <div style={{ display: appMode === 'canvas' ? 'block' : 'none', width: '100%', height: '100%' }}>
          <CreativeCanvas onError={setError} />
        </div>
        
        {/* Upload/Other modes - render conditionally as before */}
        {appMode === 'upload' && (
          batch.length === 0 ? (
            <ImageUploader onImageUpload={handleImageUpload} setIsLoading={setIsUploading} setError={setError} />
          ) : (
            // Upload/Enhance main workspace UI
            <div className="flex flex-col gap-8">
            <ImageBatchGallery
              batch={batch}
              selectedImageId={selectedImageId}
              isDark={isDark}
              onImageSelect={(id) => { setSelectedImageId(id); resetAllModes(); }}
              onImageRemove={removeImage}
              onAddMore={async (files) => {
                if (!files) return;
                const fileArray = Array.from(files);
                if (fileArray.length > 0) {
                  const supportedMimeTypes = ACCEPT_IMAGE_MIME_TYPES;
                  const validFiles: File[] = [];
                  const errors: string[] = [];

                  fileArray.forEach((file: File) => {
                    if (!file.type.startsWith('image/')) {
                      errors.push(`${file.name}: Not an image file`);
                      return;
                    }
                    if (!supportedMimeTypes.includes(file.type.toLowerCase())) {
                      errors.push(`${file.name}: Unsupported format (${file.type}). Please use JPEG, PNG, GIF, or WebP.`);
                      return;
                    }
                    if (file.size > MAX_IMAGE_BYTES) {
                      errors.push(`${file.name}: File too large (${(file.size / 1024 / 1024).toFixed(1)}MB). Maximum size is ${Math.round(MAX_IMAGE_BYTES / (1024 * 1024))}MB.`);
                      return;
                    }
                    validFiles.push(file);
                  });

                  if (errors.length > 0) {
                    setError(`Upload Issues:\n${errors.join('\n')}`);
                    return;
                  }

                  if (validFiles.length === 0) {
                    setError('No valid image files selected. Please use JPEG, PNG, GIF, or WebP formats.');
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
                  }
                }
              }}
            />

            <div className="flex flex-wrap justify-center items-center gap-4">
                <button
                    onClick={handleAnalyzeRemaining}
                    className="group flex items-center gap-3 bg-gradient-to-r from-violet-600 to-purple-600 text-white font-semibold py-3.5 px-8 rounded-xl shadow-lg shadow-violet-500/25 hover:from-violet-700 hover:to-purple-700 hover:shadow-xl hover:shadow-violet-500/30 hover:scale-[1.02] transform transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:scale-100 disabled:hover:shadow-lg"
                    disabled={anyActionInProgress || batch.every(img => img.status !== 'idle')}
                >
                    <SparklesIcon className="w-5 h-5 group-hover:rotate-12 transition-transform"/>
                    <span>Analyze Remaining</span>
                </button>
                <button
                    onClick={reset}
                    className={`group flex items-center gap-2 font-semibold py-3.5 px-8 rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed border shadow-sm hover:shadow-md ${isDark ? 'bg-slate-800/50 text-slate-300 hover:bg-slate-700/50 border-slate-700 hover:border-slate-600' : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-300 hover:border-slate-400'}`}
                    disabled={anyActionInProgress}
                >
                    <ResetIcon className="w-5 h-5 group-hover:rotate-180 transition-transform duration-500"/>
                    <span>Start Over</span>
                </button>
            </div>

            {selectedImage && (
              <>
                <div className={`backdrop-blur-lg border rounded-2xl p-8 flex flex-col items-center gap-8 shadow-lg ${isDark ? 'bg-slate-900/40 border-slate-700/50' : 'bg-white border-slate-200'}`}>
                    { isWorkspaceLoading ? (
                        <WorkspaceLoader message={workspaceLoadingMessage} />
                    ) : (
                        <div className="w-full flex flex-col items-center gap-6">
                            {currentEnhancedData ? (
                                <ImageComparisonSlider 
                                    originalImageUrl={sliderOriginalUrl}
                                    enhancedImageUrl={currentEnhancedData.base64}
                                    mimeType={selectedImage.file.mimeType}
                                    adjustments={currentEnhancedData.adjustments}
                                />
                            ) : (
                                <div className="w-full">
                                    <div className={`rounded-2xl overflow-hidden border shadow-xl ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-50 border-slate-200'}`}>
                                        <div className={`px-6 py-4 border-b ${isDark ? 'bg-slate-800/80 border-slate-700/50' : 'bg-white border-slate-200'}`}>
                                            <h3 className={`text-lg font-semibold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Selected Image</h3>
                                            <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>{selectedImage.file.file.name}</p>
                                        </div>
                                        <div className={`w-full aspect-video flex items-center justify-center p-4 ${isDark ? 'bg-slate-900/50' : 'bg-white'}`}>
                                            <img src={selectedImage.file.previewUrl} alt="Selected Image" className="max-w-full max-h-full object-contain rounded-lg" />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step-by-Step Workflow */}
                                <div className="w-full max-w-4xl flex flex-col items-center gap-6">
                                
                                {/* Step 1: Choose Your Path (Default State) */}
                                {!isAnalysisMode && !isAIEditingMode && (
                                    <WorkflowChoiceCards
                                        isDark={isDark}
                                        anyActionInProgress={anyActionInProgress}
                                        onStartAnalysis={handleStartAnalysis}
                                        onStartAIEditing={handleStartAIEditing}
                                    />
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
                                                        → Enhance Image
                                                    </button>
                                                )}
                                                <button
                                                    onClick={handleBackToChoices}
                                                    className={`font-semibold px-4 py-2 rounded-md transition-colors border ${isDark ? 'bg-white/10 text-slate-300 hover:bg-white/20 border-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'}`}
                                                >
                                                    ← Back to Options
                                                </button>
                                            </div>
                                        </div>
                                        
                                        {selectedImage.status === 'processing' && (
                                            <div className="text-center py-8">
                                                <div className={`w-12 h-12 border-4 border-t-blue-500 rounded-full animate-spin mx-auto mb-4 ${isDark ? 'border-slate-700' : 'border-slate-300'}`}></div>
                                                <p className={`mb-4 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>Analyzing your image...</p>

                                                {/* Streaming Progress Indicators */}
                                                <div className="max-w-md mx-auto space-y-3 text-left">
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.feedback ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{selectedImage.feedback ? '✅ Content Analysis Complete' : '🔄 Analyzing content...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.metadata ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{selectedImage.metadata ? '✅ Metadata Generated' : '🔄 Generating metadata...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.editorialInfo ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{selectedImage.editorialInfo ? '✅ Editorial Analysis Complete' : '🔄 Analyzing editorial info...'}</span>
                                                    </div>
                                                    <div className="flex items-center space-x-3">
                                                        <div className={`w-4 h-4 rounded-full flex-shrink-0 ${selectedImage.enhancementPrompt ? 'bg-green-400' : 'bg-blue-400 animate-pulse'}`}></div>
                                                        <span className={`text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>{selectedImage.enhancementPrompt ? '✅ Enhancement Suggestions Ready' : '🔄 Generating suggestions...'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* AI Editing Mode */}
                                {isAIEditingMode && (
                                    <div className="w-full space-y-5">
                                    {isColorAdjustmentMode ? (
                                            <div className="w-full space-y-5">
                                                {/* Enhanced Color Adjustment Header */}
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/30">
                                                            <PaletteIcon className="w-5 h-5 text-white" />
                                                        </div>
                                                        <div>
                                                            <h3 className={`text-xl font-bold ${isDark ? 'text-amber-300' : 'text-amber-600'}`}>Color & Tone Playground</h3>
                                                            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Fine-tune your image aesthetics</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => setIsColorAdjustmentMode(false)}
                                                        className={`flex items-center gap-2 font-medium px-4 py-2 rounded-lg transition-all border ${isDark ? 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border-slate-600/50' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'}`}
                                                    >
                                                        ← Back to AI Tools
                                                    </button>
                                                </div>
                                                
                                                <div className="space-y-5">
                                                    <PresetPanel onApply={handlePresetApply} disabled={anyActionInProgress} isDark={isDark} />
                                                    <div className={`backdrop-blur-sm rounded-xl border p-6 shadow-xl ${isDark ? 'bg-gradient-to-br from-slate-800/80 to-slate-900/80 border-slate-700/50' : 'bg-gradient-to-br from-white to-slate-50 border-slate-300'}`}>
                                                        <ColorAdjustmentPanel adjustments={currentEnhancedData?.adjustments || DEFAULT_ADJUSTMENTS} onAdjustmentChange={handleAdjustmentChange} disabled={anyActionInProgress} isDark={isDark} />
                                                    </div>
                                            </div>
                                        </div>
                                    ) : (
                                            <div className="w-full space-y-5">
                                                {/* Enhanced Main Editing Header */}
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
                                                            <SparklesIcon className="w-5 h-5 text-white" />
                                                        </div>
                                                        <div>
                                                            <h3 className={`text-xl font-bold ${isDark ? 'text-indigo-300' : 'text-indigo-600'}`}>AI Enhancement & Color Tools</h3>
                                                            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Optimize and fine-tune your images</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={handleBackToChoices}
                                                        className={`flex items-center gap-2 font-medium px-4 py-2 rounded-lg transition-all border ${isDark ? 'bg-slate-800/50 hover:bg-slate-700/50 text-slate-300 border-slate-600/50' : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'}`}
                                                    >
                                                        ← Back to Options
                                                    </button>
                                                </div>
                                                
                                                {/* Enhanced AI Suggestion Card */}
                                                {selectedImage.feedback && selectedImage.enhancementPrompt === '' && (
                                                    <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 rounded-xl p-4 shadow-lg">
                                                        <div className="flex items-start gap-3">
                                                            <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                                                                <span className="text-lg">💡</span>
                                                            </div>
                                                            <div className="flex-1">
                                                                <h4 className="text-emerald-300 font-semibold mb-1">Smart Suggestion Available</h4>
                                                                <p className="text-sm text-emerald-200/70 mb-3">Based on the analysis, we recommend optimizing lighting and color balance</p>
                                                                <button
                                                                    onClick={() => {
                                                                        updateBatchImage(selectedImage.id, { enhancementPrompt: 'Enhance lighting and color balance based on the analysis feedback' });
                                                                    }}
                                                                    className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-medium px-4 py-2 rounded-lg transition-all shadow-md shadow-emerald-500/20 hover:shadow-lg"
                                                                >
                                                                    <SparklesIcon className="w-4 h-4" />
                                                                    Use AI Suggestion
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                <div className={`backdrop-blur-sm rounded-xl border overflow-hidden shadow-xl ${isDark ? 'bg-gradient-to-br from-slate-800/80 to-slate-900/80 border-slate-700/50' : 'bg-gradient-to-br from-white to-slate-50 border-slate-300'}`}>
                                                    <div className="p-5 space-y-4">
                                                        {/* Enhanced Info Banner */}
                                                        {!currentEnhancedData && (
                                                            <div className="bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border border-blue-500/20 rounded-lg p-3">
                                                                <div className="flex items-start gap-3">
                                                                    <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                                                                        <SparklesIcon className="w-4 h-4 text-blue-400" />
                                                                    </div>
                                                                    <div>
                                                                        <p className="font-semibold text-blue-300 text-sm">Sequential Enhancement Mode</p>
                                                                        <p className="text-xs text-blue-200/70 mt-0.5">Each enhancement builds on the current version. Stack multiple enhancements for iterative improvements!</p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}
                                                    
                                                        {/* Enhanced Prompt Input */}
                                                        <div>
                                                            <label htmlFor="enhancement-prompt" className="flex items-center gap-2 text-sm font-semibold text-indigo-300 mb-2">
                                                                <SparklesIcon className="w-4 h-4" />
                                                                Describe Your Enhancement
                                                                {currentEnhancedData && <span className="text-xs text-cyan-400 font-normal bg-cyan-500/10 px-2 py-0.5 rounded-full border border-cyan-500/20">(builds on current version)</span>}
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
                                                                className={`w-full border-2 rounded-lg px-4 py-3 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all ${isDark ? 'bg-slate-900/50 border-slate-600/50 text-slate-200 placeholder-slate-500' : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400'}`} 
                                                                disabled={anyActionInProgress} 
                                                            />
                                                        </div>
                                                        {/* Enhanced History Badge */}
                                                        {selectedImage.history.length > 0 && (
                                                            <div className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-lg p-3">
                                                                <div className="flex items-center justify-between">
                                                                    <div className="flex items-center gap-2 text-sm text-indigo-300">
                                                                        <SparklesIcon className="w-4 h-4" />
                                                                        <span className="font-medium">
                                                                            Enhancement #{selectedImage.historyIndex + 1} 
                                                                            {selectedImage.history.length > 1 && ` of ${selectedImage.history.length}`}
                                                                        </span>
                                                                    </div>
                                                                    {currentEnhancedData && (
                                                                        <span className="text-xs bg-green-500/10 text-green-400 px-2 py-1 rounded-full border border-green-500/20">✓ Ready for next</span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        )}
                                                        
                                                        {/* Enhanced Primary Actions */}
                                                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                                                            {/* Enhanced Undo/Redo */}
                                                            <div className={`flex items-center border rounded-lg overflow-hidden ${isDark ? 'bg-slate-900/50 border-slate-600/50' : 'bg-white border-slate-300'}`}>
                                                                <button onClick={handleUndo} disabled={!canUndo || anyActionInProgress} className={`p-2.5 transition-all disabled:cursor-not-allowed ${isDark ? 'text-slate-300 hover:bg-slate-700/50 disabled:text-slate-600' : 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400'}`} title="Undo (Ctrl+Z)">
                                                                    <UndoIcon className="w-5 h-5"/>
                                                                </button>
                                                                <div className={`w-px h-6 ${isDark ? 'bg-slate-600/50' : 'bg-slate-300'}`}></div>
                                                                <button onClick={handleRedo} disabled={!canRedo || anyActionInProgress} className={`p-2.5 transition-all disabled:cursor-not-allowed ${isDark ? 'text-slate-300 hover:bg-slate-700/50 disabled:text-slate-600' : 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400'}`} title="Redo (Ctrl+Y)">
                                                                    <RedoIcon className="w-5 h-5"/>
                                                                </button>
                                                            </div>
                                                            
                                                            {/* Enhanced Main Action */}
                                                            <button 
                                                                onClick={handleEnhancement} 
                                                                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:from-blue-700 hover:to-cyan-600 transition-all disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed disabled:opacity-60 group" 
                                                                disabled={anyActionInProgress || !selectedImage.enhancementPrompt}
                                                                title={currentEnhancedData ? "Enhance current version further" : "Create first enhancement"}
                                                            >
                                                                <SparklesIcon className="w-5 h-5 group-hover:scale-110 transition-transform"/> 
                                                                <span>{currentEnhancedData ? "Enhance Further" : "AI Enhance"}</span>
                                                            </button>

                                                            {/* Enhanced Save */}
                                                            <button 
                                                                onClick={handleSaveChanges}
                                                                className="flex items-center justify-center gap-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold px-5 py-3 rounded-lg shadow-lg shadow-green-500/30 hover:shadow-xl hover:shadow-green-500/40 hover:from-green-700 hover:to-emerald-700 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed group" 
                                                                disabled={anyActionInProgress}
                                                                title={currentEnhancedData ? "Save the enhanced version" : "Save the original image"}
                                                            >
                                                                <CheckIcon className="w-5 h-5 group-hover:scale-110 transition-transform"/>
                                                            </button>
                                                        </div>

                                                        {/* Enhanced Secondary Actions */}
                                                        <div className="flex flex-wrap items-center gap-2 pt-1">
                                                            {/* Enhanced Color Adjustment */}
                                                            {(currentEnhancedData || selectedImage.historyIndex === -1) && (
                                                                <button 
                                                                    onClick={handleStartColorAdjustment}
                                                                    className="flex items-center gap-2 bg-gradient-to-r from-amber-600/20 to-orange-600/20 hover:from-amber-600/30 hover:to-orange-600/30 text-amber-300 font-medium px-4 py-2 rounded-lg border border-amber-500/30 transition-all disabled:opacity-50 shadow-sm hover:shadow-md" 
                                                                    disabled={anyActionInProgress}
                                                                    title="Fine-tune colors and tones"
                                                                >
                                                                    <PaletteIcon className="w-4 h-4"/> 
                                                                    <span>Adjust Colors</span>
                                                                </button>
                                                            )}
                                                            
                                                            {/* Enhanced Re-analyze */}
                                                            {currentEnhancedData && (
                                                                <button 
                                                                    onClick={handleReAnalysis}
                                                                    className="flex items-center gap-2 bg-gradient-to-r from-teal-600/20 to-cyan-600/20 hover:from-teal-600/30 hover:to-cyan-600/30 text-teal-300 font-medium px-4 py-2 rounded-lg border border-teal-500/30 transition-all disabled:opacity-50 shadow-sm hover:shadow-md" 
                                                                    disabled={anyActionInProgress}
                                                                    title="Get new analysis of enhanced image"
                                                                >
                                                                    <SparklesIcon className="w-4 h-4"/> 
                                                                    <span>Re-analyze</span>
                                                                </button>
                                                            )}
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
                    <div className={`backdrop-blur-lg border rounded-2xl p-8 shadow-xl ${isDark ? 'bg-slate-900/40 border-slate-700/50' : 'bg-white border-slate-200'}`}>
                        <div className="mb-6">
                            <h2 className={`text-2xl font-bold ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>Analysis Results</h2>
                            <p className={`text-sm mt-1 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Detailed insights and recommendations for your image</p>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className={`space-y-8 ${isDark ? 'lg:border-r lg:border-slate-700/50 lg:pr-8' : 'lg:border-r lg:border-slate-200 lg:pr-8'}`}>
                                <EditorialInfoDisplay info={selectedImage.editorialInfo} isDark={isDark} />
                                <FeedbackDisplay feedback={selectedImage.feedback} isDark={isDark} />
                            </div>
                            <div>
                                <MetadataDisplay metadata={selectedImage.metadata} isDark={isDark} />
                            </div>
                        </div>
                    </div>
                )}
              </>
            )}
          </div>
        )
        )}
        
        {/* Generate mode removed; generation lives in Canvas */}
        
        {/* QA mode */}
        {appMode === 'qa' && (
          <QASupport onError={setError} sessions={qaSessions} onSessionsChange={setQaSessions} />
        )}
      </>
    );
  };


  return (
    <div className={`min-h-screen antialiased flex ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
      {isGlobalLoading && <LoadingOverlay message={globalLoadingMessage} />}
      
      {/* Left Sidebar Navigation with Hover Expand - Below Header */}
      <aside 
        className={`fixed left-0 top-16 h-[calc(100vh-4rem)] backdrop-blur-xl border-r z-40 transition-all duration-300 ${
          isDark ? 'bg-slate-950/95 border-slate-700/50' : 'bg-white/95 border-slate-300'
        } ${isSidebarExpanded ? 'w-64' : 'w-16'}`}
        onMouseEnter={() => setIsSidebarExpanded(true)}
        onMouseLeave={() => setIsSidebarExpanded(false)}
      >
        <div className="flex flex-col h-full">
          {/* Navigation Items */}
          <nav className="flex-1 py-4">
            <div className="space-y-1 px-2">
              <button
                onClick={() => setAppMode('dashboard')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'dashboard'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Dashboard"
              >
                <PhotoIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0'
                }`}>
                  Dashboard
                </span>
              </button>
              
              <button
                onClick={() => setAppMode('canvas')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'canvas'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Canvas"
              >
                <PaintBrushIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0'
                }`}>
                  Canvas
                </span>
              </button>
              
              <button
                onClick={() => setAppMode('upload')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'upload'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Analyze"
              >
                <UploadIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0'
                }`}>
                  Analyze
                </span>
              </button>
              
              {/* Generate nav removed */}
              
              <button
                onClick={() => setAppMode('qa')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all ${
                  appMode === 'qa'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : isDark ? 'text-slate-300 hover:text-white hover:bg-slate-800' : 'text-slate-700 hover:text-slate-900 hover:bg-slate-200'
                }`}
                title="Support"
              >
                <QuestionMarkCircleIcon className="w-5 h-5 flex-shrink-0" />
                <span className={`transition-all duration-300 overflow-hidden whitespace-nowrap ${
                  isSidebarExpanded ? 'opacity-100 w-auto' : 'opacity-0 w-0'
                }`}>
                  Support
                </span>
              </button>
            </div>
          </nav>
        </div>
      </aside>

      {/* Top Header Bar - Full Width */}
      <header className={`fixed top-0 left-0 right-0 h-16 backdrop-blur-xl border-b z-50 ${isDark ? 'bg-slate-950/95 border-slate-700/50' : 'bg-white/95 border-slate-300'}`}>
        <div className="h-full px-6 flex items-center justify-between gap-4">
          {/* Brand Logo and Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <BrandLogoIcon className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className={`text-lg font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>VisionCraft AI</h1>
              <p className={`text-xs hidden sm:block ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Professional Stock Photography</p>
            </div>
          </div>
          
          {/* Right Side Items */}
          <div className="flex items-center gap-4">
            {/* Credits Display */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-100 border-slate-300'}`}>
              <span className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>$</span>
              <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>{credits.toFixed(2)}</span>
            </div>
            
            {/* Add Credits Button - Navigate to Billing */}
            <button
              onClick={() => {
                // TODO: Navigate to billing page when implemented
                console.log('Navigate to Billing');
              }}
              className="p-2 bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
              title="Add Credits - Go to Billing"
            >
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>
            
            {/* Pricing Link */}
            <button
              onClick={() => setShowPricingModal(true)}
              className={`text-sm font-medium transition-colors ${isDark ? 'text-slate-300 hover:text-white' : 'text-slate-700 hover:text-slate-900'}`}
            >
              Pricing
            </button>
            
            {/* Theme Switcher */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-lg transition-all ${isDark ? 'bg-slate-800/50 hover:bg-slate-700/50' : 'bg-slate-200 hover:bg-slate-300'}`}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {isDark ? (
                <svg className="w-5 h-5 text-yellow-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="12" cy="12" r="5"/>
                  <line x1="12" y1="1" x2="12" y2="3"/>
                  <line x1="12" y1="21" x2="12" y2="23"/>
                  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
                  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
                  <line x1="1" y1="12" x2="3" y2="12"/>
                  <line x1="21" y1="12" x2="23" y2="12"/>
                  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
                  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
                </svg>
              ) : (
                <svg className="w-5 h-5 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                </svg>
              )}
            </button>
            
            {/* User Profile */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-colors ${isDark ? 'bg-slate-800/50 hover:bg-slate-700/50 border-slate-700/50' : 'bg-slate-100 hover:bg-slate-200 border-slate-300'}`}
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-600 to-purple-600 flex items-center justify-center">
                  <UserIcon className="w-5 h-5 text-white" />
                </div>
                <div className="text-left hidden md:block">
                  <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>VisionCraft User</p>
                  <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>Professional</p>
                </div>
                <svg className="w-4 h-4 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 9l6 6 6-6"/>
                </svg>
              </button>
              
              {/* User Dropdown Menu */}
              {showUserMenu && (
                <>
                  <div 
                    className="fixed inset-0 z-40"
                    onClick={() => setShowUserMenu(false)}
                  />
                  <div className={`absolute right-0 top-full mt-2 w-56 rounded-lg shadow-xl overflow-hidden z-50 ${isDark ? 'bg-slate-800 border border-slate-700' : 'bg-white border border-slate-300'}`}>
                    <div className={`px-4 py-3 border-b ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
                      <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-slate-900'}`}>VisionCraft User</p>
                      <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>user@visioncraft.ai</p>
                    </div>
                    <div className="py-2">
                      <button className={`w-full px-4 py-2 text-left text-sm transition-colors flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'}`}>
                        <UserIcon className="w-4 h-4" />
                        Profile Settings
                      </button>
                      <button 
                        onClick={() => {
                          setShowUserMenu(false);
                          setShowPricingModal(true);
                        }}
                        className={`w-full px-4 py-2 text-left text-sm transition-colors flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'}`}
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                        </svg>
                        Billing & Pricing
                      </button>
                      <button className={`w-full px-4 py-2 text-left text-sm transition-colors flex items-center gap-3 ${isDark ? 'text-slate-300 hover:bg-slate-700' : 'text-slate-700 hover:bg-slate-100'}`}>
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                          <polyline points="16 17 21 12 16 7"/>
                          <line x1="21" y1="12" x2="9" y2="12"/>
                        </svg>
                        Sign Out
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area - Adjusted for sidebar and header */}
      <div className={`flex-1 transition-all duration-300 ${isSidebarExpanded ? 'ml-64' : 'ml-16'} pt-16`}>
        <main className={appMode === 'canvas' ? 'h-full w-full' : 'container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8'} style={appMode === 'canvas' ? { height: 'calc(100vh - 4rem)' } : undefined}>
        {/* Toast Notification for Errors */}
        {error && (
          <div className="fixed top-20 right-4 z-50 max-w-md animate-in slide-in-from-top-2">
            <div className="bg-red-500/10 backdrop-blur-md border border-red-500/30 rounded-lg p-4 shadow-2xl" role="alert">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0">
                  <WarningIcon className="w-5 h-5 text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-red-100">{error}</p>
                </div>
                <button
                  onClick={() => setError(null)}
                  className="flex-shrink-0 text-red-400 hover:text-red-300 transition-colors"
                  aria-label="Dismiss"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
        
        {renderContent()}
        
        {/* Footer - Only show in dashboard mode */}
        {appMode === 'dashboard' && (
          <footer className={`border-t mt-16 ${isDark ? 'border-slate-800/50' : 'border-slate-200'}`}>
            <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  © 2025 VisionCraft AI. Empowering photographers worldwide.
                </p>
                <div className={`flex items-center gap-4 text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  <a href="#" className={`transition-colors ${isDark ? 'hover:text-slate-300' : 'hover:text-slate-900'}`}>Privacy</a>
                  <a href="#" className={`transition-colors ${isDark ? 'hover:text-slate-300' : 'hover:text-slate-900'}`}>Terms</a>
                  <a href="#" className={`transition-colors ${isDark ? 'hover:text-slate-300' : 'hover:text-slate-900'}`}>Help</a>
                </div>
              </div>
            </div>
          </footer>
        )}
      </main>
      </div>
      
      {/* Pricing Modal */}
      {showPricingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div 
            className="absolute inset-0"
            onClick={() => setShowPricingModal(false)}
          />
          <div className="relative bg-gradient-to-br from-slate-900 to-slate-950 border border-slate-700 rounded-2xl shadow-2xl max-w-5xl w-full mx-4 overflow-hidden">
            {/* Modal Header */}
            <div className="px-8 py-6 border-b border-slate-700/50">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-3xl font-bold text-white mb-2">Choose Your Plan</h2>
                  <p className="text-slate-400">Select a plan that works best for you</p>
                </div>
                <button
                  onClick={() => setShowPricingModal(false)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>
            
            {/* Pricing Cards */}
            <div className="p-8 grid md:grid-cols-3 gap-6">
              {/* Starter Plan */}
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-indigo-500/50 transition-all">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-white mb-2">Starter</h3>
                  <p className="text-slate-400 text-sm">Perfect for trying out</p>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-white">$9.99</span>
                    <span className="text-slate-400">/month</span>
                  </div>
                  <p className="text-sm text-slate-500 mt-2">or $100 credits</p>
                </div>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    100 AI generations
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Basic image analysis
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Standard support
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    1080p exports
                  </li>
                </ul>
                <button 
                  onClick={() => {
                    setCredits(credits + 10);
                    setShowPricingModal(false);
                  }}
                  className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-lg transition-colors"
                >
                  Get Started
                </button>
              </div>
              
              {/* Professional Plan */}
              <div className="bg-gradient-to-br from-indigo-600/20 to-purple-600/20 border-2 border-indigo-500 rounded-xl p-6 relative">
                <div className="absolute top-4 right-4">
                  <span className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded-full">POPULAR</span>
                </div>
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-white mb-2">Professional</h3>
                  <p className="text-slate-400 text-sm">For serious creators</p>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-white">$29.99</span>
                    <span className="text-slate-400">/month</span>
                  </div>
                  <p className="text-sm text-slate-500 mt-2">or $350 credits</p>
                </div>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    500 AI generations
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Advanced AI analysis
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Priority support
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    4K exports
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Batch processing
                  </li>
                </ul>
                <button 
                  onClick={() => {
                    setCredits(credits + 35);
                    setShowPricingModal(false);
                  }}
                  className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-semibold rounded-lg transition-colors shadow-lg"
                >
                  Get Professional
                </button>
              </div>
              
              {/* Enterprise Plan */}
              <div className="bg-slate-800/50 border border-slate-700 rounded-xl p-6 hover:border-indigo-500/50 transition-all">
                <div className="mb-4">
                  <h3 className="text-xl font-bold text-white mb-2">Enterprise</h3>
                  <p className="text-slate-400 text-sm">For teams & businesses</p>
                </div>
                <div className="mb-6">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-bold text-white">$99.99</span>
                    <span className="text-slate-400">/month</span>
                  </div>
                  <p className="text-sm text-slate-500 mt-2">or $1200 credits</p>
                </div>
                <ul className="space-y-3 mb-6">
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Unlimited generations
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Enterprise AI features
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    24/7 dedicated support
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    8K+ exports
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    API access
                  </li>
                  <li className="flex items-start gap-2 text-sm text-slate-300">
                    <svg className="w-5 h-5 text-green-400 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                    Custom workflows
                  </li>
                </ul>
                <button 
                  onClick={() => {
                    setCredits(credits + 120);
                    setShowPricingModal(false);
                  }}
                  className="w-full py-3 bg-slate-700 hover:bg-slate-600 text-white font-semibold rounded-lg transition-colors"
                >
                  Contact Sales
                </button>
              </div>
            </div>
            
            {/* Footer Note */}
            <div className="px-8 py-4 border-t border-slate-700/50 bg-slate-800/30">
              <p className="text-center text-sm text-slate-400">
                All plans include access to our AI-powered image analysis and generation tools. Cancel anytime.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
