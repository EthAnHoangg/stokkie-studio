import React, { useState, useMemo, useRef } from 'react';
import type { BatchImage, EnhancedImageData } from '../../types';
import { SparklesIcon, CheckIcon, UndoIcon, RedoIcon } from '../common/icons';
import { ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../../constants';
import { ImageComparisonSlider } from '../image-processing/ImageComparisonSlider';
import { ImageUploader } from '../image-processing/ImageUploader';
import { AnalysisResultsTabs } from '../analysis/AnalysisResultsTabs';
import { InpaintingCanvas, InpaintingCanvasHandles } from '../image-processing/InpaintingCanvas';
import { WorkflowChoiceCards } from './WorkflowChoiceCards';
import { CompactGalleryHeader } from './CompactGalleryHeader';
import { runStreamingAnalysisForImage } from '../../services/analysis';
import { enhanceImage, inpaintImage } from '../../services/geminiService';
import { DEFAULT_ADJUSTMENTS } from '../../constants';

interface ImageWorkspaceProps {
  batch: BatchImage[];
  selectedImageId: string | null;
  isDark: boolean;
  isUploading: boolean;
  isProcessingBatch: boolean;
  isEnhancing: boolean;
  isApplyingInpainting: boolean;
  anyActionInProgress: boolean;
  onImageUpload: (files: File[]) => Promise<void>;
  onAddMoreImages: (files: File[]) => Promise<void>;
  onAnalyzeRemaining: () => Promise<void>;
  onReset: () => void;
  onImageSelect: (id: string) => void;
  onImageRemove: (id: string) => void;
  onBatchImageUpdate: (id: string, updates: Partial<BatchImage>) => void;
  setIsUploading: (loading: boolean) => void;
  setIsEnhancing: (loading: boolean) => void;
  setIsApplyingInpainting: (loading: boolean) => void;
  setError: (error: string | null) => void;
}

export const ImageWorkspace: React.FC<ImageWorkspaceProps> = ({
  batch,
  selectedImageId,
  isDark,
  isUploading,
  isProcessingBatch,
  isEnhancing,
  isApplyingInpainting,
  anyActionInProgress,
  onImageUpload,
  onAddMoreImages,
  onAnalyzeRemaining,
  onReset,
  onImageSelect,
  onImageRemove,
  onBatchImageUpdate,
  setIsUploading,
  setIsEnhancing,
  setIsApplyingInpainting,
  setError,
}) => {
  // Local mode states
  const [isInpaintingMode, setIsInpaintingMode] = useState(false);
  const [isAnalysisMode, setIsAnalysisMode] = useState(false);
  const [isAIEditingMode, setIsAIEditingMode] = useState(false);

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

  const isWorkspaceLoading = (selectedImage?.status === 'processing' && !isProcessingBatch) || isEnhancing || isApplyingInpainting;

  const workspaceLoadingMessage = useMemo(() => {
    if (isEnhancing) return 'Applying AI enhancements...';
    if (isApplyingInpainting) return 'Applying AI inpainting...';
    if (selectedImage?.status === 'processing') return 'Analyzing image...';
    return '';
  }, [isEnhancing, isApplyingInpainting, selectedImage?.status]);

  const sliderOriginalUrl = useMemo(() => {
    if (!selectedImage) return '';
    if (selectedImage.historyIndex <= 0) {
      return selectedImage.file.previewUrl;
    }
    const previousState = selectedImage.history[selectedImage.historyIndex - 1];
    return `data:${selectedImage.file.mimeType};base64,${previousState.base64}`;
  }, [selectedImage]);

  // Mode management functions
  const resetAllModes = () => {
    setIsInpaintingMode(false);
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
          (updates) => onBatchImageUpdate(selectedImage.id, updates)
        );
      } catch (err) {
        console.error(`Analysis failed for ${selectedImage.id}:`, err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during analysis.';

        let userFriendlyError = errorMessage;
        if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ||
          errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') ||
          errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
          errorMessage.includes('blocked at prompt level') || errorMessage.includes('OTHER')) {
          userFriendlyError = '🚫 Content Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material. Please review your image and ensure it meets commercial stock photography guidelines.';
        }

        onBatchImageUpdate(selectedImage.id, { status: 'error', error: userFriendlyError });
      }
    }
  };

  const handleReAnalysis = async () => {
    if (!selectedImage) return;
    setIsAnalysisMode(true);

    try {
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
        (updates) => onBatchImageUpdate(selectedImage.id, updates)
      );
    } catch (err) {
      console.error(`Re-analysis failed for ${selectedImage.id}:`, err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during re-analysis.';

      let userFriendlyError = errorMessage;
      if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ||
        errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') ||
        errorMessage.includes('safety') || errorMessage.includes('SAFETY') ||
        errorMessage.includes('blocked at prompt level') || errorMessage.includes('OTHER')) {
        userFriendlyError = '🚫 Content Re-Analysis Restricted: This image contains content that cannot be automatically analyzed due to platform safety policies. This may include sensitive, copyrighted, or inappropriate material.';
      }

      onBatchImageUpdate(selectedImage.id, { status: 'error', error: userFriendlyError });
    }
  };

  const handleStartAIEditing = () => {
    resetAllModes();
    setIsAIEditingMode(true);
  };

  const handleBackToChoices = () => {
    resetAllModes();
  };

  const handleHistoryUpdate = (image: BatchImage, result: Omit<EnhancedImageData, 'adjustments'>) => {
    const newHistoryEntry: EnhancedImageData = { ...result, adjustments: { ...DEFAULT_ADJUSTMENTS } };
    const newHistory = image.history.slice(0, image.historyIndex + 1);
    newHistory.push(newHistoryEntry);
    onBatchImageUpdate(image.id, { history: newHistory, historyIndex: newHistory.length - 1 });
  };

  const handleEnhancement = async () => {
    if (!selectedImage) return;
    setIsEnhancing(true);
    setError(null);
    try {
      const sourceBase64 = currentEnhancedData ? currentEnhancedData.base64 : selectedImage.file.base64;
      const result = await enhanceImage(sourceBase64, selectedImage.file.mimeType, selectedImage.enhancementPrompt);
      handleHistoryUpdate(selectedImage, result);
    } catch (err) {
      console.error(err);
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred.';

      if (errorMessage.includes('Unsupported MIME type')) {
        const mimeMatch = errorMessage.match(/Unsupported MIME type: (.+?)[\"']/);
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

  const handleSaveChanges = () => {
    if (!selectedImage) return;

    try {
      const imageToSave = currentEnhancedData
        ? `data:${selectedImage.file.mimeType};base64,${currentEnhancedData.base64}`
        : selectedImage.file.previewUrl;

      const link = document.createElement('a');
      link.href = imageToSave;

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

      setError(`✅ Image saved as "${filename}"`);
      setTimeout(() => setError(null), 3000);
    } catch (err) {
      console.error('Save failed:', err);
      setError('Failed to save image. Please try again.');
    }
  };

  const handleUndo = () => {
    if (!canUndo || !selectedImage) return;
    onBatchImageUpdate(selectedImage.id, { historyIndex: selectedImage.historyIndex - 1 });
  };

  const handleRedo = () => {
    if (!canRedo || !selectedImage) return;
    onBatchImageUpdate(selectedImage.id, { historyIndex: selectedImage.historyIndex + 1 });
  };

  const handlePromptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedImageId) return;
    onBatchImageUpdate(selectedImageId, { enhancementPrompt: e.target.value });
  };

  // Empty State: Show integrated uploader within workspace layout
  if (batch.length === 0) {
    return (
      <div className="w-full h-full flex items-center justify-center p-6 animate-fade-in">
        <div className="w-full max-w-6xl transform transition-all duration-500 ease-out">
          {/* Workspace Header - Empty State */}
          <div className="text-center mb-10 animate-slide-down">
            <h1 className={`text-4xl font-bold mb-3 transition-colors duration-300 bg-gradient-to-r ${isDark ? 'from-indigo-400 via-purple-400 to-pink-400' : 'from-indigo-600 via-purple-600 to-pink-600'} bg-clip-text text-transparent`}>
              Image Workspace
            </h1>
            <p className={`text-lg transition-colors duration-300 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Analyze, enhance, and optimize your stock photography with AI
            </p>
          </div>

          {/* Integrated Uploader with fade-in animation */}
          <div className="animate-fade-in-up">
            <ImageUploader
              onImageUpload={onImageUpload}
              setIsLoading={setIsUploading}
              setError={setError}
            />
          </div>
        </div>
      </div>
    );
  }

  // If no selected image, return null
  if (!selectedImage) {
    return null;
  }

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className={`relative z-10 backdrop-blur-lg border rounded-2xl shadow-lg overflow-hidden transition-all duration-500 ease-out ${isDark ? 'bg-slate-900/40 border-slate-700/50' : 'bg-white border-slate-200'}`}>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
            {/* LEFT PANEL: Sticky Image Preview with Header */}
            <div className={`lg:sticky lg:top-0 lg:self-start lg:max-h-screen lg:overflow-y-auto border-b lg:border-b-0 lg:border-r ${isDark ? 'border-slate-700/50' : 'border-slate-200'}`}>
              {/* Compact Header with Gallery Dropdown */}
              <div className={`sticky top-0 z-50 backdrop-blur-lg border-b ${isDark ? 'bg-slate-900/60 border-slate-700/50' : 'bg-white/90 border-slate-200'}`}>
                <div className="px-6 py-4">
                  <CompactGalleryHeader
                    batch={batch}
                    selectedImageId={selectedImageId}
                    isDark={isDark}
                    anyActionInProgress={anyActionInProgress}
                    onImageSelect={(id) => {
                      onImageSelect(id);
                      resetAllModes();
                    }}
                    onImageRemove={onImageRemove}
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
                          await onAddMoreImages(validFiles);
                        } catch (err) {
                          setError('Failed to add images.');
                          console.error(err);
                        } finally {
                          setIsUploading(false);
                        }
                      }
                    }}
                    onAnalyzeRemaining={onAnalyzeRemaining}
                    onReset={onReset}
                  />
                </div>
              </div>

              <div className="p-6 space-y-5">
                <div className={`p-4 rounded-xl ${isDark ? 'bg-slate-800/30' : 'bg-slate-50'}`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${isDark ? 'bg-indigo-500/10' : 'bg-indigo-50'}`}>
                      <svg className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className={`text-sm font-semibold mb-1 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
                        {currentEnhancedData ? 'Image Comparison' : 'Preview'}
                      </h3>
                      <p className={`text-xs truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`} title={selectedImage.file.file.name}>
                        {selectedImage.file.file.name}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Image Preview with Loading Overlay */}
                <div className="relative">
                  {currentEnhancedData ? (
                    <ImageComparisonSlider
                      originalImageUrl={sliderOriginalUrl}
                      enhancedImageUrl={currentEnhancedData.base64}
                      mimeType={selectedImage.file.mimeType}
                      adjustments={currentEnhancedData.adjustments}
                    />
                  ) : (
                    <div className={`rounded-xl overflow-hidden border shadow-lg ${isDark ? 'bg-slate-800/50 border-slate-700/50' : 'bg-slate-50 border-slate-200'}`}>
                      <div className="aspect-video flex items-center justify-center p-4">
                        <img src={selectedImage.file.previewUrl} alt="Selected Image" className="max-w-full max-h-full object-contain rounded-lg" />
                      </div>
                    </div>
                  )}

                  {/* Loading Overlay - Shows on top of preview */}
                  {isWorkspaceLoading && (
                    <div className={`absolute inset-0 rounded-xl flex items-center justify-center backdrop-blur-md ${isDark ? 'bg-slate-900/90' : 'bg-white/90'} animate-fade-in`}>
                      <div className="text-center p-6">
                        <div className={`w-16 h-16 border-4 border-t-indigo-500 rounded-full animate-spin mx-auto mb-4 ${isDark ? 'border-slate-700' : 'border-slate-300'}`}></div>
                        <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                          {workspaceLoadingMessage}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* RIGHT PANEL: Scrollable Content */}
            <div className="p-6 lg:max-h-screen lg:overflow-y-auto">
              <div className="space-y-6">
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
                    {/* Compact Action Bar */}
                    <div className={`flex items-center justify-between gap-3 p-4 rounded-xl border ${isDark ? 'bg-slate-800/30 border-slate-700/50' : 'bg-slate-50 border-slate-200'}`}>
                      <button
                        onClick={handleBackToChoices}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${isDark ? 'text-slate-400 hover:text-slate-300 hover:bg-slate-700/50' : 'text-slate-600 hover:text-slate-700 hover:bg-slate-100'}`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        <span className="text-sm font-medium">Back</span>
                      </button>

                      {selectedImage.status === 'complete' && (
                        <div className="flex items-center gap-2">
                          {currentEnhancedData && (
                            <button
                              onClick={handleReAnalysis}
                              className={`group flex items-center gap-2 px-3 py-2 rounded-lg transition-all border text-sm font-medium ${isDark ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-400' : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'}`}
                              title="Re-analyze the enhanced version"
                            >
                              <svg className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                              Re-analyze
                            </button>
                          )}
                          <button
                            onClick={handleStartAIEditing}
                            className={`group flex items-center gap-2 px-4 py-2 rounded-lg transition-all text-sm font-medium ${isDark ? 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white' : 'bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-600 hover:to-purple-600 text-white'}`}
                          >
                            <SparklesIcon className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                            Enhance Image
                          </button>
                        </div>
                      )}
                    </div>

                    {selectedImage.status === 'processing' && (
                      <div className={`rounded-2xl border p-8 ${isDark ? 'bg-slate-800/30 border-slate-700/50' : 'bg-slate-50 border-slate-200'}`}>
                        <div className="text-center mb-6">
                          <div className={`w-16 h-16 border-4 border-t-sky-500 rounded-full animate-spin mx-auto mb-4 ${isDark ? 'border-slate-700' : 'border-slate-300'}`}></div>
                          <h4 className={`text-lg font-semibold mb-2 ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>Analyzing your image...</h4>
                          <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>This may take a few moments</p>
                        </div>

                        {/* Streaming Progress Indicators */}
                        <div className="max-w-md mx-auto space-y-3">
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
                    {/* Compact Action Bar */}
                    <div className={`flex items-center justify-between gap-3 p-4 rounded-xl border ${isDark ? 'bg-slate-800/30 border-slate-700/50' : 'bg-slate-50 border-slate-200'}`}>
                      <button
                        onClick={handleBackToChoices}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all ${isDark ? 'text-slate-400 hover:text-slate-300 hover:bg-slate-700/50' : 'text-slate-600 hover:text-slate-700 hover:bg-slate-100'}`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        <span className="text-sm font-medium">Back</span>
                      </button>
                      <div className="flex items-center gap-2">
                        <SparklesIcon className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                        <span className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>AI Enhancement</span>
                      </div>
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
                                onBatchImageUpdate(selectedImage.id, { enhancementPrompt: 'Enhance lighting and color balance based on the analysis feedback' });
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
                              : "e.g., 'Make the sky more dramatic', 'Remove background objects', 'Enhance lighting'"}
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
                              <UndoIcon className="w-5 h-5" />
                            </button>
                            <div className={`w-px h-6 ${isDark ? 'bg-slate-600/50' : 'bg-slate-300'}`}></div>
                            <button onClick={handleRedo} disabled={!canRedo || anyActionInProgress} className={`p-2.5 transition-all disabled:cursor-not-allowed ${isDark ? 'text-slate-300 hover:bg-slate-700/50 disabled:text-slate-600' : 'text-slate-700 hover:bg-slate-100 disabled:text-slate-400'}`} title="Redo (Ctrl+Y)">
                              <RedoIcon className="w-5 h-5" />
                            </button>
                          </div>

                          {/* Enhanced Main Action */}
                          <button
                            onClick={handleEnhancement}
                            className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-cyan-500 text-white font-semibold px-6 py-3 rounded-lg shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 hover:from-blue-700 hover:to-cyan-600 transition-all disabled:from-slate-700 disabled:to-slate-800 disabled:text-slate-400 disabled:shadow-none disabled:cursor-not-allowed disabled:opacity-60 group"
                            disabled={anyActionInProgress || !selectedImage.enhancementPrompt}
                            title={currentEnhancedData ? "Enhance current version further" : "Create first enhancement"}
                          >
                            <SparklesIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
                            <span>{currentEnhancedData ? "Enhance Further" : "AI Enhance"}</span>
                          </button>

                          {/* Enhanced Save */}
                          <button
                            onClick={handleSaveChanges}
                            className="flex items-center justify-center gap-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white font-semibold px-5 py-3 rounded-lg shadow-lg shadow-green-500/30 hover:shadow-xl hover:shadow-green-500/40 hover:from-green-700 hover:to-emerald-700 transition-all disabled:from-slate-600 disabled:to-slate-700 disabled:cursor-not-allowed group"
                            disabled={anyActionInProgress}
                            title={currentEnhancedData ? "Save the enhanced version" : "Save the original image"}
                          >
                            <CheckIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
                          </button>
                        </div>

                        {/* Enhanced Secondary Actions */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {/* Enhanced Re-analyze */}
                          {currentEnhancedData && (
                            <button
                              onClick={handleReAnalysis}
                              className="flex items-center gap-2 bg-gradient-to-r from-teal-600/20 to-cyan-600/20 hover:from-teal-600/30 hover:to-cyan-600/30 text-teal-300 font-medium px-4 py-2 rounded-lg border border-teal-500/30 transition-all disabled:opacity-50 shadow-sm hover:shadow-md"
                              disabled={anyActionInProgress}
                              title="Get new analysis of enhanced image"
                            >
                              <SparklesIcon className="w-4 h-4" />
                              <span>Re-analyze</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Analysis Results - Now inside right panel */}
                {(selectedImage.feedback || selectedImage.metadata || selectedImage.editorialInfo) && (
                  <AnalysisResultsTabs
                    image={selectedImage}
                    isDark={isDark}
                    onEnhance={() => {
                      handleStartAIEditing();
                    }}
                    onExportMetadata={() => {
                      if (!selectedImage.metadata) return;
                      const data = `Title: ${selectedImage.metadata.title}\n\nDescription: ${selectedImage.metadata.description}\n\nKeywords: ${selectedImage.metadata.keywords.join(', ')}`;
                      const blob = new Blob([data], { type: 'text/plain' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `${selectedImage.file.file.name.split('.')[0]}_metadata.txt`;
                      document.body.appendChild(link);
                      link.click();
                      document.body.removeChild(link);
                      URL.revokeObjectURL(url);
                    }}
                  />
                )}
              </div>
            </div>
          </div>
      </div>
    </div>
  );
};
