import React, { useState, useMemo, useRef } from 'react';
import type { BatchImage, EnhancedImageData, Project } from '../../types';
import { SparklesIcon, DownloadIcon, UndoIcon, RedoIcon, AnalyzeLogoIcon } from '../common/icons';
import { ACCEPT_IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } from '../../constants';
import { ImageComparisonSlider } from '../image-processing/ImageComparisonSlider';
import { ImageUploader } from '../image-processing/ImageUploader';
import { AnalysisResultsTabs } from '../analysis/AnalysisResultsTabs';
import { InpaintingCanvas, InpaintingCanvasHandles } from '../image-processing/InpaintingCanvas';
import { WorkflowChoiceCards } from './WorkflowChoiceCards';
import { CompactGalleryHeader } from './CompactGalleryHeader';
import { ProjectSelector } from './ProjectSelector';
import { runStreamingAnalysisForImage, runMetadataOnlyForImage } from '../../services/analysis';
import { enhanceImage, inpaintImage } from '../../services/geminiService';

interface ImageWorkspaceProps {
  batch: BatchImage[];
  selectedImageId: string | null;
  isDark: boolean;
  isUploading: boolean;
  isProcessingBatch: boolean;
  batchProgress: { current: number; total: number };
  globalLoadingMessage: string;
  isEnhancing: boolean;
  isApplyingInpainting: boolean;
  anyActionInProgress: boolean;
  projects: Project[];
  activeProjectId: string | null;
  onCreateProject: () => void;
  onSwitchProject: (projectId: string) => void;
  onRenameProject: (projectId: string, newName: string) => void;
  onDeleteProject: (projectId: string) => void;
  onImageUpload: (files: File[], projectName?: string) => Promise<void>;
  onAddMoreImages: (files: File[]) => Promise<void>;
  onAnalyzeRemaining: () => Promise<void>;
  onAnalyzeRemainingMetadataOnly: () => Promise<void>;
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
  batchProgress,
  globalLoadingMessage,
  isEnhancing,
  isApplyingInpainting,
  anyActionInProgress,
  projects,
  activeProjectId,
  onCreateProject,
  onSwitchProject,
  onRenameProject,
  onDeleteProject,
  onImageUpload,
  onAddMoreImages,
  onAnalyzeRemaining,
  onAnalyzeRemainingMetadataOnly,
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

  const [showComparison, setShowComparison] = useState(false);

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
      // Use data URI from base64 instead of blob URL to avoid ERR_FILE_NOT_FOUND
      return `data:${selectedImage.file.mimeType};base64,${selectedImage.file.base64}`;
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

    // Run analysis if image is idle OR if it only has metadata (upgrade from quick metadata)
    const canAnalyze = selectedImage.status === 'idle' ||
      (selectedImage.status === 'complete' && !selectedImage.feedback);

    if (canAnalyze) {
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

  const handleStartQuickMetadata = async () => {
    if (!selectedImage) return;
    resetAllModes();
    setIsAnalysisMode(true);

    if (selectedImage.status === 'idle') {
      try {
        await runMetadataOnlyForImage(
          selectedImage,
          (updates) => onBatchImageUpdate(selectedImage.id, updates)
        );
      } catch (err) {
        console.error(`Quick metadata failed for ${selectedImage.id}:`, err);
        const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during metadata generation.';

        let userFriendlyError = errorMessage;
        if (errorMessage.includes('CONTENT_BLOCKED_BY_SAFETY_FILTERS') ||
          errorMessage.includes('blocked') || errorMessage.includes('BLOCKED') ||
          errorMessage.includes('safety') || errorMessage.includes('SAFETY')) {
          userFriendlyError = '🚫 Metadata Generation Restricted: This image contains content that cannot be automatically processed due to platform safety policies.';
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

  const handleHistoryUpdate = (image: BatchImage, result: EnhancedImageData) => {
    const newHistory = image.history.slice(0, image.historyIndex + 1);
    // Add timestamp to track when enhancement was created
    const timestampedResult = { ...result, createdAt: new Date() };
    newHistory.push(timestampedResult);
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
          <div className="text-center mb-8 animate-slide-down">
            <h1 className={`text-2xl font-bold mb-2 transition-colors duration-150 ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
              Image Workspace
            </h1>
            <p className={`text-sm transition-colors duration-150 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Analyze, enhance, and optimize your stock photography with AI
            </p>
          </div>

          {/* Integrated Uploader with fade-in animation */}
          <div className="animate-fade-in-up">
            <ImageUploader
              onImageUpload={(files, projectName) => onImageUpload(files, projectName)}
              setIsLoading={setIsUploading}
              setError={setError}
            />
          </div>
        </div>
      </div>
    );
  }

  // If no selected image but we have images, auto-select the first one
  if (!selectedImage && batch.length > 0) {
    onImageSelect(batch[0].id);
    return null; // Will re-render with selection
  }

  // If truly no selected image after auto-select attempt, return null
  if (!selectedImage) {
    return null;
  }

  return (
    <div className="flex flex-col h-[calc(100vh-1rem)] animate-fade-in p-1 lg:p-2">
      <div className={`relative z-10 w-full h-full flex flex-col rounded-3xl overflow-hidden border shadow-2xl transition-all duration-300 ${isDark
        ? 'bg-slate-950/50 border-white/10 shadow-black/50 backdrop-blur-2xl'
        : 'bg-white/60 border-white/40 shadow-slate-200/50 backdrop-blur-2xl'
        }`}>
        {/* Ambient Background Gradient */}
        <div className={`absolute inset-0 pointer-events-none transition-opacity duration-500 ${isDark ? 'opacity-100' : 'opacity-60'
          }`}>
          <div className={`absolute top-0 right-0 w-[800px] h-[800px] rounded-full blur-[120px] mix-blend-screen pointer-events-none ${isDark
            ? 'bg-gradient-to-b from-indigo-500/10 via-purple-500/5 to-transparent'
            : 'bg-gradient-to-b from-indigo-400/20 via-purple-400/10 to-transparent'
            }`} />
          <div className={`absolute bottom-0 left-0 w-[600px] h-[600px] rounded-full blur-[100px] mix-blend-screen pointer-events-none ${isDark
            ? 'bg-gradient-to-t from-blue-500/10 via-cyan-500/5 to-transparent'
            : 'bg-gradient-to-t from-blue-400/20 via-cyan-400/10 to-transparent'
            }`} />
        </div>

        {/* TOP HEADER SECTION - Navigation & Global Controls */}
        <div className={`relative z-50 flex flex-col gap-4 p-4 border-b backdrop-blur-xl transition-colors duration-300 ${isDark ? 'bg-slate-900/80 border-white/10' : 'bg-white/80 border-white/40'
          }`}>
          <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4">
            {/* Project Selector */}
            <div className="flex-shrink-0">
              <ProjectSelector
                projects={projects}
                activeProjectId={activeProjectId}
                isDark={isDark}
                onCreateProject={onCreateProject}
                onSwitchProject={onSwitchProject}
                onRenameProject={onRenameProject}
                onDeleteProject={onDeleteProject}
              />
            </div>

            {/* Gallery Header - Flexible */}
            <div className="flex-1 w-full lg:w-auto min-w-0">
              <CompactGalleryHeader
                batch={batch}
                selectedImageId={selectedImageId}
                isDark={isDark}
                anyActionInProgress={anyActionInProgress}
                isProcessingBatch={isProcessingBatch}
                batchProgress={batchProgress}
                globalLoadingMessage={globalLoadingMessage}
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
                onAnalyzeRemainingMetadataOnly={onAnalyzeRemainingMetadataOnly}
                onReset={onReset}
              />
            </div>
          </div>
        </div>

        <div className="relative z-10 flex-1 grid grid-cols-1 md:grid-cols-2 gap-0 overflow-hidden">
          {/* LEFT PANEL: The Stage (Image Preview) */}
          <div className={`relative flex flex-col md:h-full overflow-hidden border-b md:border-b-0 md:border-r transition-colors duration-300 ${isDark
            ? 'bg-slate-950/60 border-white/5'
            : 'bg-slate-50/60 border-slate-200/50'
            }`}>
            {/* Main Image Area - Centered and Clean */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex items-start justify-center pt-8 lg:pt-12">
              <div className="relative w-full max-w-2xl mx-auto">
                {currentEnhancedData ? (
                  <div className={`relative rounded-2xl overflow-hidden shadow-2xl ring-1 group ${isDark ? 'ring-white/10 shadow-black/40' : 'ring-black/5 shadow-slate-300/40'
                    }`}>
                    {showComparison ? (
                      <ImageComparisonSlider
                        originalImageUrl={sliderOriginalUrl}
                        enhancedImageUrl={currentEnhancedData.base64}
                        mimeType={selectedImage.file.mimeType}
                      />
                    ) : (
                      <img
                        src={`data:${selectedImage.file.mimeType};base64,${currentEnhancedData.base64}`}
                        alt="Enhanced Result"
                        className="w-full h-auto object-contain max-h-[60vh]"
                      />
                    )}

                    {/* Comparison Toggle Button */}
                    <button
                      onClick={() => setShowComparison(!showComparison)}
                      className={`absolute bottom-4 right-4 z-20 px-4 py-2 rounded-xl font-bold text-sm backdrop-blur-md transition-all shadow-lg flex items-center gap-2 ${showComparison
                        ? (isDark ? 'bg-indigo-500 text-white shadow-indigo-500/20' : 'bg-indigo-600 text-white shadow-indigo-500/20')
                        : (isDark ? 'bg-black/50 text-white hover:bg-black/70 border border-white/10' : 'bg-white/50 text-slate-900 hover:bg-white/80 border border-white/40')
                        }`}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                      </svg>
                      {showComparison ? 'Hide Comparison' : 'Compare Original'}
                    </button>
                  </div>
                ) : (
                  <div className={`relative rounded-2xl overflow-hidden shadow-2xl ring-1 transition-all duration-300 group ${isDark
                    ? 'bg-slate-900/30 ring-white/10 shadow-black/40'
                    : 'bg-white/40 ring-black/5 shadow-slate-300/40'
                    }`}>
                    <img
                      src={`data:${selectedImage.file.mimeType};base64,${selectedImage.file.base64}`}
                      alt="Selected Image"
                      className="w-full h-auto object-contain max-h-[60vh]"
                    />
                    {/* Subtle reflection effect */}
                    <div className="absolute inset-0 bg-gradient-to-tr from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                  </div>
                )}

                {/* Loading Overlay - Floating Glass Card */}
                {isWorkspaceLoading && (
                  <div className="absolute inset-0 z-20 flex items-center justify-center backdrop-blur-sm bg-black/20 rounded-2xl animate-fade-in">
                    <div className={`px-8 py-6 rounded-2xl border shadow-2xl backdrop-blur-xl flex flex-col items-center gap-4 ${isDark
                      ? 'bg-slate-900/90 border-white/10 text-slate-200'
                      : 'bg-white/90 border-white/40 text-slate-800'
                      }`}>
                      <div className="relative w-12 h-12">
                        <div className="absolute inset-0 rounded-full border-4 border-indigo-500/30"></div>
                        <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 animate-spin"></div>
                      </div>
                      <p className="font-medium text-sm tracking-wide animate-pulse">
                        {workspaceLoadingMessage}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT PANEL: Control Center */}
          <div className={`relative flex flex-col h-full overflow-hidden transition-colors duration-300 ${isDark ? 'bg-slate-900/20' : 'bg-white/30'
            }`}>
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 lg:p-8">
              <div className="space-y-8 max-w-2xl mx-auto">
                {/* Step 1: Choose Your Path (Default State) */}
                {!isAnalysisMode && !isAIEditingMode && (
                  <WorkflowChoiceCards
                    isDark={isDark}
                    anyActionInProgress={anyActionInProgress}
                    onStartAnalysis={handleStartAnalysis}
                    onStartQuickMetadata={handleStartQuickMetadata}
                    onStartAIEditing={handleStartAIEditing}
                  />
                )}

                {/* Analysis Mode */}
                {isAnalysisMode && (
                  <div className="w-full space-y-6 animate-fade-in-up">
                    {/* Compact Action Bar */}
                    <div className={`flex items-center justify-between gap-3 p-2 pr-3 rounded-2xl border backdrop-blur-xl shadow-lg ${isDark
                      ? 'bg-slate-800/40 border-white/10'
                      : 'bg-white/60 border-white/40'
                      }`}>
                      <button
                        onClick={handleBackToChoices}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all duration-200 font-medium text-sm ${isDark
                          ? 'text-slate-400 hover:text-white hover:bg-white/10'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back
                      </button>

                      {selectedImage.status === 'complete' && (
                        <div className="flex items-center gap-2">
                          {currentEnhancedData && (
                            <button
                              onClick={handleReAnalysis}
                              className={`group flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all border text-sm font-medium ${isDark
                                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                                : 'bg-emerald-50 hover:bg-emerald-100 border-emerald-200 text-emerald-700'
                                }`}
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
                            className="group flex items-center gap-2 px-5 py-2.5 rounded-xl transition-all duration-300 text-sm font-bold shadow-lg shadow-purple-500/20 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white transform hover:scale-105"
                          >
                            <SparklesIcon className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                            Enhance Image
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Metadata-Only Notice with Upgrade Button */}
                    {selectedImage.status === 'complete' && selectedImage.metadata && !selectedImage.feedback && (
                      <div className={`rounded-2xl border p-6 backdrop-blur-md ${isDark
                        ? 'bg-blue-500/5 border-blue-500/20'
                        : 'bg-blue-50/80 border-blue-200'
                        }`}>
                        <div className="flex items-start gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg ${isDark ? 'bg-blue-500/20 text-blue-400 shadow-blue-500/10' : 'bg-blue-100 text-blue-600 shadow-blue-500/5'
                            }`}>
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-lg font-bold mb-1 ${isDark ? 'text-blue-300' : 'text-blue-900'}`}>
                              Quick Metadata Only
                            </h4>
                            <p className={`text-sm mb-5 leading-relaxed ${isDark ? 'text-blue-200/70' : 'text-blue-700'}`}>
                              This image has metadata but is missing professional feedback, editorial analysis, and enhancement suggestions.
                            </p>
                            <button
                              onClick={handleStartAnalysis}
                              disabled={anyActionInProgress}
                              className={`group flex items-center gap-2 px-5 py-3 rounded-xl transition-all border text-sm font-bold shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${isDark
                                ? 'bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white border-white/10 shadow-violet-500/20'
                                : 'bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-600 hover:to-purple-600 text-white border-transparent shadow-violet-500/20'
                                }`}
                            >
                              <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 11l5-5m0 0l5 5m-5-5v12" />
                              </svg>
                              <span>Upgrade to Full Analysis</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedImage.status === 'processing' && (
                      <div className={`rounded-3xl border p-8 backdrop-blur-xl ${isDark ? 'bg-slate-800/40 border-white/10' : 'bg-white/60 border-white/40'
                        }`}>
                        <div className="text-center mb-8">
                          <div className="relative w-16 h-16 mx-auto mb-6">
                            <div className="absolute inset-0 rounded-full border-4 border-indigo-500/20"></div>
                            <div className="absolute inset-0 rounded-full border-4 border-t-indigo-500 animate-spin"></div>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <AnalyzeLogoIcon className="w-6 h-6 text-indigo-500 animate-pulse" />
                            </div>
                          </div>
                          <h4 className={`text-xl font-bold mb-2 ${isDark ? 'text-white' : 'text-slate-900'}`}>
                            {selectedImage.metadata && !selectedImage.feedback && !selectedImage.editorialInfo
                              ? 'Generating metadata...'
                              : 'Analyzing your image...'}
                          </h4>
                          <p className={`text-sm ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                            Our AI is examining every pixel
                          </p>
                        </div>

                        {/* Streaming Progress Indicators */}
                        <div className="max-w-md mx-auto space-y-4">
                          {[
                            { active: selectedImage.feedback, label: 'Content Analysis', loading: 'Analyzing content...' },
                            { active: selectedImage.metadata, label: 'Metadata Generation', loading: 'Generating metadata...' },
                            { active: selectedImage.editorialInfo, label: 'Editorial Analysis', loading: 'Analyzing editorial info...' },
                            { active: selectedImage.enhancementPrompt, label: 'Enhancement Suggestions', loading: 'Generating suggestions...' }
                          ].map((step, idx) => (
                            <div key={idx} className={`flex items-center gap-4 p-3 rounded-xl transition-colors ${step.active
                              ? (isDark ? 'bg-emerald-500/10' : 'bg-emerald-50')
                              : (isDark ? 'bg-slate-800/50' : 'bg-slate-50')
                              }`}>
                              <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-all duration-500 ${step.active
                                ? 'bg-emerald-500 text-white scale-100'
                                : 'bg-slate-500/20 text-transparent scale-90'
                                }`}>
                                {step.active && (
                                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                  </svg>
                                )}
                              </div>
                              <span className={`text-sm font-medium transition-colors ${step.active
                                ? (isDark ? 'text-emerald-400' : 'text-emerald-700')
                                : (isDark ? 'text-slate-400' : 'text-slate-500')
                                }`}>
                                {step.active ? step.label : step.loading}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* AI Editing Mode */}
                {isAIEditingMode && (
                  <div className="w-full space-y-6 animate-fade-in-up">
                    {/* Header with Back Button */}
                    <div className={`flex items-center justify-between p-2 pr-4 rounded-2xl border backdrop-blur-xl shadow-lg ${isDark
                      ? 'bg-slate-800/40 border-white/10'
                      : 'bg-white/60 border-white/40'
                      }`}>
                      <button
                        onClick={handleBackToChoices}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all duration-200 font-medium text-sm ${isDark
                          ? 'text-slate-400 hover:text-white hover:bg-white/10'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                          }`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back
                      </button>
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-indigo-500/20' : 'bg-indigo-100'}`}>
                          <SparklesIcon className={`w-5 h-5 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                        </div>
                        <span className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-900'}`}>AI Enhancement</span>
                      </div>
                    </div>

                    {/* Smart Suggestion Card */}
                    {selectedImage.feedback && selectedImage.enhancementPrompt === '' && (
                      <div className={`rounded-2xl p-6 border backdrop-blur-md relative overflow-hidden group ${isDark
                        ? 'bg-emerald-500/10 border-emerald-500/20'
                        : 'bg-emerald-50 border-emerald-200'
                        }`}>
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                          <SparklesIcon className="w-24 h-24 text-emerald-500" />
                        </div>

                        <div className="relative flex items-start gap-4">
                          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg ${isDark ? 'bg-emerald-500/20 text-emerald-400 shadow-emerald-500/10' : 'bg-emerald-100 text-emerald-600 shadow-emerald-500/5'
                            }`}>
                            <span className="text-xl">💡</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className={`text-lg font-bold mb-1 ${isDark ? 'text-emerald-300' : 'text-emerald-900'}`}>Smart Suggestion</h4>
                            <p className={`text-sm mb-4 leading-relaxed ${isDark ? 'text-emerald-200/70' : 'text-emerald-700'}`}>
                              Based on our analysis, we recommend optimizing lighting and color balance to improve commercial appeal.
                            </p>
                            <button
                              onClick={() => {
                                onBatchImageUpdate(selectedImage.id, { enhancementPrompt: 'Enhance lighting and color balance based on the analysis feedback' });
                              }}
                              className={`text-sm font-bold px-5 py-2.5 rounded-xl transition-all shadow-lg transform hover:scale-105 ${isDark
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                                }`}
                            >
                              Apply Suggestion
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Main Enhancement Card */}
                    <div className={`rounded-3xl border p-6 lg:p-8 space-y-6 backdrop-blur-xl ${isDark ? 'bg-slate-800/40 border-white/10' : 'bg-white/60 border-white/40'
                      }`}>
                      {/* Sequential Mode Info */}
                      {!currentEnhancedData && (
                        <div className={`rounded-xl p-4 border flex items-start gap-4 ${isDark ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50 border-blue-200'
                          }`}>
                          <div className={`p-2 rounded-lg flex-shrink-0 ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                            <SparklesIcon className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                          </div>
                          <div>
                            <p className={`text-sm font-bold ${isDark ? 'text-blue-300' : 'text-blue-900'}`}>Sequential Enhancement Mode</p>
                            <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-blue-200/70' : 'text-blue-700'}`}>
                              Stack multiple enhancements for iterative improvements. Each enhancement builds upon the last.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Prompt Input */}
                      <div className="space-y-3">
                        <label htmlFor="enhancement-prompt" className={`flex items-center gap-2 text-sm font-bold ${isDark ? 'text-slate-200' : 'text-slate-900'}`}>
                          <SparklesIcon className="w-4 h-4 text-indigo-500" />
                          Describe Your Enhancement
                        </label>
                        <div className="relative group">
                          <input
                            id="enhancement-prompt"
                            type="text"
                            value={selectedImage.enhancementPrompt}
                            onChange={handlePromptChange}
                            placeholder="e.g., Enhance lighting, improve colors, sharpen details"
                            className={`w-full rounded-xl px-5 py-4 text-sm focus:outline-none focus:ring-2 transition-all shadow-inner ${isDark
                              ? 'bg-slate-900/50 border border-white/10 text-slate-200 placeholder-slate-500 focus:ring-indigo-500/50 focus:border-indigo-500/50'
                              : 'bg-white border border-slate-200 text-slate-900 placeholder-slate-400 focus:ring-indigo-500 focus:border-indigo-500'
                              }`}
                            disabled={anyActionInProgress}
                          />
                          <div className={`absolute inset-0 rounded-xl bg-gradient-to-r from-indigo-500/20 to-purple-500/20 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-500 -z-10 blur-md`} />
                        </div>
                        {currentEnhancedData && (
                          <p className={`text-xs flex items-center gap-2 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                            Building on previous enhancement
                          </p>
                        )}
                      </div>

                      {/* History Badge */}
                      {selectedImage.history.length > 0 && (
                        <div className={`rounded-xl p-3 border flex items-center justify-between ${isDark ? 'bg-indigo-500/5 border-indigo-500/20' : 'bg-indigo-50 border-indigo-200'
                          }`}>
                          <span className={`text-sm font-medium ${isDark ? 'text-indigo-300' : 'text-indigo-900'}`}>
                            Enhancement {selectedImage.historyIndex + 1} of {selectedImage.history.length}
                          </span>
                          {currentEnhancedData && (
                            <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${isDark ? 'bg-green-500/10 text-green-400 border border-green-500/20' : 'bg-green-100 text-green-700 border border-green-200'
                              }`}>
                              Active
                            </span>
                          )}
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex items-center gap-3 pt-2">
                        {/* Undo/Redo */}
                        <div className={`flex items-center border rounded-xl overflow-hidden shadow-sm ${isDark ? 'bg-slate-900/50 border-white/10' : 'bg-white border-slate-200'
                          }`}>
                          <button
                            onClick={handleUndo}
                            disabled={!canUndo || anyActionInProgress}
                            className={`p-3.5 transition-all ${isDark
                              ? 'hover:bg-white/5 text-slate-400 hover:text-white disabled:opacity-30'
                              : 'hover:bg-slate-50 text-slate-500 hover:text-slate-900 disabled:opacity-30'
                              } disabled:cursor-not-allowed`}
                            title="Undo"
                          >
                            <UndoIcon className="w-5 h-5" />
                          </button>
                          <div className={`w-px h-6 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`}></div>
                          <button
                            onClick={handleRedo}
                            disabled={!canRedo || anyActionInProgress}
                            className={`p-3.5 transition-all ${isDark
                              ? 'hover:bg-white/5 text-slate-400 hover:text-white disabled:opacity-30'
                              : 'hover:bg-slate-50 text-slate-500 hover:text-slate-900 disabled:opacity-30'
                              } disabled:cursor-not-allowed`}
                            title="Redo"
                          >
                            <RedoIcon className="w-5 h-5" />
                          </button>
                        </div>

                        {/* AI Enhance Button */}
                        <button
                          onClick={handleEnhancement}
                          className="flex-1 flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 active:scale-[0.98] text-white shadow-lg shadow-indigo-500/25 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
                          disabled={anyActionInProgress || !selectedImage.enhancementPrompt}
                        >
                          <SparklesIcon className="w-5 h-5" />
                          <span>AI Enhance</span>
                        </button>

                        {/* Download Button */}
                        <button
                          onClick={handleSaveChanges}
                          className={`p-3.5 rounded-xl font-medium transition-all shadow-lg ${isDark
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-500/20'
                            }`}
                          disabled={anyActionInProgress}
                          title="Download image"
                        >
                          <DownloadIcon className="w-5 h-5" />
                        </button>
                      </div>

                      {/* Re-analyze Button */}
                      {currentEnhancedData && (
                        <button
                          onClick={handleReAnalysis}
                          className={`w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-all ${isDark
                            ? 'bg-teal-500/5 border-teal-500/20 text-teal-400 hover:bg-teal-500/10'
                            : 'bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100'
                            }`}
                          disabled={anyActionInProgress}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          <span>Re-analyze Enhanced Image</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Analysis Results - Only show in Analysis or AI Editing mode */}
                {(isAnalysisMode || isAIEditingMode) && (selectedImage.feedback || selectedImage.metadata || selectedImage.editorialInfo) && (
                  <div className="animate-fade-in-up delay-100">
                    <AnalysisResultsTabs
                      image={selectedImage}
                      isDark={isDark}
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
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
